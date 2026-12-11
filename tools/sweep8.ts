// Sweep round 8: combine the best micro-choices and check stability across coin
// resamples (my own stress proxy: deterministic sha256-mod subsets of the dev coins).

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep8.ts <kit-dir> [out.json]');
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
  { name: 'combo-ticket005', patch: { ...combo, ticketSol: 0.05 } },
  { name: 'combo-ticket002', patch: { ...combo, ticketSol: 0.02 } },
  { name: 'combo-window20', patch: { ...combo, window: 20 } },
  { name: 'combo-tp05', patch: { ...combo, tp1: 0.05, stopLoss: 0.03 } },
];

for (const v of variants) {
  const params = { ...DEFAULT_PARAMS, ...v.patch };
  const r = simulate(ds, makeHello(seed), createStrategy(params));
  const sorted = [...r.perMint.entries()].sort((a, b) => (b[1] > a[1] ? 1 : -1));
  const top3 = sorted.slice(0, 3).reduce((s, [, val]) => s + val, 0n);
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  console.log(JSON.stringify({
    name: v.name,
    netPnlSol: Number(r.netPnl) / 1e9,
    fills: r.fills, mints: r.mints, trips: r.trips.length,
    winRate: r.trips.length ? wins / r.trips.length : 0,
    maxDrawdown: r.maxDrawdown,
    top3Sol: Number(top3) / 1e9,
    pnlWithoutTop3Sol: (Number(r.netPnl) - Number(top3)) / 1e9,
  }));
}

// Resample stability for the combo: 4 deterministic coin subsets (mod 4).
console.log('--- resamples (combo) ---');
for (let residue = 0; residue < 4; residue++) {
  const params = { ...DEFAULT_PARAMS, ...combo };
  const r = simulate(ds, makeHello(seed), createStrategy(params), { resample: { modulus: 4, residue } });
  console.log(JSON.stringify({ subset: residue, netPnlSol: Number(r.netPnl) / 1e9, fills: r.fills, mints: r.mints, trips: r.trips.length, maxDrawdown: r.maxDrawdown }));
}
