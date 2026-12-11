// Sweep round 2: sniper-style early entries and quick-flip exits.

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep2.ts <kit-dir> [out.json]');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);

const variants: { name: string; patch: Partial<Params> }[] = [
  { name: 'sniper1', patch: { minAge: 0, maxAge: 600, window: 15, minNetSol: 0.2, minBuys: 2, minBuyers: 2, minPriceUp: 0.01, maxPriceUp: 0.5, nearHigh: 0.85, tp1: 0.1, stopLoss: 0.08, trail: 0.1, trailArm: 0.05, maxHold: 300 } },
  { name: 'sniper2', patch: { minAge: 0, maxAge: 600, window: 15, minNetSol: 0.2, minBuys: 2, minBuyers: 2, minPriceUp: 0.01, maxPriceUp: 0.5, nearHigh: 0.85, tp1: 0.15, stopLoss: 0.1, trail: 0.12, trailArm: 0.08, maxHold: 400 } },
  { name: 'sniper3', patch: { minAge: 0, maxAge: 600, window: 15, minNetSol: 0.2, minBuys: 2, minBuyers: 2, minPriceUp: 0.01, maxPriceUp: 0.5, nearHigh: 0.85, tp1: 0.08, stopLoss: 0.06, trail: 0.08, trailArm: 0.04, maxHold: 200, ticketSol: 0.05 } },
  { name: 'sniper4', patch: { minAge: 30, maxAge: 900, window: 20, minNetSol: 0.3, minBuys: 3, minBuyers: 3, minPriceUp: 0.02, maxPriceUp: 0.8, nearHigh: 0.9, tp1: 0.12, stopLoss: 0.08, trail: 0.1, trailArm: 0.05, maxHold: 400 } },
  { name: 'sniper5-big', patch: { minAge: 0, maxAge: 600, window: 15, minNetSol: 0.5, minBuys: 3, minBuyers: 3, minPriceUp: 0.02, maxPriceUp: 0.5, nearHigh: 0.9, tp1: 0.2, stopLoss: 0.1, trail: 0.15, trailArm: 0.08, maxHold: 600, minRqSol: 3, maxRqSol: 60 } },
  { name: 'older-strict', patch: { minAge: 600, maxAge: 7200, minNetSol: 1.0, minBuys: 5, minBuyers: 6, minPriceUp: 0.08, minBuyShare: 0.7 } },
  { name: 'tight-exits', patch: { tp1: 0.08, stopLoss: 0.06, trail: 0.08, trailArm: 0.04, maxHold: 400 } },
  { name: 'quick-flip', patch: { tp1: 0.06, stopLoss: 0.05, trail: 0.06, trailArm: 0.03, maxHold: 200, ticketSol: 0.05 } },
  { name: 'sniper1-notrail', patch: { minAge: 0, maxAge: 600, window: 15, minNetSol: 0.2, minBuys: 2, minBuyers: 2, minPriceUp: 0.01, maxPriceUp: 0.5, nearHigh: 0.85, tp1: 0.1, stopLoss: 0.08, trail: 1.0, trailArm: 10, maxHold: 300 } },
  { name: 'sniper1-holdlong', patch: { minAge: 0, maxAge: 600, window: 15, minNetSol: 0.2, minBuys: 2, minBuyers: 2, minPriceUp: 0.01, maxPriceUp: 0.5, nearHigh: 0.85, tp1: 0.1, stopLoss: 0.08, trail: 0.1, trailArm: 0.05, maxHold: 1500 } },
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
