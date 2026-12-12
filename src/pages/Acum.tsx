// "ACUM": before the day, a countdown and the teams signed up; on the day, the live match, what is
// next, the standings and the latest results; after the final, the champions.

import { useMemo } from 'react';
import { motion } from 'motion/react';
import { useView } from '../data/view';
import { useNow } from '../lib/useNow';
import { Link } from '../lib/router';
import { count, dayParts, goals as goalsTxt, inMinutes } from '../lib/format';
import { dayStart, estimateStarts } from '../domain/schedule';
import { score } from '../domain/match';
import { penState } from '../domain/penalties';
import { Field } from '../ui/Field';
import { RisingTitle, SectionTitle } from '../ui/bits';
import { Disc, TeamDisc } from '../ui/Disc';
import { LiveHero } from '../ui/LiveHero';
import { MatchCard } from '../ui/MatchCard';
import { StandingsTable } from '../ui/StandingsTable';
import { OrgFooter } from '../ui/OrgFooter';
import { Confetti } from '../ui/Confetti';
import { Cup } from '../ui/icons';
import { pop } from '../lib/motion';

export default function Acum() {
  const v = useView();
  if (v.phase === 'before') return <Before />;
  if (v.phase === 'done') return <Champions />;
  return <Today />;
}

function Before() {
  const v = useView();
  const now = useNow(1000);
  const left = Math.max(0, dayStart(v.t) - now);
  const units: [string, number][] = [
    ['zile', Math.floor(left / 864e5)],
    ['ore', Math.floor(left / 36e5) % 24],
    ['min', Math.floor(left / 6e4) % 60],
    ['sec', Math.floor(left / 1e3) % 60],
  ];
  const { day, month } = dayParts(v.t.date);
  const free = Math.max(0, v.t.capacity - v.teams.length);
  const open = v.t.registration !== 'closed' && free > 0;

  return (
    <Field tone="red">
      <RisingTitle lines={[{ text: 'Turneu caritabil de', className: 't-sm' }, { text: 'Fotbal', className: 't-xl' }, { text: 'în sală', className: 't-lg' }]} />
      <div className="date-block">
        <span className="date-day num">{day}</span>
        <span className="date-rest">
          <b>{month}</b>
          <span>{v.t.venue}</span>
          <span className="sun-txt">de la ora {v.t.start}</span>
        </span>
      </div>
      <div className="countdown" role="timer" aria-label="Timp rămas până la start">
        {units.map(([label, n]) => (
          <span key={label} className="cd-box">
            <b className="num">{String(n).padStart(2, '0')}</b>
            <small>{label}</small>
          </span>
        ))}
      </div>

      <section className="sec">
        <h2 className="big-count">
          <span className="num">{v.teams.length}</span> {v.teams.length === 1 ? 'echipă înscrisă' : 'echipe înscrise'}
        </h2>
        <div className="disc-grid">
          {Array.from({ length: v.t.capacity }, (_, i) => {
            const team = v.teams[i];
            return team ? (
              <Link key={team.id} to={`/echipa/${team.id}`} className="dg-cell">
                <Disc kit={team.kit} size={72} pop={i} delay={0.3} label={team.name} />
                <span>{team.name}</span>
              </Link>
            ) : (
              <span key={`free${i}`} className="dg-cell free">
                <span className="dg-free" />
                <span>Liber</span>
              </span>
            );
          })}
        </div>
        <p className="places">{free > 0 ? `Mai sunt ${count(free, 'loc', 'locuri')}` : 'Toate locurile s-au ocupat'}</p>
        {open && (
          <Link to="/inscriere" className="btn sun big">
            Înscrie-ți echipa!
          </Link>
        )}
        {v.t.fee && <p className="fine">Donație minimă recomandată: {v.t.fee}</p>}
      </section>

      <section className="sec">
        <SectionTitle>Cum se joacă</SectionTitle>
        <ul className="facts">
          <li>
            <b className="num">2</b>
            <span>etape în sistem elvețian</span>
          </li>
          <li>
            <b className="num">8</b>
            <span>echipe merg în sferturi</span>
          </li>
          <li>
            <b className="num">15</b>
            <span>minute un meci</span>
          </li>
        </ul>
        <Link to="/regulament" className="btn outline">
          Citește regulamentul
        </Link>
      </section>
      <OrgFooter />
    </Field>
  );
}

function Today() {
  const v = useView();
  const now = useNow(15_000);
  const times = useMemo(() => estimateStarts(v.t, now), [v.t, now]);
  const first = v.live.length ? null : v.next[0];
  const upcoming = v.next.slice(first ? 1 : 0, first ? 3 : 2);

  return (
    <Field tone="red">
      {v.live.map((m) => (
        <LiveHero key={m.id} m={m} />
      ))}
      {first && (
        <section className="sec">
          <RisingTitle as="h2" lines={['Urmează']} className="t-md" />
          <p className="next-when">{inMinutes((times.get(first.slot)?.at ?? now) - now)}</p>
          <MatchCard m={first} when={times.get(first.slot)} />
        </section>
      )}
      {upcoming.length > 0 && (
        <section className="sec">
          <SectionTitle>Urmează</SectionTitle>
          <div className="cards">
            {upcoming.map((m) => (
              <MatchCard key={m.id} m={m} when={times.get(m.slot)} showNote={false} />
            ))}
          </div>
        </section>
      )}
      {v.phase === 'groups' ? (
        <section className="sec">
          <SectionTitle>Clasament</SectionTitle>
          <StandingsTable limit={5} />
          <Link to="/clasament" className="more">
            Tot clasamentul
          </Link>
        </section>
      ) : (
        <section className="sec">
          <Link to="/eliminatorii" className="btn sun big">
            Vezi tabloul eliminatoriu
          </Link>
        </section>
      )}
      {v.recent.length > 0 && (
        <section className="sec">
          <SectionTitle>Rezultate</SectionTitle>
          <div className="cards">
            {v.recent.slice(0, 3).map((m) => (
              <MatchCard key={m.id} m={m} showNote={false} />
            ))}
          </div>
          <Link to="/meciuri" className="more">
            Toate meciurile
          </Link>
        </section>
      )}
      <OrgFooter />
    </Field>
  );
}

function Champions() {
  const v = useView();
  const team = v.t.teams[v.champion!];
  const f = v.t.matches.f;
  const sides = v.sides(f);
  const [h, a] = score(f);
  const ps = f.pens && (f.pens.h.length || f.pens.a.length) ? penState(f.pens) : null;
  const top = v.scorers.filter((s) => s.rank === 1);

  return (
    <Field tone="red">
      <RisingTitle lines={[{ text: 'Campionii', className: 't-lg' }]} />
      <div className="champ">
        <motion.span className="champ-cup" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}>
          <Cup fill="var(--sun)" />
        </motion.span>
        <span className="champ-disc">
          <Disc kit={team.kit} size={132} pop={0} delay={0.55} label={team.name} />
        </span>
        <Confetti delay={0.8} />
      </div>
      <motion.h2 className="champ-name" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={pop(0, 0.8)}>
        {team.name}
      </motion.h2>
      <div className="final-line">
        <TeamDisc id={sides.home} size={30} link />
        <span className="num">
          {h}-{a}
        </span>
        <TeamDisc id={sides.away} size={30} link />
        <span className="final-lbl">Finala{ps ? ` · penalty-uri ${ps.h}-${ps.a}` : f.pens?.winner ? ' · după penalty-uri' : ''}</span>
      </div>
      {top.length > 0 && (
        <section className="sec award">
          <span className="award-lbl">{top.length > 1 ? 'Golgheterii turneului' : 'Golgheterul turneului'}</span>
          {top.map((s) => (
            <span key={s.player} className="award-row">
              <TeamDisc id={s.team} size={30} />
              <b>{s.name}</b>
              <span>{goalsTxt(s.goals)}</span>
            </span>
          ))}
        </section>
      )}
      <section className="sec">
        <Link to="/eliminatorii" className="btn sun big">
          Tabloul complet
        </Link>
        <p className="thanks">Mulțumim tuturor celor care au jucat, au venit în sală și au susținut cauza!</p>
      </section>
      <OrgFooter />
    </Field>
  );
}
