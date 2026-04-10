import React from 'react';
import { motion } from 'framer-motion';
import { Mic, FileText, Brain, Volume2, Speaker } from 'lucide-react';
import type { Status } from '../hooks/useVoiceAssistant';

interface PipelineProps { status: Status; }

const stages = [
  { icon: Mic,      label: 'Mic',     description: 'AudioWorklet\n16 kHz PCM16\n80 ms chunks',            activeOn: ['listening','processing','speaking'] as Status[], color: '#4ade80' },
  { icon: FileText, label: 'STT',     description: 'Deepgram nova-2\nPartial transcripts\nvia WebSocket', activeOn: ['listening'] as Status[],                          color: '#34d399' },
  { icon: Brain,    label: 'LLM',     description: 'OpenAI gpt-4o-mini\nToken streaming\nconcurrent TTS', activeOn: ['processing'] as Status[],                         color: '#818cf8' },
  { icon: Volume2,  label: 'TTS',     description: 'Deepgram Aura\nPCM16 as tokens\narrive',              activeOn: ['speaking'] as Status[],                           color: '#38bdf8' },
  { icon: Speaker,  label: 'Speaker', description: 'AudioContext\nGapless chunk\nscheduling',             activeOn: ['speaking'] as Status[],                           color: '#60a5fa' },
];

const Pipeline: React.FC<PipelineProps> = ({ status }) => (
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
          style={{ background: 'rgba(74,222,128,0.1)', color: '#4ade80', border: '1px solid rgba(74,222,128,0.2)' }}
        >
          How It Works
        </span>
        <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
          How the Real-Time Pipeline Works
        </h2>
        <p className="text-slate-400 text-base">
          Five concurrent stages — each one starts streaming before the previous finishes.
        </p>
      </motion.div>

      {/* Pipeline row */}
      <div className="flex items-start justify-center gap-0 w-full overflow-x-auto pb-4">
        {stages.map((stage, i) => {
          const Icon = stage.icon;
          const isActive = stage.activeOn.includes(status);
          return (
            <React.Fragment key={stage.label}>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, delay: i * 0.1, ease: 'easeOut' }}
                className="flex flex-col items-center gap-3 text-center"
                style={{ minWidth: '110px', maxWidth: '130px' }}
              >
                <motion.div
                  animate={
                    isActive
                      ? { boxShadow: `0 0 0 3px ${stage.color}22, 0 0 28px ${stage.color}35`, borderColor: stage.color }
                      : { boxShadow: '0 0 0 0px transparent', borderColor: 'rgba(255,255,255,0.08)' }
                  }
                  transition={{ duration: 0.4 }}
                  className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{
                    background: isActive ? `${stage.color}12` : 'rgba(255,255,255,0.04)',
                    border: `1.5px solid ${isActive ? stage.color : 'rgba(255,255,255,0.08)'}`,
                  }}
                >
                  <Icon size={22} style={{ color: isActive ? stage.color : '#475569', transition: 'color 0.3s' }} />
                </motion.div>
                <span className="text-sm font-semibold" style={{ color: isActive ? stage.color : '#64748b', transition: 'color 0.3s' }}>
                  {stage.label}
                </span>
                <p
                  className="whitespace-pre-line text-slate-600 hidden sm:block"
                  style={{ fontSize: '11px', lineHeight: '1.55' }}
                >
                  {stage.description}
                </p>
              </motion.div>

              {i < stages.length - 1 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 + 0.25 }}
                  className="flex items-center self-start mt-7 px-1 shrink-0"
                >
                  <svg width="36" height="16" viewBox="0 0 36 16" fill="none">
                    <line x1="0" y1="8" x2="28" y2="8"
                      stroke={status !== 'idle' ? '#38bdf8' : '#1e293b'}
                      strokeWidth="1.5"
                      style={{ transition: 'stroke 0.4s' }}
                    />
                    <path d="M26 4l4 4-4 4"
                      stroke={status !== 'idle' ? '#38bdf8' : '#1e293b'}
                      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                      style={{ transition: 'stroke 0.4s' }}
                    />
                  </svg>
                </motion.div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      <motion.p
        className="text-center mt-10 text-xs text-slate-600"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        {status === 'idle'       && 'Start a conversation — nodes glow as each stage activates'}
        {status === 'listening'  && 'Mic and STT are active — listening for your speech'}
        {status === 'processing' && 'LLM is streaming a reply'}
        {status === 'speaking'   && 'TTS and Speaker are streaming audio to your browser'}
      </motion.p>
    </div>
  </section>
);

export default Pipeline;
