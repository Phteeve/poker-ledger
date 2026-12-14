# Poker night ledger

**Live:** https://phteeve.github.io/poker-ledger/

A phone-first app for home poker games. Track every buy-in and rebuy, enter each player's cash-out at the end, check that the money balances, and get the fewest Interac e-Transfers that settle everyone up.

## What it does

- **Players:** add anyone at the table; remove them (with undo).
- **Buy-ins:** one tap adds the standard buy-in (default $20, changeable); "Other amount" for odd rebuys. Tap a chip to remove a mistaken buy-in.
- **Cash-outs:** type each player's chip count at the end. Their net shows straight away.
- **Balance check:** the top bar shows total in, total out and the difference. It warns when someone hasn't cashed out or the chips don't add up.
- **Settle up:** the fewest e-transfers that clear every balance, as "Jo sends Sam $20".
- **Copy summary:** the whole night as text, ready to paste into the group chat.
- **New night:** saves tonight to Past nights and starts fresh, with the same players or an empty table.
- **Undo** for every change. State is saved in the browser's localStorage, so a refresh loses nothing.

Money is stored as integer cents and shown in CAD (`src/money.ts` is the one place to change that).

## How the settle-up works

`settleUp` in `src/ledger.ts` finds the true minimum number of transfers, not just a good guess. With _n_ people who are up or down, the minimum is _n_ minus the largest number of groups the balances split into where each group sums to zero (a zero-sum group of _k_ people always needs exactly _k_ − 1 transfers). A bitmask DP over subsets finds that best split, then each group is settled largest-debtor-to-largest-creditor. It's exact up to 18 players with a non-zero balance and falls back to the greedy method above that. If the chips don't balance there's no exact answer, so it uses the greedy method and the UI warns.

## Stack

Vite + React + TypeScript, Vitest for tests. No backend.

```sh
npm install
npm run dev      # local dev server, also on your LAN so you can open it on your phone
npm test         # unit tests for the ledger and settle-up logic
npm run build    # type-check and build to dist/
```

Every push to `main` runs the tests, builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`). `dist/` uses relative paths, so it can also be hosted anywhere else.

## Layout

```
src/
  ledger.ts        types, totals and the settle-up algorithm (pure, tested)
  useLedger.ts     state reducer, undo, persistence hook
  storage.ts       localStorage load/save
  money.ts         CAD formatting and parsing
  dates.ts         local-date helpers
  App.tsx          the UI
  styles.css
```
