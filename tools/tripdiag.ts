// Trip diagnostics: for each closed trip, compare actual PnL% against the price path
// after entry (max favourable / adverse excursion within 150 and 400 slots).

import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/tripdiag.ts <kit-dir>');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);
const params = {
  ...DEFAULT_PARAMS,
  window: 20, minNetSol: 1.0, minBuys: 4, minBuyers: 4, minPriceUp: 0.05, maxPriceUp: 1.0,
  minAge: 300, maxAge: 1500, minRqSol: 5, maxRqSol: 20,
  tp1: 0.05, stopLoss: 0.03, trail: 0.08, trailArm: 0.04,
  fadeWindow: 10, fadeNetSol: 0.02, maxHold: 100, ticketSol: 0.05,
};
const r = simulate(ds, makeHello(seed), createStrategy(params));

// Per-mint price series.
const series = new Map<string, { slot: number; price: number }[]>();
for (const e of ds.events) {
  if (e.event !== 'TradeEvent') continue;
  let s = series.get(e.mint);
  if (!s) {
    s = [];
    series.set(e.mint, s);
  }
  s.push({ slot: e.slot, price: Number(e.virtual_quote_reserves) / Number(e.virtual_token_reserves) });
}

let n = 0;
let mfePos = 0;
let maeNeg = 0;
let sumPnl = 0;
let sumMfe = 0;
let sumMae = 0;
let sumFwd150 = 0;
let cntFwd150 = 0;
const buckets: Record<string, number> = {};
for (const t of r.trips) {
  const s = series.get(t.mint);
  if (!s) continue;
  // entry price: first trade at/after open slot
  let entryIdx = -1;
  for (let i = 0; i < s.length; i++) {
    if (s[i]!.slot >= t.open) {
      entryIdx = i;
      break;
    }
  }
  if (entryIdx < 0) continue;
  const entry = s[entryIdx]!.price;
  let mfe = -Infinity;
  let mae = Infinity;
  let fwd150 = NaN;
  for (let j = entryIdx; j < s.length; j++) {
    const p = s[j]!;
    if (p.slot > t.open + 150) break;
    if (p.price > entry * (1 + mfe)) mfe = p.price / entry - 1;
    if (p.price < entry * (1 + mae)) mae = p.price / entry - 1;
    if (Number.isNaN(fwd150) && p.slot >= t.open + 150) fwd150 = p.price / entry - 1;
  }
  if (mfe === -Infinity) continue;
  n++;
  const pnlPct = Number(t.pnl) / 1e9 / 0.05;
  sumPnl += pnlPct;
  sumMfe += mfe;
  sumMae += mae;
  if (!Number.isNaN(fwd150)) {
    sumFwd150 += fwd150;
    cntFwd150++;
  }
  if (mfe > 0.05) mfePos++;
  if (mae < -0.03) maeNeg++;
  const key = mfe > 0.05 ? 'mfe>5%' : mfe > 0 ? 'mfe 0-5%' : 'mfe<0';
  buckets[key] = (buckets[key] ?? 0) + 1;
}
console.log(`trips analysed: ${n}`);
console.log(`mean trip pnl%: ${(sumPnl / n * 100).toFixed(2)}`);
console.log(`mean MFE(150 slots): ${(sumMfe / n * 100).toFixed(2)}%  mean MAE: ${(sumMae / n * 100).toFixed(2)}%`);
console.log(`mean fwd150: ${(sumFwd150 / cntFwd150 * 100).toFixed(2)}% (n=${cntFwd150})`);
console.log(`share with MFE>5%: ${(mfePos / n * 100).toFixed(1)}%  share with MAE<-3%: ${(maeNeg / n * 100).toFixed(1)}%`);
console.log('MFE buckets:', buckets);
