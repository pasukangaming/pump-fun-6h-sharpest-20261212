// Sweep round 5: runner configs — wide trailing stop, long hold, no early TP,
// early entries (catch the run from rq 5-30), so a few 2-14x runners pay for many
// small stopped-out losers.

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep5.ts <kit-dir> [out.json]');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);

const runnerBase: Partial<Params> = {
  window: 20, minNetSol: 0.5, minBuys: 3, minBuyers: 3, minPriceUp: 0.02, maxPriceUp: 1.0,
  minAge: 0, maxAge: 3600, minRqSol: 2, maxRqSol: 30,
  tp1: 5, stopLoss: 0.2, trail: 0.4, trailArm: 0.2,
  fadeWindow: 20, fadeNetSol: 1000, maxHold: 3000, ticketSol: 0.05,
};

const variants: { name: string; patch: Partial<Params> }[] = [
  { name: 'runner1', patch: runnerBase },
  { name: 'runner2-trail30', patch: { ...runnerBase, trail: 0.3, trailArm: 0.15 } },
  { name: 'runner3-trail50', patch: { ...runnerBase, trail: 0.5, trailArm: 0.3 } },
  { name: 'runner4-stop15', patch: { ...runnerBase, stopLoss: 0.15 } },
  { name: 'runner5-stop30', patch: { ...runnerBase, stopLoss: 0.3 } },
  { name: 'runner6-tp50', patch: { ...runnerBase, tp1: 0.5 } },
  { name: 'runner7-hold1500', patch: { ...runnerBase, maxHold: 1500 } },
  { name: 'runner8-ticket008', patch: { ...runnerBase, ticketSol: 0.08 } },
  { name: 'runner9-strict', patch: { ...runnerBase, minNetSol: 1.0, minBuys: 4, minBuyers: 4, minPriceUp: 0.05 } },
  { name: 'runner10-rq5-20', patch: { ...runnerBase, minRqSol: 5, maxRqSol: 20 } },
];

const rows: any[] = [];
for (const v of variants) {
  const params = { ...DEFAULT_PARAMS, ...v.patch };
  const r = simulate(ds, makeHello(seed), createStrategy(params));
  const sorted = [...r.perMint.entries()].sort((a, b) => (b[1] > a[1] ? 1 : -1));
  const top3 = sorted.slice(0, 3).reduce((s, [, val]) => s + val, 0n);
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const row = {
    name: v.name,
    netPnlSol: Number(r.netPnl) / 1e9,
    fills: r.fills,
    mints: r.mints,
    trips: r.trips.length,
    winRate: r.trips.length ? wins / r.trips.length : 0,
    maxDrawdown: r.maxDrawdown,
    top3Share: r.netPnl > 0n ? Number(top3) / Number(r.netPnl) : null,
    pnlWithoutTop3Sol: (Number(r.netPnl) - Number(top3)) / 1e9,
  };
  rows.push(row);
  console.log(JSON.stringify(row));
}
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(rows, null, 2));
