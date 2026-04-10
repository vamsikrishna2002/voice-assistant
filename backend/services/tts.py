from __future__ import annotations
import asyncio
import json
import logging
import os
from typing import AsyncGenerator

import websockets

logger = logging.getLogger(__name__)

# Deepgram Aura streaming TTS — same API key as STT, no extra cost.
# linear16 at 24 kHz — raw signed PCM16, no container overhead, lowest latency.
_DG_TTS_URL = (
    "wss://api.deepgram.com/v1/speak"
    "?model=aura-asteria-en"
    "&encoding=linear16"
    "&sample_rate=24000"
)
# Tell the frontend what format to expect so it can play it correctly.
TTS_SAMPLE_RATE = 24000


class DeepgramAuraTTS:
    """Streaming TTS via Deepgram Aura WebSocket.

    Opens one WebSocket per turn. Sends text chunks as the LLM produces them,
    flushes at sentence boundaries, then closes. Audio frames arrive as binary
    WebSocket messages and are yielded immediately — playback starts early.

    Usage::
        tts = DeepgramAuraTTS()
        async for audio_bytes in tts.stream_turn(text_async_gen):
            await ws.send_bytes(audio_bytes)
    """

    def __init__(self, api_key: str | None = None) -> None:
        self.api_key = api_key or os.getenv("DEEPGRAM_API_KEY")

    async def stream_turn(
        self, text_gen: AsyncGenerator[str, None]
    ) -> AsyncGenerator[bytes, None]:
        if not self.api_key:
            raise RuntimeError("DEEPGRAM_API_KEY is required for TTS")

        async with websockets.connect(
            _DG_TTS_URL,
            extra_headers={"Authorization": f"Token {self.api_key}"},
            ping_interval=None,
        ) as ws:
            audio_done = asyncio.Event()
            send_done = asyncio.Event()
            audio_queue: asyncio.Queue[bytes | None] = asyncio.Queue()

            # --- Sender: feed LLM tokens into Deepgram ---
            async def _send() -> None:
                buffer = ""
                async for token in text_gen:
                    buffer += token
                    # Flush at sentence boundaries or when buffer is large
                    if (
                        any(buffer.rstrip().endswith(p) for p in (".", "!", "?"))
                        and len(buffer) > 10
                        or len(buffer) > 150
                    ):
                        await ws.send(json.dumps({"type": "Speak", "text": buffer}))
                        await ws.send(json.dumps({"type": "Flush"}))
                        buffer = ""
                # Send any remaining text, then close the stream
                if buffer.strip():
                    await ws.send(json.dumps({"type": "Speak", "text": buffer}))
                    await ws.send(json.dumps({"type": "Flush"}))
                await ws.send(json.dumps({"type": "Close"}))
                send_done.set()

            # --- Receiver: collect all audio frames until WS closes ---
            async def _recv() -> None:
                async for frame in ws:
                    if isinstance(frame, bytes):
                        audio_queue.put_nowait(frame)
                    # Ignore all JSON control messages — keep reading until
                    # Deepgram closes the connection after the final audio frame.
                audio_queue.put_nowait(None)  # sentinel: no more audio

            send_task = asyncio.create_task(_send())
            recv_task = asyncio.create_task(_recv())

            try:
                while True:
                    frame = await audio_queue.get()
                    if frame is None:
                        break
                    yield frame
            finally:
                for t in (send_task, recv_task):
                    if not t.done():
                        t.cancel()


class LocalDummyTTS:
    """No-API stand-in that yields a silent MP3 frame for local testing."""

    async def stream_turn(
        self, text_gen: AsyncGenerator[str, None]
    ) -> AsyncGenerator[bytes, None]:
        full = []
        async for token in text_gen:
            full.append(token)
        logger.info("[DummyTTS] would speak: %s", "".join(full)[:80])
        await asyncio.sleep(0.1)
        # Minimal silent MP3 frame so the frontend doesn't error
        yield b"\xff\xfb\x90\x00" + b"\x00" * 412
