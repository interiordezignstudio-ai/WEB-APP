// Signing in — the same as the studio app (index.html, "Login lock"): the same saved passwords (PBKDF2
// fingerprints on each staff record), the same sign-in record (sessionStorage 'ids_session'), the same
// "Remember me" keys, so a sign-in made in either app works in the other.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { engine } from './studio';
import { pwFp, readSession, securityOn } from './access';
import { saveStudio } from './save';
import * as store from './store';

const SESSION_KEY = 'ids_session';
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
export const staffUser = (state: any, st: any) => (st ? (st.username || autoUsers(state).get(st.id) || '') : '');
export function findStaffLogin(state: any, id: string) {
  const v = String(id || '').trim().toLowerCase(); if (!v) return null;
  const list: any[] = state.staff || []; const u = cleanUser(v);
  return list.find(x => x.email.toLowerCase() === v) || list.find(x => staffUser(state, x) === u) || null;
}
export async function pwHashOf(email: string, pw: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('ids|' + String(email).toLowerCase()), iterations: 150000 }, key, 256);
  return 'pb2$' + [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const pinHash = (email: string, pin: string) => engine().hashStr(`pin|${String(email).toLowerCase()}|${pin}`);
/** True when the password is right. An old PIN still works once and is upgraded to a password, as in the studio app. */
export async function checkPw(st: any, pw: string) {
  if (!st || !pw) return false;
  if (st.pwHash) return (await pwHashOf(st.email, pw)) === st.pwHash;
  if (st.pinHash && pinHash(st.email, pw) === st.pinHash) {
    const h = await pwHashOf(st.email, pw);
    saveStudio(d => { const x = (d.staff || []).find((y: any) => y.email === st.email); if (!x) return false; x.pwHash = h; delete x.pinHash; });
    return true;
  }
  return false;
}
export { securityOn };

export const rememberPref = () => { try { return localStorage.getItem('ids_remember') !== '0'; } catch { return true; } };
export const setRemember = (on: boolean) => { try { localStorage.setItem('ids_remember', on ? '1' : '0'); if (!on) localStorage.removeItem('ids_last_user'); } catch { /* ignore */ } };
export const lastUser = () => { try { return localStorage.getItem('ids_last_user') || ''; } catch { return ''; } };

function writeSession(ss: any) {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  if (!ss) return;
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(ss)); } catch { /* ignore */ }
}

/** Sign in as this person (the studio app's unlockAs). */
export function unlockAs(state: any, st: any, noPw = false) {
  const remember = rememberPref();
  const fresh = (() => { try { return JSON.parse(store.getItem(engine().STORAGE_KEY) || 'null'); } catch { return null; } })() || state;
  const cur = (fresh.staff || []).find((x: any) => x.email === st.email) || st;
  writeSession({ email: cur.email, user: staffUser(fresh, cur), fp: pwFp(cur), at: Date.now(), last: Date.now(), noPw: !!noPw, remember });
  try { if (remember) localStorage.setItem('ids_last_user', staffUser(fresh, cur) || cur.email); else localStorage.removeItem('ids_last_user'); } catch { /* ignore */ }
  saveStudio(d => { d.activeStaffEmail = cur.email; d.activeTab = 'dashboard'; }); // every sign-in starts on Home
}
/** Save a new password for this person (setup, or reset after the Google check). */
export async function setPassword(email: string, pw: string) {
  const h = await pwHashOf(email, pw);
  return saveStudio(d => { const x = (d.staff || []).find((y: any) => y.email === email); if (!x) return false; x.pwHash = h; delete x.pinHash; });
}
export function signOut() { writeSession(null); window.dispatchEvent(new Event('ids-session')); }
export function lockNow() { const ss = readSession(); if (ss) { ss.lockedNow = true; writeSession(ss); } window.dispatchEvent(new Event('ids-session')); }
