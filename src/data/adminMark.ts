// A note on this phone that an organizer signed in here before. Only a hint: it tells the visitor
// pages that the organizer check (and its sign-in code) is worth loading; the check itself decides.

const KEY = 'turneu-admin';
/** Fired on window when the mark changes, so an open page can re-check without a reload. */
export const ADMIN_MARK_EVENT = 'turneu-admin-mark';

export function hasAdminMark(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setAdminMark(on: boolean): void {
  const before = hasAdminMark();
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode without storage: the switcher then shows only in the organizers' pages.
  }
  if (before !== on) window.dispatchEvent(new Event(ADMIN_MARK_EVENT));
}
