import { useCallback, useEffect, useRef, useState } from 'react';

export type Status = 'idle' | 'listening' | 'processing' | 'speaking';

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isStreaming: boolean;
}

export interface UseVoiceAssistantReturn {
  status: Status;
  partialTranscript: string;
  conversation: ConversationMessage[];
  metrics: Record<string, number> | null;
  error: string | null;
  start: () => Promise<void>;
  stop: () => void;
  reset: () => Promise<void>;
  canStart: boolean;
  canStop: boolean;
  canReset: boolean;
}

const AUDIO_WORKLET_CODE = `
class AudioCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buf = [];
    this._CHUNK = 1280; // 80 ms @ 16 kHz
  }
  process(inputs) {
    const ch = inputs[0]?.[0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) this._buf.push(ch[i]);
    while (this._buf.length >= this._CHUNK) {
      const slice = this._buf.splice(0, this._CHUNK);
      const out = new Int16Array(this._CHUNK);
      for (let i = 0; i < this._CHUNK; i++)
        out[i] = Math.round(Math.max(-1, Math.min(1, slice[i])) * 32767);
      this.port.postMessage(out.buffer, [out.buffer]);
    }
    return true;
  }
}
registerProcessor('audio-capture', AudioCapture);
`;

function getWsUrl(): string {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${location.host}/ws`;
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 11);
}

export function useVoiceAssistant(): UseVoiceAssistantReturn {
  const [status, setStatus] = useState<Status>('idle');
  const [partialTranscript, setPartialTranscript] = useState('');
  const [conversation, setConversation] = useState<ConversationMessage[]>([]);
  const [metrics, setMetrics] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const micContextRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);

  const playContextRef = useRef<AudioContext | null>(null);
  const nextPlayAtRef = useRef<number>(0);
  const ttsSampleRateRef = useRef<number>(24000);
  const playbackSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const resetPlayback = useCallback(() => {
    playbackSourcesRef.current.forEach((src) => {
      try { src.stop(); } catch { /* already stopped */ }
    });
    playbackSourcesRef.current = [];
    nextPlayAtRef.current = 0;
  }, []);

  const resetPlaybackWhenDone = useCallback(() => {
    const delay = Math.max(0, nextPlayAtRef.current - (playContextRef.current?.currentTime ?? 0));
    setTimeout(() => {
      resetPlayback();
      setStatus('idle');
    }, delay * 1000 + 200);
  }, [resetPlayback]);

  const scheduleAudio = useCallback((pcmData: ArrayBuffer) => {
    const ctx = playContextRef.current;
    if (!ctx) return;

    const sampleRate = ttsSampleRateRef.current;
    const int16 = new Int16Array(pcmData);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768.0;
    }

    const buffer = ctx.createBuffer(1, float32.length, sampleRate);
    buffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextPlayAtRef.current);
    source.start(startAt);
    nextPlayAtRef.current = startAt + buffer.duration;

    playbackSourcesRef.current.push(source);
    source.onended = () => {
      playbackSourcesRef.current = playbackSourcesRef.current.filter((s) => s !== source);
    };
  }, []);

  const stopMic = useCallback(() => {
    workletNodeRef.current?.disconnect();
    workletNodeRef.current = null;
    micSourceRef.current?.disconnect();
    micSourceRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    micContextRef.current?.close().catch(() => {});
    micContextRef.current = null;
  }, []);

  const closeWs = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      wsRef.current.onmessage = null;
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    stopMic();
    closeWs();
    resetPlayback();
    setStatus('idle');
    setPartialTranscript('');
  }, [stopMic, closeWs, resetPlayback]);

  const start = useCallback(async () => {
    setError(null);
    setStatus('idle');

    // Ensure playback context exists
    if (!playContextRef.current || playContextRef.current.state === 'closed') {
      playContextRef.current = new AudioContext({ sampleRate: ttsSampleRateRef.current });
    }
    if (playContextRef.current.state === 'suspended') {
      await playContextRef.current.resume();
    }

    // Setup mic
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch (err) {
      setError('Microphone access denied. Please allow microphone and try again.');
      setStatus('idle');
      return;
    }
    micStreamRef.current = stream;

    const micCtx = new AudioContext({ sampleRate: 16000 });
    micContextRef.current = micCtx;

    const blob = new Blob([AUDIO_WORKLET_CODE], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);

    try {
      await micCtx.audioWorklet.addModule(blobUrl);
    } catch (err) {
      URL.revokeObjectURL(blobUrl);
      setError('AudioWorklet failed to load.');
      stopMic();
      return;
    }
    URL.revokeObjectURL(blobUrl);

    const source = micCtx.createMediaStreamSource(stream);
    micSourceRef.current = source;

    const worklet = new AudioWorkletNode(micCtx, 'audio-capture');
    workletNodeRef.current = worklet;
    source.connect(worklet);

    // Open WebSocket
    const ws = new WebSocket(getWsUrl());
    ws.binaryType = 'arraybuffer';
    wsRef.current = ws;

    worklet.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(e.data);
      }
    };

    ws.onopen = () => {
      setStatus('listening');
    };

    ws.onmessage = (e: MessageEvent) => {
      if (e.data instanceof ArrayBuffer) {
        // TTS audio chunk
        setStatus('speaking');
        scheduleAudio(e.data);
        return;
      }

      let msg: { type: string; text?: string; message?: string; tts_sample_rate?: number; metrics?: Record<string, number> };
      try {
        msg = JSON.parse(e.data as string);
      } catch {
        return;
      }

      switch (msg.type) {
        case 'session_ready': {
          if (msg.tts_sample_rate) {
            ttsSampleRateRef.current = msg.tts_sample_rate;
            // Recreate play context with correct sample rate if needed
            if (playContextRef.current && playContextRef.current.sampleRate !== msg.tts_sample_rate) {
              playContextRef.current.close().catch(() => {});
              playContextRef.current = new AudioContext({ sampleRate: msg.tts_sample_rate });
            }
          }
          setStatus('listening');
          break;
        }
        case 'stt_partial': {
          setPartialTranscript(msg.text ?? '');
          break;
        }
        case 'stt_final': {
          const finalText = msg.text ?? '';
          setPartialTranscript('');
          setStatus('processing');
          // Reset playback immediately for barge-in
          resetPlayback();
          // Add user message to conversation
          setConversation((prev) => {
            const filtered = prev.filter((m) => !(m.role === 'user' && m.isStreaming));
            return [...filtered, { id: generateId(), role: 'user', text: finalText, isStreaming: false }];
          });
          break;
        }
        case 'llm_token': {
          const token = msg.text ?? '';
          setStatus('processing');
          setConversation((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === 'assistant' && last.isStreaming) {
              return [...prev.slice(0, -1), { ...last, text: last.text + token }];
            }
            return [...prev, { id: generateId(), role: 'assistant', text: token, isStreaming: true }];
          });
          break;
        }
        case 'turn_complete': {
          setConversation((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === 'assistant' && last.isStreaming) {
              return [...prev.slice(0, -1), { ...last, isStreaming: false }];
            }
            return prev;
          });
          if (msg.metrics) {
            setMetrics(msg.metrics as Record<string, number>);
          }
          // Wait for scheduled audio to finish, then go back to listening
          const delay = Math.max(0, nextPlayAtRef.current - (playContextRef.current?.currentTime ?? 0));
          setTimeout(() => {
            setStatus('listening');
          }, delay * 1000 + 200);
          resetPlaybackWhenDone();
          break;
        }
        case 'error': {
          setError(msg.message ?? 'An unknown error occurred.');
          break;
        }
      }
    };

    ws.onerror = () => {
      setError('WebSocket connection error.');
      stop();
    };

    ws.onclose = () => {
      setStatus('idle');
    };
  }, [scheduleAudio, stopMic, stop, resetPlayback, resetPlaybackWhenDone]);

  const reset = useCallback(async () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'reset' }));
    }
    resetPlayback();
    setConversation([]);
    setPartialTranscript('');
    setMetrics(null);
    setError(null);
    setStatus('listening');
  }, [resetPlayback]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const isActive = status !== 'idle';

  return {
    status,
    partialTranscript,
    conversation,
    metrics,
    error,
    start,
    stop,
    reset,
    canStart: !isActive,
    canStop: isActive,
    canReset: isActive,
  };
}
