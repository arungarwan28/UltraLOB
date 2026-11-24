import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

interface PanelProps {
  title?: string;
  hint?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

// A pane, not a card: 1px rules, a 22px title bar, no radius and no shadow.
export function Panel({ title, hint, actions, children, className, bodyClassName }: PanelProps) {
  return (
    <section className={cx('flex min-h-0 flex-col border border-line bg-panel/40', className)}>
      {(title || actions) && (
        <header className="flex h-[22px] shrink-0 items-center justify-between gap-3 border-b border-line bg-[#0a0f16] px-2">
          <div className="flex min-w-0 flex-1 items-baseline gap-2">
            <h2 className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-mist">
              {title}
            </h2>
            {hint && <span className="truncate text-[10px] text-fog/50">{hint}</span>}
          </div>
          {actions}
        </header>
      )}
      <div className={cx('min-h-0 flex-1 p-2.5', bodyClassName)}>{children}</div>
    </section>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'mint' | 'amber' | 'ask' | 'bid' | 'violet';
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: 'border-line bg-panel-2 text-fog',
    mint: 'border-mint/40 bg-mint/10 text-mint',
    amber: 'border-amber/40 bg-amber/10 text-amber',
    ask: 'border-ask/40 bg-ask/10 text-ask',
    bid: 'border-bid/40 bg-bid/10 text-bid',
    violet: 'border-violet/40 bg-violet/10 text-violet',
  };
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 border px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

// A metric strip cell: one rule above, label in sentence case, tabular value.
export function StatTile({
  label,
  value,
  sub,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'default' | 'mint' | 'ask' | 'bid' | 'amber';
}) {
  const tones: Record<string, string> = {
    default: 'text-chalk',
    mint: 'text-mint',
    ask: 'text-ask',
    bid: 'text-bid',
    amber: 'text-amber',
  };
  return (
    <div className="min-w-0 border-t border-line-soft pt-1.5">
      <div className="truncate text-[10px] leading-tight text-fog/70">{label}</div>
      <div className={cx('num mt-0.5 truncate text-[15px] leading-tight', tones[tone])}>{value}</div>
      {sub && <div className="mt-0.5 truncate text-[9px] text-fog/50">{sub}</div>}
    </div>
  );
}
