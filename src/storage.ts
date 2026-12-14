import type { LedgerState } from './ledger';
import { today } from './dates';

const KEY = 'poker-ledger:v1';

export const emptyState = (): LedgerState => ({
  version: 1,
  night: { date: today(), standardBuyIn: 2000, players: [] },
  history: [],
});

export function load(): LedgerState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as LedgerState;
    if (parsed?.version === 1 && parsed.night) return { ...emptyState(), ...parsed };
  } catch {
    // Private browsing or corrupted data: start fresh rather than crash.
  }
  return emptyState();
}

export function save(state: LedgerState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked; the app still works for this session.
  }
}
