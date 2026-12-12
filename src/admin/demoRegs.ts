// Sample registrations for the demo data: the teams already in the tournament as approved, plus a
// few still waiting for an answer, so the admin pages can be tried without Firebase.

import type { RegStatus, Tournament } from '../domain/types';
import { DEFAULT_KITS } from '../domain/kits';
import type { RegRow } from './remote';

const CAPTAINS = ['Andrei Popescu', 'Mihai Ionescu', 'Radu Stan', 'Cosmin Dobre', 'Florin Matei', 'Paul Neagu', 'George Marin', 'Ionuț Vasile', 'Darius Ene', 'Sorin Lazăr', 'Ovidiu Toma', 'Lucian Avram'];

const WAITING: { team: string; captain: string; isLocal: boolean; status: RegStatus; players: string[] }[] = [
  { team: 'Steaua Cornu', captain: 'Cristian Moise', isLocal: true, status: 'pending', players: ['Cristi M.', 'Vlad T.', 'Sergiu P.', 'Dan R.', 'Alin C.', 'Bogdan F.'] },
  { team: 'Rapid Breaza', captain: 'Marius Olteanu', isLocal: false, status: 'waitlist', players: ['Marius O.', 'Adi G.', 'Tudor S.', 'Emil B.', 'Robert N.'] },
  { team: 'Unirea Cornu', captain: 'Valentin Rusu', isLocal: true, status: 'pending', players: ['Vali R.', 'Costel D.', 'Iulian M.', 'Petru A.', 'Nelu F.', 'Sebi C.', 'Toni L.'] },
];

export function demoRegistrations(key: string, t: Tournament): RegRow[] {
  const base = Date.UTC(2026, 10, 28, 9);
  const teams = Object.values(t.teams).sort((a, b) => a.order - b.order);
  const approved: RegRow[] = teams.map((team, i) => ({
    id: `demo-${team.id}`,
    tournament: t.id,
    team: team.name,
    captain: CAPTAINS[i % CAPTAINS.length],
    phone: `07000000${String(i + 10).slice(-2)}`,
    isLocal: i % 4 !== 3,
    kit: team.kit,
    players: team.players.map((p) => p.name),
    consent: true,
    status: 'approved',
    teamId: team.id,
    createdAt: base + i * 5 * 3_600_000,
  }));
  if (key !== 'inainte') return approved;
  return [
    ...approved,
    ...WAITING.map(
      (w, i): RegRow => ({
        id: `demo-w${i}`,
        tournament: t.id,
        team: w.team,
        captain: w.captain,
        phone: `07000001${String(i + 10).slice(-2)}`,
        isLocal: w.isLocal,
        kit: DEFAULT_KITS[(teams.length + i) % DEFAULT_KITS.length],
        players: w.players,
        consent: true,
        status: w.status,
        teamId: null,
        createdAt: base + (teams.length + i) * 5 * 3_600_000,
      }),
    ),
  ];
}
