import React from 'react';
import { motion } from 'framer-motion';
import { Mic, Brain, Volume2 } from 'lucide-react';

const cards = [
  {
    icon: Mic,
    color: '#4ade80',
    title: 'Speech Recognition',
    sub: 'Deepgram nova-2',
    body: 'Streams live transcripts as you speak, with voice activity detection that waits 3 seconds before triggering — so you can think mid-sentence.',
  },
  {
    icon: Brain,
    color: '#818cf8',
    title: 'Language Understanding',
    sub: 'OpenAI gpt-4o-mini',
    body: 'Generates a contextual reply and streams each token the moment it is ready — full conversation history maintained per session.',
  },
  {
    icon: Volume2,
    color: '#38bdf8',
    title: 'Voice Synthesis',
    sub: 'Deepgram Aura TTS',
    body: 'Converts the LLM reply to natural speech in real time. Playback begins before the response is even finished generating.',
  },
];

const WhatIsThis: React.FC = () => (
  <section className="py-28" style={{ background: '#080810' }}>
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
          style={{ background: 'rgba(56,189,248,0.1)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.2)' }}
        >
          Architecture
        </span>
        <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
          A Pipeline of Real-Time AI Models
        </h2>
        <p className="text-slate-400 text-base">
          Three specialized AI services wired together over WebSocket streams — each stage starts before the previous one finishes.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {cards.map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.5, delay: i * 0.12, ease: 'easeOut' }}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
              className="rounded-2xl p-6 flex flex-col gap-4 cursor-default"
              style={{
                background: 'rgba(255,255,255,0.035)',
                border: '1px solid rgba(255,255,255,0.07)',
              }}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ background: `${card.color}15`, border: `1px solid ${card.color}35` }}
              >
                <Icon size={22} style={{ color: card.color }} />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: card.color, opacity: 0.85 }}>
                  {card.sub}
                </p>
                <h3 className="text-base font-semibold text-white">{card.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed mt-1">{card.body}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  </section>
);

export default WhatIsThis;
