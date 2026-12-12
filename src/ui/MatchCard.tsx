import type { Match } from '../domain/types';
import { score, STAGE_LABEL, winningSide } from '../domain/match';
import { penState } from '../domain/penalties';
import { hhmm, type SlotTime } from '../domain/schedule';
import { useView } from '../data/view';
import { useNow } from '../lib/useNow';
import { Link } from '../lib/router';
import { Disc } from './Disc';
import { Score } from './bits';
import { goalLines, refLabel } from './goals';
import { IconInfo } from './icons';

function Status({ m, when }: { m: Match; when?: SlotTime }) {
  const now = useNow(m.status === 'live' ? 5000 : 60_000);
  if (m.status === 'live') {
    const min = m.startedAt ? Math.floor((now - m.startedAt) / 60_000) + 1 : 1;
    return (
      <span className="chip-live sm">
        <i />
        Live {Math.min(min, 15)}'
      </span>
    );
  }
  if (m.status === 'final') return <span className="mc-st done">Final</span>;
  return <span className="mc-st">{when ? `${when.exact ? '' : '~'}${hhmm(when.at)}` : 'Programat'}</span>;
}

export function MatchCard({ m, when, showNote = true }: { m: Match; when?: SlotTime; showNote?: boolean }) {
  const v = useView();
  const { home, away } = v.sides(m);
  const H = home ? v.t.teams[home] : undefined;
  const A = away ? v.t.teams[away] : undefined;
  const [h, a] = score(m);
  const win = winningSide(m);
  const ps = m.pens && (m.pens.h.length || m.pens.a.length) ? penState(m.pens) : null;
  const penPick = !ps && m.pens?.winner ? (m.pens.winner === 'h' ? H : A) : undefined;
  const gh = goalLines(v.t, m, 'h', home);
  const ga = goalLines(v.t, m, 'a', away);
  const seeds = m.seeds ? ` · ${m.seeds[0]}–${m.seeds[1]}` : '';

  const side = (team: typeof H, ref: string | undefined, s: 'h' | 'a') => {
    const lost = win && win !== s;
    const body = (
      <>
        <Disc kit={team?.kit ?? null} size={40} win={win === s} />
        <span className={`mc-name ${lost ? 'lost' : ''} ${team ? '' : 'ref'}`}>{team?.name ?? refLabel(ref)}</span>
      </>
    );
    return team ? (
      <Link to={`/echipa/${team.id}`} className={`mc-team ${s}`}>
        {body}
      </Link>
    ) : (
      <span className={`mc-team ${s}`}>{body}</span>
    );
  };

  return (
    <article className={`mc ${m.status}`}>
      <div className="mc-top">
        <span className="mc-stage">
          {STAGE_LABEL[m.stage]}
          {seeds}
        </span>
        <Status m={m} when={when} />
      </div>
      <div className="mc-row">
        {side(H, m.from?.home, 'h')}
        <div className="mc-score num" aria-label={m.status === 'scheduled' ? 'nejucat' : `${h} la ${a}`}>
          {m.status === 'scheduled' ? (
            <span className="mc-vs">vs</span>
          ) : (
            <>
              <Score value={h} />
              <span className="mc-dash">-</span>
              <Score value={a} />
            </>
          )}
        </div>
        {side(A, m.from?.away, 'a')}
      </div>
      {ps && (
        <p className="mc-pens">
          Penalty-uri {ps.h}-{ps.a}
          {ps.sudden ? ' · obligatea' : ''}
        </p>
      )}
      {penPick && <p className="mc-pens">{penPick.name} câștigă la penalty-uri</p>}
      {(gh.length > 0 || ga.length > 0) && (
        <div className="mc-goals">
          <ul>
            {gh.map((g) => (
              <li key={g.key}>
                {g.who} <span>{g.minutes}</span>
              </li>
            ))}
          </ul>
          <ul>
            {ga.map((g) => (
              <li key={g.key}>
                {g.who} <span>{g.minutes}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {showNote && m.note && (
        <p className="mc-note">
          <IconInfo size={16} />
          {m.note}
        </p>
      )}
    </article>
  );
}
