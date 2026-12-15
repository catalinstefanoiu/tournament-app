import { lazy, Suspense, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { matchRoute, usePath } from './lib/router';
import { WIPE } from './lib/motion';
import { TabBar } from './ui/TabBar';
import { Field } from './ui/Field';
import { RisingTitle } from './ui/bits';
import { Link } from './lib/router';
import Acum from './pages/Acum';
import Clasament from './pages/Clasament';
import Meciuri from './pages/Meciuri';
import Eliminatorii from './pages/Eliminatorii';
import Echipa from './pages/Echipa';
import Regulament from './pages/Regulament';
import Inscriere from './pages/Inscriere';
import { Waiting } from './pages/Waiting';
import { useSnap } from './data/store';
import { RoundTwoPopup } from './ui/RoundTwoPopup';
import { SimNote } from './ui/SimNote';

// Visitors never download the admin code.
const Admin = lazy(() => import('./admin/Admin'));
const TvPage = lazy(() => import('./pages/Tv'));
const tv = () => (
  <Suspense fallback={null}>
    <TvPage />
  </Suspense>
);
const admin = (section?: string) => (
  <Suspense fallback={null}>
    <Admin section={section} />
  </Suspense>
);

const ROUTES: [string, (p: Record<string, string>) => ReactNode][] = [
  ['/', () => <Acum />],
  ['/clasament', () => <Clasament />],
  ['/meciuri', () => <Meciuri />],
  ['/eliminatorii', () => <Eliminatorii />],
  ['/echipa/:id', (p) => <Echipa id={p.id} />],
  ['/regulament', () => <Regulament />],
  ['/inscriere', () => <Inscriere />],
  ['/tv', () => tv()],
  ['/admin', () => admin()],
  ['/admin/:section', (p) => admin(p.section)],
];

function NotFound() {
  return (
    <Field tone="paper">
      <RisingTitle lines={['Pagina nu există']} />
      <Link to="/" className="btn ink">
        Înapoi la turneu
      </Link>
    </Field>
  );
}

export default function App() {
  const path = usePath();
  const reduce = useReducedMotion();
  let page: ReactNode = null;
  for (const [pattern, render] of ROUTES) {
    const params = matchRoute(pattern, path);
    if (params) {
      page = render(params);
      break;
    }
  }
  const inAdmin = path.startsWith('/admin');
  const inTv = path === '/tv';
  // Visitors wait for the tournament data (the rulebook needs none); the admin pages handle it.
  const snap = useSnap();
  if (!inAdmin && path !== '/regulament' && snap.status !== 'ready') page = <Waiting status={snap.status} />;
  const key = inAdmin ? '/admin' : snap.status === 'ready' || path === '/regulament' ? path : 'wait';

  return (
    <MotionConfig reducedMotion="user">
      <div className={`stack ${inAdmin || inTv ? 'no-tabs' : ''}`}>
        <AnimatePresence initial={false}>
          <motion.div
            key={key}
            className="page"
            style={{ zIndex: 2 }}
            initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)', transitionEnd: { clipPath: 'none' } }}
            exit={{ zIndex: 1, opacity: 0.99 }}
            transition={WIPE}
          >
            {page ?? <NotFound />}
          </motion.div>
        </AnimatePresence>
      </div>
      {!inAdmin && !inTv && <TabBar path={path} />}
      {snap.status === 'ready' && !inTv && <RoundTwoPopup />}
      {inTv && <SimNote tv />}
    </MotionConfig>
  );
}
