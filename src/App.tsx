import { useEffect, useRef, useState, type FormEvent } from 'react';
import { net, settleNight, totalIn, totals, type Player, type Transfer } from './ledger';
import { money, parseMoney, signed, toInput } from './money';
import { dateLabel } from './dates';
import { useLedger, type Action } from './useLedger';

interface Confirm {
  title: string;
  text: string;
  buttons: { label: string; onClick?: () => void }[];
}

export default function App() {
  const { state, dispatch, undo, canUndo } = useLedger();
  const [toast, setToast] = useState('');
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const { night, history } = state;
  const t = totals(night.players);
  const transfers = settleNight(night.players);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(id);
  }, [toast]);

  const act = (a: Action, message?: string) => {
    dispatch(a);
    if (message) setToast(message);
  };

  const removePlayer = (p: Player) => {
    const go = () => act({ type: 'removePlayer', id: p.id }, `Removed ${p.name}`);
    if (!p.buyIns.length && p.cashOut == null) return go();
    setConfirm({
      title: `Remove ${p.name}?`,
      text: `Their ${money(totalIn(p))} in buy-ins will come off the totals. You can undo this.`,
      buttons: [{ label: 'Cancel' }, { label: 'Remove', onClick: go }],
    });
  };

  const newNight = () => {
    const start = (keepPlayers: boolean) => act({ type: 'newNight', keepPlayers }, 'New night started');
    setConfirm({
      title: 'Start a new night?',
      text: 'Tonight moves to Past nights. You can bring the same players or start with an empty table.',
      buttons: [
        { label: 'Cancel' },
        { label: 'Empty table', onClick: () => start(false) },
        { label: 'Same players', onClick: () => start(true) },
      ],
    });
  };

  const copySummary = async () => {
    const lines = [`Poker night, ${dateLabel(night.date)}`, ''];
    for (const p of night.players) {
      const n = net(p);
      lines.push(`${p.name}: in ${money(totalIn(p))}, out ${p.cashOut == null ? '—' : money(p.cashOut)}, ${n == null ? 'not cashed out' : signed(n)}`);
    }
    lines.push('', `Total in ${money(t.buyIns)}, total out ${money(t.cashOuts)}${t.difference ? `, off by ${money(t.difference)}` : ''}`, '', 'E-transfers:');
    lines.push(...(transfers.length ? transfers.map((x) => `${x.from} sends ${x.to} ${money(x.amount)}`) : ['None needed']));
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setToast('Summary copied');
    } catch {
      setToast('Copy was blocked by the browser');
    }
  };

  return (
    <>
      <header>
        <div className="wrap">
          <h1>Poker night ledger</h1>
          <div className="sub">
            Night of{' '}
            <input type="date" value={night.date} aria-label="Date of this night" onChange={(e) => e.target.value && act({ type: 'setDate', date: e.target.value })} />
          </div>
        </div>
      </header>

      <div className="bar">
        <div className="wrap bar-grid">
          <Stat label="Bought in" value={money(t.buyIns)} />
          <Stat label="Cashed out" value={money(t.cashOuts)} />
          <Stat
            label="Difference"
            value={t.difference === 0 ? 'Even' : signed(t.difference)}
            tone={t.difference === 0 && t.buyIns > 0 ? 'ok' : t.difference !== 0 && !t.missingCashOuts ? 'bad' : undefined}
          />
          <button className="ghost" disabled={!canUndo} onClick={() => { undo(); setToast('Undone'); }}>
            Undo
          </button>
        </div>
      </div>

      <main className="wrap">
        <StandardBuyIn value={night.standardBuyIn} dispatch={act} />
        <AddPlayer onAdd={(name) => act({ type: 'addPlayer', name })} />

        <div className="players">
          {night.players.length === 0 && <p className="none">Add the players at the table to get started.</p>}
          {night.players.map((p) => (
            <PlayerCard key={p.id} player={p} standard={night.standardBuyIn} act={act} onRemove={() => removePlayer(p)} onError={setToast} />
          ))}
        </div>

        <section>
          <h2>E-transfers to settle up</h2>
          {t.missingCashOuts > 0 && (
            <div className="warn">
              {t.missingCashOuts} player{t.missingCashOuts === 1 ? ' has' : 's have'} no cash-out yet. Enter 0 for anyone who busted.
            </div>
          )}
          {t.difference !== 0 && t.missingCashOuts === 0 && (
            <div className="warn">
              Cash-outs are {money(t.difference)} {t.difference > 0 ? 'more' : 'less'} than buy-ins. Recount chips before anyone sends money; the list below is off by that much.
            </div>
          )}
          <Transfers transfers={transfers} />
          <div className="actions">
            <button onClick={copySummary}>Copy summary</button>
            <button onClick={newNight}>New night</button>
          </div>
        </section>

        <section>
          <h2>Past nights</h2>
          {history.length === 0 && <p className="none">Nights you finish with New night show up here.</p>}
          {history.map((h, i) => (
            <details key={i}>
              <summary>
                {dateLabel(h.date)} · {h.players.length} players · {money(h.players.reduce((a, p) => a + p.in, 0))} in
              </summary>
              <ul>
                {h.players.map((p, j) => (
                  <li key={j}>
                    {p.name}: {signed(p.out - p.in)}
                  </li>
                ))}
                {h.transfers.map((x, j) => (
                  <li key={`t${j}`}>
                    {x.from} sent {x.to} {money(x.amount)}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </section>
        <p className="foot">Saved on this device.</p>
      </main>

      {confirm && <ConfirmDialog {...confirm} onClose={() => setConfirm(null)} />}
      <div className={`toast${toast ? ' on' : ''}`} role="status">
        {toast}
      </div>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'bad' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      {label}
      <b>{value}</b>
    </div>
  );
}

function StandardBuyIn({ value, dispatch }: { value: number; dispatch: (a: Action, m?: string) => void }) {
  const [draft, setDraft] = useState(toInput(value));
  useEffect(() => setDraft(toInput(value)), [value]);
  const commit = () => {
    const v = parseMoney(draft);
    if (!v || v <= 0) return setDraft(toInput(value));
    if (v !== value) dispatch({ type: 'setStandardBuyIn', amount: v }, `Standard buy-in is now ${money(v)}`);
  };
  return (
    <label className="stake">
      Standard buy-in $
      <input inputMode="decimal" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
    </label>
  );
}

function AddPlayer({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    onAdd(n);
    setName('');
  };
  return (
    <form className="add" onSubmit={submit}>
      <input placeholder="Add a player" autoComplete="off" aria-label="New player name" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="pri" type="submit">
        Add
      </button>
    </form>
  );
}

function PlayerCard({
  player: p,
  standard,
  act,
  onRemove,
  onError,
}: {
  player: Player;
  standard: number;
  act: (a: Action, m?: string) => void;
  onRemove: () => void;
  onError: (m: string) => void;
}) {
  const [otherOpen, setOtherOpen] = useState(false);
  const [other, setOther] = useState('');
  const [draft, setDraft] = useState(p.cashOut == null ? '' : toInput(p.cashOut));
  const cashRef = useRef<HTMLInputElement>(null);
  const n = net(p);

  // Keep the box in step with undo, but never rewrite it while someone is typing.
  useEffect(() => {
    if (document.activeElement !== cashRef.current) setDraft(p.cashOut == null ? '' : toInput(p.cashOut));
  }, [p.cashOut]);

  const addOther = (e: FormEvent) => {
    e.preventDefault();
    const v = parseMoney(other);
    if (!v || v <= 0) return onError('Enter an amount, e.g. 10');
    act({ type: 'addBuyIn', id: p.id, amount: v }, `${money(v)} buy-in for ${p.name}`);
    setOther('');
    setOtherOpen(false);
  };

  return (
    <div className="card">
      <div className="top">
        <div className="name">{p.name}</div>
        <div className="right">
          <div className={`net ${n == null || n === 0 ? 'zero' : n > 0 ? 'pos' : 'neg'}`}>{n == null ? '—' : signed(n)}</div>
          <button className="x" aria-label={`Remove ${p.name}`} onClick={onRemove}>
            ×
          </button>
        </div>
      </div>
      <div className="inout">
        In {money(totalIn(p))} · {p.buyIns.length} buy-in{p.buyIns.length === 1 ? '' : 's'}
      </div>
      <div className="chips">
        {p.buyIns.length === 0 && <span className="none">No buy-ins yet</span>}
        {p.buyIns.map((b, i) => (
          <button key={i} className="chip" aria-label={`Remove ${money(b)} buy-in`} onClick={() => act({ type: 'removeBuyIn', id: p.id, index: i }, `Removed a buy-in from ${p.name}`)}>
            {money(b)}
            <span>×</span>
          </button>
        ))}
      </div>
      <div className="row">
        <button className="pri" onClick={() => act({ type: 'addBuyIn', id: p.id, amount: standard }, `${money(standard)} buy-in for ${p.name}`)}>
          + {money(standard)}
        </button>
        <button onClick={() => setOtherOpen((o) => !o)}>+ Other amount</button>
      </div>
      {otherOpen && (
        <form className="other" onSubmit={addOther}>
          <input autoFocus inputMode="decimal" placeholder="Amount, e.g. 10" aria-label={`Other buy-in amount for ${p.name}`} value={other} onChange={(e) => setOther(e.target.value)} />
          <button className="pri" type="submit">
            Add
          </button>
        </form>
      )}
      <label className="cash">
        Cashed out $
        <input
          ref={cashRef}
          inputMode="decimal"
          placeholder="Chip count at the end"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            const s = e.target.value.trim();
            act({ type: 'setCashOut', id: p.id, amount: s === '' ? null : Math.max(0, parseMoney(s) ?? 0) });
          }}
        />
      </label>
    </div>
  );
}

function Transfers({ transfers }: { transfers: Transfer[] }) {
  if (!transfers.length) return <p className="none">Nobody owes anything yet.</p>;
  return (
    <>
      <p className="count">
        {transfers.length} e-transfer{transfers.length === 1 ? '' : 's'} settles everyone.
      </p>
      <ul className="pays">
        {transfers.map((x, i) => (
          <li key={i}>
            <span>
              <b>{x.from}</b> sends <b>{x.to}</b>
            </span>
            <span className="amt">{money(x.amount)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function ConfirmDialog({ title, text, buttons, onClose }: Confirm & { onClose: () => void }) {
  const last = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    last.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="box">
        <h2 id="dlg-title">{title}</h2>
        <p>{text}</p>
        <div className="actions end">
          {buttons.map((b, i) => (
            <button
              key={b.label}
              ref={i === buttons.length - 1 ? last : undefined}
              className={i === buttons.length - 1 ? 'pri' : ''}
              onClick={() => {
                onClose();
                b.onClick?.();
              }}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
