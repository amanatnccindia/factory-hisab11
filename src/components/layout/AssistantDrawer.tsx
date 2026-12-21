import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Send, Sparkles, X } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import {
  answerFactoryQuestion,
  QUICK_PROMPTS,
  type AssistantReply,
} from '@/lib/assistantEngine';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reply?: AssistantReply;
  time: string;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export const AssistantDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state } = useERP();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hello! I'm your ${state.settings.brandName} Assistant. Ask me about orders, cloth codes, stock shortages, overdue tailor tasks, pending bills, or profit & wastage.`,
      time: nowTimeLabel(),
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  }, [messages, open]);

  if (!open) return null;

  const sendQuestion = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = answerFactoryQuestion(trimmed, state);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed, time: nowTimeLabel() },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: reply.text,
        reply,
        time: nowTimeLabel(),
      },
    ]);
    setInput('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-slate-ink/30 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="VastraLedger Assistant"
    >
      <div
        className="w-full md:w-[410px] h-[86dvh] md:h-full bg-surface border-t md:border-t-0 md:border-l border-border-warm rounded-t-2xl md:rounded-none shadow-sheet flex flex-col overflow-hidden"
        style={{
          paddingTop: 'var(--safe-top, 0px)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle on mobile */}
        <div className="flex justify-center pt-2 pb-1 md:hidden shrink-0">
          <div className="w-10 h-1 rounded-full bg-border-strong" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border-warm bg-canvas shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[9px] bg-navy text-white flex items-center justify-center shrink-0 shadow-sm">
              <Sparkles className="w-4 h-4 text-white" />
            </span>
            <div>
              <div className="text-sm font-bold text-navy leading-tight">
                {state.settings.brandName} Assistant
              </div>
              <div className="text-[11px] text-sage-text flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sage-text" />
                Live factory data • Instant answers
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Assistant"
            className="w-9 h-9 rounded-full hover:bg-linen flex items-center justify-center text-slate-muted"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Prompts */}
        <div className="px-4 py-2.5 border-b border-border-warm bg-white flex items-center gap-1.5 touch-scroll-x shrink-0">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendQuestion(prompt)}
              className="px-2.5 py-1.5 rounded-full border border-border-warm bg-canvas hover:bg-navy-soft hover:text-navy text-[11px] font-medium text-slate-muted whitespace-nowrap transition shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-canvas/60">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-[14px] px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                  m.role === 'user'
                    ? 'bg-navy text-white rounded-br-sm'
                    : 'bg-white border border-border-warm text-slate-ink rounded-bl-sm'
                }`}
              >
                <div className="font-medium">{m.text}</div>
                {m.reply?.bullets && m.reply.bullets.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[11px] text-slate-muted list-disc pl-4">
                    {m.reply.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
                {m.reply?.action && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(m.reply!.action!.to);
                    }}
                    className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-navy hover:text-brass-dark transition"
                  >
                    {m.reply.action.label}
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
              <span className="text-[10px] text-slate-subtle mt-1 px-1">{m.time}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="px-4 py-3 border-t border-border-warm bg-white flex items-center gap-2 shrink-0"
          style={{
            paddingBottom: 'max(12px, var(--safe-bottom, 0px))',
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about orders, cloth codes, tasks, profit…"
            className="atelier-input flex-1 min-h-[42px]"
          />
          <button
            type="submit"
            aria-label="Send question"
            className="min-w-[42px] min-h-[42px] rounded-[10px] bg-navy hover:bg-navy-hover text-white flex items-center justify-center transition shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
