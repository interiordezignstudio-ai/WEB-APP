// Sign-in and permissions — copied unchanged in meaning from the studio app (index.html,
// "ROLE-BASED ACCESS CONTROL" and the lock screen). Signing in itself is in lib/auth.ts and SignIn.tsx;
// a sign-in made in either app works in the other (same tab, same rules).
// If these rules change in index.html, change them here too.
/* eslint-disable @typescript-eslint/no-explicit-any */
type State = any;
type Staff = any;

export const ACCESS_SCREENS: [string, string][] = [['dashboard', 'Home'], ['attendance', 'Attendance & work'], ['leads', 'Leads'], ['clients', 'Onboarded Clients'], ['quickboq', 'Quick BOQ'], ['catalog', 'Item Catalog'], ['boq', 'BOQ Builder'], ['billing', 'GST Bills'], ['payments', 'Payments'], ['team', 'Team & Roles'], ['backup', 'Sync, Backup & Branding']];
const ABILITIES = ['canEditLeads', 'canEditClients', 'canManageCatalog', 'canEditBoq', 'canSeeMoney', 'canSeeBaseCost', 'canEditBilling', 'canManageTeam'];

const ROLE_RULES: Record<string, any> = {
  'Principal / Admin': { tabs: ['dashboard', 'attendance', 'leads', 'clients', 'quickboq', 'catalog', 'boq', 'billing', 'payments', 'team', 'backup'], canEditLeads: true, canEditClients: true, canManageCatalog: true, canSeeBaseCost: true, canEditBoq: true, canSeeMoney: true, canEditBilling: true, canManageTeam: true },
  'Sales / BD Manager': { tabs: ['dashboard', 'attendance', 'leads', 'clients', 'quickboq', 'boq', 'backup'], canEditLeads: true, canEditClients: true, canManageCatalog: false, canSeeBaseCost: false, canEditBoq: false, canSeeMoney: true, canEditBilling: false, canManageTeam: false },
  'Interior Designer': { tabs: ['dashboard', 'attendance', 'clients', 'quickboq', 'catalog', 'boq', 'backup'], canEditLeads: false, canEditClients: false, canManageCatalog: true, canSeeBaseCost: false, canEditBoq: true, canSeeMoney: true, canEditBilling: false, canManageTeam: false },
  'Site Supervisor': { tabs: ['dashboard', 'attendance', 'clients', 'boq', 'backup'], canEditLeads: false, canEditClients: false, canManageCatalog: false, canSeeBaseCost: false, canEditBoq: false, canSeeMoney: false, canEditBilling: false, canManageTeam: false },
  'Accounts / Billing': { tabs: ['dashboard', 'attendance', 'clients', 'boq', 'billing', 'payments', 'backup'], canEditLeads: false, canEditClients: false, canManageCatalog: false, canSeeBaseCost: false, canEditBoq: false, canSeeMoney: true, canEditBilling: true, canManageTeam: false },
};

export type Perms = { tabs: string[]; canSeeMoney: boolean; canSeeFinance: boolean; [k: string]: any };

export function normPerm(o: any): Perms {
  o = o || {};
  const out: any = { tabs: ACCESS_SCREENS.map(x => x[0]).filter(t => t === 'dashboard' || t === 'attendance' || (o.tabs || []).includes(t)).concat(['portfolio', 'social', 'matcalc', 'tasks']) };
  ABILITIES.forEach(k => { out[k] = Boolean(o[k]); });
  // Vendors & rates: for people who see money and manage the catalog or payments (no new role setting needed)
  if (out.canSeeMoney && (out.tabs.includes('catalog') || out.tabs.includes('payments') || out.tabs.includes('billing'))) out.tabs.push('vendors');
  out.canSeeFinance = out.canSeeMoney && (o.canSeeFinance !== undefined ? Boolean(o.canSeeFinance) : (out.tabs.includes('billing') || out.tabs.includes('payments')));
  return out;
}
export function getRoles(state: State) {
  if (state.roleRules && typeof state.roleRules === 'object' && Object.keys(state.roleRules).length) return state.roleRules;
  return ROLE_RULES;
}
export function staffPerms(state: State, st: Staff): Perms {
  if (!st) return normPerm({});
  if (st.perms) return normPerm(st.perms);
  const R = getRoles(state);
  if (R[st.role]) return normPerm(R[st.role]);
  if (!state.roleRules && ROLE_RULES[st.role]) return normPerm(ROLE_RULES[st.role]);
  return normPerm({ tabs: ['dashboard'] });
}
export const hasPw = (st: Staff) => !!(st && (st.pwHash || st.pinHash));
export const pwFp = (st: Staff) => (st ? String(st.pwHash || st.pinHash || '') : '');
export const isTeamManager = (state: State, st: Staff) => { const pm = staffPerms(state, st); return pm.canManageTeam && pm.tabs.includes('team'); };
export const securityOn = (state: State) => (state.staff || []).some((st: Staff) => hasPw(st) && isTeamManager(state, st));
export const idleMinutes = (state: State) => { const v = Number((state.security || {}).idleMin); return Number.isFinite(v) && v >= 0 ? v : 60; };

const SESSION_KEY = 'ids_session';
export function readSession(): any {
  try { const a = localStorage.getItem(SESSION_KEY); if (a) return JSON.parse(a); } catch { /* ignore */ }
  try { const b = sessionStorage.getItem(SESSION_KEY); if (b) return JSON.parse(b); } catch { /* ignore */ }
  return null;
}
export function writeSession(ss: any) {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  if (!ss) return;
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(ss)); } catch { /* ignore */ }
}

/** The signed-in person, or null when the studio app's sign-in is missing or has expired. */
export function signedInStaff(state: State): Staff | null {
  const ss = readSession(); if (!ss || !state) return null;
  const st = (state.staff || []).find((x: Staff) => x.email.toLowerCase() === String(ss.email).toLowerCase());
  if (!st) return null;
  if (!securityOn(state)) return null;
  if (pwFp(st) !== ss.fp && !(ss.noPw && !hasPw(st))) return null;
  if (ss.lockedNow) return null;
  const idle = idleMinutes(state); if (idle && Date.now() - (ss.last || 0) > idle * 60000) return null;
  if (ss.hiddenAt && Date.now() - ss.hiddenAt > 2 * 60000) return null;
  return st;
}

/** Keep the sign-in alive exactly like the studio app does (activity, hidden/visible). */
export function trackSession() {
  let lastTouch = 0;
  const touch = () => {
    if (Date.now() - lastTouch < 15000) return; lastTouch = Date.now();
    const ss = readSession(); if (ss) { ss.last = Date.now(); writeSession(ss); }
  };
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, touch, true));
  const vis = () => {
    const ss = readSession(); if (!ss) return;
    if (document.hidden) ss.hiddenAt = Date.now(); else delete ss.hiddenAt;
    writeSession(ss);
  };
  document.addEventListener('visibilitychange', vis);
  // arriving from the studio app: it marked the page hidden as it left
  if (!document.hidden) { const ss = readSession(); if (ss && ss.hiddenAt && Date.now() - ss.hiddenAt <= 2 * 60000) { delete ss.hiddenAt; writeSession(ss); } }
}

export function scoped(state: State, st: Staff) {
  const me = String(st.email).toLowerCase();
  const own = st.scope === 'Assigned Only';
  const assigned = (c: any) => [c.salesOwner, c.designOwner, c.siteOwner, c.billingOwner].some(o => (o || '').toLowerCase() === me);
  return {
    leads: own ? (state.leads || []).filter((l: any) => (l.ownerEmail || '').toLowerCase() === me) : (state.leads || []),
    clients: own ? (state.clients || []).filter(assigned) : (state.clients || []),
    tasks: own ? (state.tasks || []).filter((t: any) => (t.assigneeEmail || '').toLowerCase() === me) : (state.tasks || []),
  };
}
