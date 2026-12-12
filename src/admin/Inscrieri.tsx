// Registrations: open or close the form, then approve, wait-list or turn down each team. Teams from
// the commune come first, then by the time they registered. Approving makes the team public.

import { useMemo, useState } from 'react';
import type { RegStatus, RegistrationMode } from '../domain/types';
import { sameLook } from '../domain/kits';
import { useStore } from '../data/store';
import { useView } from '../data/view';
import { teamFromRegistration } from '../data/ops';
import { explain } from '../data/live';
import { count } from '../lib/format';
import { Segmented } from '../ui/bits';
import { Disc } from '../ui/Disc';
import { ConfirmButton, phoneLabel, whenLabel } from './ui';
import { useRegistrations, type RegRow } from './remote';

const MODE_HINT: Record<RegistrationMode, string> = {
  closed: 'Formularul de pe site nu primește înscrieri.',
  local: 'Au prioritate echipele din comuna Cornu. Și cele din afară se pot înscrie, dar le ții pe lista de așteptare.',
  open: 'Se poate înscrie oricine, până se ocupă locurile.',
};

const GROUPS: [RegStatus, string][] = [
  ['pending', 'De aprobat'],
  ['waitlist', 'Pe lista de așteptare'],
  ['approved', 'Aprobate'],
  ['rejected', 'Respinse'],
];

export default function Inscrieri() {
  const store = useStore();
  const v = useView();
  const { rows, error, src } = useRegistrations();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const full = v.teams.length >= v.t.capacity;
  const started = v.matches.length > 0;

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg(explain(e));
    } finally {
      setBusy(null);
    }
  };

  const groups = useMemo(() => {
    const sorted = [...(rows ?? [])].sort((a, b) => Number(b.isLocal) - Number(a.isLocal) || a.createdAt - b.createdAt);
    return GROUPS.map(([status, label]) => ({ status, label, rows: sorted.filter((r) => r.status === status) }));
  }, [rows]);

  return (
    <>
      <section className="f-card">
        <h2 className="f-title">Formularul de înscriere</h2>
        <Segmented
          label="Cine se poate înscrie"
          value={v.t.registration}
          onChange={(mode) => store.update((t) => ({ ...t, registration: mode }))}
          options={[
            { value: 'closed', label: 'Închis' },
            { value: 'local', label: 'Comuna' },
            { value: 'open', label: 'Toți' },
          ]}
        />
        <p className="f-hint">{MODE_HINT[v.t.registration]}</p>
        <p className="ad-count">
          <b className="num">
            {v.teams.length}/{v.t.capacity}
          </b>
          locuri ocupate
        </p>
        {full && !started && <p className="ad-warn">Toate locurile sunt ocupate. Ca să mai primești o echipă, mărește numărul de locuri din Setări.</p>}
      </section>

      {(msg || error) && (
        <p className="ad-error" role="alert">
          {msg ?? error}
        </p>
      )}
      {rows === null && !error && <p className="empty">Se încarcă înscrierile…</p>}
      {rows?.length === 0 && <p className="empty">Nicio înscriere încă.</p>}

      {groups
        .filter((g) => g.rows.length)
        .map((g) => (
          <section key={g.status} className="ad-group">
            <h2 className="ad-h">
              {g.label} <span className="num">{g.rows.length}</span>
            </h2>
            <ul className="ad-regs">
              {g.rows.map((r) => (
                <RegCard
                  key={r.id}
                  r={r}
                  busy={busy === r.id}
                  canApprove={!full && !started}
                  started={started}
                  onApprove={() => run(r.id, () => src.approve(r, teamFromRegistration(store.snap().t, r)))}
                  onStatus={(s) => run(r.id, () => src.setStatus(r, s))}
                  onUnapprove={() => run(r.id, () => src.unapprove(r))}
                  onRemove={() => run(r.id, () => src.remove(r))}
                />
              ))}
            </ul>
          </section>
        ))}

      {!!rows?.length && (
        <section className="f-card ad-danger">
          <h2 className="f-title">După turneu</h2>
          <p className="f-hint">Șterge toate înscrierile, cu numerele de telefon, cum scrie în formular. Echipele și rezultatele rămân pe site.</p>
          <ConfirmButton className="btn ghost" confirm="Apasă din nou: se șterge tot" onConfirm={() => run('all', () => src.removeAll(rows))} disabled={busy === 'all'}>
            Șterge datele de contact
          </ConfirmButton>
        </section>
      )}
    </>
  );
}

function RegCard({
  r,
  busy,
  canApprove,
  started,
  onApprove,
  onStatus,
  onUnapprove,
  onRemove,
}: {
  r: RegRow;
  busy: boolean;
  canApprove: boolean;
  started: boolean;
  onApprove: () => void;
  onStatus: (s: Exclude<RegStatus, 'approved'>) => void;
  onUnapprove: () => void;
  onRemove: () => void;
}) {
  const v = useView();
  const [open, setOpen] = useState(false);
  const others = v.teams.filter((t) => t.id !== r.teamId);
  const sameName = others.find((t) => t.name.trim().toLowerCase() === r.team.trim().toLowerCase());
  const sameDisc = others.find((t) => sameLook(t.kit, r.kit));
  const waiting = r.status === 'pending' || r.status === 'waitlist';

  return (
    <li className={`ad-reg s-${r.status}`} aria-busy={busy}>
      <div className="ad-reg-head">
        <Disc kit={r.kit} size={46} />
        <span className="ad-reg-name">
          <b>{r.team}</b>
          <small>
            <span className={`ad-tag ${r.isLocal ? 'local' : ''}`}>{r.isLocal ? 'Din comună' : 'Din afara comunei'}</span> {whenLabel(r.createdAt)}
          </small>
        </span>
      </div>
      <div className="ad-reg-cap">
        <span>
          Căpitan: <b>{r.captain}</b>
        </span>
        <a className="btn ghost" href={`tel:${r.phone}`}>
          Sună · {phoneLabel(r.phone)}
        </a>
      </div>
      <button type="button" className="ad-reg-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {count(r.players.length, 'jucător', 'jucători')} {open ? '▴' : '▾'}
      </button>
      {open && (
        <ol className="ad-reg-players">
          {r.players.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ol>
      )}
      {waiting && sameName && <p className="ad-warn">Există deja o echipă cu numele „{sameName.name}”. Vorbește cu căpitanul înainte să aprobi.</p>}
      {waiting && sameDisc && <p className="ad-note-sm">Bila seamănă cu a echipei {sameDisc.name}. O poți schimba din Echipe după aprobare.</p>}

      <div className="ad-reg-actions">
        {waiting && (
          <button type="button" className="btn sun" disabled={busy || !canApprove || !!sameName} onClick={onApprove}>
            Aprobă
          </button>
        )}
        {r.status === 'pending' && (
          <button type="button" className="btn ghost" disabled={busy} onClick={() => onStatus('waitlist')}>
            Așteptare
          </button>
        )}
        {waiting && (
          <ConfirmButton confirm="Sigur respingi?" onConfirm={() => onStatus('rejected')} disabled={busy}>
            Respinge
          </ConfirmButton>
        )}
        {r.status === 'approved' && (
          <>
            <span className="ad-in">În turneu</span>
            {!started && (
              <ConfirmButton confirm="Sigur o scoți?" onConfirm={onUnapprove} disabled={busy}>
                Scoate din turneu
              </ConfirmButton>
            )}
          </>
        )}
        {r.status === 'rejected' && (
          <>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => onStatus('pending')}>
              Repune
            </button>
            <ConfirmButton confirm="Sigur ștergi?" onConfirm={onRemove} disabled={busy}>
              Șterge
            </ConfirmButton>
          </>
        )}
      </div>
    </li>
  );
}
