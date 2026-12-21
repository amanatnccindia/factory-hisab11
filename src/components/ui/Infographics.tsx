import React from 'react';
import { cn, formatINRCompact } from '@/lib/format';

export interface FlowSegment {
  label: string;
  value: number;
  color: string;
  bgClass?: string;
}

/**
 * Super easy-to-read horizontal proportional bar: "Where Every ₹100 of Sales Goes"
 */
export const MoneyFlowInfographic: React.FC<{
  title: string;
  subtitle?: string;
  total: number;
  segments: FlowSegment[];
}> = ({ title, subtitle, total, segments }) => {
  const safeTotal = Math.max(1, total);

  return (
    <div className="atelier-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-navy">{title}</h2>
          {subtitle && <p className="text-xs text-slate-muted mt-0.5">{subtitle}</p>}
        </div>
        <div className="text-xs text-slate-muted">
          Total Sales: <strong className="text-navy tabular-nums">{formatINRCompact(total)}</strong>
        </div>
      </div>

      {/* Stacked Bar */}
      <div className="h-7 w-full rounded-full overflow-hidden flex bg-linen border border-border-warm">
        {segments.map((seg) => {
          const pct = Math.max(0, (seg.value / safeTotal) * 100);
          if (pct <= 0.5) return null;
          return (
            <div
              key={seg.label}
              title={`${seg.label}: ₹${Math.round(seg.value).toLocaleString('en-IN')} (${pct.toFixed(1)}%)`}
              style={{ width: `${pct}%`, backgroundColor: seg.color }}
              className="h-full transition-all flex items-center justify-center text-[10px] font-bold text-white whitespace-nowrap overflow-hidden"
            >
              {pct >= 11 ? `${Math.round(pct)}%` : ''}
            </div>
          );
        })}
      </div>

      {/* Plain-English Legend Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {segments.map((seg) => {
          const per100 = (Math.max(0, seg.value) / safeTotal) * 100;
          return (
            <div
              key={seg.label}
              className="rounded-[10px] border border-border-warm bg-canvas px-3 py-2 flex items-start gap-2"
            >
              <span
                className="w-3 h-3 rounded-full mt-0.5 shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-muted truncate">{seg.label}</div>
                <div className="text-sm font-bold text-navy tabular-nums">
                  ₹{per100.toFixed(0)} <span className="text-[10px] font-normal text-slate-subtle">of ₹100</span>
                </div>
                <div className="text-[10px] text-slate-subtle tabular-nums">
                  {formatINRCompact(seg.value)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface PipelineStepStat {
  label: string;
  done: number;
  active: number;
  overdue: number;
}

/**
 * 9-stage factory floor visual flow infographic
 */
export const PipelineInfographic: React.FC<{
  title: string;
  subtitle?: string;
  steps: PipelineStepStat[];
  onStepClick?: (label: string) => void;
}> = ({ title, subtitle, steps, onStepClick }) => (
  <div className="atelier-card p-5 space-y-4">
    <div>
      <h2 className="text-base font-bold text-navy">{title}</h2>
      {subtitle && <p className="text-xs text-slate-muted mt-0.5">{subtitle}</p>}
    </div>

    <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
      {steps.map((step, idx) => {
        const hasOverdue = step.overdue > 0;
        const allDone = step.done > 0 && step.active === 0 && step.overdue === 0;
        return (
          <button
            key={step.label}
            type="button"
            onClick={() => onStepClick?.(step.label)}
            className={cn(
              'rounded-[12px] border p-2.5 text-left transition hover:shadow-sm flex flex-col justify-between min-h-[92px]',
              hasOverdue
                ? 'bg-terracotta-bg/60 border-terracotta-border'
                : allDone
                ? 'bg-sage-bg/60 border-sage-border'
                : step.active > 0
                ? 'bg-ochre-bg/50 border-ochre-border'
                : 'bg-canvas border-border-warm'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="w-5 h-5 rounded-full bg-navy text-white text-[10px] font-bold flex items-center justify-center">
                {idx + 1}
              </span>
              {hasOverdue && (
                <span className="w-2.5 h-2.5 rounded-full bg-terracotta-text" title="Overdue tasks" />
              )}
              {!hasOverdue && allDone && (
                <span className="w-2.5 h-2.5 rounded-full bg-sage-text" title="All done" />
              )}
            </div>
            <div className="mt-2">
              <div className="text-[11px] font-bold text-navy leading-tight">{step.label}</div>
              <div className="text-[10px] text-slate-muted mt-1 tabular-nums">
                {hasOverdue
                  ? `${step.overdue} overdue`
                  : step.active > 0
                  ? `${step.active} active`
                  : `${step.done} done`}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  </div>
);

/**
 * Clean Circular Progress Gauge (easy to scan in 1 second)
 */
export const GaugeCard: React.FC<{
  label: string;
  percent: number;
  sublabel: string;
  color?: string;
}> = ({ label, percent, sublabel, color = '#1E3246' }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="atelier-card p-4 flex items-center gap-3.5">
      <div className="relative w-16 h-16 shrink-0">
        <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="#EDE9E2"
            strokeWidth="7"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-navy tabular-nums">
          {Math.round(clamped)}%
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-xs font-bold text-navy">{label}</div>
        <div className="text-[11px] text-slate-muted mt-0.5 leading-snug">{sublabel}</div>
      </div>
    </div>
  );
};
