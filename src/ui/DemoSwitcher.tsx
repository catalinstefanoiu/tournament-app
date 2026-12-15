// Picks the moment of the tournament the demo data shows (and, while developing, switches back to the
// real data). On the real site: shown in demo mode (organizers only) and in the organizers' pages.
import { SCENARIOS } from '../data/demo';
import { useDemoAllowed, useStore } from '../data/store';
import { firebaseConfig } from '../data/firebaseConfig';
import { navigate } from '../lib/router';

export function DemoSwitcher({ always = false }: { always?: boolean }) {
  const store = useStore();
  const allowed = useDemoAllowed();
  if (store.source !== 'demo' && !allowed && !always) return null;
  // Visitors of the simulation get its note instead (ui/SimNote), not the organizers' switcher.
  if (store.scenario === 'simulare' && !allowed && !always) return null;
  return (
    <label className="demo-sw">
      <span aria-hidden="true">{store.source === 'demo' ? 'Demo ▾' : 'Live ▾'}</span>
      <select
        aria-label="Ce date arată site-ul"
        value={store.scenario ?? 'live'}
        onChange={(e) =>
          navigate(e.target.value === 'live' ? `${location.pathname}?` : `${location.pathname}?demo=${e.target.value}`, { replace: true, keepScroll: true })
        }
      >
        {firebaseConfig && <option value="live">Date reale</option>}
        {SCENARIOS.map((s) => (
          <option key={s.id} value={s.id}>
            Demo: {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}
