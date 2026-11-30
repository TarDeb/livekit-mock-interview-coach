from __future__ import annotations

import json
import logging
import os
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any, Literal

from openai import AsyncOpenAI

from prompts import InterviewConfig, build_evaluation_prompts

logger = logging.getLogger("interview-coach.evaluator")

TranscriptRole = Literal["candidate", "interviewer"]


@dataclass
class TranscriptEntry:
    id: str
    role: TranscriptRole
    text: str
    timestamp: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class FeedbackReport:
    score: float
    verdict: str
    summary: str
    strengths: list[str]
    gaps: list[str]
    recommendations: list[str]
    spoken_closing: str
    language: str
    difficulty: str
    evaluated_at: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def format_transcript_for_llm(entries: list[TranscriptEntry]) -> str:
    if not entries:
        return "(No spoken responses were recorded before the interview ended.)"

    lines: list[str] = []
    for entry in entries:
        speaker = "Candidate" if entry.role == "candidate" else "Hiring Manager"
        lines.append(f"[{entry.timestamp}] {speaker}: {entry.text}")
    return "\n".join(lines)


def _clean_str_list(value: Any, fallback: list[str]) -> list[str]:
    if not isinstance(value, list):
        return fallback
    cleaned = [str(item).strip() for item in value if str(item).strip()]
    return cleaned[:6] if cleaned else fallback


def _build_fallback_report(config: InterviewConfig, has_candidate_turns: bool) -> FeedbackReport:
    now = datetime.now(timezone.utc).isoformat()
    if config.language == "de":
        if not has_candidate_turns:
            return FeedbackReport(
                score=0.0,
                verdict="Noch nicht bewertbar",
                summary="Das Gespräch wurde beendet, bevor ausreichend Antworten des Kandidaten erfasst wurden.",
                strengths=["Interview-Session erfolgreich gestartet und eingerichtet."],
                gaps=["Es liegen noch keine inhaltlichen Antworten zu den Anforderungen der Stellenanzeige vor."],
                recommendations=[
                    "Starte eine neue Session und beantworte mindestens 3 bis 5 Fragen mit konkreten Projektbeispielen."
                ],
                spoken_closing=(
                    "Wir haben das Gespräch sehr früh beendet, daher konnte ich noch keine belastbare Bewertung erstellen. "
                    "Starte gern eine neue Runde und nutze konkrete Beispiele aus deinen Projekten."
                ),
                language=config.language,
                difficulty=config.difficulty,
                evaluated_at=now,
            )
        return FeedbackReport(
            score=5.0,
            verdict="Bewertung eingeschränkt verfügbar",
            summary="Die automatische Detailauswertung konnte vorübergehend nicht erstellt werden, aber dein Transkript wurde vollständig gespeichert.",
            strengths=["Aktive Teilnahme am Live-Voice-Interview."],
            gaps=["Detailabgleich mit der Stellenanzeige konnte wegen eines vorübergehenden API-Fehlers nicht abgeschlossen werden."],
            recommendations=["Lade das Transkript als Markdown herunter und prüfe deine Antworten gegen die Kernanforderungen der Stelle."],
            spoken_closing=(
                "Vielen Dank für das Gespräch. Dein vollständiges Transkript ist bereit, "
                "allerdings gab es einen kurzen Fehler bei der Detailbewertung."
            ),
            language=config.language,
            difficulty=config.difficulty,
            evaluated_at=now,
        )

    if not has_candidate_turns:
        return FeedbackReport(
            score=0.0,
            verdict="Insufficient Data",
            summary="The interview ended before enough candidate answers were captured to evaluate fit against the job description.",
            strengths=["Completed interview setup and live voice connection."],
            gaps=["No substantive candidate responses were recorded against the role requirements."],
            recommendations=[
                "Start another session and answer at least 3 to 5 questions using concrete STAR examples."
            ],
            spoken_closing=(
                "We wrapped up before you had a chance to answer enough questions for a full score. "
                "Start a new session whenever you are ready and share concrete examples from your work."
            ),
            language=config.language,
            difficulty=config.difficulty,
            evaluated_at=now,
        )

    return FeedbackReport(
        score=5.0,
        verdict="Partial Evaluation",
        summary="The automated evaluator hit a temporary error, but your complete interview transcript was captured.",
        strengths=["Completed a live spoken mock interview session."],
        gaps=["Automated scoring against the job description could not complete due to a transient LLM error."],
        recommendations=["Download your Markdown transcript and review each answer against the key requirements in the posting."],
        spoken_closing=(
            "Thanks for completing the mock interview. Your transcript is ready on screen, "
            "though I hit a brief issue generating the full written score."
        ),
        language=config.language,
        difficulty=config.difficulty,
        evaluated_at=now,
    )


async def generate_feedback(
    config: InterviewConfig,
    entries: list[TranscriptEntry],
    model: str | None = None,
) -> FeedbackReport:
    """Evaluate the saved interview transcript against the job description as structured JSON."""
    candidate_turns = [entry for entry in entries if entry.role == "candidate" and entry.text.strip()]
    if not candidate_turns:
        return _build_fallback_report(config, has_candidate_turns=False)

    eval_model = model or os.getenv("EVALUATION_MODEL") or os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    system_prompt, user_prompt = build_evaluation_prompts(config, format_transcript_for_llm(entries))

    try:
        client = AsyncOpenAI()
        response = await client.chat.completions.create(
            model=eval_model,
            temperature=0.2,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )
        raw_content = response.choices[0].message.content or "{}"
        parsed = json.loads(raw_content)

        raw_score = parsed.get("score", 5.0)
        try:
            score = round(max(0.0, min(10.0, float(raw_score))), 1)
        except (TypeError, ValueError):
            score = 5.0

        fallback = _build_fallback_report(config, has_candidate_turns=True)
        verdict = str(parsed.get("verdict") or fallback.verdict).strip()
        summary = str(parsed.get("summary") or fallback.summary).strip()
        spoken_closing = str(parsed.get("spoken_closing") or fallback.spoken_closing).strip()

        return FeedbackReport(
            score=score,
            verdict=verdict,
            summary=summary,
            strengths=_clean_str_list(parsed.get("strengths"), fallback.strengths),
            gaps=_clean_str_list(parsed.get("gaps"), fallback.gaps),
            recommendations=_clean_str_list(parsed.get("recommendations"), fallback.recommendations),
            spoken_closing=spoken_closing,
            language=config.language,
            difficulty=config.difficulty,
            evaluated_at=datetime.now(timezone.utc).isoformat(),
        )
    except Exception:
        logger.exception("Failed to generate structured interview feedback; returning fallback report.")
        return _build_fallback_report(config, has_candidate_turns=True)
