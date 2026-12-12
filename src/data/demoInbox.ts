// Registrations sent from the form on the demo data. They go nowhere real: they wait here, in this
// browser tab (sessionStorage, so a reload keeps them), until the demo admin pages pick them up.

import type { RegEntry } from '../domain/types';

export interface DemoSent extends RegEntry {
  id: string;
  createdAt: number;
}

const key = (scenario: string) => `turneu-demo-inbox-${scenario}`;

export function demoInbox(scenario: string): DemoSent[] {
  try {
    const raw = sessionStorage.getItem(key(scenario));
    return raw ? (JSON.parse(raw) as DemoSent[]) : [];
  } catch {
    return [];
  }
}

/** Adds or replaces (same id) the registration sent from this tab. */
export function sendToDemoInbox(scenario: string, sent: DemoSent): void {
  try {
    const rest = demoInbox(scenario).filter((x) => x.id !== sent.id);
    sessionStorage.setItem(key(scenario), JSON.stringify([...rest, sent]));
  } catch {
    // No storage (private mode): the demo admin simply will not see it.
  }
}
