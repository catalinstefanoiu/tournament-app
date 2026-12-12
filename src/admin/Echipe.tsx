// Teams: quick entry (one name per line, each gets its own disc), then per team the name, the disc
// and the roster. Rosters freeze when the admin locks them in Setări, as the rulebook says.

import { useState } from 'react';
import type { Team } from '../domain/types';
import { useStore } from '../data/store';
import { useView } from '../data/view';
import { addTeams, removeTeam, setKit, setPlayers, updateTeam } from '../data/ops';
import { count } from '../lib/format';
import { Disc } from '../ui/Disc';
import { KitEditor } from '../ui/KitEditor';
import { IconClose, IconPlus } from '../ui/icons';
import { ConfirmButton } from './ui';

const MAX_PLAYERS = 12;

export default function Echipe() {
  const store = useStore();
  const v = useView();
  const [text, setText] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const started = v.matches.length > 0;

  const add = () => {
    store.update((t) => addTeams(t, text.split('\n')));
    setText('');
  };

  return (
    <>
      {!started && (
        <section className="f-card">
          <h2 className="f-title">Adaugă echipe</h2>
          <p className="f-hint">Câte un nume pe rând. Fiecare primește altă bilă; o schimbi apoi din listă. Echipele din formular apar aici după ce le aprobi.</p>
          <textarea className="ad-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Vulturii\nGloria\nTorpila'} aria-label="Numele echipelor, câte unul pe rând" />
          <button type="button" className="btn red" disabled={!text.trim()} onClick={add}>
            <IconPlus size={20} />
            Adaugă
          </button>
        </section>
      )}

      <section className="ad-group">
        <h2 className="ad-h">
          Echipele <span className="num">{v.teams.length}</span>
        </h2>
        {v.teams.length === 0 && <p className="empty">Nicio echipă încă.</p>}
        <ul className="ad-teamlist">
          {v.teams.map((team) => (
            <li key={team.id} className={open === team.id ? 'open' : ''}>
              <button type="button" className="ad-team-row" aria-expanded={open === team.id} onClick={() => setOpen((o) => (o === team.id ? null : team.id))}>
                <Disc kit={team.kit} size={40} />
                <span>
                  <b>{team.name}</b>
                  <small>{team.players.length ? count(team.players.length, 'jucător', 'jucători') : 'fără lot'}</small>
                </span>
                <i aria-hidden="true">{open === team.id ? '▴' : '▾'}</i>
              </button>
              {open === team.id && <TeamEditor key={team.id} team={team} started={started} onRemoved={() => setOpen(null)} />}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

type Row = { id?: string; name: string; no: string };
const rowsOf = (team: Team): Row[] => team.players.map((p) => ({ id: p.id, name: p.name, no: p.no === undefined ? '' : String(p.no) }));

function TeamEditor({ team, started, onRemoved }: { team: Team; started: boolean; onRemoved: () => void }) {
  const store = useStore();
  const v = useView();
  const locked = v.t.rostersLocked;
  const [name, setName] = useState(team.name);
  const [rows, setRows] = useState<Row[]>(() => rowsOf(team));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const others = v.teams.filter((x) => x.id !== team.id);
  const dirty = name.trim() !== team.name || JSON.stringify(rows) !== JSON.stringify(rowsOf(team));

  const save = () => {
    const n = name.trim().replace(/\s+/g, ' ');
    if (n.length < 2) return setError('Scrie numele echipei.');
    if (others.some((x) => x.name.toLowerCase() === n.toLowerCase())) return setError('Există deja o echipă cu acest nume.');
    const players = rows.map((r) => ({ id: r.id, name: r.name, no: r.no.trim() ? Number(r.no) : null }));
    store.update((t) => {
      const renamed = n === team.name ? t : updateTeam(t, team.id, { name: n });
      return locked ? renamed : setPlayers(renamed, team.id, players);
    });
    setError(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const setRow = (i: number, p: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...p } : r)));

  return (
    <div className="ad-team-edit">
      <label className="f-field">
        <span>Numele</span>
        <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} autoComplete="off" />
      </label>

      <div className="f-field">
        <span>Lotul</span>
        {locked && <small>Loturile sunt blocate din Setări: jucătorii nu se mai schimbă.</small>}
        <ol className="ad-roster">
          {rows.map((r, i) => (
            <li key={r.id ?? `new${i}`}>
              <input className="ad-no num" value={r.no} inputMode="numeric" maxLength={2} placeholder="nr" aria-label={`Numărul jucătorului ${i + 1}`} disabled={locked} onChange={(e) => setRow(i, { no: e.target.value.replace(/\D/g, '') })} />
              <input value={r.name} maxLength={24} placeholder="Prenume I." aria-label={`Jucătorul ${i + 1}`} disabled={locked} onChange={(e) => setRow(i, { name: e.target.value })} autoComplete="off" />
              {!locked && (
                <button type="button" className="f-x" aria-label={`Scoate jucătorul ${i + 1}`} onClick={() => setRows((rs) => rs.filter((_, k) => k !== i))}>
                  <IconClose size={18} />
                </button>
              )}
            </li>
          ))}
        </ol>
        {!locked && rows.length < MAX_PLAYERS && (
          <button type="button" className="btn ghost ad-add" onClick={() => setRows((rs) => [...rs, { name: '', no: '' }])}>
            <IconPlus size={18} />
            Adaugă jucător
          </button>
        )}
      </div>

      {error && (
        <p className="f-err" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="btn ink" disabled={!dirty} onClick={save}>
        {saved ? 'Salvat' : 'Salvează numele și lotul'}
      </button>

      <div className="f-field">
        <span>Bila (se salvează imediat)</span>
        <KitEditor value={team.kit} onChange={(k) => store.update((t) => setKit(t, team.id, k))} others={others} />
      </div>

      {!started && (
        <ConfirmButton
          confirm="Apasă din nou: se șterge"
          onConfirm={() => {
            store.update((t) => removeTeam(t, team.id));
            onRemoved();
          }}
        >
          Șterge echipa
        </ConfirmButton>
      )}
    </div>
  );
}
