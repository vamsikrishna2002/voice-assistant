import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Bot } from 'lucide-react';
import type { ConversationMessage } from '../hooks/useVoiceAssistant';

interface ConversationPanelProps {
  partialTranscript: string;
  conversation: ConversationMessage[];
}

const ConversationPanel: React.FC<ConversationPanelProps> = ({ partialTranscript, conversation }) => {
  const userScrollRef = useRef<HTMLDivElement>(null);
  const aiScrollRef = useRef<HTMLDivElement>(null);

  const userMessages = conversation.filter((m) => m.role === 'user');
  const aiMessages = conversation.filter((m) => m.role === 'assistant');

  useEffect(() => {
    if (userScrollRef.current) {
      userScrollRef.current.scrollTop = userScrollRef.current.scrollHeight;
    }
  }, [userMessages, partialTranscript]);

  useEffect(() => {
    if (aiScrollRef.current) {
      aiScrollRef.current.scrollTop = aiScrollRef.current.scrollHeight;
    }
  }, [aiMessages]);

  return (
    <div className="w-full max-w-3xl grid grid-cols-1 sm:grid-cols-2 gap-4">
      {/* Your Speech Card */}
      <div
        className="rounded-2xl p-4 flex flex-col gap-2"
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div className="flex items-center gap-2 mb-1">
          <User size={14} className="text-slate-400" />
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Your Speech</span>
        </div>
        <div
          ref={userScrollRef}
          className="flex flex-col gap-2 overflow-y-auto max-h-40 pr-1 scrollbar-thin"
          style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.1) transparent' }}
        >
          <AnimatePresence initial={false}>
            {userMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-slate-200 bg-white/5 rounded-lg px-3 py-2"
              >
                {msg.text}
              </motion.div>
            ))}
          </AnimatePresence>
          {partialTranscript && (
            <motion.div
              key="partial"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-sm text-slate-400 italic bg-white/3 rounded-lg px-3 py-2 border border-dashed border-slate-600/40"
            >
              {partialTranscript}
              <span className="inline-block w-1 h-3 ml-0.5 bg-slate-400 animate-pulse align-middle" />
            </motion.div>
          )}
          {userMessages.length === 0 && !partialTranscript && (
            <p className="text-xs text-slate-600 italic">Your words will appear here…</p>
          )}
        </div>
      </div>

      {/* AI Response Card */}
      <div
        className="rounded-2xl p-4 flex flex-col gap-2"
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div className="flex items-center gap-2 mb-1">
          <Bot size={14} className="text-slate-400" />
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">AI Response</span>
        </div>
        <div
          ref={aiScrollRef}
          className="flex flex-col gap-2 overflow-y-auto max-h-40 pr-1"
          style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.1) transparent' }}
        >
          <AnimatePresence initial={false}>
            {aiMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`text-sm rounded-lg px-3 py-2 ${
                  msg.isStreaming
                    ? 'text-sky-200 bg-sky-900/20 border border-sky-500/20'
                    : 'text-slate-200 bg-white/5'
                }`}
              >
                {msg.text}
                {msg.isStreaming && (
                  <span className="inline-block w-1 h-3 ml-0.5 bg-sky-400 animate-pulse align-middle" />
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          {aiMessages.length === 0 && (
            <p className="text-xs text-slate-600 italic">AI replies will stream here…</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConversationPanel;
