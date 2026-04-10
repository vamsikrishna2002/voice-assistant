from __future__ import annotations
import asyncio
import json
import logging
import os
from typing import Awaitable, Callable

import websockets

logger = logging.getLogger(__name__)

# nova-2-general on /v1/listen — supports VAD, utterance_end, interim_results.
# (flux-general-en on /v2/listen does not support these params.)
_DG_URL = (
    "wss://api.deepgram.com/v1/listen"
    "?model=nova-2-general"
    "&language=en"
    "&encoding=linear16"
    "&sample_rate=16000"
    "&punctuate=true"
    "&interim_results=true"
    "&utterance_end_ms=3500"
    "&vad_events=true"
    "&endpointing=3000"
)


class DeepgramFluxSTT:
    """Streaming STT using Deepgram Flux via raw WebSocket.

    Callbacks (all async):
      on_transcript_partial(text)  — called on every interim update
      on_end_of_turn(final_text)   — called when silence detected (~1 s)

    Usage::
        stt = DeepgramFluxSTT()
        await stt.connect(on_transcript_partial=..., on_end_of_turn=...)
        await stt.send_audio_chunk(pcm16_bytes)
        await stt.close()
    """

    def __init__(self, api_key: str | None = None) -> None:
        self.api_key = api_key or os.getenv("DEEPGRAM_API_KEY")
        self._ws = None
        self._reader_task: asyncio.Task | None = None
        self._on_partial: Callable[[str], Awaitable[None]] | None = None
        self._on_end_of_turn: Callable[[str], Awaitable[None]] | None = None
        self._final_buffer = ""  # accumulates is_final=True segments

    async def connect(
        self,
        on_transcript_partial: Callable[[str], Awaitable[None]] | None = None,
        on_end_of_turn: Callable[[str], Awaitable[None]] | None = None,
    ) -> None:
        if not self.api_key:
            raise RuntimeError("DEEPGRAM_API_KEY is required")

        self._on_partial = on_transcript_partial
        self._on_end_of_turn = on_end_of_turn

        self._ws = await websockets.connect(
            _DG_URL,
            extra_headers={"Authorization": f"Token {self.api_key}"},
            ping_interval=20,
            ping_timeout=10,
        )
        self._reader_task = asyncio.create_task(self._reader())
        logger.info("Deepgram STT connected")

    async def _reader(self) -> None:
        try:
            async for raw in self._ws:
                try:
                    event = json.loads(raw)
                except Exception:
                    continue
                await self._dispatch(event)
        except Exception as e:
            logger.error("Deepgram reader crashed: %s", e)

    async def _dispatch(self, event: dict) -> None:
        event_type = event.get("type", "")

        # Transcript results — type is "Results", channel is a dict
        if event_type == "Results":
            channel = event.get("channel", {})
            if not isinstance(channel, dict):
                return
            alts = channel.get("alternatives", [])
            text = alts[0].get("transcript", "") if alts else ""

            if event.get("is_final"):
                if text:
                    self._final_buffer += text + " "
                # speech_final=True means Deepgram detected endpointing silence
                # (3 seconds). Fire end-of-turn immediately — no need to wait
                # for UtteranceEnd which would add another 3s on top.
                if event.get("speech_final"):
                    final_text = self._final_buffer.strip()
                    self._final_buffer = ""
                    if final_text and self._on_end_of_turn:
                        await self._on_end_of_turn(final_text)
                    return
            else:
                # Interim result — show live partial text
                display = self._final_buffer + text
                if display.strip() and self._on_partial:
                    await self._on_partial(display.strip())
            return

        # UtteranceEnd — fallback in case speech_final was missed
        if event_type == "UtteranceEnd":
            final_text = self._final_buffer.strip()
            self._final_buffer = ""
            if final_text and self._on_end_of_turn:
                await self._on_end_of_turn(final_text)
            return

        # SpeechStarted, Metadata — ignore silently
        logger.debug("Deepgram event ignored: %s", event_type)

    async def send_audio_chunk(self, chunk: bytes) -> None:
        if self._ws and not self._ws.closed:
            await self._ws.send(chunk)

    async def close(self) -> None:
        if self._ws and not self._ws.closed:
            # Signal end-of-stream so Deepgram finalises any buffered transcript
            try:
                await self._ws.send(json.dumps({"type": "CloseStream"}))
            except Exception:
                pass
            await self._ws.close()
        if self._reader_task:
            self._reader_task.cancel()
        logger.info("Deepgram STT closed")


class LocalDummySTT:
    """No-API stand-in for local testing without a Deepgram key."""

    def __init__(self) -> None:
        self._on_partial = None
        self._on_end_of_turn = None
        self._buffer = []
        self._silence_task: asyncio.Task | None = None

    async def connect(
        self,
        on_transcript_partial=None,
        on_end_of_turn=None,
    ) -> None:
        self._on_partial = on_transcript_partial
        self._on_end_of_turn = on_end_of_turn

    async def send_audio_chunk(self, chunk: bytes) -> None:
        self._buffer.append(chunk)
        # Simulate partial after 8 chunks
        if len(self._buffer) % 8 == 0 and self._on_partial:
            await self._on_partial(f"[dummy transcript chunk {len(self._buffer)}]")
        # Reset silence timer
        if self._silence_task:
            self._silence_task.cancel()
        self._silence_task = asyncio.create_task(self._silence_timeout())

    async def _silence_timeout(self) -> None:
        await asyncio.sleep(1.5)
        if self._on_end_of_turn:
            await self._on_end_of_turn("This is a dummy transcript for testing.")

    async def close(self) -> None:
        if self._silence_task:
            self._silence_task.cancel()
