// Analysis: peak multiples and completion plays.
// For each mint: peak price multiple vs price at rqSol crossing 10/30/50/70, whether it
// completed, and the return from each rqSol crossing to completion (or to max price).

import { loadDataset } from './sim.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/analyze2.ts <kit-dir>');
  process.exit(2);
}
const ds = loadDataset(kit);

interface Trade {
  slot: number;
  price: number;
  rq: number;
}
interface MintData {
  created: number;
  trades: Trade[];
  completed: boolean;
}
const mints = new Map<string, MintData>();
for (const e of ds.events) {
  if (e.event === 'CreateEvent') {
    if (!mints.has(e.mint)) mints.set(e.mint, { created: e.slot, trades: [], completed: false });
  } else if (e.event === 'TradeEvent') {
    const m = mints.get(e.mint);
    if (!m) continue;
    m.trades.push({ slot: e.slot, price: Number(e.virtual_quote_reserves) / Number(e.virtual_token_reserves), rq: Number(e.real_quote_reserves) / 1e9 });
  } else if (e.event === 'CompleteEvent') {
    const m = mints.get(e.mint);
    if (m) m.completed = true;
  }
}
console.log(`mints: ${mints.size}, completed: ${[...mints.values()].filter((m) => m.completed).length}`);

function statsAtRq(level: number) {
  let n = 0;
  let completed = 0;
  let peakSum = 0;
  let peakGt2 = 0;
  let peakGt5 = 0;
  let compRetSum = 0;
  let compN = 0;
  let fwd400Sum = 0;
  let fwd400N = 0;
  for (const [, m] of mints) {
    const tr = m.trades;
    let idx = -1;
    for (let i = 0; i < tr.length; i++) {
      if (tr[i]!.rq >= level) {
        idx = i;
        break;
      }
    }
    if (idx < 0) continue;
    n++;
    if (m.completed) completed++;
    const entry = tr[idx]!.price;
    let peak = 0;
    let last400 = NaN;
    for (let j = idx; j < tr.length; j++) {
      if (tr[j]!.price > peak) peak = tr[j]!.price;
      if (Number.isNaN(last400) && tr[j]!.slot >= tr[idx]!.slot + 400) last400 = tr[j]!.price;
    }
    const peakMult = peak / entry;
    peakSum += peakMult;
    if (peakMult > 2) peakGt2++;
    if (peakMult > 5) peakGt5++;
    if (m.completed) {
      compRetSum += tr[tr.length - 1]!.price / entry - 1;
      compN++;
    }
    if (!Number.isNaN(last400)) {
      fwd400Sum += last400 / entry - 1;
      fwd400N++;
    }
  }
  console.log(
    `rq>=${level}: n=${n} completed=${completed} (${((completed / Math.max(n, 1)) * 100).toFixed(0)}%) ` +
      `mean peak mult=${(peakSum / Math.max(n, 1)).toFixed(2)}x peak>2x ${((peakGt2 / Math.max(n, 1)) * 100).toFixed(0)}% ` +
      `peak>5x ${((peakGt5 / Math.max(n, 1)) * 100).toFixed(0)}% ` +
      `mean ret to completion=${compN ? ((compRetSum / compN) * 100).toFixed(0) + '%' : 'n/a'} (n=${compN}) ` +
      `mean fwd400=${fwd400N ? ((fwd400Sum / fwd400N) * 100).toFixed(1) + '%' : 'n/a'}`,
  );
}
for (const lvl of [5, 10, 20, 30, 50, 65, 75]) statsAtRq(lvl);

// Peak multiple from creation price (first trade) — how common are big runners?
let peakFromStart: number[] = [];
for (const [, m] of mints) {
  const tr = m.trades;
  if (tr.length < 5) continue;
  const first = tr[0]!.price;
  let peak = 0;
  for (const t of tr) if (t.price > peak) peak = t.price;
  peakFromStart.push(peak / first);
}
peakFromStart.sort((a, b) => b - a);
console.log(`top-10 peak multiples from first trade: ${peakFromStart.slice(0, 10).map((x) => x.toFixed(1) + 'x').join(', ')}`);
console.log(`median peak mult: ${peakFromStart[Math.floor(peakFromStart.length / 2)]!.toFixed(2)}x, share >3x: ${(peakFromStart.filter((x) => x > 3).length / peakFromStart.length * 100).toFixed(1)}%`);
