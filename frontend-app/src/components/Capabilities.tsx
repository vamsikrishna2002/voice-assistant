import React from 'react';
import { motion } from 'framer-motion';
import { Mic, Activity, Zap, Radio, SkipForward, BarChart2 } from 'lucide-react';

const caps = [
  { icon: Mic,         title: 'Real-Time Voice Conversation',  body: 'Full-duplex pipeline — speak and hear replies in one continuous session.' },
  { icon: Activity,    title: 'Live Transcription',             body: 'Interim transcripts appear word-by-word as Deepgram processes your audio.' },
  { icon: Zap,         title: 'Streamed AI Replies',            body: 'LLM tokens stream to the screen the moment OpenAI generates them.' },
  { icon: Radio,       title: 'Streamed Voice Playback',        body: 'TTS audio plays before the response is done — first chunk starts audio.' },
  { icon: SkipForward, title: 'Barge-In / Interruption',        body: 'Speaking while the AI talks cancels the current turn and starts fresh.' },
  { icon: BarChart2,   title: 'End-to-End Latency Tracking',    body: 'Every stage is timestamped — STT→LLM, TTFT, TTS TTFB, total turn time.' },
];

const Capabilities: React.FC = () => (
  <section className="py-28" style={{ background: '#0a0a15' }}>
    <div className="section-container">
      <motion.div
        className="section-header"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        <span
          className="text-xs font-bold uppercase tracking-widest mb-4 px-3 py-1 rounded-full"
          style={{ background: 'rgba(129,140,248,0.1)', color: '#818cf8', border: '1px solid rgba(129,140,248,0.2)' }}
        >
          Features
        </span>
        <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Capabilities</h2>
        <p className="text-slate-400 text-base">
          Every feature is wired into the live pipeline — not a mock, not a demo mode.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {caps.map((cap, i) => {
          const Icon = cap.icon;
          return (
            <motion.div
              key={cap.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: i * 0.07, ease: 'easeOut' }}
              whileHover={{ y: -3, transition: { duration: 0.15 } }}
              className="rounded-2xl p-5 flex gap-4 cursor-default"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.065)',
              }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.2)' }}
              >
                <Icon size={17} className="text-sky-400" />
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold text-white leading-snug">{cap.title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{cap.body}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  </section>
);

export default Capabilities;
