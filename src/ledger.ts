/** All money is stored as integer cents to avoid floating-point drift. */
export type Cents = number;

export interface Player {
  id: string;
  name: string;
  /** Each buy-in or rebuy, in the order they happened. */
  buyIns: Cents[];
  /** Chips counted at the end of the night; null until entered. */
  cashOut: Cents | null;
}

export interface Night {
  date: string; // YYYY-MM-DD, local date
  standardBuyIn: Cents;
  players: Player[];
}

export interface Transfer {
  from: string; // player name
  to: string; // player name
  amount: Cents;
}

export interface PastNight {
  date: string;
  players: { name: string; in: Cents; out: Cents }[];
  transfers: Transfer[];
}

export interface LedgerState {
  version: 1;
  night: Night;
  history: PastNight[];
}

export interface Totals {
  buyIns: Cents;
  cashOuts: Cents;
  /** cashOuts - buyIns. Should be 0 once everyone has cashed out. */
  difference: Cents;
  /** Players who bought in but have no cash-out entered yet. */
  missingCashOuts: number;
}

export const totalIn = (p: Player): Cents => p.buyIns.reduce((a, b) => a + b, 0);

export const net = (p: Player): Cents | null => (p.cashOut == null ? null : p.cashOut - totalIn(p));

export function totals(players: Player[]): Totals {
  let buyIns = 0;
  let cashOuts = 0;
  let missingCashOuts = 0;
  for (const p of players) {
    const tin = totalIn(p);
    buyIns += tin;
    if (p.cashOut == null) {
      if (tin > 0) missingCashOuts++;
    } else cashOuts += p.cashOut;
  }
  return { buyIns, cashOuts, difference: cashOuts - buyIns, missingCashOuts };
}

interface Balance {
  name: string;
  /** Positive: is owed money. Negative: owes money. */
  amount: Cents;
}

/** Largest debtor pays largest creditor until one side runs out. At most n-1 transfers. */
function greedy(balances: Balance[]): Transfer[] {
  const creditors = balances.filter((b) => b.amount > 0).map((b) => ({ ...b })).sort((a, b) => b.amount - a.amount);
  const debtors = balances.filter((b) => b.amount < 0).map((b) => ({ name: b.name, amount: -b.amount })).sort((a, b) => b.amount - a.amount);
  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount);
    if (amount > 0) out.push({ from: debtors[i].name, to: creditors[j].name, amount });
    debtors[i].amount -= amount;
    creditors[j].amount -= amount;
    if (debtors[i].amount === 0) i++;
    if (creditors[j].amount === 0) j++;
  }
  return out;
}

/** Above this many non-zero balances the exact search gets slow, so we fall back to greedy. */
const EXACT_LIMIT = 18;

/**
 * Fewest transfers that settle everyone.
 *
 * The minimum number of transfers is (people with a non-zero balance) minus (the largest number of
 * groups the balances can be split into where each group sums to zero), because a zero-sum group of
 * k people can always be settled in k-1 transfers and never fewer. We find that best split with a
 * bitmask DP over subsets, then settle each group with the greedy method.
 *
 * If the balances don't sum to zero (chips miscounted), there's no exact answer; we fall back to
 * greedy and some money is left unassigned. The UI warns about this.
 */
export function settleUp(balances: Balance[]): Transfer[] {
  const people = balances.filter((b) => b.amount !== 0);
  const sum = people.reduce((a, b) => a + b.amount, 0);
  if (sum !== 0 || people.length > EXACT_LIMIT) return greedy(people);

  const n = people.length;
  const full = (1 << n) - 1;
  const sums = new Int32Array(1 << n);
  for (let mask = 1; mask <= full; mask++) {
    const low = mask & -mask;
    sums[mask] = sums[mask ^ low] + people[31 - Math.clz32(low)].amount;
  }
  // best[mask]: most zero-sum groups in a chain ending at mask.
  const best = new Int8Array(1 << n);
  for (let mask = 1; mask <= full; mask++) {
    let m = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) m = Math.max(m, best[mask ^ (1 << i)]);
    best[mask] = m + (sums[mask] === 0 ? 1 : 0);
  }

  // Walk back from the full set, recording every zero-sum mask on the path. Consecutive ones
  // differ by exactly one zero-sum group.
  const groups: Balance[][] = [];
  let mask = full;
  let lastZero = full;
  while (mask) {
    const here = best[mask] - (sums[mask] === 0 ? 1 : 0);
    let next = -1;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i) && best[mask ^ (1 << i)] === here) {
        next = mask ^ (1 << i);
        break;
      }
    }
    mask = next;
    if (sums[mask] === 0) {
      const g = lastZero ^ mask;
      groups.push(people.filter((_, i) => g & (1 << i)));
      lastZero = mask;
    }
  }
  return groups.flatMap(greedy).sort((a, b) => b.amount - a.amount);
}

export function settleNight(players: Player[]): Transfer[] {
  return settleUp(players.map((p) => ({ name: p.name, amount: (p.cashOut ?? 0) - totalIn(p) })));
}
