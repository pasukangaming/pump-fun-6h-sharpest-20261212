// Sweep round 3: scalps tuned to the data's best pocket
// (age 300-1500, rq 5-20, net flow > 1, price up > 5%, short holds).

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep3.ts <kit-dir> [out.json]');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);

const scalpBase: Partial<Params> = {
  window: 20, minNetSol: 1.0, minBuys: 4, minBuyers: 4, minPriceUp: 0.05, maxPriceUp: 1.0,
  minAge: 300, maxAge: 1500, minRqSol: 5, maxRqSol: 20,
  tp1: 0.06, stopLoss: 0.04, trail: 0.05, trailArm: 0.03,
  fadeWindow: 10, fadeNetSol: 0.02, maxHold: 150, ticketSol: 0.08,
};

const variants: { name: string; patch: Partial<Params> }[] = [
  { name: 'scalp1', patch: scalpBase },
  { name: 'scalp2-tp10', patch: { ...scalpBase, tp1: 0.1, stopLoss: 0.05, maxHold: 250 } },
  { name: 'scalp3-tight', patch: { ...scalpBase, tp1: 0.05, stopLoss: 0.03, maxHold: 100, ticketSol: 0.05 } },
  { name: 'scalp4-wide', patch: { ...scalpBase, minAge: 150, maxAge: 3000, minRqSol: 3, maxRqSol: 30 } },
  { name: 'scalp5-tp08', patch: { ...scalpBase, tp1: 0.08, stopLoss: 0.06, maxHold: 200 } },
  { name: 'scalp6-nofade', patch: { ...scalpBase, fadeNetSol: 1000, maxHold: 300 } },
  { name: 'scalp7-hold400', patch: { ...scalpBase, maxHold: 400, tp1: 0.1, stopLoss: 0.05 } },
  { name: 'scalp8-loose', patch: { ...scalpBase, minNetSol: 0.5, minBuys: 3, minBuyers: 3, minPriceUp: 0.03 } },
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
