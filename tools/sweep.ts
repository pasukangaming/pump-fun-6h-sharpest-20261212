// Sweep parameter variants on the dev window. Each variant runs once on the full dev set;
// the shipped variant is picked by dev net PnL AND robustness (top-3 share, drawdown).
// Usage: node tools/sweep.ts <kit-dir> [out.json]

import { writeFileSync } from 'node:fs';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/sweep.ts <kit-dir> [out.json]');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);

const variants: { name: string; patch: Partial<Params> }[] = [
  { name: 'base', patch: {} },
  { name: 'ticket-0.05', patch: { ticketSol: 0.05 } },
  { name: 'ticket-0.12', patch: { ticketSol: 0.12 } },
  { name: 'ticket-0.15', patch: { ticketSol: 0.15 } },
  { name: 'loose-entry', patch: { minNetSol: 0.3, minBuys: 3, minBuyers: 3, minPriceUp: 0.02 } },
  { name: 'strict-entry', patch: { minNetSol: 1.0, minBuys: 5, minBuyers: 6, minPriceUp: 0.08, minBuyShare: 0.7 } },
  { name: 'tp1-0.12', patch: { tp1: 0.12 } },
  { name: 'tp1-0.35', patch: { tp1: 0.35 } },
  { name: 'stop-0.10', patch: { stopLoss: 0.1 } },
  { name: 'stop-0.25', patch: { stopLoss: 0.25 } },
  { name: 'trail-0.10', patch: { trail: 0.1, trailArm: 0.08 } },
  { name: 'trail-0.25', patch: { trail: 0.25, trailArm: 0.15 } },
  { name: 'hold-600', patch: { maxHold: 600 } },
  { name: 'hold-2400', patch: { maxHold: 2400 } },
  { name: 'window-25', patch: { window: 25 } },
  { name: 'window-70', patch: { window: 70 } },
  { name: 'young', patch: { minAge: 60, maxAge: 1800 } },
  { name: 'older', patch: { minAge: 600, maxAge: 7200 } },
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
