import React from 'react';
import { cn } from '@/lib/format';

export const Card: React.FC<
  React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }
> = ({ className, padded = true, children, ...props }) => (
  <div
    className={cn(
      'atelier-card',
      padded && 'p-4 sm:p-5',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export type BadgeTone = 'sage' | 'ochre' | 'terracotta' | 'linen' | 'navy' | 'brass';

const BADGE_STYLES: Record<BadgeTone, string> = {
  sage: 'bg-sage-bg text-sage-text border-sage-border',
  ochre: 'bg-ochre-bg text-ochre-text border-ochre-border',
  terracotta: 'bg-terracotta-bg text-terracotta-text border-terracotta-border',
  linen: 'bg-linen text-slate-pill border-border-warm',
  navy: 'bg-navy-soft text-navy border-navy/15',
  brass: 'bg-brass-soft text-brass-dark border-brass/25',
};

export const Badge: React.FC<{
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'linen', children, className }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
      BADGE_STYLES[tone],
      className
    )}
  >
    {children}
  </span>
);

export function getProjectStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'Completed':
    case 'Dispatched':
      return 'sage';
    case 'Packing':
    case 'Finishing':
    case 'Stitching':
    case 'Cutting':
      return 'brass';
    case 'Confirmed':
      return 'navy';
    default:
      return 'linen';
  }
}

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'brass' | 'danger';
    size?: 'sm' | 'md';
  }
> = ({ variant = 'secondary', size = 'md', className, children, ...props }) => {
  const styles = {
    primary:
      'bg-navy text-white hover:bg-navy-hover border border-navy shadow-sm',
    secondary:
      'bg-white text-slate-ink border border-border-warm hover:bg-linen/60',
    ghost:
      'bg-transparent text-slate-muted hover:bg-linen hover:text-slate-ink border border-transparent',
    brass:
      'bg-brass-soft text-brass-dark border border-brass/30 hover:bg-brass/15',
    danger:
      'bg-terracotta-bg text-terracotta-text border border-terracotta-border hover:bg-terracotta-border/40',
  };
  const sizes = {
    sm: 'min-h-[36px] px-3 text-xs rounded-[9px]',
    md: 'min-h-[44px] px-4 text-sm rounded-[10px]',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-1.5 font-medium transition disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        styles[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
    <div className="min-w-0">
      <h1 className="font-serif text-[26px] sm:text-[30px] font-medium tracking-[-0.015em] text-navy leading-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm text-slate-muted mt-1 leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {actions && (
      <div className="flex items-center flex-wrap gap-2 shrink-0">{actions}</div>
    )}
  </div>
);

export const UnderlineTabs: React.FC<{
  tabs: Array<{ id: string; label: string; count?: number }>;
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}> = ({ tabs, activeId, onChange, className }) => (
  <div
    className={cn(
      'flex items-center gap-5 border-b border-border-warm touch-scroll-x no-print mb-5',
      className
    )}
  >
    {tabs.map((tab) => {
      const active = tab.id === activeId;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            'relative pb-2.5 pt-1 text-sm font-medium whitespace-nowrap transition shrink-0 min-h-[40px] flex items-center gap-1.5',
            active
              ? 'text-navy'
              : 'text-slate-muted hover:text-slate-ink'
          )}
        >
          <span>{tab.label}</span>
          {tab.count !== undefined && (
            <span
              className={cn(
                'text-[11px] px-1.5 py-0.5 rounded-full tabular-nums',
                active
                  ? 'bg-navy-soft text-navy'
                  : 'bg-linen text-slate-muted'
              )}
            >
              {tab.count}
            </span>
          )}
          {active && (
            <span className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-brass rounded-full" />
          )}
        </button>
      );
    })}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'default' | 'sage' | 'ochre' | 'terracotta' | 'navy';
  icon?: React.ReactNode;
}> = ({ label, value, sublabel, tone = 'default', icon }) => {
  const valueColors = {
    default: 'text-slate-ink',
    navy: 'text-navy',
    sage: 'text-sage-text',
    ochre: 'text-ochre-text',
    terracotta: 'text-terracotta-text',
  };
  return (
    <Card className="p-4 flex flex-col justify-between min-h-[104px]">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-muted leading-snug">
          {label}
        </span>
        {icon && <span className="text-brass shrink-0">{icon}</span>}
      </div>
      <div className="mt-2.5">
        <div
          className={cn(
            'font-serif text-[22px] sm:text-[25px] font-medium tracking-[-0.015em] tabular-nums leading-tight',
            valueColors[tone]
          )}
        >
          {value}
        </div>
        {sublabel && (
          <div className="text-[11px] text-slate-subtle mt-1 leading-snug">
            {sublabel}
          </div>
        )}
      </div>
    </Card>
  );
};

/**
 * iOS-style slide-up Bottom Sheet on mobile (<768px) and centered Atelier modal on desktop.
 */
export const SheetModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidthClass = 'md:max-w-xl' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-ink/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full bg-surface border border-border-warm shadow-sheet',
          'rounded-t-2xl md:rounded-[16px] max-h-[88dvh] md:max-h-[85vh] flex flex-col',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle for mobile iOS feel */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0">
          <div className="w-10 h-1 rounded-full bg-border-strong" />
        </div>
        <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-border-warm shrink-0">
          <div>
            <h2 className="font-serif text-lg font-medium text-navy">{title}</h2>
            {subtitle && <p className="text-xs text-slate-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] rounded-full hover:bg-linen flex items-center justify-center text-slate-muted text-lg"
          >
            ×
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 safe-sheet">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="atelier-card p-8 text-center">
    <h3 className="font-serif text-lg text-navy font-medium">{title}</h3>
    <p className="text-sm text-slate-muted mt-1 max-w-md mx-auto">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
