// Sweep round 7: refine around scalp3-tight (the least-bad region so far).

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep7.ts <kit-dir> [out.json]');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);

const scalp3: Partial<Params> = {
  window: 20, minNetSol: 1.0, minBuys: 4, minBuyers: 4, minPriceUp: 0.05, maxPriceUp: 1.0,
  minAge: 300, maxAge: 1500, minRqSol: 5, maxRqSol: 20,
  tp1: 0.05, stopLoss: 0.03, trail: 0.08, trailArm: 0.04,
  fadeWindow: 10, fadeNetSol: 0.02, maxHold: 100, ticketSol: 0.05,
};

const variants: { name: string; patch: Partial<Params> }[] = [
  { name: 'scalp3', patch: scalp3 },
  { name: 's3-fade-loose', patch: { ...scalp3, fadeNetSol: 0.5 } },
  { name: 's3-fade-off', patch: { ...scalp3, fadeNetSol: 1000 } },
  { name: 's3-tp04-stop025', patch: { ...scalp3, tp1: 0.04, stopLoss: 0.025 } },
  { name: 's3-tp06-stop04', patch: { ...scalp3, tp1: 0.06, stopLoss: 0.04 } },
  { name: 's3-ticket003', patch: { ...scalp3, ticketSol: 0.03 } },
  { name: 's3-hold60', patch: { ...scalp3, maxHold: 60 } },
  { name: 's3-hold150', patch: { ...scalp3, maxHold: 150 } },
  { name: 's3-age200-2000', patch: { ...scalp3, minAge: 200, maxAge: 2000 } },
  { name: 's3-window15', patch: { ...scalp3, window: 15 } },
  { name: 's3-window30', patch: { ...scalp3, window: 30 } },
  { name: 's3-trail05', patch: { ...scalp3, trail: 0.05, trailArm: 0.03 } },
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
