import { useEffect, useState } from 'react';
import { now as clockNow, speed } from './clock';

/** Current time, refreshed every `ms` (of the app's clock) while the page is visible. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => clockNow());
  useEffect(() => {
    let id: number | undefined;
    // A faster clock (the simulation) refreshes more often in real time, but not more than 4 times a second.
    const every = Math.max(250, Math.round(ms / speed()));
    const start = () => {
      stop();
      setNow(clockNow());
      id = window.setInterval(() => setNow(clockNow()), every);
    };
    const stop = () => {
      if (id !== undefined) window.clearInterval(id);
      id = undefined;
    };
    const onVis = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ms]);
  return now;
}
