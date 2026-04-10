from __future__ import annotations
import asyncio
import logging
import uuid
from enum import Enum

from core.events import EventLogger, EventType
from core.metrics import TurnMetrics, now_ms

logger = logging.getLogger(__name__)


class SessionState(str, Enum):
    IDLE = "idle"
    LISTENING = "listening"
    PROCESSING = "processing"
    SPEAKING = "speaking"


class VoiceSession:
    """Orchestrates the STT → LLM → TTS pipeline for one WebSocket connection.

    The session is stateful: it tracks conversation history, cancels in-flight
    work on barge-in, and measures per-turn latency.

    The *websocket* object is the FastAPI WebSocket; audio arrives via
    :meth:`handle_audio` and JSON/binary frames are sent back directly.
    """

    def __init__(self, session_id: str, websocket, stt, llm, tts, event_logger: EventLogger):
        self.id = session_id
        self._ws = websocket
        self._stt = stt
        self._llm = llm
        self._tts = tts
        self._logger = event_logger

        self.state = SessionState.IDLE
        self._conversation: list[dict] = []
        self._current_task: asyncio.Task | None = None
        self._current_metrics: TurnMetrics | None = None

    # ------------------------------------------------------------------
    # Lifecycle
    # ------------------------------------------------------------------

    async def start(self) -> None:
        await self._stt.connect(
            on_transcript_partial=self._on_partial,
            on_end_of_turn=self._on_end_of_turn,
        )
        self.state = SessionState.LISTENING
        await self._send({
            "type": "session_ready",
            "tts_sample_rate": 24000,  # PCM16 linear from Deepgram Aura
        })
        logger.info("Session %s ready", self.id)

    async def handle_audio(self, data: bytes) -> None:
        if self.state in (SessionState.LISTENING, SessionState.SPEAKING):
            await self._stt.send_audio_chunk(data)

    async def close(self) -> None:
        if self._current_task and not self._current_task.done():
            self._current_task.cancel()
        await self._stt.close()
        self.state = SessionState.IDLE

    # ------------------------------------------------------------------
    # STT callbacks
    # ------------------------------------------------------------------

    async def _on_partial(self, text: str) -> None:
        await self._send({"type": "stt_partial", "text": text})

    async def _on_end_of_turn(self, text: str) -> None:
        if not text:
            return

        # Barge-in: cancel any active turn before starting a new one.
        if self._current_task and not self._current_task.done():
            logger.info("Session %s: barge-in detected", self.id)
            self._current_task.cancel()
            if self._current_metrics:
                self._current_metrics.interruption = True

        self.state = SessionState.PROCESSING
        await self._logger.log(EventType.STT_END_OF_TURN, {"text": text})
        await self._send({"type": "stt_final", "text": text})

        turn_id = str(uuid.uuid4())[:8]
        metrics = TurnMetrics(
            turn_id=turn_id,
            session_id=self.id,
            end_of_turn_ms=now_ms(),
        )
        self._current_metrics = metrics
        self._current_task = asyncio.create_task(self._run_turn(text, metrics))

    # ------------------------------------------------------------------
    # Turn pipeline: LLM → TTS
    # ------------------------------------------------------------------

    async def _run_turn(self, user_text: str, metrics: TurnMetrics) -> None:
        self._conversation.append({"role": "user", "content": user_text})

        full_response: list[str] = []
        token_queue: asyncio.Queue[str | None] = asyncio.Queue()

        # --- LLM producer ------------------------------------------------
        async def llm_producer() -> None:
            metrics.llm_request_ms = now_ms()
            await self._logger.log(EventType.LLM_REQUEST_STARTED, {})
            first = True
            try:
                async for token in self._llm.stream_response(self._conversation):
                    if first:
                        metrics.llm_first_token_ms = now_ms()
                        await self._logger.log(EventType.LLM_FIRST_TOKEN, {})
                        first = False
                    full_response.append(token)
                    metrics.tokens_generated += 1
                    await self._send({"type": "llm_token", "text": token})
                    token_queue.put_nowait(token)
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.exception("LLM error: %s", e)
                metrics.fallback_used = True
                await self._send({"type": "error", "message": "I had trouble generating a response."})
            finally:
                token_queue.put_nowait(None)  # sentinel
            metrics.llm_complete_ms = now_ms()

        # --- TTS consumer ------------------------------------------------
        async def tts_consumer() -> None:
            async def text_gen():
                while True:
                    token = await token_queue.get()
                    if token is None:
                        return
                    yield token

            metrics.tts_first_text_ms = now_ms()
            await self._logger.log(EventType.TTS_REQUEST_STARTED, {})
            first = True
            async for audio_bytes in self._tts.stream_turn(text_gen()):
                if first:
                    metrics.tts_first_audio_ms = now_ms()
                    await self._logger.log(EventType.TTS_FIRST_AUDIO_BYTE, {})
                    first = False
                await self._ws.send_bytes(audio_bytes)

        # --- Run both concurrently ---------------------------------------
        self.state = SessionState.SPEAKING
        try:
            await asyncio.gather(llm_producer(), tts_consumer())
        except asyncio.CancelledError:
            logger.info("Turn %s cancelled", metrics.turn_id)
            return
        except Exception as e:
            logger.exception("Turn %s error: %s", metrics.turn_id, e)
            metrics.fallback_used = True
            await self._send({"type": "error", "message": "Something went wrong. Please try again."})
            self.state = SessionState.LISTENING
            return

        # Finalise turn
        response_text = "".join(full_response)
        if response_text:
            self._conversation.append({"role": "assistant", "content": response_text})
        metrics.chars_to_tts = len(response_text)
        metrics.turn_complete_ms = now_ms()

        computed = metrics.computed()
        await self._logger.log(EventType.TURN_COMPLETE, computed)
        await self._send({"type": "turn_complete", "metrics": computed})
        self.state = SessionState.LISTENING

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    async def _send(self, data: dict) -> None:
        try:
            await self._ws.send_json(data)
        except Exception:
            pass
