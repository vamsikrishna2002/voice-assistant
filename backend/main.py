import json
import logging
import os
import sys

# Ensure 'core' and 'services' are importable whether uvicorn is launched
# from the project root (uvicorn backend.main:app) or from inside backend/.
sys.path.insert(0, os.path.dirname(__file__))

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from core.events import EventLogger
from core.session import VoiceSession
from services.llm import OpenAILLM
from services.stt import DeepgramFluxSTT, LocalDummySTT
from services.tts import DeepgramAuraTTS, LocalDummyTTS

load_dotenv()
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title="Voice Assistant")

# Serve built React assets (JS/CSS bundles)
_frontend_dir = os.path.join(os.path.dirname(__file__), "..", "frontend")
if os.path.isdir(os.path.join(_frontend_dir, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(_frontend_dir, "assets")), name="assets")


@app.get("/")
async def index():
    path = os.path.join(os.path.dirname(__file__), "..", "frontend", "index.html")
    if os.path.exists(path):
        return HTMLResponse(open(path).read())
    return HTMLResponse("<h1>Frontend not found</h1>")


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()

    # Use real services when API keys are present; fall back to dummies.
    deepgram_key = os.getenv("DEEPGRAM_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")

    stt = DeepgramFluxSTT(deepgram_key) if deepgram_key else LocalDummySTT()
    llm = OpenAILLM(api_key=openai_key) if openai_key else None
    # Aura TTS reuses the Deepgram key — no extra cost.
    tts = DeepgramAuraTTS(deepgram_key) if deepgram_key else LocalDummyTTS()

    if llm is None:
        await ws.send_json({"type": "error", "message": "OPENAI_API_KEY not set"})
        await ws.close()
        return

    # Session ID from query param or generate one
    session_id = ws.query_params.get("session_id", os.urandom(4).hex())
    logger.info("Session %s connected (stt=%s tts=%s)", session_id, type(stt).__name__, type(tts).__name__)

    event_logger = EventLogger(session_id)
    session = VoiceSession(
        session_id=session_id,
        websocket=ws,
        stt=stt,
        llm=llm,
        tts=tts,
        event_logger=event_logger,
    )

    try:
        await session.start()

        while True:
            msg = await ws.receive()
            if msg["type"] == "websocket.disconnect":
                break
            if msg["type"] != "websocket.receive":
                continue

            if msg.get("bytes"):
                # Binary frame → PCM16 audio chunk
                await session.handle_audio(msg["bytes"])

            elif msg.get("text"):
                try:
                    payload = json.loads(msg["text"])
                except json.JSONDecodeError:
                    continue
                ctrl = payload.get("type", "")
                if ctrl == "force_end_turn":
                    # Manual turn-end (fallback when VAD misses silence)
                    await stt.close()
                elif ctrl == "reset":
                    await session.close()
                    event_logger = EventLogger(session_id)
                    session = VoiceSession(
                        session_id=session_id,
                        websocket=ws,
                        stt=DeepgramFluxSTT(deepgram_key) if deepgram_key else LocalDummySTT(),
                        llm=llm,
                        tts=DeepgramAuraTTS(deepgram_key) if deepgram_key else LocalDummyTTS(),
                        event_logger=event_logger,
                    )
                    await session.start()

    except WebSocketDisconnect:
        logger.info("Session %s disconnected", session_id)
    except Exception:
        logger.exception("Session %s fatal error", session_id)
    finally:
        await session.close()
        await event_logger.close()
