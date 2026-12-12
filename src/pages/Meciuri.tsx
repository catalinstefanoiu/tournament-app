import { useMemo, useState } from 'react';
import type { Match } from '../domain/types';
import { computeStandings } from '../domain/standings';
import { estimateStarts } from '../domain/schedule';
import { useView } from '../data/view';
import { useNow } from '../lib/useNow';
import { pts } from '../lib/format';
import { Field } from '../ui/Field';
import { RisingTitle, SectionTitle, Segmented } from '../ui/bits';
import { MatchCard } from '../ui/MatchCard';

type Tab = 'r1' | 'r2' | 'ko';

export default function Meciuri() {
  const v = useView();
  const now = useNow(30_000);
  const times = useMemo(() => estimateStarts(v.t, now), [v.t, now]);
  const has = (s: Tab) => v.matches.some((m) => (s === 'ko' ? !['r1', 'r2'].includes(m.stage) : m.stage === s));
  const [tab, setTab] = useState<Tab>(() => (has('ko') ? 'ko' : has('r2') ? 'r2' : 'r1'));
  const list = v.matches.filter((m) => (tab === 'ko' ? !['r1', 'r2'].includes(m.stage) : m.stage === tab));

  // Round 2 is grouped by the points each pair brought from round 1, like the columns in the video.
  const r1pts = useMemo(() => new Map(computeStandings(v.t, { stages: ['r1'] }).rows.map((r) => [r.team, r.pts])), [v.t]);
  const groups = useMemo(() => {
    const out: { key: string; label: string; items: Match[] }[] = [];
    for (const m of list) {
      const s = v.sides(m);
      const [x, y] = [r1pts.get(s.home ?? '') ?? 0, r1pts.get(s.away ?? '') ?? 0].sort((p, q) => q - p);
      const key = `${x}-${y}`;
      const label = x === y ? `Echipe cu ${pts(x)}` : `${pts(x)} cu ${pts(y)}`;
      const g = out.find((o) => o.key === key) ?? out[out.push({ key, label, items: [] }) - 1];
      g.items.push(m);
    }
    return out.sort((p, q) => q.key.localeCompare(p.key));
  }, [list, r1pts, v]);

  return (
    <Field tone="teal">
      <RisingTitle lines={['Meciuri']} />
      <Segmented
        label="Etapa"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'r1', label: 'Etapa 1' },
          { value: 'r2', label: 'Etapa 2' },
          { value: 'ko', label: 'Eliminatorii' },
        ]}
      />
      {list.length === 0 ? (
        <div className="empty-card">
          {tab === 'r1' && <p>Meciurile din etapa 1 se trag la sorți la începutul turneului.</p>}
          {tab === 'r2' && <p>Perechile din etapa 2 se fac după etapa 1: joacă între ele echipele cu aceleași puncte, fără revanșe.</p>}
          {tab === 'ko' && <p>Sferturile se stabilesc după etapa 2: locul 1 cu 8, 4 cu 5, 2 cu 7, 3 cu 6.</p>}
        </div>
      ) : tab === 'r2' ? (
        groups.map((g) => (
          <section key={g.key} className="sec tight">
            <SectionTitle>{g.label}</SectionTitle>
            <div className="cards">
              {g.items.map((m) => (
                <MatchCard key={m.id} m={m} when={times.get(m.slot)} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <div className="cards">
          {list.map((m) => (
            <MatchCard key={m.id} m={m} when={times.get(m.slot)} />
          ))}
        </div>
      )}
      <p className="legend on-color">
        Start la ora {v.t.start} · meciuri de {v.t.matchMin} minute · orele cu ~ sunt estimate
      </p>
    </Field>
  );
}
