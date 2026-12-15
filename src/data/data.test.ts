import { describe, expect, it } from 'vitest';
import { buildDemo } from './demo';
import { addGoal, addTeams, recordDuels, removeTeam, shortName, teamFromRegistration, updateTeam } from './ops';
import { computeStandings, provisionalSeeds, undecidedAtCut } from '../domain/standings';
import { createKnockout } from '../domain/bracket';
import { DELETE, diffTournament, same } from './patch';
import { EMPTY, normalizeTournament } from './normalize';

describe('diffTournament', () => {
  const t = buildDemo('etapa1', 0);

  it('is empty when nothing changed', () => {
    expect(diffTournament(t, t)).toEqual({});
    expect(diffTournament(t, structuredClone(t))).toEqual({});
  });

  it('writes only the match that got a goal', () => {
    const id = Object.values(t.matches).find((m) => m.status === 'live')!.id;
    const next = addGoal(t, id, 'h', 60).t;
    const patch = diffTournament(t, next);
    expect(Object.keys(patch)).toEqual([`matches.${id}`]);
    expect(patch[`matches.${id}`]).toBe(next.matches[id]);
  });

  it('marks removed teams for deletion and plain settings as single fields', () => {
    const before = buildDemo('inainte', 0);
    const id = Object.keys(before.teams)[0];
    const next = { ...removeTeam(before, id), fee: '250 lei' };
    expect(diffTournament(before, next)).toEqual({ [`teams.${id}`]: DELETE, fee: '250 lei' });
  });

  it('treats an undefined property as missing', () => {
    expect(same({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(same([1, { x: 2 }], [1, { x: 2 }])).toBe(true);
    expect(same([1, 2], [2, 1])).toBe(false);
  });
});

describe('normalizeTournament', () => {
  it('fills a bare document with the defaults', () => {
    const t = normalizeTournament({}, 'x');
    expect(t).toEqual({ ...EMPTY, id: 'x' });
  });

  it('keeps a full tournament as it is', () => {
    const t = buildDemo('sferturi', 0);
    const { id, ...stored } = structuredClone(t);
    const n = normalizeTournament(stored, id);
    expect(same(n.teams, t.teams)).toBe(true);
    for (const m of Object.values(t.matches)) {
      expect(n.matches[m.id].goals).toEqual(m.goals);
      expect([n.matches[m.id].home, n.matches[m.id].status, n.matches[m.id].pens ?? null]).toEqual([m.home, m.status, m.pens ?? null]);
    }
    // a second pass changes nothing, so no write is ever triggered by loading alone
    expect(diffTournament(n, normalizeTournament(structuredClone(n), id))).toEqual({});
  });

  it('repairs odd fields instead of failing', () => {
    const t = normalizeTournament({ registration: 'maybe', qualifiers: 5, teams: { a: { name: 'Vulturii', players: 'x' } }, matches: { m: { goals: null } } }, 'x');
    expect(t.registration).toBe('closed');
    expect(t.qualifiers).toBe(8);
    expect(t.teams.a.players).toEqual([]);
    expect(t.teams.a.kit.pattern).toBeTruthy();
    expect(t.matches.m.goals).toEqual([]);
    expect(t.matches.m.status).toBe('scheduled');
  });
});

describe('team ops', () => {
  it('makes short names that are unique', () => {
    expect(shortName('Câmpina Boys', [])).toBe('CAM');
    expect(shortName('Old Boys', ['OLD'])).toBe('OBO');
    expect(shortName('FC', [])).toBe('FC');
    expect(shortName('Vulturii', ['VUL', 'VUU'])).not.toMatch(/^(VUL|VUU)$/);
  });

  it('adds teams in order, skips duplicates and gives them distinct discs', () => {
    const t = addTeams(EMPTY, ['Vulturii', 'Gloria', ' vulturii ', '', 'Torpila']);
    const teams = Object.values(t.teams).sort((a, b) => a.order - b.order);
    expect(teams.map((x) => x.name)).toEqual(['Vulturii', 'Gloria', 'Torpila']);
    expect(new Set(teams.map((x) => JSON.stringify(x.kit))).size).toBe(3);
  });

  it('updates a team without touching the others', () => {
    const t = addTeams(EMPTY, ['Vulturii', 'Gloria']);
    const [a, b] = Object.keys(t.teams);
    const next = updateTeam(t, a, { name: 'Vulturii Cornu' });
    expect(next.teams[a].name).toBe('Vulturii Cornu');
    expect(next.teams[b]).toBe(t.teams[b]);
  });
});

describe('approving a registration', () => {
  it('puts only the team name, disc and players in the public document', () => {
    const team = teamFromRegistration(EMPTY, {
      team: ' Vulturii ',
      kit: { pattern: 'halves', a: '#FFC629', b: '#22232B' },
      players: ['Andrei P.', '', 'Mihai I.'],
      // what must never become public:
      ...({ captain: 'Andrei Popescu', phone: '0722123456' } as object),
    });
    expect(team.name).toBe('Vulturii');
    expect(team.players.map((p) => p.name)).toEqual(['Andrei P.', 'Mihai I.']);
    expect(JSON.stringify(team)).not.toMatch(/0722|Popescu/);
  });
});

describe('perfect four-way tie on places 7-10', () => {
  it('leaves Prietenii, Gloria, Veteranii and Dealul Mare level on every criterion, waiting for penalty duels', () => {
    const t = buildDemo('egalitate', 0);
    const st = computeStandings(t);
    expect(st.complete).toBe(true);
    const tied = st.rows.filter((r) => r.tieGroup !== null);
    expect(tied.map((r) => r.team).sort()).toEqual(['t11', 't3', 't6', 't9']);
    expect(tied.every((r) => r.rank === 7)).toBe(true);
    expect(st.rows.filter((r) => r.tieGroup === null).map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6, 11, 12]);
    expect(st.decisions).toEqual([{ teams: tied.map((r) => r.team), method: 'pens', from: 7, spots: 2 }]);
  });

  it('shows none of the four as qualified or out, and leaves places 7 and 8 of the bracket empty', () => {
    const st = computeStandings(buildDemo('egalitate', 0));
    expect([...undecidedAtCut(st, 8)].sort()).toEqual(['t11', 't3', 't6', 't9']);
    const qf = createKnockout(provisionalSeeds(st, 8), 8, 0);
    const qf1 = qf.find((m) => m.id === 'qf1')!;
    const qf3 = qf.find((m) => m.id === 'qf3')!;
    expect([qf1.home, qf1.away, qf3.home, qf3.away]).toEqual([st.rows[0].team, null, st.rows[1].team, null]);
  });

  it('two penalty duels: the winners take places 7 and 8 and reach the quarterfinals', () => {
    const teams = ['t3', 't6', 't9', 't11'];
    let t = recordDuels(buildDemo('egalitate', 0), teams, 2, ['t3', 't6', 't9', 't11'], ['t6']);
    expect(computeStandings(t).decisions).toHaveLength(1); // one duel still to play
    t = recordDuels(t, teams, 2, ['t3', 't6', 't9', 't11'], ['t6', 't11']);
    const st = computeStandings(t);
    expect(st.decisions).toEqual([]);
    expect(st.rows.slice(6, 10).map((r) => [r.team, r.rank, r.tieBy])).toEqual([
      ['t6', 7, 'pens'],
      ['t11', 8, 'pens'],
      ['t3', 9, 'pens'],
      ['t9', 10, 'pens'],
    ]);
  });
});
