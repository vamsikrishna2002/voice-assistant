from __future__ import annotations
import time
from dataclasses import dataclass, field


def now_ms() -> float:
    return time.time() * 1000


@dataclass
class TurnMetrics:
    """Timestamps and derived latencies for one voice assistant turn."""

    turn_id: str
    session_id: str

    # Raw timestamps (ms since epoch)
    end_of_turn_ms: float | None = None
    llm_request_ms: float | None = None
    llm_first_token_ms: float | None = None
    llm_complete_ms: float | None = None
    tts_first_text_ms: float | None = None
    tts_first_audio_ms: float | None = None
    turn_complete_ms: float | None = None

    # Counters
    tokens_generated: int = 0
    chars_to_tts: int = 0
    interruption: bool = False
    fallback_used: bool = False

    def computed(self) -> dict:
        """Return derived latency metrics (all values in milliseconds)."""

        def diff(a: float | None, b: float | None) -> float | None:
            return round(b - a, 1) if a is not None and b is not None else None

        return {
            "stt_to_llm_ms": diff(self.end_of_turn_ms, self.llm_request_ms),
            "llm_ttft_ms": diff(self.llm_request_ms, self.llm_first_token_ms),
            "llm_total_ms": diff(self.llm_request_ms, self.llm_complete_ms),
            "tts_ttfb_ms": diff(self.tts_first_text_ms, self.tts_first_audio_ms),
            "end_to_first_audio_ms": diff(self.end_of_turn_ms, self.tts_first_audio_ms),
            "total_turn_ms": diff(self.end_of_turn_ms, self.turn_complete_ms),
            "tokens_generated": self.tokens_generated,
            "chars_to_tts": self.chars_to_tts,
            "interruption": self.interruption,
            "fallback_used": self.fallback_used,
        }
