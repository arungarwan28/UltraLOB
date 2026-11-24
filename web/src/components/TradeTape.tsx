import { cx } from '../lib/cx';
import { formatPrice, formatQty } from '../lib/format';
import type { TradeRow } from '../lib/types';

export function TradeTape({ tape, rows = 25 }: { tape: TradeRow[]; rows?: number }) {
  if (tape.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-3 text-[11px] text-fog/50">
        no prints yet
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-[auto_1fr_auto_auto] gap-2 border-b border-line-soft px-2 pb-1 text-[9px] uppercase tracking-[0.12em] text-fog/60">
        <span>seq</span>
        <span>price</span>
        <span className="text-right">size</span>
        <span className="text-right">aggr</span>
      </div>
      <div className="min-h-0 overflow-y-auto">
        {tape.slice(0, rows).map((trade, index) => (
          <div
            key={trade.id}
            className={cx(
              'grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 border-b border-line-soft/40 px-2 py-[2px] text-[11px] last:border-0',
              // The row is keyed by trade id, so this runs exactly when a new
              // print arrives at the top of the tape.
              index === 0 && 'animate-[ul-flash_450ms_ease-out]',
            )}
          >
            <span className="num text-[9px] text-fog/50">#{trade.seq}</span>
            <span className="num text-mist">{formatPrice(trade.price)}</span>
            <span className="num text-right text-chalk">{formatQty(trade.qty)}</span>
            <span
              className={cx(
                'num text-right text-[9px] uppercase tracking-wider',
                trade.takerSide === 0 ? 'text-bid' : 'text-ask',
              )}
            >
              {trade.takerSide === 0 ? 'buy' : 'sell'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
