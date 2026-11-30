from __future__ import annotations

import asyncio
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from livekit import agents, rtc
from livekit.agents import Agent, AgentServer, AgentSession, ConversationItemAddedEvent, JobContext, JobProcess
from livekit.agents.llm import ChatMessage
from livekit.plugins import cartesia, deepgram, openai, silero
from livekit.plugins.turn_detector.multilingual import MultilingualModel

from evaluator import FeedbackReport, TranscriptEntry, generate_feedback
from prompts import (
    InterviewConfig,
    build_interviewer_instructions,
    build_opening_instruction,
    parse_job_metadata,
)

load_dotenv(Path(__file__).resolve().parent / ".env")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("interview-coach")

AGENT_NAME = "interview-coach"
DATA_TOPIC_CONTROL = "interview.control"
DATA_TOPIC_FEEDBACK = "interview.feedback"
DATA_TOPIC_TRANSCRIPT = "interview.transcript"

# Cartesia Sonic multilingual default voices (override via CARTESIA_VOICE_ID_EN / CARTESIA_VOICE_ID_DE)
DEFAULT_CARTESIA_VOICE_EN = "a0e99841-438c-4a64-b679-ae501e7d6091"
DEFAULT_CARTESIA_VOICE_DE = "b7187e84-fe22-4344-ba4a-bc013fcb533e"


class InterviewCoachAgent(Agent):
    def __init__(self, config: InterviewConfig) -> None:
        super().__init__(instructions=build_interviewer_instructions(config))


def prewarm(proc: JobProcess) -> None:
    """Preload Silero VAD once per worker process for fast session startup."""
    proc.userdata["vad"] = silero.VAD.load()


def build_tts(language: str) -> Any:
    """Configure Cartesia Sonic (if key provided) or OpenAI TTS."""
    provider = os.getenv("TTS_PROVIDER", "auto").strip().lower()
    cartesia_key = os.getenv("CARTESIA_API_KEY", "").strip()

    use_cartesia = provider == "cartesia" or (provider == "auto" and bool(cartesia_key))
    if use_cartesia:
        voice_env = "CARTESIA_VOICE_ID_DE" if language == "de" else "CARTESIA_VOICE_ID_EN"
        default_voice = DEFAULT_CARTESIA_VOICE_DE if language == "de" else DEFAULT_CARTESIA_VOICE_EN
        voice = os.getenv(voice_env, "").strip() or default_voice
        model = os.getenv("CARTESIA_MODEL", "sonic-3").strip() or "sonic-3"
        logger.info("Using Cartesia TTS (model=%s, language=%s)", model, language)
        return cartesia.TTS(model=model, voice=voice, language=language)

    tts_model = os.getenv("OPENAI_TTS_MODEL", "gpt-4o-mini-tts").strip() or "gpt-4o-mini-tts"
    tts_voice = os.getenv("OPENAI_TTS_VOICE", "alloy").strip() or "alloy"
    logger.info("Using OpenAI TTS (model=%s, voice=%s)", tts_model, tts_voice)
    return openai.TTS(model=tts_model, voice=tts_voice)


def _extract_message_text(item: ChatMessage) -> str:
    text_content = getattr(item, "text_content", None)
    if isinstance(text_content, str) and text_content.strip():
        return text_content.strip()

    content = getattr(item, "content", None)
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts = [part.strip() for part in content if isinstance(part, str) and part.strip()]
        return " ".join(parts).strip()
    return ""


async def _publish_json(room: rtc.Room, topic: str, payload: dict[str, Any]) -> None:
    try:
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        await room.local_participant.publish_data(
            encoded,
            reliable=True,
            topic=topic,
        )
    except Exception:
        logger.exception("Failed to publish data packet on topic=%s", topic)


server = AgentServer()
server.setup_fnc = prewarm


@server.rtc_session(agent_name=AGENT_NAME)
async def interview_coach_session(ctx: JobContext) -> None:
    config = parse_job_metadata(ctx.job.metadata)
    logger.info(
        "Starting mock interview session in room=%s (language=%s, difficulty=%s)",
        ctx.room.name,
        config.language,
        config.difficulty,
    )

    vad = ctx.proc.userdata.get("vad") or silero.VAD.load()
    llm_model = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"

    session = AgentSession(
        stt=deepgram.STT(model="nova-3", language="multi"),
        llm=openai.LLM(model=llm_model),
        tts=build_tts(config.language),
        vad=vad,
        turn_detection=MultilingualModel(),
    )

    transcript: list[TranscriptEntry] = []
    evaluation_lock = asyncio.Lock()
    cached_report: FeedbackReport | None = None
    background_tasks: set[asyncio.Task[Any]] = set()

    def track_task(coro: Any) -> None:
        task = asyncio.create_task(coro)
        background_tasks.add(task)
        task.add_done_callback(background_tasks.discard)

    @session.on("conversation_item_added")
    def on_conversation_item_added(event: ConversationItemAddedEvent) -> None:
        if not isinstance(event.item, ChatMessage):
            return
        if event.item.role not in ("user", "assistant"):
            return

        text = _extract_message_text(event.item)
        if not text:
            return

        role = "candidate" if event.item.role == "user" else "interviewer"
        entry = TranscriptEntry(
            id=getattr(event.item, "id", None) or uuid.uuid4().hex[:10],
            role=role,
            text=text,
            timestamp=datetime.now(timezone.utc).isoformat(),
        )
        transcript.append(entry)
        track_task(
            _publish_json(
                ctx.room,
                DATA_TOPIC_TRANSCRIPT,
                {"type": "transcript_item", "entry": entry.to_dict()},
            )
        )

    async def handle_end_and_evaluate() -> None:
        nonlocal cached_report

        async with evaluation_lock:
            if cached_report is not None:
                await _publish_json(
                    ctx.room,
                    DATA_TOPIC_FEEDBACK,
                    {
                        "type": "feedback_ready",
                        "feedback": cached_report.to_dict(),
                        "transcript": [entry.to_dict() for entry in transcript],
                    },
                )
                await _publish_json(ctx.room, DATA_TOPIC_FEEDBACK, {"type": "session_complete"})
                return

            logger.info("End & Evaluate requested (%d transcript entries captured).", len(transcript))

            # Mute incoming audio and halt any in-progress speech cleanly before evaluating
            try:
                session.input.set_audio_enabled(False)
            except Exception:
                logger.debug("Could not disable session audio input.", exc_info=True)
            try:
                await session.interrupt(force=True)
            except Exception:
                logger.debug("No active speech to interrupt.", exc_info=True)

            await _publish_json(ctx.room, DATA_TOPIC_FEEDBACK, {"type": "evaluating"})

            snapshot = list(transcript)
            report = await generate_feedback(config, snapshot)
            cached_report = report

            # Deliver structured JSON feedback immediately so the client never loses it
            await _publish_json(
                ctx.room,
                DATA_TOPIC_FEEDBACK,
                {
                    "type": "feedback_ready",
                    "feedback": report.to_dict(),
                    "transcript": [entry.to_dict() for entry in snapshot],
                },
            )

            # Speak concise closing feedback in the room before signaling completion
            if report.spoken_closing:
                try:
                    speech_handle = session.say(
                        report.spoken_closing,
                        allow_interruptions=False,
                        add_to_chat_ctx=False,
                    )
                    await speech_handle.wait_for_playout()
                except Exception:
                    logger.warning("Spoken closing feedback was interrupted or room closed early.", exc_info=True)

            await _publish_json(ctx.room, DATA_TOPIC_FEEDBACK, {"type": "session_complete"})

    @ctx.room.on("data_received")
    def on_data_received(packet: rtc.DataPacket) -> None:
        if packet.topic != DATA_TOPIC_CONTROL:
            return
        try:
            payload = json.loads(packet.data.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            logger.warning("Ignoring malformed control packet on topic=%s", packet.topic)
            return

        if isinstance(payload, dict) and payload.get("type") == "end_and_evaluate":
            track_task(handle_end_and_evaluate())

    await session.start(
        room=ctx.room,
        agent=InterviewCoachAgent(config),
    )

    await session.generate_reply(instructions=build_opening_instruction(config))


if __name__ == "__main__":
    agents.cli.run_app(server)
