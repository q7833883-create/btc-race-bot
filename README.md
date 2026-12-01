# cbBTC pullback scalper

The bot buys falling closes at least five basis points below an eight-bar exponential mean. A 72-bar trend filter blocks steep declines. Each entry spends 11% of equity, capped at 0.025% of the latest close depth, and each addition requires a further five-basis-point discount. On recovery to the fast mean and a 28-basis-point gain over aggregate cost, it sells in clips to limit impact. A 2.6% close-based loss triggers a full exit at the next available fill.

Run from the repository root with the unpacked kit and Node 22 with TypeScript stripping enabled.

```sh
KIT=../kits/btc-race/btc-race-4h-20261201-1000-kit
node "$KIT/cli/makefun.mjs" grade-local --kit "$KIT" --bot "$PWD" --driver process
```
