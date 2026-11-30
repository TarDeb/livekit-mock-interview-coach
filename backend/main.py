from __future__ import annotations

import json
import logging
import os
import uuid
from datetime import timedelta
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from livekit import api
from pydantic import BaseModel, Field, field_validator

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(ENV_PATH)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("interview-coach.backend")

AGENT_NAME = os.getenv("AGENT_NAME", "interview-coach").strip() or "interview-coach"
TOKEN_TTL_MINUTES = max(5, min(120, int(os.getenv("TOKEN_TTL_MINUTES", "30"))))

raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app = FastAPI(
    title="Mock Interview Coach API",
    version="1.0.0",
    description="Dispatches the LiveKit interview-coach agent and mints short-lived participant tokens.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["POST", "OPTIONS"],
    allow_headers=["*"],
)


class StartInterviewRequest(BaseModel):
    job_description: str = Field(..., min_length=20, max_length=8000)
    language: Literal["de", "en"] = "en"
    difficulty: Literal["standard", "strict"] = "standard"

    @field_validator("job_description")
    @classmethod
    def strip_job_description(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 20:
            raise ValueError("Please provide at least 20 characters for the job description.")
        return cleaned


class StartInterviewResponse(BaseModel):
    livekit_url: str
    token: str
    room_name: str
    participant_identity: str
    agent_name: str


def _require_livekit_credentials() -> tuple[str, str, str]:
    load_dotenv(ENV_PATH, override=True)
    livekit_url = os.getenv("LIVEKIT_URL", "").strip()
    api_key = os.getenv("LIVEKIT_API_KEY", "").strip()
    api_secret = os.getenv("LIVEKIT_API_SECRET", "").strip()

    missing = [
        name
        for name, val in (
            ("LIVEKIT_URL", livekit_url),
            ("LIVEKIT_API_KEY", api_key),
            ("LIVEKIT_API_SECRET", api_secret),
        )
        if not val
    ]
    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"Missing required LiveKit environment variable(s): {', '.join(missing)}",
        )
    return livekit_url, api_key, api_secret


@app.post("/api/start-interview", response_model=StartInterviewResponse)
async def start_interview(payload: StartInterviewRequest) -> StartInterviewResponse:
    livekit_url, api_key, api_secret = _require_livekit_credentials()

    session_id = uuid.uuid4().hex[:12]
    room_name = f"interview-{session_id}"
    participant_identity = f"candidate-{session_id}"

    job_metadata = json.dumps(
        {
            "job_description": payload.job_description,
            "language": payload.language,
            "difficulty": payload.difficulty,
        },
        ensure_ascii=False,
    )

    # Explicit dispatch creates the room if needed and passes job metadata to ctx.job.metadata
    try:
        async with api.LiveKitAPI(
            url=livekit_url,
            api_key=api_key,
            api_secret=api_secret,
        ) as lkapi:
            await lkapi.agent_dispatch.create_dispatch(
                api.CreateAgentDispatchRequest(
                    agent_name=AGENT_NAME,
                    room=room_name,
                    metadata=job_metadata,
                )
            )
    except Exception as exc:
        logger.exception("Failed to dispatch LiveKit agent '%s' to room '%s'", AGENT_NAME, room_name)
        raise HTTPException(
            status_code=502,
            detail=f"Failed to dispatch interview agent to LiveKit: {exc}",
        ) from exc

    participant_token = (
        api.AccessToken(api_key=api_key, api_secret=api_secret)
        .with_identity(participant_identity)
        .with_name("Candidate")
        .with_ttl(timedelta(minutes=TOKEN_TTL_MINUTES))
        .with_grants(
            api.VideoGrants(
                room_join=True,
                room=room_name,
                can_publish=True,
                can_subscribe=True,
                can_publish_data=True,
            )
        )
        .to_jwt()
    )

    logger.info(
        "Dispatched agent=%s to room=%s (language=%s, difficulty=%s)",
        AGENT_NAME,
        room_name,
        payload.language,
        payload.difficulty,
    )

    return StartInterviewResponse(
        livekit_url=livekit_url,
        token=participant_token,
        room_name=room_name,
        participant_identity=participant_identity,
        agent_name=AGENT_NAME,
    )
