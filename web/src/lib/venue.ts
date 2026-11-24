// The simulated venue, defined once.
//
// Everything the console displays or sends to the engine derives from this
// file: prices are integer ticks, one tick is one cent, and the opening price is
// a plausible quote rather than a round 100.00.
//
// This is SIMULATED data. The symbol is fictional, no real feed is read and no
// order leaves the browser.

export const VENUE = {
  name: 'ULOB Exchange',
  instrument: 'ULOB/USD',
  symbol: 'ULOB',
  quoteCurrency: 'USD',
  simulated: true,
} as const;

// One tick = one cent, so there are 100 ticks in a quote-currency unit.
export const TICK_USD = 0.01;
export const TICK = Math.round(1 / TICK_USD); // ticks per USD: 100
export const LOT_SIZE = 1;

// Opening quote of the simulated session, in ticks: 187.42 USD.
export const OPEN_TICKS = 18_742;

// Console feed pacing. `midWalkPct` is the share of events allowed to move the
// mid: the generator's native default (drift on every event) is correct for a
// benchmark but would move a 187 USD instrument by dollars per second here.
export const FEED = {
  seed: 7,
  workload: 0 as const,
  halfSpreadTicks: 30,
  midWalkPct: 2,
  primeEvents: 2_500,
  eventsPerTick: 60,
  tickMs: 100,
  // Resting orders the feed maintains. Without a target the console book grows
  // without bound, because the generator only cancels away from the touch.
  targetRestingOrders: 2_000,
  minSpeed: 0,
  maxSpeed: 4,
} as const;

// Exchange clock: a 60x session that rolls over, so time can be read at a
// glance without waiting a real trading day.
export const SESSION = {
  openMinute: 9 * 60 + 30,
  closeMinute: 16 * 60,
  speed: 60,
  prefix: 'ULOB',
} as const;

// Participant roster. Display only: the engine's identifiers are anonymous,
// so trades are never attributed to a named participant.
export const PARTICIPANTS = [
  { id: 'MM01', role: 'market maker' },
  { id: 'HFT2', role: 'latency desk' },
  { id: 'PROP7', role: 'proprietary' },
  { id: 'RET9', role: 'retail flow' },
  { id: 'YOU', role: 'self' },
] as const;

// Seeded opening liquidity: depth that a purely uniform generator never shows.
// Sizes are in lots and are applied on top of the generated book, which is what
// makes the ladder asymmetric at first paint.
export const OPENING_LIQUIDITY = [
  { side: 0 as const, offsetTicks: 4, qty: 6_000 },
  { side: 1 as const, offsetTicks: 5, qty: 4_800 },
  { side: 0 as const, offsetTicks: 11, qty: 2_600 },
  { side: 1 as const, offsetTicks: 14, qty: 1_900 },
  { side: 0 as const, offsetTicks: 23, qty: 900 },
  { side: 1 as const, offsetTicks: 27, qty: 450 },
] as const;
