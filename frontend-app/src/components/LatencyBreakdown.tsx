import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock } from 'lucide-react';

interface LatencyBreakdownProps {
  metrics: Record<string, number> | null;
}

const METRIC_DEFS = [
  { key: 'stt_to_llm_ms',         label: 'STT → LLM',                  typical: '~1',        unit: 'ms' },
  { key: 'llm_ttft_ms',           label: 'LLM Time-to-First-Token',     typical: '300–600',   unit: 'ms' },
  { key: 'llm_total_ms',          label: 'LLM Total Generation',        typical: '1500–2500', unit: 'ms' },
  { key: 'tts_ttfb_ms',           label: 'TTS Time-to-First-Byte',      typical: '~2500',     unit: 'ms' },
  { key: 'end_to_first_audio_ms', label: 'End-of-Turn → First Audio',   typical: '2500–3000', unit: 'ms' },
  { key: 'total_turn_ms',         label: 'Total Turn Time',             typical: '3000–4000', unit: 'ms' },
];

const AnimatedNumber: React.FC<{ value: number }> = ({ value }) => {
  const v = Math.round(value);
  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={v}
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: 0.2 }}
      >
        {v.toLocaleString()}
      </motion.span>
    </AnimatePresence>
  );
};

const LatencyBreakdown: React.FC<LatencyBreakdownProps> = ({ metrics }) => {
  const hasReal = metrics !== null;

  return (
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
            style={{ background: 'rgba(74,222,128,0.1)', color: '#4ade80', border: '1px solid rgba(74,222,128,0.2)' }}
          >
            Performance
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Latency Breakdown</h2>
          <p className="text-slate-400 text-base">
            Every pipeline stage is timestamped. Start a conversation above to see real numbers from your session.
          </p>
        </motion.div>

        {/* Metrics card — max-w-2xl so it's nicely centered */}
        <motion.div
          className="rounded-2xl overflow-hidden mx-auto"
          style={{ maxWidth: '680px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
        >
          {/* Card header */}
          <div
            className="flex items-center justify-between px-6 py-4"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)' }}
          >
            <div className="flex items-center gap-2.5">
              <Clock size={14} className="text-sky-400" />
              <span className="text-sm font-semibold text-slate-300">
                {hasReal ? 'Last Turn — Live Metrics' : 'Typical Values'}
              </span>
            </div>
            <AnimatePresence>
              {hasReal && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  className="text-xs px-2.5 py-1 rounded-full font-semibold"
                  style={{ background: 'rgba(74,222,128,0.12)', color: '#4ade80', border: '1px solid rgba(74,222,128,0.28)' }}
                >
                  Live
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {/* Rows */}
          <div className="metric-divider">
            {METRIC_DEFS.map((def, i) => {
              const realVal = metrics?.[def.key];
              const hasVal = realVal != null;
              return (
                <motion.div
                  key={def.key}
                  className="flex items-center justify-between px-6 py-4"
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: i * 0.05, ease: 'easeOut' }}
                >
                  <span className="text-sm text-slate-400">{def.label}</span>
                  <span className="text-sm font-semibold tabular-nums" style={{ color: hasVal ? '#4ade80' : '#374151' }}>
                    {hasVal ? (
                      <><AnimatedNumber value={realVal} /> <span className="text-xs font-normal text-slate-500">{def.unit}</span></>
                    ) : (
                      <span className="font-normal text-slate-600">{def.typical} <span className="text-xs">{def.unit}</span></span>
                    )}
                  </span>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Token / chars mini-cards */}
        <AnimatePresence>
          {metrics && (
            <motion.div
              className="mt-4 grid grid-cols-2 gap-4 mx-auto"
              style={{ maxWidth: '680px' }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              {(['tokens_generated', 'chars_to_tts'] as const).map((key) => {
                const val = metrics[key];
                if (val == null) return null;
                return (
                  <div
                    key={key}
                    className="rounded-xl px-5 py-4 flex flex-col gap-1"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                  >
                    <span className="text-xs text-slate-500 uppercase tracking-wide">
                      {key === 'tokens_generated' ? 'Tokens Generated' : 'Chars to TTS'}
                    </span>
                    <span className="text-2xl font-bold text-slate-200">{Math.round(val)}</span>
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};

export default LatencyBreakdown;
