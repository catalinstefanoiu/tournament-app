import { useMemo } from 'react';
import type { Match } from '../domain/types';
import { KO_STAGES } from '../domain/match';
import { createKnockout } from '../domain/bracket';
import { provisionalSeeds, undecidedAtCut } from '../domain/standings';
import { estimateStarts } from '../domain/schedule';
import { useView } from '../data/view';
import { useNow } from '../lib/useNow';
import { Field } from '../ui/Field';
import { RisingTitle, SectionTitle } from '../ui/bits';
import { Bracket } from '../ui/Bracket';
import { MatchCard } from '../ui/MatchCard';

export default function Eliminatorii() {
  const v = useView();
  const now = useNow(30_000);
  const times = useMemo(() => estimateStarts(v.t, now), [v.t, now]);
  const real = v.matches.filter((m) => KO_STAGES.includes(m.stage));
  const provisional = real.length === 0;
  const ko = useMemo(() => {
    const list = provisional ? createKnockout(provisionalSeeds(v.standings, v.t.qualifiers), v.t.qualifiers, 0) : real;
    return Object.fromEntries(list.map((m) => [m.id, m])) as Record<string, Match>;
  }, [provisional, real, v.standings, v.t.qualifiers]);

  return (
    <Field tone="red">
      <RisingTitle lines={['Eliminatorii']} />
      {provisional && (
        <p className="note on-color">
          {undecidedAtCut(v.standings, v.t.qualifiers).size > 0
            ? 'Locurile marcate cu ? se decid prin departajare'
            : v.standings.complete
              ? 'Așa arată sferturile'
              : v.standings.started
                ? 'Dacă grupele s-ar termina acum'
                : 'Sferturile: locul 1 cu 8, 4 cu 5, 2 cu 7, 3 cu 6'}
        </p>
      )}
      <Bracket ko={ko} provisional={provisional} />
      <p className="legend on-color">Locurile 1 și 2 se pot întâlni doar în finală. La egal: câte 3 penalty-uri, apoi obligatea.</p>
      {!provisional && (
        <section className="sec">
          <SectionTitle>Programul</SectionTitle>
          <div className="cards">
            {real.map((m) => (
              <MatchCard key={m.id} m={m} when={times.get(m.slot)} />
            ))}
          </div>
        </section>
      )}
    </Field>
  );
}
