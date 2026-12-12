import { useMemo } from 'react';
import { useView } from '../data/view';
import { navigate, Link } from '../lib/router';
import { pts, signed } from '../lib/format';
import { estimateStarts } from '../domain/schedule';
import { useNow } from '../lib/useNow';
import { Field } from '../ui/Field';
import { RisingTitle, SectionTitle } from '../ui/bits';
import { Disc } from '../ui/Disc';
import { MatchCard } from '../ui/MatchCard';
import { IconBack, IconBall } from '../ui/icons';

export default function Echipa({ id }: { id: string }) {
  const v = useView();
  const now = useNow(60_000);
  const times = useMemo(() => estimateStarts(v.t, now), [v.t, now]);
  const team = v.t.teams[id];
  if (!team)
    return (
      <Field tone="paper">
        <RisingTitle lines={['Echipa nu există']} />
        <Link to="/clasament" className="btn ink">
          Înapoi la clasament
        </Link>
      </Field>
    );

  const row = v.standings.rows.find((r) => r.team === id);
  const matches = v.matches.filter((m) => {
    const s = v.sides(m);
    return s.home === id || s.away === id;
  });
  const goals = new Map(v.scorers.filter((s) => s.team === id).map((s) => [s.player, s.goals]));
  const back = () => (history.length > 1 ? history.back() : navigate('/clasament'));

  return (
    <Field tone="paper">
      <button type="button" className="back" onClick={back}>
        <IconBack size={20} />
        Înapoi
      </button>
      <div className="team-hero">
        <Disc kit={team.kit} size={140} pop={0} label={`Bila echipei ${team.name}`} />
        <RisingTitle lines={[team.name]} delay={0.15} />
        {row && v.standings.started && (
          <p className="team-sub">
            Locul {row.rank} · {pts(row.pts)}
          </p>
        )}
      </div>
      {row && v.standings.started && (
        <div className="tiles">
          {[
            ['Meciuri', row.mp],
            ['Victorii', row.w],
            ['Egaluri', row.d],
            ['Înfrângeri', row.l],
            ['Golaveraj', signed(row.gd)],
            ['Goluri', `${row.gf}-${row.ga}`],
          ].map(([l, n]) => (
            <span key={l} className="tile">
              <b className="num">{n}</b>
              <small>{l}</small>
            </span>
          ))}
        </div>
      )}
      <section className="sec">
        <SectionTitle>Lotul</SectionTitle>
        <ul className="roster">
          {team.players.map((p) => (
            <li key={p.id}>
              <span className="ro-no num">{p.no ?? ''}</span>
              <span className="ro-name">{p.name}</span>
              {goals.get(p.id) ? (
                <span className="ro-goals">
                  {goals.get(p.id)} <IconBall size={18} />
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      {matches.length > 0 && (
        <section className="sec">
          <SectionTitle>Meciuri</SectionTitle>
          <div className="cards">
            {matches.map((m) => (
              <MatchCard key={m.id} m={m} when={times.get(m.slot)} showNote={false} />
            ))}
          </div>
        </section>
      )}
    </Field>
  );
}
