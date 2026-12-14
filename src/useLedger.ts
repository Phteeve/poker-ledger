import { useCallback, useEffect, useRef, useState } from 'react';
import { settleNight, totalIn, type Cents, type LedgerState } from './ledger';
import { load, save } from './storage';
import { today } from './dates';

export type Action =
  | { type: 'addPlayer'; name: string }
  | { type: 'removePlayer'; id: string }
  | { type: 'addBuyIn'; id: string; amount: Cents }
  | { type: 'removeBuyIn'; id: string; index: number }
  | { type: 'setCashOut'; id: string; amount: Cents | null }
  | { type: 'setStandardBuyIn'; amount: Cents }
  | { type: 'setDate'; date: string }
  | { type: 'newNight'; keepPlayers: boolean };

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

export function reduce(state: LedgerState, action: Action): LedgerState {
  const night = state.night;
  const players = (fn: (p: LedgerState['night']['players']) => LedgerState['night']['players']) => ({
    ...state,
    night: { ...night, players: fn(night.players) },
  });
  switch (action.type) {
    case 'addPlayer':
      return players((ps) => [...ps, { id: newId(), name: action.name, buyIns: [], cashOut: null }]);
    case 'removePlayer':
      return players((ps) => ps.filter((p) => p.id !== action.id));
    case 'addBuyIn':
      return players((ps) => ps.map((p) => (p.id === action.id ? { ...p, buyIns: [...p.buyIns, action.amount] } : p)));
    case 'removeBuyIn':
      return players((ps) => ps.map((p) => (p.id === action.id ? { ...p, buyIns: p.buyIns.filter((_, i) => i !== action.index) } : p)));
    case 'setCashOut':
      return players((ps) => ps.map((p) => (p.id === action.id ? { ...p, cashOut: action.amount } : p)));
    case 'setStandardBuyIn':
      return { ...state, night: { ...night, standardBuyIn: action.amount } };
    case 'setDate':
      return { ...state, night: { ...night, date: action.date } };
    case 'newNight': {
      const played = night.players.some((p) => p.buyIns.length > 0);
      const history = played
        ? [
            {
              date: night.date,
              players: night.players.map((p) => ({ name: p.name, in: totalIn(p), out: p.cashOut ?? 0 })),
              transfers: settleNight(night.players),
            },
            ...state.history,
          ].slice(0, 50)
        : state.history;
      return {
        ...state,
        history,
        night: {
          date: today(),
          standardBuyIn: night.standardBuyIn,
          players: action.keepPlayers ? night.players.map((p) => ({ id: newId(), name: p.name, buyIns: [], cashOut: null })) : [],
        },
      };
    }
  }
}

/**
 * Ledger state with undo. Typing into one player's cash-out box counts as one undo step,
 * not one per keystroke.
 */
export function useLedger() {
  const [state, setState] = useState<LedgerState>(load);
  const current = useRef(state);
  const past = useRef<{ state: LedgerState; key: string }[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  useEffect(() => save(state), [state]);

  const commit = (next: LedgerState) => {
    current.current = next;
    setState(next);
    setCanUndo(past.current.length > 0);
  };

  const dispatch = useCallback((action: Action) => {
    const prev = current.current;
    const key = action.type === 'setCashOut' ? `cash:${action.id}` : `${action.type}:${Math.random()}`;
    const last = past.current[past.current.length - 1];
    if (!last || last.key !== key) {
      past.current.push({ state: prev, key });
      if (past.current.length > 50) past.current.shift();
    }
    commit(reduce(prev, action));
  }, []);

  const undo = useCallback(() => {
    const last = past.current.pop();
    if (last) commit(last.state);
  }, []);

  return { state, dispatch, undo, canUndo };
}
