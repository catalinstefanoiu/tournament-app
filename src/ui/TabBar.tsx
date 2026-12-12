import { motion } from 'motion/react';
import { Link } from '../lib/router';
import { useView } from '../data/view';
import { EASE_EXPO } from '../lib/motion';
import { IconBall, IconCup, IconLive, IconTable } from './icons';

const TABS = [
  { to: '/', label: 'Acum', Icon: IconLive },
  { to: '/clasament', label: 'Clasament', Icon: IconTable },
  { to: '/meciuri', label: 'Meciuri', Icon: IconBall },
  { to: '/eliminatorii', label: 'Tablou', Icon: IconCup },
];

export function TabBar({ path }: { path: string }) {
  const live = useView().live.length > 0;
  return (
    <nav className="tabbar" aria-label="Secțiuni">
      <div className="tabbar-in">
        {TABS.map(({ to, label, Icon }) => {
          const on = to === '/' ? path === '/' : path.startsWith(to);
          return (
            <Link key={to} to={to} className={`tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
              <span className="tab-icon">
                {on && <motion.span layoutId="tab-pill" className="tab-pill" transition={{ duration: 0.4, ease: EASE_EXPO }} />}
                <Icon size={22} />
                {to === '/' && live && <i className="tab-live" />}
              </span>
              <span className="tab-label">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
