// Sweep round 10 (final): quality-over-quantity around the shipped combo.

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep10.ts <kit-dir> [out.json]');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);

const combo: Partial<Params> = {
  window: 15, minNetSol: 1.0, minBuys: 4, minBuyers: 4, minPriceUp: 0.05, maxPriceUp: 1.0,
  minAge: 300, maxAge: 1500, minRqSol: 5, maxRqSol: 20,
  tp1: 0.06, stopLoss: 0.04, trail: 0.08, trailArm: 0.04,
  fadeWindow: 10, fadeNetSol: 0.02, maxHold: 100, ticketSol: 0.03,
};

const variants: { name: string; patch: Partial<Params> }[] = [
  { name: 'combo', patch: combo },
  { name: 'q-strict-flow', patch: { ...combo, minNetSol: 2.0, minBuyers: 6, minBuys: 6 } },
  { name: 'q-one-entry', patch: { ...combo, maxEntries: 1 } },
  { name: 'q-cooldown600', patch: { ...combo, cooldown: 600 } },
  { name: 'q-up08', patch: { ...combo, minPriceUp: 0.08 } },
  { name: 'q-rq8-15', patch: { ...combo, minRqSol: 8, maxRqSol: 15 } },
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
    perTripSol: r.trips.length ? Number(r.netPnl) / 1e9 / r.trips.length : 0,
    fills: r.fills, mints: r.mints, trips: r.trips.length,
    winRate: r.trips.length ? wins / r.trips.length : 0,
    maxDrawdown: r.maxDrawdown,
    top3Sol: Number(top3) / 1e9,
    pnlWithoutTop3Sol: (Number(r.netPnl) - Number(top3)) / 1e9,
  };
  rows.push(row);
  console.log(JSON.stringify(row));
}
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(rows, null, 2));
