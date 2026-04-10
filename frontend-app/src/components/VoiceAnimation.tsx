import React from 'react';
import { motion } from 'framer-motion';
import type { Status } from '../hooks/useVoiceAssistant';

interface VoiceAnimationProps {
  status: Status;
}

const VoiceAnimation: React.FC<VoiceAnimationProps> = ({ status }) => {
  return (
    <div className="relative flex items-center justify-center w-36 h-36">
      {/* Idle: dim static circle */}
      {status === 'idle' && (
        <div className="w-20 h-20 rounded-full bg-slate-700/50 border border-slate-600/40 flex items-center justify-center">
          <div className="w-8 h-8 rounded-full bg-slate-600/60" />
        </div>
      )}

      {/* Listening: pulsing green rings + equalizer bars */}
      {status === 'listening' && (
        <>
          {/* Pulse rings */}
          {[1, 2, 3].map((i) => (
            <span
              key={i}
              className="absolute rounded-full border border-green-400/60 animate-pulse-ring"
              style={{
                width: `${i * 30 + 40}px`,
                height: `${i * 30 + 40}px`,
                animationDelay: `${(i - 1) * 0.5}s`,
              }}
            />
          ))}
          {/* Center circle */}
          <div className="relative z-10 w-20 h-20 rounded-full bg-green-900/40 border-2 border-green-400/60 flex items-center justify-center gap-1">
            {/* Equalizer bars */}
            <div className="w-1.5 bg-green-400 rounded-full bar1" style={{ height: '4px' }} />
            <div className="w-1.5 bg-green-400 rounded-full bar2" style={{ height: '4px' }} />
            <div className="w-1.5 bg-green-400 rounded-full bar3" style={{ height: '4px' }} />
            <div className="w-1.5 bg-green-400 rounded-full bar4" style={{ height: '4px' }} />
            <div className="w-1.5 bg-green-400 rounded-full bar5" style={{ height: '4px' }} />
          </div>
        </>
      )}

      {/* Processing: orange spinning ring */}
      {status === 'processing' && (
        <>
          <motion.div
            className="absolute w-24 h-24 rounded-full border-4 border-transparent border-t-orange-400 border-r-orange-400/50"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <motion.div
            className="absolute w-16 h-16 rounded-full border-2 border-transparent border-b-orange-300 border-l-orange-300/50"
            animate={{ rotate: -360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          />
          <div className="w-10 h-10 rounded-full bg-orange-900/50 border border-orange-400/40 flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-orange-400" />
          </div>
        </>
      )}

      {/* Speaking: blue circular pulse waves */}
      {status === 'speaking' && (
        <>
          {[1, 2, 3].map((i) => (
            <motion.span
              key={i}
              className="absolute rounded-full border border-blue-400/50"
              style={{
                width: `${i * 25 + 45}px`,
                height: `${i * 25 + 45}px`,
              }}
              animate={{ scale: [1, 1.4, 1], opacity: [0.7, 0, 0.7] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                delay: (i - 1) * 0.4,
                ease: 'easeInOut',
              }}
            />
          ))}
          <div className="relative z-10 w-20 h-20 rounded-full bg-blue-900/40 border-2 border-blue-400/60 flex items-center justify-center">
            <motion.div
              className="w-5 h-5 rounded-full bg-blue-400"
              animate={{ scale: [0.8, 1.2, 0.8] }}
              transition={{ duration: 0.8, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default VoiceAnimation;
