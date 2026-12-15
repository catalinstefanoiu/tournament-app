// The organizers' side. On real data: Google sign-in, and only accounts listed in /admins get in.
// Then four sections: the match console, registrations, teams and settings. Loaded separately, so
// visitors never download any of it.

import { useState, type ReactNode } from 'react';
import { useSnap, useStore } from '../data/store';
import { DemoSwitcher } from '../ui/DemoSwitcher';
import { useView } from '../data/view';
import { newTournament } from '../data/normalize';
import { FIRST_TOURNAMENT_ID } from '../data/firebaseConfig';
import { Link } from '../lib/router';
import { useFieldColor } from '../ui/Field';
import { IconBack } from '../ui/icons';
import { signInWithGoogle, signOutAdmin, useAdminState } from './auth';
import Consola from './Consola';
import Inscrieri from './Inscrieri';
import Echipe from './Echipe';
import Setari from './Setari';
import Turneu from './Turneu';

const SECTIONS = [
  { id: 'meci', label: 'Meci' },
  { id: 'turneu', label: 'Turneu' },
  { id: 'inscrieri', label: 'Înscrieri' },
  { id: 'echipe', label: 'Echipe' },
  { id: 'setari', label: 'Setări' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

export default function Admin({ section }: { section?: string }) {
  useFieldColor('paper');
  const store = useStore();
  return store.source === 'demo' ? <Shell section={section} email={null} /> : <LiveGate section={section} />;
}

function Frame({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="admin f-paper">
      <header className="ad-top">
        <Link to="/" className="ad-back">
          <IconBack size={20} />
          Site
        </Link>
        <b>Organizatori</b>
        <span className="ad-top-r">{right}</span>
      </header>
      {children}
    </div>
  );
}

function LiveGate({ section }: { section?: string }) {
  const s = useAdminState();
  if (s.kind === 'loading')
    return (
      <Frame>
        <p className="empty">Se verifică contul…</p>
      </Frame>
    );
  if (s.kind === 'out') return <Login />;
  if (s.kind === 'denied') return <Denied email={s.email} />;
  return <Shell section={section} email={s.email} />;
}

function GoogleButton({ again }: { again?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      if (again) await signOutAdmin();
      await signInWithGoogle();
    } catch {
      setError('Nu s-a putut intra. Încearcă din nou.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="btn ink big" disabled={busy} onClick={go}>
        {again ? 'Intră cu alt cont' : 'Intră cu Google'}
      </button>
      {error && (
        <p className="f-err" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function Login() {
  return (
    <Frame>
      <section className="ad-login">
        <h1>Intră ca organizator</h1>
        <p>Doar organizatorii trec scorurile și aprobă echipele. Cine doar urmărește turneul nu are nevoie de cont.</p>
        <GoogleButton />
      </section>
    </Frame>
  );
}

function Denied({ email }: { email: string }) {
  return (
    <Frame>
      <section className="ad-login">
        <h1>Nu ai acces</h1>
        <p>
          Contul <b>{email}</b> nu e pe lista organizatorilor. Roagă un organizator să te adauge din <i>Setări</i>, apoi intră din nou.
        </p>
        <GoogleButton again />
        <button type="button" className="btn ghost" onClick={() => signOutAdmin()}>
          Ieși din cont
        </button>
      </section>
    </Frame>
  );
}

function SyncChip() {
  const store = useStore();
  const snap = useSnap();
  if (store.source === 'demo') return <DemoSwitcher always />;
  if (snap.pending) return <span className="ad-chip wait">Se salvează…</span>;
  return <span className="ad-chip ok">Salvat</span>;
}

function Shell({ section, email }: { section?: string; email: string | null }) {
  const store = useStore();
  const snap = useSnap();
  const v = useView();
  const current: SectionId = SECTIONS.some((s) => s.id === section) ? (section as SectionId) : v.phase === 'before' ? 'inscrieri' : 'meci';

  let body: ReactNode;
  if (store.source === 'live' && snap.status === 'missing') body = <Setup />;
  else if (snap.status === 'loading') body = <p className="empty">Se încarcă…</p>;
  else if (snap.status === 'error') body = <p className="empty">Nu ne-am putut conecta la baza de date. Verifică internetul și reîncarcă pagina.</p>;
  else if (current === 'meci') body = <Consola />;
  else if (current === 'turneu') body = <Turneu />;
  else if (current === 'inscrieri') body = <Inscrieri />;
  else if (current === 'echipe') body = <Echipe />;
  else body = <Setari email={email} />;

  return (
    <Frame right={<SyncChip />}>
      <nav className="ad-nav" aria-label="Secțiuni pentru organizatori">
        {SECTIONS.map((s) => (
          <Link key={s.id} to={`/admin/${s.id}`} replace className={s.id === current ? 'on' : ''} aria-current={s.id === current ? 'page' : undefined}>
            {s.label}
          </Link>
        ))}
      </nav>
      {snap.error && (
        <p className="ad-error" role="alert">
          {snap.error}
          <button type="button" onClick={() => store.clearError()}>
            OK
          </button>
        </p>
      )}
      {body}
      {email && (
        <p className="ad-demo">
          Vrei să încerci fără să atingi turneul? <DemoSwitcher always />
        </p>
      )}
      {email && (
        <footer className="ad-foot">
          Conectat ca {email}
          <button type="button" onClick={() => signOutAdmin()}>
            Ieși
          </button>
        </footer>
      )}
    </Frame>
  );
}

function Setup() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const { createTournament, explain } = await import('../data/live');
      await createTournament(newTournament(FIRST_TOURNAMENT_ID)).catch((e) => {
        throw new Error(explain(e));
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ceva n-a mers. Reîncearcă.');
      setBusy(false);
    }
  };
  return (
    <section className="f-card ad-setup">
      <h2 className="f-title">Primul pas</h2>
      <p>
        Baza de date e goală. Creează turneul cu setările de bază: 23 decembrie, Sala de sport Cornu, ora 10:00, 12 locuri, înscrierile închise. Le poți schimba
        apoi din <i>Setări</i>.
      </p>
      <button type="button" className="btn red big" disabled={busy} onClick={create}>
        Creează turneul
      </button>
      {error && (
        <p className="f-err" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
