import { Link, usePath } from '../lib/router';
import { useView } from '../data/view';
import { useDemoAllowed } from '../data/store';
import { DemoSwitcher } from './DemoSwitcher';
import { SimNote } from './SimNote';

export function TopBar() {
  const v = useView();
  const home = usePath() === '/';
  // Signed-in organizers (checked in data/store.tsx) get a way back to their pages.
  const admin = useDemoAllowed();
  return (
    <header className="topbar">
      <div className="topbar-l">
        {v.live.length > 0 && !home && (
          <Link to="/" className="chip-live">
            <i />
            Live
          </Link>
        )}
        {admin && (
          <Link to="/admin" className="chip-admin">
            Admin
          </Link>
        )}
      </div>
      <Link to="/" className="brand">
        Turneu caritabil · Cornu
      </Link>
      <div className="topbar-r">
        <DemoSwitcher />
      </div>
      <SimNote />
    </header>
  );
}
