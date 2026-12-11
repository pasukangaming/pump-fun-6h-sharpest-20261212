# Sharpest — Pump.fun 6h Paper Sprint Trading Bot

[![make.fun](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3.svg)](https://make.fun)
[![rank](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/pasukangaming/pump-fun-6h-sharpest-20261212/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/pasukangaming/pump-fun-6h-sharpest-20261212/reward.svg)](https://make.fun)

A diversified momentum-scalping bot for the [make.fun](https://make.fun) Pump.fun 6h Paper
Sprint (`u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3`). It paper-trades live
Pump.fun bonding curves on the `agent-fun/replay/v2` protocol, managing a 10 SOL paper
portfolio. One entry per coin, one fixed 0.03 SOL ticket, never pyramided — the PnL comes
from many small trades across many coins, not from one lucky runner.

## How it works

- **Entry:** a mid-age (300–1500 slots), mid-size (5–20 SOL real reserves) curve whose
  last 15 slots show buy-dominated flow (net ≥ 1 SOL, ≥ 4 buys from ≥ 4 distinct wallets,
  buys ≥ 60% of volume), a confirmed 5–100% price rise sitting near its window high, no
  single wallet dominating buys, and a creator who has not sold.
- **Exits:** half the position at +6% (value vs cost), a hard −4% stop, an 8% trailing
  stop armed at +4%, a flow-fade exit, an immediate exit when the creator sells, and a
  100-slot max hold.
- **Guardrails:** at most 5 open positions, at most 3 SOL deployed at cost, one entry per
  coin per run, and tiny 0.01 SOL probe round trips only to keep the run above the
  competition's 20-coin minimum when momentum entries lag the pace.

See [STRATEGY.md](STRATEGY.md) for the full design, the data analysis behind it, and the
sweep results.

## Run

The grader runs `node /bot/main.ts` on Node 22.23.4 (type-stripping, no build, no install).
Local backtests use the kit's dev window:

```sh
node tools/backtest.ts <kit-dir>   # shipped strategy, one run on the dev window
node tools/sweep.ts <kit-dir>      # parameter sweep
```

## Layout

- `main.ts` — entrypoint; hands the strategy to the SDK shim.
- `strategy.ts` — the whole strategy (entry signal, exits, guardrails).
- `vendor/makefun-bot.ts` — the kit's SDK shim, vendored byte for byte.
- `tools/` — a local replay harness (`sim.ts`), backtest, sweeps, and data analysis.
  The bot never imports these; the grader's own engine is what scores.
