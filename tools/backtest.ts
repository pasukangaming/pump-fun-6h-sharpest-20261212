// Run the shipped strategy once on the dev window and print a summary.

import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy, DEFAULT_PARAMS } from '../strategy.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/backtest.ts <kit-dir>');
  process.exit(2);
}
const ds = loadDataset(kit);
const seed = phaseSeed('u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05', 'dev', ds.sha256);
const r = simulate(ds, makeHello(seed), createStrategy(DEFAULT_PARAMS));
const sorted = [...r.perMint.entries()].sort((a, b) => (b[1] > a[1] ? 1 : -1));
const top3 = sorted.slice(0, 3).reduce((s, [, v]) => s + v, 0n);
const wins = r.trips.filter((t) => t.pnl > 0n).length;
console.log(JSON.stringify({
  netPnlSol: Number(r.netPnl) / 1e9,
  fills: r.fills,
  mints: r.mints,
  trips: r.trips.length,
  wins,
  winRate: r.trips.length ? wins / r.trips.length : 0,
  maxDrawdown: r.maxDrawdown,
  rejected: r.rejected,
  failed: r.failed,
  top3Share: r.netPnl > 0n ? Number(top3) / Number(r.netPnl) : null,
  top3Sol: Number(top3) / 1e9,
  pnlWithoutTop3Sol: (Number(r.netPnl) - Number(top3)) / 1e9,
  rejectReasons: r.rejectReasons,
}, null, 2));
