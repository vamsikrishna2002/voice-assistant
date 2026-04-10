import React from 'react';
import { motion } from 'framer-motion';
import type { Status } from '../hooks/useVoiceAssistant';

interface StatusPillProps {
  status: Status;
  error: string | null;
}

const STATUS_CONFIG: Record<Status, { label: string; dotColor: string; bgColor: string; textColor: string }> = {
  idle: {
    label: 'Idle — Ready to start',
    dotColor: 'bg-slate-400',
    bgColor: 'bg-slate-800/60',
    textColor: 'text-slate-300',
  },
  listening: {
    label: 'Listening…',
    dotColor: 'bg-green-400',
    bgColor: 'bg-green-900/30',
    textColor: 'text-green-300',
  },
  processing: {
    label: 'Processing…',
    dotColor: 'bg-orange-400',
    bgColor: 'bg-orange-900/30',
    textColor: 'text-orange-300',
  },
  speaking: {
    label: 'Speaking…',
    dotColor: 'bg-blue-400',
    bgColor: 'bg-blue-900/30',
    textColor: 'text-blue-300',
  },
};

const StatusPill: React.FC<StatusPillProps> = ({ status, error }) => {
  const cfg = STATUS_CONFIG[status];

  return (
    <motion.div
      key={error ? 'error' : status}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium ${cfg.bgColor} ${cfg.textColor} border-white/10`}
    >
      {error ? (
        <>
          <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
          <span className="text-red-300 truncate max-w-xs">{error}</span>
        </>
      ) : (
        <>
          <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.dotColor} ${status !== 'idle' ? 'animate-pulse' : ''}`} />
          <span>{cfg.label}</span>
        </>
      )}
    </motion.div>
  );
};

export default StatusPill;
