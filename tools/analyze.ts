// Data analysis: for candidate entry moments, what is the forward price return?
// For every trade, record features (age, real SOL, recent net flow, recent price change,
// distinct buyers) and the forward return at +50/+150/+400/+1000 slots (next trade price
// at or after that slot, minus ~3% round-trip cost). Buckets show where, if anywhere,
// an edge exists.

import { loadDataset } from './sim.ts';

const kit = process.argv[2];
if (!kit) {
  console.error('usage: node tools/analyze.ts <kit-dir>');
  process.exit(2);
}
const ds = loadDataset(kit);

interface Trade {
  slot: number;
  price: number;
  rq: number;
  sol: number;
  buy: boolean;
  user: string;
}
interface MintData {
  created: number;
  creator: string;
  trades: Trade[];
}
const mints = new Map<string, MintData>();
for (const e of ds.events) {
  if (e.event === 'CreateEvent') {
    if (!mints.has(e.mint)) mints.set(e.mint, { created: e.slot, creator: e.creator, trades: [] });
  } else if (e.event === 'TradeEvent') {
    const m = mints.get(e.mint);
    if (!m) continue;
    m.trades.push({
      slot: e.slot,
      price: Number(e.virtual_quote_reserves) / Number(e.virtual_token_reserves),
      rq: Number(e.real_quote_reserves) / 1e9,
      sol: Number(e.sol_amount) / 1e9,
      buy: e.is_buy,
      user: e.user,
    });
  }
}

const HORIZONS = [50, 150, 400, 1000];
interface Sample {
  age: number;
  rq: number;
  net20: number;
  up20: number;
  buys20: number;
  buyers20: number;
  fwd: number[]; // per horizon, NaN if no later trade
}
const samples: Sample[] = [];
for (const [, m] of mints) {
  const tr = m.trades;
  if (tr.length < 10) continue;
  for (let i = 0; i < tr.length; i++) {
    const p = tr[i]!;
    if (i < 5) continue;
    // features over last 20 slots (trades with slot > p.slot - 20, up to i)
    let net20 = 0;
    let buys20 = 0;
    const buyers = new Set<string>();
    let startPrice = -1;
    for (let j = i; j >= 0; j--) {
      const q = tr[j]!;
      if (q.slot <= p.slot - 20) {
        startPrice = q.price;
        break;
      }
      if (j === i) continue;
      net20 += q.buy ? q.sol : -q.sol;
      if (q.buy) {
        buys20++;
        buyers.add(q.user);
      }
    }
    if (startPrice < 0) startPrice = tr[Math.max(0, i - 5)]!.price;
    const fwd: number[] = [];
    for (const h of HORIZONS) {
      let fp = NaN;
      for (let j = i + 1; j < tr.length; j++) {
        if (tr[j]!.slot >= p.slot + h) {
          fp = tr[j]!.price / p.price - 1;
          break;
        }
      }
      fwd.push(fp);
    }
    samples.push({ age: p.slot - m.created, rq: p.rq, net20, up20: p.price / startPrice - 1, buys20, buyers20: buyers.size, fwd });
  }
}
console.log(`samples: ${samples.length} from ${mints.size} mints`);

function report(label: string, pred: (s: Sample) => boolean) {
  const sel = samples.filter(pred);
  if (sel.length < 30) {
    console.log(`${label}: n=${sel.length} (too few)`);
    return;
  }
  const out = HORIZONS.map((h, hi) => {
    const vals = sel.map((s) => s.fwd[hi]!).filter((v) => !Number.isNaN(v));
    if (vals.length === 0) return `${h}: n/a`;
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const win = vals.filter((v) => v > 0.03).length / vals.length;
    return `+${h}: mean ${(mean * 100).toFixed(1)}% win>3% ${(win * 100).toFixed(0)}% (n=${vals.length})`;
  });
  console.log(`${label}: n=${sel.length} | ${out.join(' | ')}`);
}

report('ALL', () => true);
report('age<300', (s) => s.age < 300);
report('age 300-1500', (s) => s.age >= 300 && s.age < 1500);
report('age 1500-6000', (s) => s.age >= 1500 && s.age < 6000);
report('age>6000', (s) => s.age >= 6000);
report('rq 2-10', (s) => s.rq >= 2 && s.rq < 10);
report('rq 10-30', (s) => s.rq >= 10 && s.rq < 30);
report('rq 30-80', (s) => s.rq >= 30 && s.rq < 80);
report('net20>1', (s) => s.net20 > 1);
report('net20>2', (s) => s.net20 > 2);
report('net20>0.5 & up20>5%', (s) => s.net20 > 0.5 && s.up20 > 0.05);
report('net20>1 & up20>5% & buyers>=4', (s) => s.net20 > 1 && s.up20 > 0.05 && s.buyers20 >= 4);
report('net20>2 & up20>10% & buyers>=5', (s) => s.net20 > 2 && s.up20 > 0.1 && s.buyers20 >= 5);
report('up20>20%', (s) => s.up20 > 0.2);
report('up20<-10% (dip)', (s) => s.up20 < -0.1);
report('up20<-10% & net20>0.5', (s) => s.up20 < -0.1 && s.net20 > 0.5);
report('up20<-20% & net20>0.5', (s) => s.up20 < -0.2 && s.net20 > 0.5);
report('age>1500 & rq10-30 & net20>1', (s) => s.age > 1500 && s.rq >= 10 && s.rq < 30 && s.net20 > 1);
report('age>1500 & rq10-30 & net20>1 & up20>5%', (s) => s.age > 1500 && s.rq >= 10 && s.rq < 30 && s.net20 > 1 && s.up20 > 0.05);
report('age 300-1500 & rq 5-20 & net20>1 & up20>5%', (s) => s.age >= 300 && s.age < 1500 && s.rq >= 5 && s.rq < 20 && s.net20 > 1 && s.up20 > 0.05);
