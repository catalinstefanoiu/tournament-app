// Settings: the tournament's details (shown on the site and used for the schedule), the format,
// the roster lock, and who the organizers are.

import { useState, type FormEvent } from 'react';
import type { Tournament } from '../domain/types';
import { useStore } from '../data/store';
import { useView } from '../data/view';
import { same } from '../data/patch';
import { Segmented } from '../ui/bits';
import { ConfirmButton } from './ui';
import { addAdmin, removeAdmin, useAdmins } from './remote';
import { Qr, SITE_URL } from '../ui/Qr';
import { Link } from '../lib/router';

type Form = Pick<Tournament, 'name' | 'date' | 'venue' | 'start' | 'matchMin' | 'breakMin' | 'fee' | 'capacity' | 'qualifiers' | 'rostersLocked'>;

const pickForm = (t: Tournament): Form => ({
  name: t.name,
  date: t.date,
  venue: t.venue,
  start: t.start,
  matchMin: t.matchMin,
  breakMin: t.breakMin,
  fee: t.fee,
  capacity: t.capacity,
  qualifiers: t.qualifiers,
  rostersLocked: t.rostersLocked,
});

const CAPACITIES = [8, 10, 12, 14, 16];

export default function Setari({ email }: { email: string | null }) {
  const store = useStore();
  const v = useView();
  const [f, setF] = useState<Form>(() => pickForm(v.t));
  const [saved, setSaved] = useState(false);
  const started = v.matches.length > 0;
  const dirty = !same(f, pickForm(v.t));
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const minutes = (s: string, d: number) => {
    const n = Math.round(Number(s));
    return Number.isFinite(n) && n > 0 ? Math.min(n, 60) : d;
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    const clean: Form = { ...f, name: f.name.trim() || v.t.name, venue: f.venue.trim(), fee: f.fee.trim() };
    store.update((t) => ({ ...t, ...clean }));
    setF(clean);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <>
      <form className="f-card" onSubmit={save}>
        <h2 className="f-title">Turneul</h2>
        <label className="f-field">
          <span>Numele</span>
          <input value={f.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <div className="ad-two">
          <label className="f-field">
            <span>Data</span>
            <input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label className="f-field">
            <span>Ora de start</span>
            <input type="time" value={f.start} onChange={(e) => set({ start: e.target.value })} />
          </label>
        </div>
        <label className="f-field">
          <span>Sala</span>
          <input value={f.venue} maxLength={60} onChange={(e) => set({ venue: e.target.value })} />
        </label>
        <div className="ad-two">
          <label className="f-field">
            <span>Un meci (minute)</span>
            <input type="number" inputMode="numeric" min={5} max={60} value={f.matchMin} onChange={(e) => set({ matchMin: minutes(e.target.value, f.matchMin) })} />
          </label>
          <label className="f-field">
            <span>Pauză între meciuri</span>
            <input type="number" inputMode="numeric" min={0} max={30} value={f.breakMin} onChange={(e) => set({ breakMin: Math.max(0, Math.min(30, Math.round(Number(e.target.value)) || 0)) })} />
          </label>
        </div>
        <label className="f-field">
          <span>Donație minimă recomandată</span>
          <input value={f.fee} maxLength={60} placeholder="de exemplu 300 lei / echipă" onChange={(e) => set({ fee: e.target.value })} />
          <small>Apare pe prima pagină și în formularul de înscriere. Gol = nu apare.</small>
        </label>

        <div className="f-field">
          <span>Locuri (echipe)</span>
          <Segmented label="Câte echipe" value={String(f.capacity)} onChange={(c) => set({ capacity: Number(c) })} options={CAPACITIES.map((c) => ({ value: String(c), label: String(c) }))} />
          {started && <small>Turneul a început: schimbarea nu mai afectează meciurile deja generate.</small>}
        </div>
        <div className="f-field">
          <span>Merg mai departe</span>
          <Segmented
            label="Câte echipe merg în eliminatorii"
            value={String(f.qualifiers) as '8' | '4'}
            onChange={(q) => set({ qualifiers: q === '4' ? 4 : 8 })}
            options={[
              { value: '8', label: '8 · sferturi' },
              { value: '4', label: '4 · semifinale' },
            ]}
          />
        </div>
        <label className="ad-check">
          <input type="checkbox" checked={f.rostersLocked} onChange={(e) => set({ rostersLocked: e.target.checked })} />
          <span>
            <b>Loturile sunt blocate</b>
            Jucătorii nu se mai pot schimba. Bifează la începutul turneului, cum scrie în regulament.
          </span>
        </label>

        <button type="submit" className="btn ink big" disabled={!dirty}>
          {saved ? 'Salvat' : 'Salvează'}
        </button>
      </form>

      <section className="f-card ad-share">
        <h2 className="f-title">Linkul și codul QR</h2>
        <p className="f-hint">Pune codul la intrarea în sală: oamenii îl scanează și văd scorurile live pe telefon.</p>
        <div className="ad-qr">
          <Qr size={240} />
        </div>
        <p className="ad-link">{SITE_URL.replace('https://', '')}</p>
        <p className="f-hint">
          Pentru ecranul din sală, deschide pe laptopul legat la televizor <b>{SITE_URL.replace('https://', '')}/tv</b> și apasă „Ecran complet”. Același cod
          apare și pe ecran, jos.
        </p>
        <Link to="/tv" className="btn ink">
          Deschide modul TV
        </Link>
      </section>

      <Cleanup />

      {email ? (
        <Admins me={email} />
      ) : (
        <section className="f-card">
          <h2 className="f-title">Organizatorii</h2>
          <p className="f-hint">Pe datele reale adaugi aici emailul Google al altui organizator, ca să poată trece și el scoruri.</p>
        </section>
      )}
    </>
  );
}

function Admins({ me }: { me: string }) {
  const rows = useAdmins(true);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const x = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) return setError('Scrie o adresă de email validă.');
    setBusy(true);
    setError(null);
    try {
      await addAdmin(x, me);
      setEmail('');
    } catch {
      setError('Nu s-a putut adăuga. Reîncearcă.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="f-card">
      <h2 className="f-title">Organizatorii</h2>
      <p className="f-hint">Intră pe pagina de organizatori cu contul Google care are emailul de pe listă.</p>
      <ul className="ad-admins">
        {rows === null && <li className="empty">Se încarcă…</li>}
        {rows?.map((r) => (
          <li key={r.email}>
            <span>{r.email}</span>
            {r.email === me ? (
              <i>tu</i>
            ) : (
              <ConfirmButton confirm="Sigur?" onConfirm={() => removeAdmin(r.email).catch(() => setError('Nu s-a putut scoate. Reîncearcă.'))}>
                Scoate
              </ConfirmButton>
            )}
          </li>
        ))}
      </ul>
      <form className="ad-add-admin" onSubmit={add}>
        <input type="email" inputMode="email" autoComplete="off" placeholder="email@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Emailul noului organizator" />
        <button type="submit" className="btn red" disabled={busy || !email.trim()}>
          Adaugă
        </button>
      </form>
      {error && (
        <p className="f-err" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/** After the rehearsal: wipe the test matches (and, if wanted, the test teams). */
function Cleanup() {
  const store = useStore();
  const v = useView();
  const nTies = Object.keys(v.t.tieBreaks).length;
  if (!v.matches.length && !nTies && !v.teams.length) return null;
  return (
    <section className="f-card">
      <h2 className="f-title">După repetiție</h2>
      <p className="f-hint">
        Acum sunt {v.teams.length} echipe și {v.matches.length} meciuri. Șterge ce ai pus de probă ca turneul să pornească curat. Înscrierile din formular nu se
        ating.
      </p>
      <ConfirmButton
        disabled={!v.matches.length && !nTies}
        confirm="Apasă din nou: se șterg toate meciurile"
        onConfirm={() => store.update((t) => ({ ...t, matches: {}, tieBreaks: {}, delay: null }))}
      >
        Șterge meciurile și departajările
      </ConfirmButton>
      <ConfirmButton
        disabled={!v.teams.length}
        confirm="Apasă din nou: se șterg echipele și meciurile"
        onConfirm={() => store.update((t) => ({ ...t, teams: {}, matches: {}, tieBreaks: {}, delay: null }))}
      >
        Șterge tot: echipe și meciuri
      </ConfirmButton>
    </section>
  );
}
