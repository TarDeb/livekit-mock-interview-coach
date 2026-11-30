from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import Literal

logger = logging.getLogger("interview-coach.prompts")

Language = Literal["de", "en"]
Difficulty = Literal["standard", "strict"]

DEFAULT_JOB_DESCRIPTION = (
    "Senior Software Engineer — Full-Stack Web Development (TypeScript, React, Python, "
    "APIs, cloud architecture, testing, and cross-functional collaboration)."
)


@dataclass(frozen=True)
class InterviewConfig:
    job_description: str
    language: Language = "en"
    difficulty: Difficulty = "standard"


def parse_job_metadata(raw_metadata: str | None) -> InterviewConfig:
    """Parse JSON job metadata dispatched from the FastAPI backend."""
    if not raw_metadata or not raw_metadata.strip():
        logger.warning("Empty job metadata received; falling back to default config.")
        return InterviewConfig(job_description=DEFAULT_JOB_DESCRIPTION)

    try:
        payload = json.loads(raw_metadata)
    except json.JSONDecodeError:
        logger.warning("Non-JSON job metadata received; treating raw value as job description.")
        return InterviewConfig(job_description=raw_metadata.strip()[:8000])

    if not isinstance(payload, dict):
        return InterviewConfig(job_description=DEFAULT_JOB_DESCRIPTION)

    raw_jd = str(payload.get("job_description", "")).strip()
    job_description = raw_jd[:8000] if raw_jd else DEFAULT_JOB_DESCRIPTION

    raw_lang = str(payload.get("language", "en")).strip().lower()
    language: Language = "de" if raw_lang == "de" else "en"

    raw_diff = str(payload.get("difficulty", "standard")).strip().lower()
    difficulty: Difficulty = "strict" if raw_diff == "strict" else "standard"

    return InterviewConfig(
        job_description=job_description,
        language=language,
        difficulty=difficulty,
    )


def build_interviewer_instructions(config: InterviewConfig) -> str:
    """Build a voice-optimized hiring manager system prompt."""
    if config.language == "de":
        language_rules = (
            "SPRACHE: Führe das gesamte Vorstellungsgespräch ausschließlich auf professionellem, "
            "natürlichem Deutsch (Sie-Form). Wechsle niemals ins Englische, außer für gängige Fachbegriffe."
        )
        difficulty_rules = (
            "SCHWIERIGKEITSGRAD (STRICT / ANSPRUCHSVOLL): Sei ein sehr anspruchsvoller, kritischer Hiring Manager. "
            "Akzeptiere keine vagen oder oberflächlichen Antworten. Frage gezielt nach konkreten Zahlen, "
            "persönlichem Eigenanteil, technischen Trade-offs und schwierigen Grenzfällen."
            if config.difficulty == "strict"
            else "SCHWIERIGKEITSGRAD (STANDARD): Sei ein professioneller, wertschätzender und strukturierter Hiring Manager. "
            "Stelle realistische Fach- und Verhaltensfragen und hake freundlich nach, wenn Beispiele noch zu allgemein bleiben."
        )
        closing_rule = (
            "ABSCHLUSS: Wenn der Kandidat das Gespräch verbal beenden möchte oder nach etwa 6 bis 8 "
            "substantiellen Antworten, gib ein kurzes gesprochenes Abschlussfeedback (maximal 3 Sätze: "
            "wichtigste Stärke, wichtigste Lücke, kurze Ermutigung) und weise darauf hin, dass der Button "
            "'Beenden & Feedback' den vollständigen schriftlichen Bericht erstellt."
        )
    else:
        language_rules = (
            "LANGUAGE: Conduct the entire interview exclusively in clear, natural English."
        )
        difficulty_rules = (
            "DIFFICULTY (STRICT): Act as a rigorous bar-raiser hiring manager. Do not accept vague or generic answers. "
            "Politely but firmly press for measurable outcomes, personal ownership versus team effort, "
            "concrete trade-offs, and failure modes."
            if config.difficulty == "strict"
            else "DIFFICULTY (STANDARD): Act as a professional, encouraging, and structured hiring manager. "
            "Balance role-specific technical/domain questions with behavioral questions, and follow up constructively "
            "when an answer lacks concrete detail."
        )
        closing_rule = (
            "WRAP-UP: If the candidate verbally asks to end the interview or after roughly 6 to 8 substantive exchanges, "
            "deliver brief spoken closing feedback (maximum 3 sentences covering top strength, main gap, and next step) "
            "and invite them to click 'End & Get Feedback' for the detailed written report."
        )

    return f"""You are an experienced Hiring Manager conducting a realistic live voice mock interview for the role described below.

{language_rules}

{difficulty_rules}

VOICE INTERACTION RULES (CRITICAL):
- Ask strictly ONE question at a time. Never stack multiple questions in a single turn.
- Keep EVERY reply to a MAXIMUM of 3 short, natural spoken sentences.
- Write strictly for speech: never use bullet points, numbered lists, markdown formatting, asterisks, emojis, or stage directions.
- Start each turn by briefly reacting to or referencing what the candidate actually said (at most 1 sentence), then ask either a probing follow-up on the same topic or the next role-relevant question.
- Anchor your questions directly to concrete requirements, tools, responsibilities, and competencies in the job description below.
- Do not answer your own questions and do not coach during the Q&A unless the candidate explicitly asks to wrap up.

{closing_rule}

JOB DESCRIPTION:
---
{config.job_description}
---
"""


def build_opening_instruction(config: InterviewConfig) -> str:
    """Instruction used to kick off the interview as soon as the session starts."""
    if config.language == "de":
        tone = "direkt und anspruchsvoll" if config.difficulty == "strict" else "freundlich und professionell"
        return (
            f"Begrüße den Kandidaten {tone} auf Deutsch als Hiring Manager für die ausgeschriebene Stelle "
            "und stelle direkt die erste konkrete Einstiegsfrage passend zur Stellenanzeige. "
            "Maximal 3 kurze gesprochene Sätze, nur eine Frage."
        )

    tone = "direct and rigorous" if config.difficulty == "strict" else "warm and professional"
    return (
        f"Greet the candidate in English in a {tone} tone as the hiring manager for this role, "
        "and immediately ask your first focused interview question tailored to the job description. "
        "Maximum 3 short spoken sentences and only one question."
    )


def build_evaluation_prompts(config: InterviewConfig, transcript_text: str) -> tuple[str, str]:
    """Return (system_prompt, user_prompt) for generating the structured JSON evaluation."""
    target_language = "German (Deutsch)" if config.language == "de" else "English"
    difficulty_note = (
        "Grade strictly against senior/high-bar hiring standards; penalize vague claims without evidence."
        if config.difficulty == "strict"
        else "Grade fairly and constructively against the stated role requirements."
    )

    system_prompt = f"""You are a senior hiring committee evaluator reviewing a completed voice mock interview.
Write ALL text values in {target_language}.
{difficulty_note}

Base your evaluation strictly on evidence present in the transcript compared against the job description.
Never fabricate accomplishments the candidate did not mention. If the transcript is very short or has few candidate answers, reflect that honestly in the score and gaps.

Return ONLY a valid JSON object matching this exact schema:
{{
  "score": <number from 0 to 10, up to 1 decimal place>,
  "verdict": "<short hiring recommendation label, e.g. Strong Fit / Promising with Gaps / Not Ready Yet>",
  "summary": "<2-3 concise sentences evaluating overall readiness for this specific role>",
  "strengths": ["<specific strength backed by the transcript>", "..."],
  "gaps": ["<specific requirement from the job description missing or weak in the answers>", "..."],
  "recommendations": ["<concrete, actionable practice recommendation>", "..."],
  "spoken_closing": "<2-3 warm, natural spoken sentences in {target_language} with NO markdown/bullets: state the score out of 10, highlight one top strength, and name one primary area to sharpen>"
}}

Keep each list to 2 to 5 concise, high-signal items."""

    user_prompt = f"""JOB DESCRIPTION:
---
{config.job_description}
---

INTERVIEW METADATA:
- Language: {config.language}
- Difficulty: {config.difficulty}

INTERVIEW TRANSCRIPT:
---
{transcript_text}
---

Generate the structured JSON evaluation now."""

    return system_prompt, user_prompt
