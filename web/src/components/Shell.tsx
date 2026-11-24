import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { shortCrc } from '../lib/format';
import { VENUE } from '../lib/venue';
import type { EngineState } from '../lib/types';

export type PageKey =
  | 'terminal'
  | 'book'
  | 'performance'
  | 'replay'
  | 'reliability'
  | 'architecture';

export const NAV: { key: PageKey; label: string }[] = [
  { key: 'terminal', label: 'Terminal' },
  { key: 'book', label: 'Book' },
  { key: 'performance', label: 'Performance' },
  { key: 'replay', label: 'Replay' },
  { key: 'reliability', label: 'Reliability' },
  { key: 'architecture', label: 'Architecture' },
];

interface ShellProps {
  page: PageKey;
  onNavigate: (page: PageKey) => void;
  state: EngineState | null;
  error: string | null;
  children: ReactNode;
}

export function Shell({ page, onNavigate, state, error, children }: ShellProps) {
  const live = state !== null;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-void/95 backdrop-blur-sm">
        <div className="mx-auto flex h-10 w-full max-w-[1680px] items-stretch gap-3 px-3">
          <div className="flex shrink-0 items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 32 32" aria-hidden className="shrink-0">
              <rect width="32" height="32" fill="#0d131b" stroke="#1b222c" />
              <path d="M8 21h4v-7H8zm6 0h4V9h-4zm6 0h4v-11h-4z" fill="#9db4cc" />
            </svg>
            <span className="text-[13px] font-semibold tracking-tight text-chalk">UltraLOB</span>
            <span className="hidden text-[11px] text-mist sm:inline">{VENUE.instrument}</span>
            <span className="border border-line px-1 text-[8px] uppercase tracking-[0.16em] text-fog/80">
              sim
            </span>
          </div>

          <nav className="flex min-w-0 flex-1 items-stretch overflow-x-auto">
            {NAV.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate(item.key)}
                className={cx(
                  'relative shrink-0 px-2 text-[11px] transition-colors',
                  page === item.key ? 'text-chalk' : 'text-fog/70 hover:text-mist',
                )}
              >
                {item.label}
                {page === item.key && (
                  <span aria-hidden className="absolute inset-x-1.5 bottom-0 h-[2px] bg-mint" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-3 text-[10px] text-fog">
            {state && (
              <>
                <span className="num hidden md:inline">seq {state.seq.toLocaleString()}</span>
                <span className="num hidden lg:inline">
                  {state.activeOrders.toLocaleString()} rest
                </span>
                <span className="num hidden xl:inline">crc {shortCrc(state.crc64)}</span>
              </>
            )}
            <span className="flex items-center gap-1">
              <span
                aria-hidden
                className={cx('h-1.5 w-1.5', live ? 'bg-mint' : 'bg-amber')}
              />
              <span className="hidden sm:inline">{live ? 'live' : 'connecting'}</span>
            </span>
            <span className="border border-amber/40 px-1 text-[8px] uppercase tracking-[0.16em] text-amber">
              simulated
            </span>
          </div>
        </div>
        {error && (
          <div className="border-t border-ask/40 bg-ask/10 px-3 py-1 text-[11px] text-ask">
            engine error: {error}
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1680px] flex-1 px-3 py-2">{children}</main>

      <footer className="border-t border-line px-3 py-1.5">
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-2 text-[9px] text-fog/60">
          <span>C++20 engine · WASM in a Web Worker · deterministic synthetic feed</span>
          <span>Simulated market data. No real orders, no brokerage connectivity, no customer funds.</span>
        </div>
      </footer>
    </div>
  );
}
