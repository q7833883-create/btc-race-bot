import { runBars } from './vendor/makefun-bars.ts';

let fast = 0;
let slow = 0;
let previous = 0;
let lastBuySignal = 0;
let pendingBuySignal = 0;
let stopping = false;
const slowHistory: number[] = [];

await runBars({
  onBatch(state, batch) {
    // A rejected add must leave the next discount measured from the last fill.
    if (batch.fills.some(fill => fill.side === 'buy' && fill.status === 'filled')) {
      lastBuySignal = pendingBuySignal;
    }
    const bar = batch.bars[0];
    if (!bar) return [];
    const { symbol } = bar;
    const close = Number(bar.c);
    const falling = close < previous;
    previous = close;
    fast = fast ? fast + (close - fast) * 2 / 9 : close;
    slow = slow ? slow + (close - slow) * 2 / 73 : close;
    slowHistory.push(slow);
    if (slowHistory.length > 13) slowHistory.shift();
    if (state.warmingUp) return [];

    const held = state.positions.get(symbol);
    if (!held) stopping = false;
    const fraction = state.equity * 11n / 100n;
    const depthCap = BigInt(bar.c_depth[0]) / 4000n;
    const clip = fraction < depthCap ? fraction : depthCap;
    const minimum = BigInt(state.hello.fees.min_notional_quote_units);
    if (held) {
      const marked = state.value(symbol, held.qty);
      stopping ||= marked * 10000n <= held.cost * 9740n;
      const recovered = close >= fast && marked * 10000n >= held.cost * 10017n;
      if (stopping || recovered) {
        const partial = !stopping && clip >= minimum && marked * 10n >= clip * 22n;
        const qty = partial ? (held.qty * clip + marked - 1n) / marked : held.qty;
        const impact = Number(state.impactBps(symbol, state.value(symbol, qty)) ?? 0n);
        return [{ side: 'sell', symbol, qty, max_slippage_bps: Math.min(10000, impact + (stopping ? 180 : 35)) }];
      }
    }

    const orderly = close >= slow * 0.988 && slow >= slowHistory[0] * 0.9975;
    const deeper = !held || close < lastBuySignal * 0.9995;
    if (falling && close < fast * 0.9999 && deeper && orderly && clip >= minimum && clip <= state.cash) {
      pendingBuySignal = close;
      const buyImpact = state.impactBps(symbol, clip);
      if (buyImpact === null) return [];
      const buyTolerance = 30 + state.hello.fees.slippage_bps + Number(buyImpact);
      return [{ side: 'buy', symbol, notional_quote_units: clip, max_slippage_bps: Math.min(10000, buyTolerance) }];
    }
    return [];
  },
});
