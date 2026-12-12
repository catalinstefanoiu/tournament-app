// The knockout bracket laid out as in the video: two quarterfinals on top, the final with the cup
// in the middle, two quarterfinals below. The path of every winner is drawn in sun yellow.

import type { Match } from '../domain/types';
import { score, winningSide } from '../domain/match';
import { penState } from '../domain/penalties';
import { matchTeams } from '../domain/bracket';
import { useView } from '../data/view';
import { Link } from '../lib/router';
import { Disc } from './Disc';
import { Cup } from './icons';

type KO = Record<string, Match>;

function Slot({ id, seed, state }: { id: string | null; seed?: number; state: 'win' | 'lose' | '' }) {
  const v = useView();
  const team = id ? v.t.teams[id] : undefined;
  const body = (
    <>
      <span className="bs-disc">
        <Disc kit={team?.kit ?? null} size={44} win={state === 'win'} dim={state === 'lose'} />
        {seed !== undefined && <span className="bs-seed num">{seed}</span>}
      </span>
      <span className="bs-name">{team?.short ?? '?'}</span>
    </>
  );
  return team ? (
    <Link to={`/echipa/${team.id}`} className="bs" aria-label={team.name}>
      {body}
    </Link>
  ) : (
    <span className="bs">{body}</span>
  );
}

function Tie({ ko, id, label, big }: { ko: KO; id: string; label: string; big?: boolean }) {
  const m = ko[id];
  if (!m) return null;
  const teams = matchTeams({ matches: ko }, m);
  const [h, a] = score(m);
  const win = winningSide(m);
  const ps = m.pens && (m.pens.h.length || m.pens.a.length) ? penState(m.pens) : null;
  const st = (s: 'h' | 'a') => (win ? (win === s ? 'win' : 'lose') : '') as 'win' | 'lose' | '';
  return (
    <div className={`bt ${m.status} ${big ? 'big' : ''}`}>
      <span className="bt-label">{label}</span>
      <div className="bt-row">
        <Slot id={teams.home} seed={m.seeds?.[0]} state={st('h')} />
        <span className="bt-score num">
          {m.status === 'scheduled' ? (
            <span className="bt-vs">vs</span>
          ) : (
            <>
              {h}
              <i>-</i>
              {a}
            </>
          )}
        </span>
        <Slot id={teams.away} seed={m.seeds?.[1]} state={st('a')} />
      </div>
      {m.status === 'live' && <span className="bt-live">Live</span>}
      {ps && (
        <span className="bt-pens">
          pen. {ps.h}-{ps.a}
        </span>
      )}
      {!ps && m.pens?.winner && <span className="bt-pens">după penalty-uri</span>}
    </div>
  );
}

/** Two quarterfinals joining into one semifinal. Each half turns sun once its winner is known. */
function Join({ left, right, flip }: { left: boolean; right: boolean; flip?: boolean }) {
  return (
    <svg className={`bj ${flip ? 'flip' : ''}`} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <path d="M25 0V15H50" className={left ? 'on' : ''} vectorEffect="non-scaling-stroke" />
      <path d="M75 0V15H50" className={right ? 'on' : ''} vectorEffect="non-scaling-stroke" />
      <path d="M50 15V30" className={left || right ? 'on' : ''} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Stem({ on }: { on: boolean }) {
  return (
    <svg className="bstem" viewBox="0 0 10 24" preserveAspectRatio="none" aria-hidden="true">
      <path d="M5 0V24" className={on ? 'on' : ''} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Bracket({ ko, provisional }: { ko: KO; provisional?: boolean }) {
  const done = (id: string) => (ko[id] ? winningSide(ko[id]) !== null : false);
  const q8 = 'qf1' in ko;
  const champ = done('f');
  return (
    <div className={`br ${provisional ? 'prov' : ''}`}>
      {q8 && (
        <>
          <div className="br-pair">
            <Tie ko={ko} id="qf1" label="Sfert 1" />
            <Tie ko={ko} id="qf2" label="Sfert 2" />
          </div>
          <Join left={done('qf1')} right={done('qf2')} />
        </>
      )}
      <div className="br-one">
        <Tie ko={ko} id="sf1" label="Semifinala 1" />
      </div>
      <Stem on={done('sf1')} />
      <div className="br-final">
        <span className={`br-cup ${champ ? 'on' : ''}`}>
          <Cup fill={champ ? 'var(--sun)' : 'var(--white)'} shine={champ ? '#fff' : 'var(--red)'} />
        </span>
        <Tie ko={ko} id="f" label="Finala" big />
      </div>
      <Stem on={done('sf2')} />
      <div className="br-one">
        <Tie ko={ko} id="sf2" label="Semifinala 2" />
      </div>
      {q8 && (
        <>
          <Join left={done('qf3')} right={done('qf4')} flip />
          <div className="br-pair">
            <Tie ko={ko} id="qf3" label="Sfert 3" />
            <Tie ko={ko} id="qf4" label="Sfert 4" />
          </div>
        </>
      )}
    </div>
  );
}
