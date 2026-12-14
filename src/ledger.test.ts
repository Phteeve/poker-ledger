import { describe, expect, it } from 'vitest';
import { settleUp, totals, type Player, type Transfer } from './ledger';

const apply = (names: string[], amounts: number[], transfers: Transfer[]) => {
  const bal = new Map(names.map((n, i) => [n, amounts[i]]));
  for (const t of transfers) {
    bal.set(t.from, bal.get(t.from)! + t.amount);
    bal.set(t.to, bal.get(t.to)! - t.amount);
  }
  return [...bal.values()];
};

const b = (amounts: number[]) => amounts.map((amount, i) => ({ name: `P${i}`, amount }));

describe('settleUp', () => {
  it('settles everyone to zero', () => {
    const amounts = [5500, -2000, -2000, 2500, -4000];
    const t = settleUp(b(amounts));
    expect(apply(amounts.map((_, i) => `P${i}`), amounts, t).every((v) => v === 0)).toBe(true);
  });

  it('finds the fewest transfers when greedy would not', () => {
    // Largest-pays-largest needs 4 transfers here: 5→A, 4→A, 4→B, 3→B.
    // Splitting into {A +8, -5, -3} and {B +4, -4} needs only 3.
    const amounts = [800, 400, -500, -400, -300];
    const t = settleUp(b(amounts));
    expect(t).toHaveLength(3);
    expect(apply(amounts.map((_, i) => `P${i}`), amounts, t).every((v) => v === 0)).toBe(true);
  });

  it('uses people minus zero-sum groups', () => {
    // {+10, +9, -11, -8} needs 3 and {+3, -3} needs 1.
    const amounts = [1000, 900, -1100, -800, 300, -300];
    const t = settleUp(b(amounts));
    expect(t).toHaveLength(4);
    expect(apply(amounts.map((_, i) => `P${i}`), amounts, t).every((v) => v === 0)).toBe(true);
  });

  it('returns nothing when nobody is up or down', () => {
    expect(settleUp(b([0, 0, 0]))).toEqual([]);
  });

  it('still produces transfers when the totals do not balance', () => {
    const t = settleUp(b([2000, -1500]));
    expect(t).toEqual([{ from: 'P1', to: 'P0', amount: 1500 }]);
  });
});

describe('totals', () => {
  const p = (buyIns: number[], cashOut: number | null): Player => ({ id: 'x', name: 'x', buyIns, cashOut });
  it('adds buy-ins and cash-outs and flags missing cash-outs', () => {
    const t = totals([p([2000, 2000], 5000), p([2000], null), p([], null)]);
    expect(t).toEqual({ buyIns: 6000, cashOuts: 5000, difference: -1000, missingCashOuts: 1 });
  });
});
