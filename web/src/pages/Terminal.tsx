import { useEffect, useRef, useState } from 'react';
import { cx } from '../lib/cx';
import { Panel, StatTile } from '../components/Panel';
import { OrderBookLadder } from '../components/OrderBookLadder';
import { OrderTicket } from '../components/OrderTicket';
import { TradeTape } from '../components/TradeTape';
import { formatPrice, formatQty } from '../lib/format';
import type { EngineClient } from '../hooks/useEngine';
import type { Side } from '../lib/types';

interface SessionOrder {
  id: number;
  side: Side;
  price: number;
  qty: number;
  remaining: number;
}

const PANES = [
  { key: 'ladder', label: 'Ladder' },
  { key: 'ticket', label: 'Ticket' },
  { key: 'tape', label: 'Tape' },
] as const;

type PaneKey = (typeof PANES)[number]['key'];

export function TerminalPage({ engine }: { engine: EngineClient }) {
  const state = engine.state;
  const [sessionOrders, setSessionOrders] = useState<SessionOrder[]>([]);
  const [feedSpeed, setFeedSpeed] = useState(1);
  const [pane, setPane] = useState<PaneKey>('ladder');
  const lastPollRef = useRef(0);
  const [quoted, setQuoted] = useState<{ ticks: number; nonce: number } | null>(null);

  const paneClass = (key: PaneKey) =>
    cx('min-w-0 flex-col gap-2', pane === key ? 'flex' : 'hidden', 'xl:flex');

  const submitLimit = async (side: Side, price: number, qty: number) => {
    const next = await engine.submitLimit(side, price, qty);
    // Track the order only when the engine actually rested it, and use the
    // engine's remaining quantity: a limit order that crossed before resting
    // is already partially filled.
    const info = await engine.request<{ exists: boolean; remaining: number }>({
      type: 'hasOrder',
      orderId: next.lastOrderId,
    });
    if (next.lastOrderId > 0 && info.exists) {
      setSessionOrders((previous) => [
        {
          id: next.lastOrderId,
          side,
          price,
          qty,
          remaining: info.remaining,
        },
        ...previous.filter((order) => order.id !== next.lastOrderId),
      ]);
    } else if (next.lastOrderId > 0) {
      // Fully executed immediately (crossed the book): nothing to track.
      setSessionOrders((previous) => previous.filter((order) => order.id !== next.lastOrderId));
    }
  };

  const submitMarket = async (side: Side, qty: number) => {
    await engine.submitMarket(side, qty);
  };

  const cancelOrder = async (orderId: number) => {
    await engine.cancel(orderId);
    await engine.refresh();
  };

  // Track resting orders submitted from this session and drop the ones the
  // engine filled or cancelled.
  useEffect(() => {
    if (!state || sessionOrders.length === 0) return;
    // The feed pushes a frame every 100 ms; polling each tracked order at that
    // rate would flood the worker for no visible benefit.
    const now = Date.now();
    if (now - lastPollRef.current < 250) return;
    lastPollRef.current = now;
    let cancelled = false;
    void (async () => {
      const refreshed = await Promise.all(
        sessionOrders.map(async (order) => {
          try {
            const info = await engine.request<{ exists: boolean; remaining: number }>({
              type: 'hasOrder',
              orderId: order.id,
            });
            return info.exists ? { ...order, remaining: info.remaining } : null;
          } catch {
            return order;
          }
        }),
      );
      if (!cancelled) {
        setSessionOrders(refreshed.filter((order): order is SessionOrder => order !== null));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.seq]);

  // Esc cancels the most recent working order from this session.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const newest = sessionOrders[0];
      if (!newest) return;
      event.preventDefault();
      void cancelOrder(newest.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionOrders]);

  const mid = state && state.bestBid > 0 && state.bestAsk > 0 ? (state.bestBid + state.bestAsk) / 2 : 0;

  return (
    <div className="flex flex-col gap-2">
      {/* Below xl the three panes become one at a time, chosen here. */}
      <div className="sticky top-10 z-20 -mx-3 border-b border-line bg-void/95 px-3 py-1.5 backdrop-blur-sm xl:hidden">
        <div className="grid grid-cols-3 gap-px bg-line">
          {PANES.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setPane(option.key)}
              className={cx(
                'h-7 text-[10px] uppercase tracking-[0.14em] transition-colors',
                pane === option.key ? 'bg-panel-2 text-chalk' : 'bg-void text-fog/70',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 xl:grid-cols-[300px_minmax(0,1fr)_360px]">
        <div className={paneClass('ticket')}>
          <Panel
            title="Order entry"
            hint="event processor"
            actions={
              <button
                type="button"
                onClick={() => {
                  void engine.reset();
                  setSessionOrders([]);
                  setFeedSpeed(1);
                }}
                className="border border-line px-1.5 text-[9px] uppercase tracking-[0.1em] text-fog transition-colors hover:border-ask/40 hover:text-ask"
              >
                reset
              </button>
            }
          >
            <OrderTicket
              bestBid={state?.bestBid ?? 0}
              bestAsk={state?.bestAsk ?? 0}
              lastStatus={state?.lastStatus ?? 0}
              lastReject={state?.lastReject ?? 0}
              disabled={state === null}
              quotedPrice={quoted}
              onSubmitLimit={submitLimit}
              onSubmitMarket={submitMarket}
            />
          </Panel>

          <Panel
            title="Engine"
            hint="C++ state"
            actions={
              <div className="flex items-center gap-px">
                {([0, 1, 4] as const).map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => {
                      setFeedSpeed(speed);
                      void engine.feedControl(speed);
                    }}
                    className={cx(
                      'h-[15px] px-1 text-[9px] uppercase tracking-[0.08em] transition-colors',
                      feedSpeed === speed
                        ? 'bg-mint/15 text-mint'
                        : 'text-fog hover:bg-panel-2 hover:text-mist',
                    )}
                  >
                    {speed === 0 ? 'pause' : `${speed}x`}
                  </button>
                ))}
              </div>
            }
          >
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              <StatTile label="best bid" value={formatPrice(state?.bestBid ?? 0)} tone="bid" />
              <StatTile label="best ask" value={formatPrice(state?.bestAsk ?? 0)} tone="ask" />
              <StatTile label="spread" value={state && state.spread > 0 ? formatPrice(state.spread) : '—'} />
              <StatTile label="mid" value={mid > 0 ? formatPrice(mid) : '—'} />
              <StatTile label="resting" value={formatQty(state?.activeOrders ?? 0)} />
              <StatTile label="executions" value={formatQty(state?.trades ?? 0)} />
              <StatTile
                label="events"
                value={formatQty(state?.seq ?? 0)}
                sub={`${state?.processed ?? 0} applied`}
              />
              <StatTile
                label="rejected"
                value={formatQty(state?.rejected ?? 0)}
                tone={(state?.rejected ?? 0) > 0 ? 'amber' : 'default'}
              />
            </div>
          </Panel>

          <Panel title="Working orders" hint={`${sessionOrders.length} tracked`}>
            {sessionOrders.length === 0 ? (
              <div className="py-2 text-[10px] text-fog/50">
                no working orders — rest a limit to track one · Esc cancels
              </div>
            ) : (
              <div className="flex flex-col">
                <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 border-b border-line-soft pb-0.5 text-[9px] uppercase tracking-[0.1em] text-fog/60">
                  <span>side</span>
                  <span className="text-right">px</span>
                  <span className="text-right">rem</span>
                  <span />
                </div>
                {sessionOrders.map((order) => (
                  <div
                    key={order.id}
                    className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2 border-b border-line-soft/40 py-0.5 text-[11px] last:border-0"
                  >
                    <span className={cx('text-[9px] uppercase', order.side === 0 ? 'text-bid' : 'text-ask')}>
                      {order.side === 0 ? 'buy' : 'sell'}
                    </span>
                    <span className="num text-mist">{formatPrice(order.price)}</span>
                    <span className="num text-right text-fog">{formatQty(order.remaining)}</span>
                    <button
                      type="button"
                      onClick={() => void cancelOrder(order.id)}
                      className="text-[9px] uppercase text-fog/70 transition-colors hover:text-ask"
                    >
                      cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className={paneClass('ladder')}>
          <Panel
            title="Order book"
            hint="price-time priority"
            className="flex-1"
            bodyClassName="overflow-hidden p-0"
            actions={
              <span className="num text-[9px] text-fog/60">
                {state ? `${state.bids.length}/${state.asks.length} lvls` : ''}
              </span>
            }
          >
            {state === null ? (
              <div className="flex h-full items-center justify-center text-[11px] text-fog/60">
                starting WASM engine…
              </div>
            ) : (
              <OrderBookLadder
                bids={state.bids}
                asks={state.asks}
                bestBid={state.bestBid}
                bestAsk={state.bestAsk}
                spread={state.spread}
                maxRows={18}
                lastTradePrice={state.tape[0]?.price ?? null}
                highlightPrice={quoted?.ticks ?? null}
                onPriceSelect={(ticks) => setQuoted({ ticks, nonce: Date.now() })}
              />
            )}
          </Panel>
        </div>

        <div className={paneClass('tape')}>
          <Panel title="Trade tape" hint="newest first" bodyClassName="p-0" className="flex-1">
            <TradeTape tape={state?.tape ?? []} rows={25} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
