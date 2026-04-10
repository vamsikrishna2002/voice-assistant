# Real-Time Streaming Voice Assistant

A browser-based voice assistant with a real-time streaming pipeline: microphone audio → speech-to-text → LLM → text-to-speech → speaker. Every stage streams concurrently so the assistant starts speaking before the LLM has even finished generating its reply.

---

## Architecture

```
Browser Mic (PCM16, 16 kHz)
        │  WebSocket binary frames (80 ms chunks)
        ▼
FastAPI Backend (WebSocket /ws)
        │
        ├─► Deepgram nova-2 STT  ──► partial transcripts ──► browser (live text)
        │         │ speech_final after 3 s silence
        │         ▼
        ├─► OpenAI gpt-4o-mini (streaming)  ──► tokens ──► browser (live text)
        │         │ tokens fed concurrently
        │         ▼
        └─► Deepgram Aura TTS (PCM16, 24 kHz) ──► binary audio frames ──► browser
                                                        │
                                              AudioContext plays each
                                              chunk as it arrives
```

---

## Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.11, FastAPI, uvicorn, asyncio |
| STT | Deepgram nova-2-general (`/v1/listen`, WebSocket) |
| LLM | OpenAI `gpt-4o-mini` (streaming) |
| TTS | Deepgram Aura `aura-asteria-en` (`/v1/speak`, WebSocket, PCM16 24 kHz) |
| Transport | WebSocket (binary audio frames both directions) |
| Frontend | Vanilla HTML/JS, AudioWorklet (capture), AudioContext (playback) |

**Only 2 API keys needed** — Deepgram handles both STT and TTS, OpenAI handles the LLM.

---

## Project Structure

```
voice-assistant/
├── backend/
│   ├── main.py                  # FastAPI app, WebSocket endpoint
│   ├── requirements.txt
│   ├── core/
│   │   ├── events.py            # EventType enum + EventLogger (JSONL logs)
│   │   ├── metrics.py           # TurnMetrics dataclass, latency computation
│   │   └── session.py           # VoiceSession — full pipeline state machine
│   ├── services/
│   │   ├── stt.py               # DeepgramFluxSTT + LocalDummySTT
│   │   ├── llm.py               # OpenAILLM (gpt-4o-mini, streaming)
│   │   └── tts.py               # DeepgramAuraTTS + LocalDummyTTS
│   └── tests/
│       └── test_events.py
├── frontend/
│   └── index.html               # Single-page UI (no build step)
├── logs/                        # Per-session JSONL event logs
├── samples/                     # Audio samples for replay testing
├── dashboards/                  # Latency dashboard charts (future)
├── .env.example
├── setup.sh
└── run.sh
```

---

## Setup

### 1. Clone and run setup

```bash
git clone <repo>
cd voice-assistant
chmod +x setup.sh run.sh
./setup.sh
```

This creates a `venv`, installs all dependencies, and copies `.env.example` → `.env`.

### 2. Add API keys to `.env`

```env
DEEPGRAM_API_KEY=your_deepgram_key_here
OPENAI_API_KEY=your_openai_key_here
```

Get keys from:
- Deepgram: https://console.deepgram.com — free $200 credit on signup
- OpenAI: https://platform.openai.com/api-keys — `gpt-4o-mini` costs ~$0.15 / 1M tokens

### 3. Run

```bash
./run.sh
```

Opens on **http://localhost:8001**

> Port 8001 is used (not 8000) to avoid conflicts with other local services.

---

## Usage

1. Open **http://localhost:8001** in Chrome or Safari
2. Click **Start** — browser asks for microphone permission, click Allow
3. **Speak** — your words appear live on screen as you talk
4. **Pause for 3 seconds** — silence triggers end-of-turn automatically
5. The assistant **replies in text and voice** simultaneously
6. Click **Stop Mic** to end the session, **Reset** to clear and start fresh

### Button states

| State | Start | Stop Mic | Reset |
|---|---|---|---|
| Page load | ✅ | — | — |
| After Start | — | ✅ | ✅ |
| After Stop Mic | ✅ | — | — |
| After Reset | — | ✅ | ✅ |

---

## How the Pipeline Works

### 1. Audio Capture (Browser → Backend)
- `AudioWorklet` captures mic at 16 kHz, converts float32 → PCM16
- Sends 80 ms chunks (1280 samples = 2560 bytes) as binary WebSocket frames
- No deprecated `ScriptProcessor` — uses modern `AudioWorkletProcessor`

### 2. Speech-to-Text (Deepgram nova-2)
- Backend forwards binary audio chunks to Deepgram via WebSocket
- Deepgram streams back partial transcripts — shown live in the UI
- End-of-turn fires on `speech_final=True` after **3 seconds of silence**
  - `endpointing=3000` — VAD waits 3 s before marking speech finished
  - `utterance_end_ms=3500` — fallback safety net
  - This gives users time to think mid-sentence without the system interrupting

**Why `speech_final` not `UtteranceEnd`:**
`speech_final=True` fires immediately when Deepgram's VAD detects the 3 s silence threshold. `UtteranceEnd` fires *after* that, adding an additional delay. Using `speech_final` avoids the double-wait.

### 3. LLM (OpenAI gpt-4o-mini)
- Full conversation history maintained per session (multi-turn)
- System prompt instructs the model to respond conversationally without markdown
- Tokens streamed back — each token shown in UI and fed to TTS concurrently

### 4. Text-to-Speech (Deepgram Aura)
- LLM tokens sent to Deepgram Aura WebSocket as they arrive
- Text buffered and flushed at sentence boundaries (`.`, `!`, `?`) for natural speech
- Audio comes back as raw PCM16 binary frames at 24 kHz
- Each frame forwarded to browser immediately over WebSocket

### 5. Audio Playback (Browser)
- Each binary frame decoded as PCM16 and scheduled on `AudioContext`
- Chunks scheduled back-to-back with `bufferSource.start(nextPlayAt)` — gapless playback
- Playback starts on the **first audio chunk**, not after the full response
- `AudioContext` only closed after all scheduled chunks finish playing (not on `turn_complete`)

### 6. Barge-In
- If the user speaks while the assistant is still talking, the current turn is cancelled
- Outstanding LLM/TTS tasks cancelled via `asyncio.CancelledError`
- Previous audio context reset immediately on new `stt_final`

---

## Latency Metrics

Every turn records and displays:

| Metric | What it measures |
|---|---|
| STT → LLM | Time from end-of-turn to LLM request sent |
| LLM time-to-first-token | Time from LLM request to first token received |
| LLM total generation | Time for full LLM response |
| TTS time-to-first-byte | Time from first text sent to first audio chunk received |
| End-of-turn → first audio | Total latency from silence to audio starts playing |
| Total turn time | Full round-trip including playback start |
| Tokens generated | Number of LLM tokens in the response |
| Characters to TTS | Characters sent to Deepgram Aura |

Typical values observed:
- STT → LLM: ~0.5 ms
- LLM TTFT: ~300–600 ms
- LLM total: ~1500–2500 ms
- TTS TTFB: ~2500 ms (includes LLM generation time)
- End-of-turn → first audio: ~2500–3000 ms
- Total turn: ~3000–4000 ms

All events logged to `logs/session_<id>.jsonl` for offline analysis.

---

## Event System

Every pipeline event is logged with a timestamp and session ID:

```
audio_chunk_received    — binary audio frame arrived from browser
stt_partial             — Deepgram interim transcript update
stt_end_of_turn         — speech_final fired, transcript sent to LLM
llm_request_started     — LLM call initiated
llm_first_token         — first token received from OpenAI
llm_stream_chunk        — each subsequent token
tts_request_started     — first text sent to Deepgram Aura
tts_first_audio_byte    — first audio frame received from TTS
audio_playback_started  — first chunk scheduled in AudioContext
barge_in_detected       — user spoke while assistant was speaking
timeout                 — a stage exceeded its timeout
fallback_used           — error recovery triggered
turn_complete           — full turn finished, metrics computed
error                   — unhandled exception in pipeline
```

Log format (JSONL):
```json
{"type": "llm_first_token", "session_id": "abc123", "timestamp_ms": 1711234567890.1, "data": {}}
```

---

## Bugs Fixed During Development

| Bug | Root Cause | Fix |
|---|---|---|
| Stop Mic did not re-enable Start | `ws.onclose` never fired because WS stayed open | Stop Mic now explicitly closes the WebSocket |
| No STT output despite audio flowing | `SpeechStarted` event has `"channel": [0,1]` (a list). Code tried `.get()` on it → crash, killed reader task silently | Dispatch now checks `event_type == "Results"` first and validates `channel` is a dict |
| Only first 1–2 words of TTS played | `turn_complete` arrived 400 ms after first audio; code called `resetPlayback()` immediately, closing `AudioContext` with chunks still scheduled | `resetPlayback()` now waits for `nextPlayAt` to pass before closing context |
| TTS cut off on disconnect | `ws.onclose` called `resetPlayback()` immediately | Added `resetPlaybackWhenDone()` which delays close until scheduled audio finishes |
| Turn fired after 1 second pause | `endpointing=300` and `utterance_end_ms=1000` too aggressive | Changed to `endpointing=3000` / `utterance_end_ms=3500` |
| Double-wait on silence (6 s total) | `UtteranceEnd` fires after `speech_final`, stacking delays | Now fires on `speech_final=True` directly; `UtteranceEnd` kept as fallback only |
| Deepgram TTS HTTP 400 | Used `mp3` encoding which Deepgram Aura rejects on this endpoint | Changed to `linear16` at 24 kHz |
| `flux-general-en` model rejected | Flux on `/v2/listen` does not support `interim_results`, `utterance_end_ms`, etc. | Switched to `nova-2-general` on `/v1/listen` |
| OpenAI not in original requirements | Original LLM used Anthropic; switched to OpenAI | Replaced `anthropic` with `openai>=1.30.0` in requirements |
| Port 8000 conflict | Another service (`src.api:app`) already bound to 8000 | Changed to port 8001 |

---

## Configuration Reference

### `.env`
```env
DEEPGRAM_API_KEY=...    # Used for both STT and TTS
OPENAI_API_KEY=...      # Used for LLM
```

### Key tunable parameters

| File | Parameter | Current Value | Effect |
|---|---|---|---|
| `services/stt.py` | `endpointing` | `3000` ms | How long silence before turn fires |
| `services/stt.py` | `utterance_end_ms` | `3500` ms | Fallback silence timer |
| `services/stt.py` | `model` | `nova-2-general` | Deepgram STT model |
| `services/tts.py` | `model` | `aura-asteria-en` | Deepgram TTS voice |
| `services/tts.py` | `sample_rate` | `24000` | TTS audio sample rate |
| `services/llm.py` | `model` | `gpt-4o-mini` | OpenAI model |
| `services/llm.py` | `max_tokens` | `512` | Max tokens per response |

---

## Dependencies

```
fastapi==0.115.0
uvicorn[standard]==0.30.0
websockets==12.0
python-dotenv==1.0.1
openai>=1.30.0
deepgram-sdk==3.7.7
httpx==0.27.2
aiofiles==24.1.0
```

---

## What's Next (Phase 2+)

- [ ] Latency waterfall dashboard (visualize per-turn breakdown)
- [ ] Replay mode — feed recorded audio back through the pipeline for regression testing
- [ ] `EagerEndOfTurn` experiment — speculative LLM calls to cut latency by ~300 ms
- [ ] Timeout + fallback per stage (STT disconnect, LLM stall, TTS failure)
- [ ] Test corpus — silence, barge-in, background noise, very short utterances
