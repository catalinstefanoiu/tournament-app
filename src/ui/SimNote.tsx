// Tells visitors of the self-playing simulation that nothing they see is real.
import { useStore } from '../data/store';
import { SIM_CYCLE } from '../data/sim';

export function SimNote({ tv = false }: { tv?: boolean }) {
  const store = useStore();
  if (store.scenario !== 'simulare') return null;
  return (
    <p className={tv ? 'sim-note sim-note-tv' : 'sim-note'} role="note">
      <b>Simulare</b> Echipe și scoruri inventate · se reia la {Math.round(SIM_CYCLE / 60_000)} min
    </p>
  );
}
