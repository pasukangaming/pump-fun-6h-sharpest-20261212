// Sweep round 6: dip mode — buy the bounce after a sharp drop with buy flow returning.

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep6.ts <kit-dir> [out.json]');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);

const dipBase: Partial<Params> = {
  dipMode: true, dipMaxUp: -0.1, dipMinNet: 0.5,
  window: 20, minBuys: 3, minBuyers: 3, minBuyShare: 0.5,
  minAge: 100, maxAge: 6000, minRqSol: 2, maxRqSol: 40,
  tp1: 0.08, stopLoss: 0.06, trail: 0.08, trailArm: 0.04,
  fadeWindow: 10, fadeNetSol: 1000, maxHold: 100, ticketSol: 0.05,
};

const variants: { name: string; patch: Partial<Params> }[] = [
  { name: 'dip1', patch: dipBase },
  { name: 'dip2-tp05', patch: { ...dipBase, tp1: 0.05, stopLoss: 0.05, maxHold: 80 } },
  { name: 'dip3-deep', patch: { ...dipBase, dipMaxUp: -0.2, dipMinNet: 0.3 } },
  { name: 'dip4-hold200', patch: { ...dipBase, maxHold: 200, tp1: 0.12, stopLoss: 0.08 } },
  { name: 'dip5-window40', patch: { ...dipBase, window: 40, dipMaxUp: -0.15 } },
  { name: 'dip6-young', patch: { ...dipBase, minAge: 0, maxAge: 1500 } },
  { name: 'dip7-ticket008', patch: { ...dipBase, ticketSol: 0.08 } },
  { name: 'dip8-strict', patch: { ...dipBase, minBuys: 5, minBuyers: 5, dipMinNet: 1.0 } },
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
