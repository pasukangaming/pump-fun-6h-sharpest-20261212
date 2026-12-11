# STRATEGY.md — Sharpest

## Goal

Survive on MANY coins, not on one lucky runner. The previous sprint entry's flaw was
concentration: 3 coins made 89% of its gains and its stress median was −0.03 SOL. This
bot takes one fixed 0.03 SOL ticket per coin, never pyramids, enters at most once per
coin, and exits mechanically — so no single coin can dominate PnL.

## What the dev data says

Forward-return analysis on the kit's dev window (121,570 trade samples, 1,222 mints):

- Most pump.fun coins bleed: mean forward return is −1.4% at +50 slots, −3.4% at +150,
  −8.5% at +400, −19.4% at +1000. Momentum chasing, sniping fresh launches, and
  riding runners all lose on this window.
- The only positive-mean pocket is short holds on mid-age, mid-size coins with buy flow
  (age 300–1500 slots, 5–20 SOL real reserves, net flow > 1 SOL, price up > 5%):
  +1.3% mean at +50 slots, +2.7% at +150, then −5.8% at +400. So: get in on confirmed
  flow, get out fast.
- Only 35/1,222 coins complete (migrate). Runners peak 2–14x, but they are untradeable
  in practice: wide trailing stops and long holds lost −2.2 to −3.5 SOL in sweeps.
- A dip-bounce entry (sharp −10% drop + buy flow returning) looked good in analysis
  (+5.8% mean at +50 slots) but fires only 97 times in 126,801 evaluations once
  restricted to tradeable size/age — too rare to build on. It was tried and dropped.

## Entry (all must hold, 15-slot window)

- Real SOL reserves 5–20; age 300–1500 slots since CreateEvent.
- Net buy flow ≥ 1 SOL; ≥ 4 buys from ≥ 4 distinct wallets; buys ≥ 60% of window volume.
- Price up 5–100% over the window and within 10% of the window high.
- Largest single buyer ≤ 60% of window buy SOL; creator has not sold in the window.

## Exits

- TP1: sell half at +6% of value vs cost.
- Hard stop: sell all at −4%.
- Trailing stop: 8% from peak, armed at +4%.
- Flow fade: sell all when net flow over 10 slots < −0.02 SOL.
- Creator sells: sell all immediately.
- Max hold: 100 slots.

## Guardrails

- Fixed 0.03 SOL ticket; max 5 open positions (harness cap); max 3 SOL deployed at cost.
- One entry per coin per run; 200-slot cooldown after an exit (moot with maxEntries 1).
- Probe round trips (0.01 SOL, sold as soon as the buy lands) only when fills/coins lag
  a block-time pace toward the 20-coin minimum.

## Sweep results (local sim, dev window, ~100 variants in 10 rounds)

| variant | net PnL (SOL) | coins | trips | max DD |
|---|---|---|---|---|
| base momentum (0.08 ticket) | −0.749 | 199 | 344 | 7.8% |
| sniper (age 0–600) | −2.042 | 514 | 665 | 20.7% |
| runner (wide trail, long hold) | −2.612 | 500 | 629 | 29.7% |
| scalp, tight exits (0.05 ticket) | −0.212 | 116 | 218 | 2.2% |
| **shipped: scalp + maxEntries 1 (0.03 ticket)** | **−0.112** | **111** | **187** | **1.2%** |

Every family loses a little on this dev window; the shipped variant loses least per trip
(−0.0006 SOL), spreads across 111 coins, and its top 3 coins contribute only +0.018 SOL
(PnL without them: −0.130 SOL). Deterministic coin resamples (salted sha256 mod 4) give
−0.059…−0.096 SOL per quarter-subset — stable, not dependent on particular coins. The
final window is a fresh 6h sample; the dev numbers are indicative only.
