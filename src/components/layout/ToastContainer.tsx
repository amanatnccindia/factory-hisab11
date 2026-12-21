import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { useERP } from '@/store/useERPStore';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useERP();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed left-4 right-4 sm:left-auto sm:right-5 sm:w-[360px] z-[60] flex flex-col gap-2 pointer-events-none no-print"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 68px)' }}
    >
      {toasts.map((t) => {
        const icon =
          t.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-sage-text shrink-0 mt-0.5" />
          ) : t.tone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-ochre-text shrink-0 mt-0.5" />
          ) : t.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-terracotta-text shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-navy shrink-0 mt-0.5" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-[12px] border border-border-warm bg-white px-3.5 py-3 shadow-card-hover"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-ink">{t.title}</div>
              {t.description && (
                <div className="text-[11px] text-slate-muted mt-0.5 leading-snug">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-subtle hover:text-slate-ink p-0.5"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
