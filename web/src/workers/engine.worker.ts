// The engine runs here, off the UI thread. Every order, benchmark and replay
// below is executed by the C++ engine compiled to WebAssembly — this file only
// marshals messages and copies flat buffers into JS objects.
import createUltralobModule from '../wasm/ultralob.mjs';
import { UltralobEngine, type UltralobWasm } from '../wasm/engine';
import { FEED, OPENING_LIQUIDITY, OPEN_TICKS } from '../lib/venue';
import type { WorkerRequest, WorkerResponse } from './protocol';

let engine: UltralobEngine | null = null;
let ready: Promise<UltralobEngine> | null = null;
let feedTimer: ReturnType<typeof setInterval> | null = null;
let feedSpeed = 1;

// Standing liquidity around the touch. A uniform generator produces a very even
// ladder; real books have a depth profile, so the venue spec adds a few blocks
// of descending size at irregular distances.
function seedOpeningLiquidity(live: UltralobEngine): void {
  const book = live.snapshot();
  const reference = book.bestAsk > 0 ? book.bestAsk : OPEN_TICKS + 1;
  for (const order of OPENING_LIQUIDITY) {
    const price =
      order.side === 0 ? reference - 1 - order.offsetTicks : reference + order.offsetTicks;
    live.submitLimit(order.side, price, order.qty);
  }
}

// The market exists before the first click: prime the feed so the book and the
// tape are populated at first paint, then keep ticking.
function openMarket(live: UltralobEngine): void {
  live.feedReset(
    FEED.seed,
    FEED.workload,
    OPEN_TICKS,
    FEED.halfSpreadTicks,
    FEED.midWalkPct,
    FEED.targetRestingOrders,
  );
  live.feedTick(FEED.primeEvents);
  seedOpeningLiquidity(live);
}

function stopFeed(): void {
  if (feedTimer !== null) {
    clearInterval(feedTimer);
    feedTimer = null;
  }
}

function startFeed(live: UltralobEngine): void {
  stopFeed();
  if (feedSpeed === 0) return;
  feedTimer = setInterval(() => {
    // Only the event count is computed per frame; the engine itself decides
    // which events those are, deterministically, from the feed seed.
    const events = Math.max(1, Math.round(FEED.eventsPerTick * feedSpeed));
    live.feedTick(events);
    reply({ id: 0, type: 'tick', payload: live.snapshot() });
  }, FEED.tickMs);
}

function load(): Promise<UltralobEngine> {
  if (ready !== null) return ready;
  ready = createUltralobModule({
    locateFile: (path: string) => `${import.meta.env.BASE_URL}wasm/${path}`,
  }).then((module) => {
    engine = new UltralobEngine(module as unknown as UltralobWasm);
    openMarket(engine);
    startFeed(engine);
    return engine;
  });
  // Do not poison the worker after a transient load failure: clear the cached
  // promise so the next request retries instead of replaying the first error
  // for the lifetime of the tab.
  ready = ready.catch((error: unknown) => {
    ready = null;
    engine = null;
    throw new Error(
      `could not load the WASM engine: ${error instanceof Error ? error.message : String(error)}`,
    );
  });
  return ready;
}

function reply(message: WorkerResponse): void {
  (self as unknown as Worker).postMessage(message);
}

async function handle(request: WorkerRequest): Promise<void> {
  try {
    const live = await load();
    switch (request.type) {
      case 'snapshot':
        reply({ id: request.id, type: 'state', payload: live.snapshot() });
        return;
      case 'submitLimit':
        live.submitLimit(request.side, request.price, request.qty);
        reply({ id: request.id, type: 'state', payload: live.snapshot() });
        return;
      case 'submitMarket':
        live.submitMarket(request.side, request.qty);
        reply({ id: request.id, type: 'state', payload: live.snapshot() });
        return;
      case 'cancel':
        live.cancel(request.orderId);
        reply({ id: request.id, type: 'state', payload: live.snapshot() });
        return;
      case 'modify':
        live.modify(request.orderId, request.price, request.qty);
        reply({ id: request.id, type: 'state', payload: live.snapshot() });
        return;
      case 'hasOrder':
        reply({
          id: request.id,
          type: 'value',
          payload: {
            exists: live.hasOrder(request.orderId),
            remaining: live.orderRemaining(request.orderId),
          },
        });
        return;
      case 'feedControl':
        feedSpeed = Math.max(FEED.minSpeed, Math.min(FEED.maxSpeed, Math.round(request.speed)));
        startFeed(live);
        reply({ id: request.id, type: 'state', payload: live.snapshot() });
        return;
      case 'reset':
        live.reset();
        feedSpeed = 1;
        openMarket(live);
        startFeed(live);
        reply({ id: request.id, type: 'state', payload: live.snapshot() });
        return;
      case 'benchmark':
        // The run owns this worker while it executes: a 2M run is ~1.7 s of
        // synchronous engine work. Pause the feed timer so no tick frames pile
        // up behind it, and restart it once the measurements are copied out.
        stopFeed();
        try {
          reply({
            id: request.id,
            type: 'bench',
            payload: live.benchmark(request.events, request.seed, request.workload),
          });
        } finally {
          startFeed(live);
        }
        return;
      case 'replayBegin':
        live.replayBegin(request.events, request.seed, request.workload, request.gapPolicy);
        reply({ id: request.id, type: 'replay', payload: live.replayState() });
        return;
      case 'replayStep':
        live.replayStep(request.steps);
        reply({ id: request.id, type: 'replay', payload: live.replayState() });
        return;
      case 'replayState':
        reply({ id: request.id, type: 'replay', payload: live.replayState() });
        return;
      case 'replayVerify':
        reply({ id: request.id, type: 'verify', payload: live.replayVerify() });
        return;
      case 'chaosAll':
        reply({ id: request.id, type: 'chaos', payload: live.chaosAll() });
        return;
      case 'chaosOne':
        reply({ id: request.id, type: 'chaos', payload: [live.chaos(request.scenario)] });
        return;
    }
  } catch (error) {
    reply({
      id: request.id,
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  void handle(event.data);
});
