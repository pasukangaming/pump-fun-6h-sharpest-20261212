// Sweep round 4: exits are the problem (MFE +13% in 150 slots, but only 14% win).
// Fade off, wider stops, TP set on value (note: +5% value needs ~+7.5% price).

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep4.ts <kit-dir> [out.json]');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);

const scalpBase: Partial<Params> = {
  window: 20, minNetSol: 1.0, minBuys: 4, minBuyers: 4, minPriceUp: 0.05, maxPriceUp: 1.0,
  minAge: 300, maxAge: 1500, minRqSol: 5, maxRqSol: 20,
  fadeWindow: 10, maxHold: 150, ticketSol: 0.05,
};

const variants: { name: string; patch: Partial<Params> }[] = [
  { name: 'A-nofade-stop10-tp03', patch: { ...scalpBase, fadeNetSol: 1000, stopLoss: 0.1, tp1: 0.03, trail: 0.08, trailArm: 0.04 } },
  { name: 'B-nofade-stop20-tp03', patch: { ...scalpBase, fadeNetSol: 1000, stopLoss: 0.2, tp1: 0.03, trail: 0.08, trailArm: 0.04 } },
  { name: 'C-nofade-stop10-tp05', patch: { ...scalpBase, fadeNetSol: 1000, stopLoss: 0.1, tp1: 0.05, trail: 0.08, trailArm: 0.04, maxHold: 100 } },
  { name: 'D-nofade-stop15-tp08', patch: { ...scalpBase, fadeNetSol: 1000, stopLoss: 0.15, tp1: 0.08, trail: 0.12, trailArm: 0.06, maxHold: 200 } },
  { name: 'E-nofade-stop10-tp03-hold300', patch: { ...scalpBase, fadeNetSol: 1000, stopLoss: 0.1, tp1: 0.03, trail: 0.08, trailArm: 0.04, maxHold: 300 } },
  { name: 'F-nofade-stop10-tp03-notrail', patch: { ...scalpBase, fadeNetSol: 1000, stopLoss: 0.1, tp1: 0.03, trail: 1.0, trailArm: 10, maxHold: 150 } },
  { name: 'G-fade-loose', patch: { ...scalpBase, fadeNetSol: 0.5, stopLoss: 0.1, tp1: 0.03, trail: 0.08, trailArm: 0.04 } },
  { name: 'H-stop06-tp03-nofade', patch: { ...scalpBase, fadeNetSol: 1000, stopLoss: 0.06, tp1: 0.03, trail: 0.08, trailArm: 0.04 } },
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
