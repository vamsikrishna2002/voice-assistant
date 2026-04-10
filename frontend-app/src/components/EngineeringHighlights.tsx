import React from 'react';
import { motion } from 'framer-motion';

const highlights = [
  'WebSocket Streaming',
  'AudioWorklet Capture',
  'AudioContext Playback',
  'Barge-In Handling',
  'Sentence-Based TTS Flushing',
  'Per-Session Event Logging',
  'Concurrent LLM + TTS Pipeline',
  'speech_final VAD Endpointing',
  'Gapless PCM16 Scheduling',
  'asyncio Task Cancellation',
];

const EngineeringHighlights: React.FC = () => (
  <section className="py-24" style={{ background: '#080810' }}>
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
          Under the Hood
        </span>
        <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Engineering Highlights</h2>
        <p className="text-slate-400 text-base">
          The techniques that make real-time streaming feel instant.
        </p>
      </motion.div>

      <div className="flex flex-wrap justify-center gap-3">
        {highlights.map((item, i) => (
          <motion.div
            key={item}
            initial={{ opacity: 0, scale: 0.88, y: 8 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.35, delay: i * 0.05, ease: 'easeOut' }}
            whileHover={{ scale: 1.05, transition: { duration: 0.15 } }}
            className="px-4 py-2 rounded-full text-sm font-medium cursor-default select-none"
            style={{
              background: 'rgba(56,189,248,0.07)',
              border: '1px solid rgba(56,189,248,0.18)',
              color: '#7dd3fc',
            }}
          >
            {item}
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);

export default EngineeringHighlights;
