import React from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, RotateCcw } from 'lucide-react';
import StatusPill from './StatusPill';
import VoiceAnimation from './VoiceAnimation';
import ConversationPanel from './ConversationPanel';
import type { UseVoiceAssistantReturn } from '../hooks/useVoiceAssistant';

interface HeroProps {
  assistant: UseVoiceAssistantReturn;
}

const Hero: React.FC<HeroProps> = ({ assistant }) => {
  const { status, error, partialTranscript, conversation, canStart, canStop, canReset, start, stop, reset } = assistant;

  return (
    <section
      id="hero"
      className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden px-6 py-16"
      style={{ background: '#080810' }}
    >
      {/* Animated gradient blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-20 animate-blob"
          style={{ background: 'radial-gradient(circle, #1e3a8a, transparent 70%)' }}
        />
        <div
          className="absolute top-1/2 -right-24 w-80 h-80 rounded-full opacity-15 animate-blob animation-delay-2000"
          style={{ background: 'radial-gradient(circle, #0e7490, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full opacity-15 animate-blob animation-delay-4000"
          style={{ background: 'radial-gradient(circle, #4c1d95, transparent 70%)' }}
        />
        <div
          className="absolute top-1/4 left-1/2 w-64 h-64 rounded-full opacity-10 animate-blob"
          style={{ background: 'radial-gradient(circle, #164e63, transparent 70%)', animationDelay: '1s' }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center gap-8 w-full max-w-4xl mx-auto text-center">

        {/* Title */}
        <motion.div
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="flex flex-col items-center gap-4"
        >
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-bold text-white leading-tight tracking-tight">
            Real-Time Streaming
            <br />
            <span
              className="bg-clip-text text-transparent"
              style={{ backgroundImage: 'linear-gradient(135deg, #38bdf8, #22d3ee, #818cf8)' }}
            >
              Voice Assistant
            </span>
          </h1>
          <p className="text-base sm:text-xl text-slate-400 max-w-lg leading-relaxed">
            A browser-based AI assistant that listens, reasons, and speaks back in real time.
          </p>
        </motion.div>

        {/* Status Pill */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          <StatusPill status={status} error={error} />
        </motion.div>

        {/* Controls — redesigned buttons */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, ease: 'easeOut' }}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          {/* Start */}
          <button
            onClick={start}
            disabled={!canStart}
            className="btn-start group"
          >
            <span className="btn-icon">
              <Mic size={17} />
            </span>
            <span>Start</span>
          </button>

          {/* Stop Mic */}
          <button
            onClick={stop}
            disabled={!canStop}
            className="btn-stop group"
          >
            <span className="btn-icon">
              <MicOff size={17} />
            </span>
            <span>Stop Mic</span>
          </button>

          {/* Reset */}
          <button
            onClick={reset}
            disabled={!canReset}
            className="btn-reset group"
          >
            <span className="btn-icon">
              <RotateCcw size={16} />
            </span>
            <span>Reset</span>
          </button>

        </motion.div>

        {/* Voice Animation */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.55, type: 'spring', stiffness: 180 }}
        >
          <VoiceAnimation status={status} />
        </motion.div>

        {/* Conversation Panel */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.65, ease: 'easeOut' }}
          className="w-full"
        >
          <ConversationPanel partialTranscript={partialTranscript} conversation={conversation} />
        </motion.div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4 }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
      >
        <span className="text-xs text-slate-600 tracking-widest uppercase">Scroll to explore</span>
        <motion.div
          className="w-px h-8"
          style={{ background: 'linear-gradient(to bottom, rgba(148,163,184,0.4), transparent)' }}
          animate={{ scaleY: [1, 0.4, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.div>
    </section>
  );
};

export default Hero;
