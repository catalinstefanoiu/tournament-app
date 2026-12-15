import { useState } from 'react';
import { findTieBreak } from '../domain/standings';
import { duelProgress } from '../ui/duelText';
import { useView } from '../data/view';
import { Link } from '../lib/router';
import { Field } from '../ui/Field';
import { RisingTitle, Segmented } from '../ui/bits';
import { ScorersAll, StandingsTable } from '../ui/StandingsTable';

export default function Clasament() {
  const v = useView();
  const [tab, setTab] = useState<'echipe' | 'golgheteri'>('echipe');
  const names = (ids: string[]) => ids.map((id) => v.t.teams[id]?.name).join(' și ');

  return (
    <Field tone="paper">
      <RisingTitle lines={['Clasament']} />
      <Segmented
        label="Clasament"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'echipe', label: 'Echipe' },
          { value: 'golgheteri', label: 'Golgheteri' },
        ]}
      />
      {tab === 'echipe' ? (
        <>
          {v.live.some((m) => m.stage === 'r1' || m.stage === 'r2') && (
            <p className="note live-note">
              <i />
              Provizoriu: include meciul care se joacă acum
            </p>
          )}
          {v.standings.decisions.map((d) => (
            <p key={d.teams.join()} className="note warn">
              Egalitate perfectă între {names(d.teams)}:{' '}
              {d.method === 'pens'
                ? `${d.spots === 1 ? 'locul din sferturi se decide' : `cele ${d.spots} locuri din sferturi se decid`} prin dueluri de penalty-uri.`
                : 'toate merg în sferturi, iar ordinea se trage la sorți.'}
              {d.method === 'pens' &&
                duelProgress(findTieBreak(Object.values(v.t.tieBreaks), d.teams, 'pens'), (id) => v.t.teams[id]?.name ?? id).map((line) => (
                  <span key={line} className="note-line">
                    {line}
                  </span>
                ))}
            </p>
          ))}
          <StandingsTable />
          <div className="legend">
            <span>
              <i className="lg-q" />
              Primele {v.t.qualifiers} merg în sferturi
            </span>
            <span>M meciuri · GV golaveraj · Pct puncte</span>
            <Link to="/regulament#egalitate" className="more">
              Cum se departajează egalitățile
            </Link>
          </div>
        </>
      ) : (
        <>
          <ScorersAll />
          <p className="legend">Autogolurile nu se trec la niciun jucător.</p>
        </>
      )}
    </Field>
  );
}
