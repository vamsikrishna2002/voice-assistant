from __future__ import annotations
import json
import os
import time
from dataclasses import dataclass, field
from enum import Enum

import aiofiles


class EventType(str, Enum):
    AUDIO_CHUNK_RECEIVED = "audio_chunk_received"
    STT_PARTIAL = "stt_partial"
    STT_END_OF_TURN = "stt_end_of_turn"
    LLM_REQUEST_STARTED = "llm_request_started"
    LLM_FIRST_TOKEN = "llm_first_token"
    LLM_STREAM_CHUNK = "llm_stream_chunk"
    TTS_REQUEST_STARTED = "tts_request_started"
    TTS_FIRST_AUDIO_BYTE = "tts_first_audio_byte"
    AUDIO_PLAYBACK_STARTED = "audio_playback_started"
    BARGE_IN_DETECTED = "barge_in_detected"
    TIMEOUT = "timeout"
    FALLBACK_USED = "fallback_used"
    TURN_COMPLETE = "turn_complete"
    ERROR = "error"


@dataclass
class Event:
    type: EventType
    session_id: str
    timestamp_ms: float
    data: dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "type": self.type,
            "session_id": self.session_id,
            "timestamp_ms": self.timestamp_ms,
            "data": self.data,
        }


class EventLogger:
    def __init__(self, session_id: str):
        self.session_id = session_id
        self._events: list[Event] = []
        os.makedirs("../logs", exist_ok=True)
        self._log_path = f"../logs/session_{session_id}.jsonl"

    async def log(self, event_type: EventType, data: dict | None = None) -> Event:
        event = Event(
            type=event_type,
            session_id=self.session_id,
            timestamp_ms=time.time() * 1000,
            data=data or {},
        )
        self._events.append(event)
        try:
            async with aiofiles.open(self._log_path, "a") as f:
                await f.write(json.dumps(event.to_dict()) + "\n")
        except Exception:
            pass
        return event

    def get_events(self) -> list[Event]:
        return list(self._events)

    async def close(self) -> None:
        pass
