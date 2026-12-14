import { describe, expect, it } from 'vitest';
import { reduce } from './useLedger';
import type { LedgerState } from './ledger';

const start = (): LedgerState => ({ version: 1, night: { date: '2026-12-13', standardBuyIn: 2000, players: [] }, history: [] });

describe('reduce', () => {
  it('records buy-ins, rebuys and cash-outs', () => {
    let s = reduce(start(), { type: 'addPlayer', name: 'Sam' });
    const id = s.night.players[0].id;
    s = reduce(s, { type: 'addBuyIn', id, amount: 2000 });
    s = reduce(s, { type: 'addBuyIn', id, amount: 1000 });
    s = reduce(s, { type: 'setCashOut', id, amount: 4500 });
    expect(s.night.players[0]).toMatchObject({ name: 'Sam', buyIns: [2000, 1000], cashOut: 4500 });
    s = reduce(s, { type: 'removeBuyIn', id, index: 0 });
    expect(s.night.players[0].buyIns).toEqual([1000]);
  });

  it('moves a played night to history and can keep the players', () => {
    let s = reduce(start(), { type: 'addPlayer', name: 'Sam' });
    s = reduce(s, { type: 'addPlayer', name: 'Jo' });
    const [a, b] = s.night.players.map((p) => p.id);
    s = reduce(s, { type: 'addBuyIn', id: a, amount: 2000 });
    s = reduce(s, { type: 'addBuyIn', id: b, amount: 2000 });
    s = reduce(s, { type: 'setCashOut', id: a, amount: 4000 });
    s = reduce(s, { type: 'setCashOut', id: b, amount: 0 });
    s = reduce(s, { type: 'newNight', keepPlayers: true });
    expect(s.history[0].transfers).toEqual([{ from: 'Jo', to: 'Sam', amount: 2000 }]);
    expect(s.night.players.map((p) => [p.name, p.buyIns.length, p.cashOut])).toEqual([
      ['Sam', 0, null],
      ['Jo', 0, null],
    ]);
  });
});
