import { describe, expect, it } from 'vitest';
import { buildDemo } from './demo';
import { addGoal, addTeams, removeTeam, shortName, teamFromRegistration, updateTeam } from './ops';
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
