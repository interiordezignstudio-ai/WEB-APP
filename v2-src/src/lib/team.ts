/* eslint-disable @typescript-eslint/no-explicit-any */
// Team & roles — same records and rules as the studio app's Team & Roles screen.
import { getRoles, hasPw, isTeamManager, normPerm, pwFp, readSession, staffPerms, writeSession } from './access';
import { checkPw } from './auth';
import { saveStudio, toast, uid } from './save';
import { trashArr } from './selections';

export const TEAM_AREAS = [
  { key: 'leads', label: 'Leads', help: 'Enquiries, calls, follow-ups', tabs: ['leads'], flag: 'canEditLeads' },
  { key: 'clients', label: 'Clients & projects', help: 'Client hub, selections, site, tasks, files', tabs: ['clients'], flag: 'canEditClients' },
  { key: 'quickboq', label: 'Quick BOQ', help: 'Rough cost for phone enquiries', tabs: ['quickboq'], flag: null },
  { key: 'boq', label: 'Estimates (BOQ Builder)', help: 'Options A, B & C, PDFs', tabs: ['boq'], flag: 'canEditBoq' },
  { key: 'catalog', label: 'Item catalog', help: 'Items and rates', tabs: ['catalog'], flag: 'canManageCatalog' },
  { key: 'bills', label: 'Bills & payments', help: 'GST bills, payments, POs, site bills', tabs: ['billing', 'payments'], flag: 'canEditBilling' },
  { key: 'backup', label: 'Sync, backup & branding', help: 'Google Drive, PDF banner, bank details', tabs: ['backup'], flag: null },
  { key: 'team', label: 'Team & access', help: 'Add / remove staff and give access', tabs: ['team'], flag: 'canManageTeam', editLabel: 'Manage' },
] as { key: string; label: string; help: string; tabs: string[]; flag: string | null; editLabel?: string }[];
export const TEAM_PRESETS: [string, string][] = [['Principal / Admin', 'Admin'], ['Sales / BD Manager', 'Sales'], ['Interior Designer', 'Designer'], ['Site Supervisor', 'Site'], ['Accounts / Billing', 'Accounts']];
export const IDLE_OPTIONS: [number, string][] = [[15, '15 min'], [30, '30 min'], [60, '1 hour'], [240, '4 hours'], [720, '12 hours'], [0, 'Never (stay signed in)']];
export const presets = (state: any): [string, string][] => { const R = getRoles(state); return TEAM_PRESETS.filter(([r]) => R[r]).concat(Object.keys(R).filter(r => !TEAM_PRESETS.some(x => x[0] === r)).map(r => [r, r] as [string, string])); };
export function areaLevel(pm: any, a: (typeof TEAM_AREAS)[number]) {
  if (!a.tabs.every(t => pm.tabs.includes(t))) return a.tabs.some(t => pm.tabs.includes(t)) ? 'view' : 'off';
  return a.flag ? (pm[a.flag] ? 'edit' : 'view') : 'edit';
}
export const teamLabel = (st: any) => { const short = (TEAM_PRESETS.find(x => x[0] === st.role) || [])[1] || st.role; return st.perms ? `${short} · edited` : short; };
export const initials = (n: string) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
export const cleanUser = (v: any) => String(v || '').trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._-]/g, '');
function autoUsers(state: any) {
  const map = new Map<string, string>(); const used = new Set((state.staff || []).filter((x: any) => x.username).map((x: any) => x.username));
  (state.staff || []).forEach((st: any) => {
    if (st.username) return;
    const base = cleanUser(String(st.name || '').split(/\s+/)[0]) || cleanUser(String(st.email).split('@')[0]) || 'user';
    let u = base, n = 2; while (used.has(u)) u = base + n++;
    map.set(st.id, u); used.add(u);
  });
  return map;
}
export const staffUser = (state: any, st: any) => (st ? st.username || autoUsers(state).get(st.id) || '' : '');

/** Change one person's access; refuses if nobody would be left who can manage the team. */
function teamChange(id: string, fn: (st: any, data: any) => void): boolean {
  let lost = false;
  const ok = saveStudio(data => {
    const st = (data.staff || []).find((x: any) => x.id === id); if (!st) return false;
    fn(st, data);
    if (!data.staff.some((x: any) => isTeamManager(data, x))) { lost = true; return false; }
  });
  if (lost) toast('At least one person must keep Team & access → Manage');
  return ok;
}
export const setPreset = (st: any, role: string) => teamChange(st.id, x => { x.role = role; delete x.perms; }) && toast(`${st.name}: ${(TEAM_PRESETS.find(y => y[0] === role) || [0, role])[1]} access`);
export function setArea(st: any, key: string, level: string) {
  const a = TEAM_AREAS.find(x => x.key === key); if (!a) return;
  if (teamChange(st.id, (x, data) => {
    const p2: any = staffPerms(data, x); const tabs = new Set(p2.tabs);
    if (level === 'off') { a.tabs.forEach(t => tabs.delete(t)); if (a.flag) p2[a.flag] = false; }
    else { a.tabs.forEach(t => tabs.add(t)); if (a.flag) p2[a.flag] = level === 'edit'; }
    p2.tabs = [...tabs]; x.perms = normPerm(p2);
  })) toast(`${st.name.split(' ')[0]} · ${a.label}: ${level === 'off' ? 'no access' : level === 'view' ? 'view only' : a.flag ? a.editLabel || 'can edit' : 'yes'}`);
}
export function setFlag(st: any, k: string, v: boolean) {
  if (teamChange(st.id, (x, data) => { const p2: any = staffPerms(data, x); p2[k] = v; if (k === 'canSeeBaseCost' && v) p2.canSeeMoney = true; if (k === 'canSeeMoney' && !v) { p2.canSeeBaseCost = false; p2.canSeeFinance = false; } if (k === 'canSeeFinance' && v) p2.canSeeMoney = true; x.perms = normPerm(p2); })) toast('Saved');
}
export const setScope = (st: any, v: string) => teamChange(st.id, x => { x.scope = v; }) && toast(`${st.name.split(' ')[0]} sees ${v === 'All Records' ? 'everyone’s' : 'only their own'} records`);
export function setIdle(v: number, label: string) {
  saveStudio(data => { data.security = Object.assign({}, data.security, { idleMin: v }); });
  toast(v ? `The app locks after ${label} of no use` : 'The app stays signed in until someone signs out');
}
export function addMember(state: any, name0: string, email0: string, role: string): string {
  const name = name0.trim(); const email = email0.trim().toLowerCase();
  if (!name || !email) return 'Add a name and email';
  if ((state.staff || []).some((x: any) => x.email.toLowerCase() === email)) return 'This email is already in your team';
  const st = { id: uid('s'), name, email, role: role || 'Interior Designer', scope: role === 'Principal / Admin' || role === 'Accounts / Billing' ? 'All Records' : 'Assigned Only' };
  if (!saveStudio(data => { if (data.staff.some((x: any) => x.email.toLowerCase() === email)) return false; data.staff.push(st); })) return 'Could not save. Please try again.';
  toast(`${name} added — adjust their access`);
  return st.id;
}
// change a staff email everywhere it is used (leads, tasks, clients, activities…) — as the studio app does
function replaceEmailEverywhere(data: any, oldE: string, newE: string) {
  const o = String(oldE).toLowerCase();
  const walk = (v: any) => {
    if (Array.isArray(v)) { v.forEach((x, i) => { if (typeof x === 'string' && x.toLowerCase() === o) v[i] = newE; else if (x && typeof x === 'object') walk(x); }); return; }
    if (v && typeof v === 'object') Object.keys(v).forEach(k => { const x = v[k]; if (typeof x === 'string' && x.toLowerCase() === o) v[k] = newE; else if (x && typeof x === 'object') walk(x); });
  };
  walk(data);
}
/** Your own email: give your current password and it keeps working with the new email, so you stay signed in. */
export async function editMember(state: any, me: any, id: string, name0: string, email0: string, user0: string, curPw = ''): Promise<string> {
  const st = (state.staff || []).find((x: any) => x.id === id); if (!st) return 'Not found';
  const name = name0.trim(); const email = email0.trim().toLowerCase();
  if (!name || !email) return 'Add a name and email';
  const mineEmail = email !== st.email.toLowerCase() && st.id === me.id;
  if (email !== st.email.toLowerCase() && state.staff.some((x: any) => x !== st && x.email.toLowerCase() === email)) return 'Another team member already uses this email';
  const username = cleanUser(user0);
  if (username.length < 3) return 'Username: at least 3 letters or numbers';
  if (state.staff.some((x: any) => x !== st && (staffUser(state, x) === username || x.email.toLowerCase() === username))) return 'Another team member already uses this username';
  let keepHash = '';
  if (mineEmail && hasPw(st)) {
    if (!curPw) return 'Type your current password to change your own email';
    if (!(await checkPw(st, curPw))) return 'That password is not right';
    keepHash = await pwHashOf(email, curPw);
  }
  let pwGone = false;
  const ok = saveStudio(data => {
    const x = (data.staff || []).find((s: any) => s.id === id); if (!x) return false;
    x.username = username;
    const oldEmail = x.email;
    if (email !== oldEmail.toLowerCase()) { if (x.pinHash || x.pwHash) { delete x.pinHash; delete x.pwHash; pwGone = !keepHash; } replaceEmailEverywhere(data, oldEmail, email); if (keepHash) x.pwHash = keepHash; }
    x.name = name; x.email = email;
  });
  if (!ok) return 'Could not save. Please try again.';
  if (mineEmail) { const ss = readSession(); if (ss) { ss.email = email; ss.user = username; if (keepHash) ss.fp = pwFp({ pwHash: keepHash }); writeSession(ss); } }
  toast(`Saved ${name}`);
  if (pwGone) setTimeout(() => toast('Email changed — set the password again'), 900);
  return '';
}
export async function pwHashOf(email: string, pw: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('ids|' + String(email).toLowerCase()), iterations: 150000 }, key, 256);
  return 'pb2$' + [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function setPassword(st: any, me: any, pw: string, pw2: string): Promise<string> {
  if (pw.length < 6) return 'Use at least 6 characters';
  if (pw !== pw2) return 'The two passwords do not match';
  const h = await pwHashOf(st.email, pw);
  if (!saveStudio(data => { const x = (data.staff || []).find((s: any) => s.id === st.id); if (!x) return false; x.pwHash = h; delete x.pinHash; })) return 'Could not save. Please try again.';
  const mine = me && me.id === st.id;
  if (mine) { const ss = readSession(); if (ss) { ss.fp = pwFp({ pwHash: h }); ss.noPw = false; writeSession(ss); } }
  toast(`Password saved for ${st.name}${mine ? '' : ' — they are signed out on their devices'}`);
  return '';
}
export function removePassword(st: any) {
  if (saveStudio(data => { const x = (data.staff || []).find((s: any) => s.id === st.id); if (!x) return false; delete x.pinHash; delete x.pwHash; })) toast(`Password removed — ${st.name} can no longer sign in`);
}
export function removeMember(state: any, st: any, me: any) {
  if (!(state.staff || []).filter((s: any) => s.id !== st.id).some((s: any) => isTeamManager(state, s))) { toast('At least one person must keep Team & Roles access'); return false; }
  let snap: any = null, at = -1, tid = '';
  const ok = saveStudio(data => { at = data.staff.findIndex((s: any) => s.id === st.id); if (at < 0) return false; snap = data.staff[at]; data.staff = data.staff.filter((s: any) => s.id !== st.id); tid = trashArr(data, 'staff', at, snap, `Team member: ${snap.name}`, '👤', '', me); });
  if (!ok) return false;
  toast('Staff access removed', { label: 'Undo', run: () => saveStudio(data => { if (!data.staff.some((s: any) => s.id === st.id)) data.staff.splice(Math.min(at, data.staff.length), 0, snap); data.trash = (data.trash || []).filter((x: any) => x.id !== tid); }) });
  return true;
}

// ---- custom roles editor (the studio app's openRoleEditor / data-role-save / data-role-del) ----
export const ACCESS_ABILITIES: [string, string, string][] = [
  ['canEditLeads', 'Add & edit leads', 'Create, import, call-log, delete leads'],
  ['canEditClients', 'Edit clients', 'Client details, notes, selections, site'],
  ['canManageCatalog', 'Edit item catalog', 'Add, change and delete catalog items'],
  ['canEditBoq', 'Edit estimates', 'Change BOQ items, rates and options'],
  ['canSeeMoney', 'See amounts', 'Estimate totals and rates'],
  ['canSeeBaseCost', 'See base cost & margin', 'Internal cost and profit'],
  ['canEditBilling', 'Bills & payments', 'GST bills, POs, site bills, payments'],
  ['canManageTeam', 'Manage team & access', 'Add staff, change access, set PINs'],
];
/** What the role form saves: the ticked screens (Home always) and abilities, like readAccessForm. */
export function rolePerm(tabs: string[], ab: Record<string, boolean>) {
  const o: any = { tabs: ['dashboard', ...tabs.filter(t => t !== 'dashboard')] };
  ACCESS_ABILITIES.forEach(([k]) => { o[k] = Boolean(ab[k]); });
  return normPerm(o);
}
/** Create (oldName null) or save a role. Returns the message to show when it can't be saved, else ''. */
export function saveRole(oldName: string | null, newName0: string, perm: any): string {
  const newName = String(newName0 || '').trim();
  if (!newName) return 'Give the role a name';
  let err = '';
  const ok = saveStudio(data => {
    if (!data.roleRules || !Object.keys(data.roleRules).length) data.roleRules = JSON.parse(JSON.stringify(getRoles({})));
    const R = data.roleRules;
    if (newName !== oldName && R[newName]) { err = 'A role with this name already exists'; return false; }
    if (oldName && oldName !== newName) { delete R[oldName]; (data.staff || []).forEach((x: any) => { if (x.role === oldName) x.role = newName; }); }
    R[newName] = perm;
    if (!(data.staff || []).some((x: any) => isTeamManager(data, x))) { err = 'At least one person must keep Team & Roles + “Manage team & access”'; return false; }
  });
  if (err) return err;
  if (!ok) return 'Could not save. Please try again.';
  toast(`Role “${newName}” saved`);
  return '';
}
export function deleteRole(state: any, name: string): string {
  const users = (state.staff || []).filter((x: any) => x.role === name && !x.perms);
  if (users.length) return `${users.length} person${users.length === 1 ? ' uses' : 's use'} this role — give them another role first`;
  if (!window.confirm(`Delete the role “${name}”?`)) return 'cancel';
  const ok = saveStudio(data => {
    if (!data.roleRules || !Object.keys(data.roleRules).length) data.roleRules = JSON.parse(JSON.stringify(getRoles({})));
    delete data.roleRules[name];
  });
  if (ok) toast('Role deleted');
  return ok ? '' : 'Could not save. Please try again.';
}
