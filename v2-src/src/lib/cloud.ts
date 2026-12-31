// Google Drive sync from the new app. The same steps as the studio app's cloudSync (index.html), using the
// shared merge in ../engine/ids-engine.js, the same Drive file, and the same saved settings, sync base and
// sign-in keys — so both apps (and every device) stay one studio.
// Extra care here: the settings and base are re-read from the device before every sync, and if anything
// was saved on this device while talking to Drive, the result is thrown away and the sync starts again.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useSyncExternalStore } from 'react';
import { engine } from './studio';
import { SAVED_EVENT, toast } from './save';
import { dropDeleted } from './deleted';
import * as store from './store';

declare global { interface Window { google?: any } }

const DEFAULT_GOOGLE_CLIENT_ID = '495686524184-58th2bf0q81idafj5p6th4hv5cnk1b9e.apps.googleusercontent.com';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const SHEETS_RO_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const GTASKS_SCOPE = 'https://www.googleapis.com/auth/tasks';
const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
export const DRIVE_FOLDER_NAME = 'Interior Dezign Studio OS';
export const DRIVE_DATA_NAME = 'interior-dezign-studio-data.json';
const DRIVE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UP = 'https://www.googleapis.com/upload/drive/v3';
const POLL_MS = 15000;

export type CloudStatus = 'off' | 'signin' | 'pending' | 'syncing' | 'synced' | 'offline' | 'error';
let status: CloudStatus = 'off';
let lastSync = 0;
let lastError = '';
let busy = false, queued = false;
let syncTimer: number | undefined;
const subs = new Set<() => void>();
let snap: { status: CloudStatus; lastSync: number; lastError: string } = { status, lastSync, lastError };
function setStatus(s: CloudStatus) { status = s; snap = { status, lastSync, lastError }; subs.forEach(f => f()); }
export function useCloud() { return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => snap); }

// ---- saved settings (same keys as the studio app) ----
const E = () => engine();
function readJson(k: string, fallback: any) { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fallback; } catch { return fallback; } }
export function cloudCfg(): any { return readJson(E().CLOUD_CFG_KEY, {}) || {}; }
/** Change some settings, keeping whatever else the studio app saved there meanwhile. */
export function patchCfg(p: Record<string, any>) { const c = Object.assign(cloudCfg(), p); try { localStorage.setItem(E().CLOUD_CFG_KEY, JSON.stringify(c)); } catch { /* ignore */ } }
function readToken(): { token: string; exp: number; scopes: string } | null {
  const t = readJson(E().CLOUD_TOKEN_KEY, null) || (() => { try { return JSON.parse(sessionStorage.getItem(E().CLOUD_TOKEN_KEY) || 'null'); } catch { return null; } })();
  return t && t.token && t.exp > Date.now() + 60000 ? { token: t.token, exp: t.exp, scopes: t.scopes || DRIVE_SCOPE } : null;
}
/** A Google sign-in that is still good for at least a minute (background work only runs then). */
export const tokenFresh = () => Boolean(readToken());
/** The Google Client ID box shows the saved one, else the studio's built-in one. */
export const savedClientId = () => String(cloudCfg().clientId || DEFAULT_GOOGLE_CLIENT_ID || '');
const clientId = () => String(cloudCfg().clientId || DEFAULT_GOOGLE_CLIENT_ID || '').trim();
export const relayOn = () => { const r = cloudCfg().relay; return Boolean(r && r.s && r.d); };
export const httpOk = () => /^https?:$/.test(location.protocol);
export const cloudEnabled = () => (Boolean(clientId()) || relayOn()) && cloudCfg().connected === true;
function wantedScopes() {
  const c = cloudCfg(); const l = [DRIVE_SCOPE];
  if (c.sheetsRead) l.push(SHEETS_RO_SCOPE); if (c.calendar) l.push(CAL_SCOPE); if (c.gtasks) l.push(GTASKS_SCOPE);
  return l.join(' ');
}
const hasScopes = (granted: string) => wantedScopes().split(' ').every(s => granted.includes(s));
export function signedIn() { const t = readToken(); return Boolean(t && hasScopes(t.scopes)); }
/** A Google token for this device (not a staff phone linked by code), and whether it has every permission asked for. */
export function googleToken(): { scopesOk: boolean } | null { const t = readToken(); return t ? { scopesOk: hasScopes(t.scopes) } : null; }

// ---- Google sign-in ----
function loadGsi(): Promise<void> {
  const src = 'https://accounts.google.com/gsi/client';
  return new Promise((resolve, reject) => {
    if (window.google && window.google.accounts) return resolve();
    let sc = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (!sc) { sc = document.createElement('script'); sc.src = src; sc.async = true; document.head.appendChild(sc); }
    sc.addEventListener('load', () => resolve());
    sc.addEventListener('error', () => reject(new Error('Could not reach Google sign-in. Check your internet connection.')));
    setTimeout(() => (window.google && window.google.accounts ? resolve() : reject(new Error('Google sign-in did not load'))), 15000);
  });
}
async function getToken(interactive: boolean, renew = false): Promise<string | null> {
  const t = readToken(); if (!renew && t && hasScopes(t.scopes)) return t.token;
  if (!interactive) return null;
  if (!httpOk()) throw new Error('Google Drive works when the app is opened from its web address (GitHub Pages), not from a file on this device.');
  const id = clientId(); if (!id) throw new Error('Add your Google Client ID first (in the studio app: Sync & backup → Google Drive).');
  await loadGsi();
  const cfg = cloudCfg();
  return new Promise((resolve, reject) => {
    try {
      const tc = window.google.accounts.oauth2.initTokenClient({
        client_id: id, scope: wantedScopes(), include_granted_scopes: true,
        callback: (resp: any) => {
          if (!resp || resp.error || !resp.access_token) { reject(new Error(resp && resp.error ? `Google sign-in: ${resp.error}` : 'Google sign-in was cancelled')); return; }
          const granted = resp.scope || wantedScopes(); const c = cloudCfg();
          if (c.calendar && !granted.includes(CAL_SCOPE)) { reject(new Error('Permission to add events to Google Calendar was not given — tick the Calendar box and try again')); return; }
          if (c.gtasks && !granted.includes(GTASKS_SCOPE)) { patchCfg({ gtasks: false }); reject(new Error('Permission to add to Google Tasks was not given — tap the button again and allow it')); return; }
          if (c.sheetsRead && !granted.includes(SHEETS_RO_SCOPE)) { reject(new Error('Permission to read your Google Sheets was not given — tick the box for Google Sheets and try again')); return; }
          const exp = Date.now() + (Number(resp.expires_in) || 3600) * 1000;
          try { localStorage.setItem(E().CLOUD_TOKEN_KEY, JSON.stringify({ token: resp.access_token, exp, scopes: granted })); } catch { /* ignore */ }
          resolve(resp.access_token);
        },
        error_callback: (err: any) => reject(new Error(err && err.type === 'popup_closed' ? 'Google sign-in window was closed' : 'Google sign-in failed — allow pop-ups for this site')),
      });
      const t2 = readJson(E().CLOUD_TOKEN_KEY, null);
      const needsNew = !wantedScopes().split(' ').every(s => String((t2 && t2.scopes) || '').includes(s));
      tc.requestAccessToken({ prompt: cfg.connected && !needsNew ? '' : 'consent', login_hint: cfg.email || undefined });
    } catch (e) { reject(e); }
  });
}
/** Ask Google for access to read Google Sheets too (leads import), as the studio app does. */
/** Make sure this device has a Google sign-in (asks when needed). */
export async function askGoogle() { await getToken(true); }
/** A Google token (asks for sign-in only when interactive), as getCloudToken. */
export const cloudToken = (interactive: boolean) => getToken(interactive);
export async function askSheetsAccess() { if (!cloudCfg().sheetsRead) patchCfg({ sheetsRead: true }); await getToken(true); }
export const sheetsRead = () => Boolean(cloudCfg().sheetsRead);
export function setSheetsRead() { if (!cloudCfg().sheetsRead) patchCfg({ sheetsRead: true }); }
/** Forgotten admin password: sign in with Google and return that account's email (as the studio app does). */
export async function googleAccountEmail(): Promise<string> {
  await getToken(true);
  const r = await gApi(`${DRIVE}/about?fields=user(emailAddress)`);
  return String((r && r.user && r.user.emailAddress) || '').toLowerCase();
}
function dropToken() { try { localStorage.removeItem(E().CLOUD_TOKEN_KEY); sessionStorage.removeItem(E().CLOUD_TOKEN_KEY); } catch { /* ignore */ } }

export async function gApi(url: string, opts: RequestInit = {}) {
  const t = readToken();
  const res = await fetch(url, Object.assign({}, opts, { headers: Object.assign({ Authorization: `Bearer ${t ? t.token : ''}` }, opts.headers || {}) }));
  if (res.status === 401) { dropToken(); const er: any = new Error('Google sign-in expired'); er.code = 401; throw er; }
  if (!res.ok) { let msg = `Google returned ${res.status}`; try { const j = await res.json(); if (j.error && j.error.message) msg = j.error.message; } catch { /* ignore */ } const er: any = new Error(msg); er.code = res.status; throw er; }
  return (res.headers.get('content-type') || '').includes('json') ? res.json() : res.text();
}
export async function ensureFolder() {
  const c = cloudCfg();
  if (c.folderId) { try { const f = await gApi(`${DRIVE}/files/${c.folderId}?fields=id,trashed`); if (!f.trashed) return f.id; } catch (e: any) { if (e.code !== 404) throw e; } }
  const q = encodeURIComponent(`mimeType='application/vnd.google-apps.folder' and name='${DRIVE_FOLDER_NAME}' and trashed=false`);
  const found = await gApi(`${DRIVE}/files?q=${q}&fields=files(id)&spaces=drive`);
  if (found.files && found.files.length) { patchCfg({ folderId: found.files[0].id }); return found.files[0].id; }
  const made = await gApi(`${DRIVE}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }) });
  patchCfg({ folderId: made.id }); return made.id;
}
async function findFile(folderId: string) {
  const c = cloudCfg();
  if (c.fileId) { try { const f = await gApi(`${DRIVE}/files/${c.fileId}?fields=id,version,modifiedTime,trashed`); if (!f.trashed) return f; } catch (e: any) { if (e.code !== 404) throw e; } }
  const q = encodeURIComponent(`name='${DRIVE_DATA_NAME}' and '${folderId}' in parents and trashed=false`);
  const found = await gApi(`${DRIVE}/files?q=${q}&fields=files(id,version,modifiedTime)&orderBy=modifiedTime desc&spaces=drive`);
  if (found.files && found.files.length) { patchCfg({ fileId: found.files[0].id }); return found.files[0]; }
  return null;
}
async function createFile(folderId: string, json: string) {
  const bd = 'ids' + Date.now();
  const body = `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` + JSON.stringify({ name: DRIVE_DATA_NAME, parents: [folderId], mimeType: 'application/json' }) + `\r\n--${bd}\r\nContent-Type: application/json\r\n\r\n${json}\r\n--${bd}--`;
  const f = await gApi(`${DRIVE_UP}/files?uploadType=multipart&fields=id,version,modifiedTime`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${bd}` }, body });
  patchCfg({ fileId: f.id }); return f;
}
const uploadFile = (json: string) => gApi(`${DRIVE_UP}/files/${cloudCfg().fileId}?uploadType=media&fields=id,version,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json });

// staff phones linked with a code sync through the studio's helper script
export const relayUrl = (sid: string) => `https://script.google.com/macros/s/${sid}/exec`;
export async function relayPost(url: string, body: any) {
  let res: Response;
  try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }); }
  catch { throw new Error(navigator.onLine === false ? 'Offline' : 'The studio sync helper didn’t answer — try again in a minute'); }
  let j: any = null; try { j = await res.json(); } catch { /* not JSON */ }
  if (!j) throw new Error('The studio sync helper didn’t answer properly — ask the admin to check it is deployed with access “Anyone”');
  if (!j.ok && !j.conflict) { const er: any = new Error(j.error || 'Sync helper problem'); if (j.unlinked) er.code = 'unlinked'; throw er; }
  return j;
}
const relayCall = (body: any) => { const r = cloudCfg().relay; return relayPost(relayUrl(r.s), Object.assign({ d: r.d }, body)); };
/** The admin's own helper (Sync & backup → Staff phones), saved on this device: { url, key }. */
export function adminHelper(): { sid: string; key: string } | null {
  const a = readJson('ids_relay_admin', {}) || {};
  const sid = (String(a.url || '').match(/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,})\/exec/) || [])[1] || '';
  return sid && a.key ? { sid, key: String(a.key) } : null;
}
/** A call to the studio's helper from this device: a linked staff phone, or the admin with the helper key. Null when neither. */
export function helperCall(): ((body: any) => Promise<any>) | null {
  if (relayOn()) return relayCall;
  const h = adminHelper();
  return h ? (body: any) => relayPost(relayUrl(h.sid), Object.assign({ k: h.key }, body)) : null;
}
export function relayCodeParse(code: string) {
  const m = String(code || '').replace(/\s+/g, '').match(/^IDS-([A-Za-z0-9_-]{20,})\.([a-f0-9]{32})$/);
  return m ? { s: m[1], d: m[2] } : null;
}
/** The admin removed this phone: take the studio data off it (as the studio app's relayUnlinked). */
function relayUnlinked() {
  try { store.removeItem(E().STORAGE_KEY); localStorage.removeItem(E().CLOUD_CFG_KEY); localStorage.removeItem('ids_last_user'); sessionStorage.clear(); } catch { /* ignore */ }
  window.alert('This phone has been unlinked by the studio admin. The studio data has been removed from it.');
  void store.flush().then(() => location.reload());
}
/** A staff phone enters the code the admin made — it then syncs through the helper, with no Google sign-in. */
export async function relayLinkWithCode(code: string) {
  const c = relayCodeParse(code);
  if (!c) { toast('That code doesn’t look right — it starts with IDS- (copy it exactly from the admin)'); return false; }
  let hello: any;
  try { hello = await relayPost(relayUrl(c.s), { a: 'hello', d: c.d }); }
  catch (err: any) { toast(err.message); return false; }
  // a phone that was signed in to Google before stops using that sign-in
  dropToken();
  const cfg = cloudCfg(); delete cfg.email; delete cfg.fileId; delete cfg.remoteVersion;
  cfg.relay = { s: c.s, d: c.d, name: hello.name || '' }; cfg.connected = true;
  try { localStorage.setItem(E().CLOUD_CFG_KEY, JSON.stringify(cfg)); localStorage.removeItem(E().CLOUD_BASE_KEY); } catch { /* ignore */ }
  memBase = null; await idbBase(null).catch(() => {});
  await cloudSync(true);
  if (status === 'synced') { toast(`Linked${hello.name ? ' as ' + hello.name : ''} — studio data loaded. Now sign in with your own username and password.`); return true; }
  return false;
}
export async function askRelayCode() {
  const code = window.prompt('Enter the link code from the studio admin (starts with IDS-)');
  return code ? relayLinkWithCode(code) : false;
}

// ---- the data that is shared between devices: what the studio app holds in memory ----
function localRaw() { const e = E(); try { return [store.getItem(e.STORAGE_KEY), store.getItem(e.BANNER_KEY) || '', store.getItem(e.UNIVERSAL_CATALOG_KEY)]; } catch { return [null, '', null]; } }
function payloadFrom(raw: (string | null)[]) {
  const data = JSON.parse(raw[0] as string);
  if (data.studioProfile && !data.studioProfile.bannerDataUrl && raw[1]) data.studioProfile.bannerDataUrl = raw[1]; // banner kept in its own key
  try { const u = JSON.parse(raw[2] || 'null'); if (Array.isArray(u) && u.length) data.catalog = u; } catch { /* keep */ }
  E().LOCAL_UI_KEYS.forEach((k: string) => { delete data[k]; });
  return data;
}
/** Save what came from Drive, keeping this device's screen settings — as the studio app's applyCloudData. */
function applyMerged(merged: any, firstLoad: boolean) {
  const e = E();
  const cur = JSON.parse(store.getItem(e.STORAGE_KEY) || '{}');
  const had = new Set((cur.leads || []).map((l: any) => l.id));
  const next = JSON.parse(JSON.stringify(merged));
  e.LOCAL_UI_KEYS.forEach((k: string) => { if (cur[k] !== undefined) next[k] = cur[k]; });
  if (next.studioProfile === undefined) next.studioProfile = {};
  const banner = next.studioProfile.bannerDataUrl || '';
  next.studioProfile = Object.assign({}, next.studioProfile, { bannerDataUrl: '' });
  if (Array.isArray(next.catalog)) store.setItem(e.UNIVERSAL_CATALOG_KEY, JSON.stringify(next.catalog));
  store.setItem(e.STORAGE_KEY, JSON.stringify(next));
  try { if (banner) store.setItem(e.BANNER_KEY, banner); else store.removeItem(e.BANNER_KEY); } catch { /* banner too big: the rest is saved */ }
  window.dispatchEvent(new Event(SAVED_EVENT));
  // leads added on another device: lib/alerts.ts shows them, as the studio app's applyCloudData does
  const arrived = (next.leads || []).filter((l: any) => !had.has(l.id));
  window.dispatchEvent(new CustomEvent(LEADS_ARRIVED_EVENT, { detail: { leads: arrived, firstLoad } }));
}
export const LEADS_ARRIVED_EVENT = 'ids-leads-arrived';
// The base: the copy this device and Drive last agreed on (the 3-way merge needs it). Kept under its usual key; when
// that doesn't fit (Safari on iPhone/iPad allows a site only ~5 MB, and the base is as big as the data), it goes to
// IndexedDB instead, which has far more room. Without a base, a sync could not tell this device's new records apart.
let memBase: string | null = null;
function idb(): Promise<IDBDatabase> {
  return new Promise((ok, no) => { const r = indexedDB.open('ids-sync', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
/** Read (no value given), write (a string) or clear (null) the base kept in IndexedDB. */
async function idbBase(value?: string | null): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await idb();
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction('kv', value === undefined ? 'readonly' : 'readwrite'); const st = tx.objectStore('kv');
      const r = value === undefined ? st.get('base') : value === null ? st.delete('base') : st.put(value, 'base');
      tx.oncomplete = () => ok(value === undefined ? (typeof r.result === 'string' ? r.result : null) : null); tx.onerror = () => no(tx.error);
    });
  } finally { db.close(); }
}
async function getBase(): Promise<string | null> {
  if (memBase !== null) return memBase;
  let b: string | null = null; try { b = await idbBase(); } catch { b = null; }
  return b ?? localStorage.getItem(E().CLOUD_BASE_KEY);
}
async function setBase(json: string) {
  const b = E().baseForStorage(json); memBase = b;
  try { localStorage.setItem(E().CLOUD_BASE_KEY, b); await idbBase(null).catch(() => {}); }
  catch { try { await idbBase(b); } catch { /* kept in memory for this session */ } }
}

class Changed extends Error {}
/** Upload guard: a payload that would take many records out of Google Drive (or empty it) is only uploaded after the
 *  person confirms. A background sync never uploads it: it stops with a sync problem until "Sync now" is tapped. */
const recCount = (o: any) => { try { return E().recordsOf(typeof o === 'string' ? JSON.parse(o) : o).length; } catch { return 0; } };
function shrinkOk(next: any, drive: any, interactive: boolean) {
  const now = recCount(next), was = recCount(drive), lost = was - now;
  if (lost <= 0 || (now > 0 && (lost < 10 || lost < was * 0.25))) return;
  const msg = `Sync paused: this device has ${now} records, Google Drive has ${was}. Uploading would remove ${lost} from Drive.`;
  if (interactive && window.confirm(`${msg}\n\nUpload this device's data anyway?\n\nOnly choose OK if you deleted these on purpose. Choose Cancel to keep Google Drive as it is.`)) return;
  const er: any = new Error(msg + (interactive ? ' Google Drive was left as it is.' : ' Tap “Sync problem” to review.')); er.code = 'shrink'; throw er;
}

export async function cloudSync(interactive = false): Promise<boolean> {
  const e = E(); if (!e || store.storeFailed()) return false;
  if (!clientId() && !relayOn()) return false;
  if (!interactive && !cloudEnabled()) return false;
  if (busy) { queued = true; return false; }
  if (!navigator.onLine) { setStatus('offline'); return false; }
  busy = true; setStatus('syncing');
  let ok = false;
  try {
    const relay = relayOn();
    let meta: any, readRemote: () => Promise<any>, writeRemote: (j: string) => Promise<any>, createRemote: (j: string) => Promise<any>;
    let call: ((b: any) => Promise<any>) | null = relay ? relayCall : null;
    if (!relay && !(await getToken(interactive))) {
      // the one-hour Google sign-in ran out: the admin's helper (on the studio Google account) keeps syncing
      call = helperCall();
      if (!call) { setStatus('signin'); return false; }
    }
    if (call) {
      const relayCall = call;
      const m = await relayCall({ a: 'meta' });
      meta = m.exists ? { id: 'relay', version: m.version, modifiedTime: m.modifiedTime } : null;
      if (!meta) throw new Error('The studio data isn’t in Google Drive yet — connect Google Drive on the admin’s device first');
      readRemote = async () => { const g = await relayCall({ a: 'get' }); meta.version = g.version; return g.data; };
      writeRemote = async j => { const r = await relayCall({ a: 'put', data: j, ifVersion: meta.version }); if (r.conflict) { const er: any = new Error('Another device saved at the same moment — syncing again'); er.code = 'conflict'; throw er; } return r; };
      createRemote = writeRemote;
    } else {
      const folderId = await ensureFolder();
      meta = await findFile(folderId);
      readRemote = () => gApi(`${DRIVE}/files/${meta.id}?alt=media`);
      writeRemote = uploadFile;
      createRemote = j => createFile(folderId, j);
    }
    const raw = localRaw();
    if (!raw[0]) throw new Error('Nothing saved on this device yet');
    const localJson = JSON.stringify(payloadFrom(raw));
    const same = () => { const now = localRaw(); return now[0] === raw[0] && now[1] === raw[1] && now[2] === raw[2]; };
    const base = await getBase();
    if (!same()) throw new Changed();
    const remoteVersion = cloudCfg().remoteVersion ?? null;
    let newVersion = remoteVersion;

    if (!meta) {
      // first device to connect: this device's data becomes the studio's data in Drive
      const f = await createRemote(localJson); newVersion = f.version; await setBase(localJson);
    } else if (String(meta.version) !== String(remoteVersion) || !base) {
      const remote = await readRemote();
      const remoteData = typeof remote === 'string' ? JSON.parse(remote) : remote;
      let merged: any;
      if (!base && remoteVersion === null) {
        // first sync of this device: the studio's data in Drive is used
        try { localStorage.setItem('interior_dezign_pre_cloud_copy', localJson.length < 2500000 ? localJson : ''); } catch { /* ignore */ }
        merged = remoteData;
      } else if (!base) {
        // synced before but the base is lost: combine both copies so nothing recorded here is dropped
        let lastEdit = 0; try { lastEdit = Number(localStorage.getItem('ids_last_edit')) || 0; } catch { /* ignore */ }
        merged = e.mergeCloudData('', JSON.parse(localJson), remoteData, (Date.parse(meta.modifiedTime || '') || 0) > lastEdit);
      } else {
        let lastEdit = 0; try { lastEdit = Number(localStorage.getItem('ids_last_edit')) || 0; } catch { /* ignore */ }
        const remoteTime = Date.parse(meta.modifiedTime || '') || 0;
        merged = e.mergeCloudData(base, JSON.parse(localJson), remoteData, remoteTime > lastEdit);
      }
      dropDeleted(merged); // an estimate deleted on any device never comes back with a merge
      const mergedJson = JSON.stringify(merged);
      if (!same()) throw new Changed();
      if (mergedJson !== localJson) applyMerged(merged, !base);
      if (mergedJson !== JSON.stringify(remoteData)) { if (base) shrinkOk(merged, remoteData, interactive); const f = await writeRemote(mergedJson); newVersion = f.version; }
      else newVersion = meta.version;
      await setBase(mergedJson);
    } else if (e.baseForStorage(localJson) !== base) {
      shrinkOk(localJson, base, interactive);
      const f = await writeRemote(localJson); newVersion = f.version; await setBase(localJson);
    }
    lastSync = Date.now(); lastError = '';
    patchCfg({ connected: true, remoteVersion: newVersion });
    setStatus('synced'); ok = true;
    if (!relay) rememberAccount();
    if (!call) void weeklyBackup(); // signed in to Google on this device (not through the helper)
  } catch (err: any) {
    if (err instanceof Changed) { queued = true; setStatus('pending'); }
    else if (err.code === 'conflict') { queued = true; setStatus('pending'); }
    else if (err.code === 'unlinked') { relayUnlinked(); }
    else {
      lastError = err.code === 'unlinked' ? 'This device was unlinked by the studio admin — open the studio app' : (err.message || String(err));
      if (err.code === 401 || /sign-in/i.test(lastError)) setStatus('signin');
      else if (!navigator.onLine) setStatus('offline');
      else setStatus('error');
      if (interactive) toast(lastError);
    }
  } finally {
    busy = false;
    if (queued) { queued = false; setTimeout(() => cloudSync(), 300); }
  }
  return ok;
}

// ---- weekly backup copy in Google Drive ----
// Once a week, a device signed in as an admin saves a dated full backup (the same file as "Download full backup")
// into a Backups folder inside the studio folder, and keeps the last 8. It is separate from the synced data file,
// so a mistake that syncs (a wrong delete, a bad import) never changes it.
export const BACKUP_FOLDER_NAME = 'Backups';
const BACKUP_PREFIX = 'IDS_weekly-backup_';
const LAST_DRIVE_BACKUP_KEY = 'ids_last_drive_backup';
const WEEK_MS = 7 * 86400000, KEEP_BACKUPS = 8;
let backingUp = false;
/** When the newest weekly backup in Drive was made, as this device last saw it (0 if never). */
export function lastDriveBackup(): number { try { return Number(localStorage.getItem(LAST_DRIVE_BACKUP_KEY)) || 0; } catch { return 0; } }
export function adminHere(): boolean {
  let ss: any = null;
  try { ss = JSON.parse(sessionStorage.getItem('ids_session') || localStorage.getItem('ids_session') || 'null'); } catch { /* ignore */ }
  if (!ss || !ss.email) return false;
  let data: any = null; try { data = JSON.parse(store.getItem(E().STORAGE_KEY) || 'null'); } catch { /* ignore */ }
  const me = ((data && data.staff) || []).find((s: any) => s.email === ss.email);
  return Boolean(me && me.role === 'Principal / Admin');
}
async function backupFolder(): Promise<string> {
  const parent = await ensureFolder(); const c = cloudCfg();
  if (c.backupFolderId) { try { const f = await gApi(`${DRIVE}/files/${c.backupFolderId}?fields=id,trashed`); if (!f.trashed) return f.id; } catch (e: any) { if (e.code !== 404) throw e; } }
  const q = encodeURIComponent(`mimeType='application/vnd.google-apps.folder' and name='${BACKUP_FOLDER_NAME}' and '${parent}' in parents and trashed=false`);
  const found = await gApi(`${DRIVE}/files?q=${q}&fields=files(id)&spaces=drive`);
  if (found.files && found.files.length) { patchCfg({ backupFolderId: found.files[0].id }); return found.files[0].id; }
  const made = await gApi(`${DRIVE}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: BACKUP_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }) });
  patchCfg({ backupFolderId: made.id }); return made.id;
}
async function weeklyBackup() {
  if (backingUp || Date.now() - lastDriveBackup() < WEEK_MS || !adminHere()) return;
  backingUp = true;
  try {
    const folder = await backupFolder();
    const q = encodeURIComponent(`'${folder}' in parents and name contains '${BACKUP_PREFIX}' and trashed=false`);
    const list: any[] = ((await gApi(`${DRIVE}/files?q=${q}&fields=files(id,createdTime)&orderBy=createdTime desc&pageSize=100&spaces=drive`)).files) || [];
    const newest = list.length ? Date.parse(list[0].createdTime) || 0 : 0;
    if (Date.now() - newest < WEEK_MS) { localStorage.setItem(LAST_DRIVE_BACKUP_KEY, String(newest)); return; } // another admin device made this week's
    const { fullBackupJson } = await import('./backup');
    const now = new Date(); const json = fullBackupJson(now); if (!json) return;
    const p = (n: number) => String(n).padStart(2, '0');
    const fd = new FormData();
    fd.append('metadata', new Blob([JSON.stringify({ name: `${BACKUP_PREFIX}${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`, parents: [folder], mimeType: 'application/json' })], { type: 'application/json' }));
    fd.append('file', new Blob([json], { type: 'application/json' }));
    await gApi(`${DRIVE_UP}/files?uploadType=multipart&fields=id`, { method: 'POST', body: fd });
    localStorage.setItem(LAST_DRIVE_BACKUP_KEY, String(now.getTime()));
    // keep the newest 8 (the one just made and 7 before it); older ones go to Drive's bin, which keeps them 30 days
    for (const f of list.slice(KEEP_BACKUPS - 1)) await gApi(`${DRIVE}/files/${f.id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });
  } catch { /* tried again after the next sync */ }
  finally { backingUp = false; }
}

async function rememberAccount() {
  if (cloudCfg().email || !readToken()) return;
  try { const r = await gApi(`${DRIVE}/about?fields=user(emailAddress)`); if (r && r.user && r.user.emailAddress) patchCfg({ email: r.user.emailAddress }); } catch { /* ignore */ }
}

export async function connectDrive() { if (await cloudSync(true)) toast('Connected — your studio data now saves to Google Drive'); }
export async function syncNow() { await cloudSync(true); }
export function disconnectDrive() {
  if (!window.confirm('Stop syncing this device with Google Drive? Your data stays in Drive and on this device.')) return;
  const t = readToken();
  try { if (t && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(t.token, () => {}); } catch { /* ignore */ }
  dropToken();
  const c = cloudCfg(); c.connected = false; delete c.relay;
  try { localStorage.setItem(E().CLOUD_CFG_KEY, JSON.stringify(c)); } catch { /* ignore */ }
  setStatus('off'); toast('Disconnected from Google Drive');
}

/** Start syncing in the background: after each save here, and a quick check of Drive every 15 seconds. */
let started = false;
export function startCloud() {
  if (started || !E()) return; started = true;
  const initial = () => { if (!cloudEnabled()) { setStatus('off'); return; } if (!relayOn() && !signedIn() && !adminHelper()) { setStatus('signin'); return; } cloudSync(); };
  initial();
  // Google gives a browser app a sign-in for one hour only. Renew it on the next tap once it has run out
  // (or is about to), so sync carries on by itself; Google closes its window at once when nothing needs asking.
  let renewing = false; let renewTry = 0;
  if (cloudEnabled() && !relayOn() && cloudCfg().connected && httpOk() && clientId()) loadGsi().catch(() => {});
  const renewOnTap = () => {
    if (renewing || !cloudEnabled() || relayOn() || !cloudCfg().connected || !httpOk() || !clientId() || navigator.onLine === false) return;
    const t = readJson(E().CLOUD_TOKEN_KEY, null);
    if (t && t.token && t.exp > Date.now() + 10 * 60000 && hasScopes(t.scopes || DRIVE_SCOPE)) return;
    if (Date.now() - renewTry < 2 * 60000) return; // a refused or closed window: wait before asking again
    renewing = true; renewTry = Date.now();
    getToken(true, true).then(() => { renewTry = 0; cloudSync(); }).catch(() => {}).finally(() => { renewing = false; });
  };
  window.addEventListener('click', renewOnTap, true);
  window.addEventListener('keydown', renewOnTap, true);
  window.addEventListener(SAVED_EVENT, () => {
    if (!cloudEnabled()) return;
    if (busy) { queued = true; return; } // a sync is running: run again once it ends, so this save goes up too
    window.clearTimeout(syncTimer);
    if (status !== 'signin') setStatus('pending');
    syncTimer = window.setTimeout(() => cloudSync(), 2500);
  });
  window.addEventListener('online', () => cloudSync());
  window.setInterval(() => {
    if (!cloudEnabled() || document.visibilityState !== 'visible') return;
    if (Date.now() - lastSync >= POLL_MS - 1000) { if (relayOn() || signedIn() || adminHelper()) cloudSync(); else if (status !== 'signin') setStatus('signin'); }
  }, POLL_MS);
  window.addEventListener('storage', ev => { if (ev.key === E().CLOUD_CFG_KEY || ev.key === E().CLOUD_TOKEN_KEY) { if (!cloudEnabled()) setStatus('off'); else if (status === 'off' || status === 'signin') initial(); } });
}

/** Put a file in the studio's Google Drive folder (as the studio app's lead-file upload). */
export async function uploadToDrive(name: string, file: Blob): Promise<{ id: string; webViewLink?: string }> {
  if (!(await getToken(false))) await getToken(true);
  const folder = await ensureFolder();
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify({ name, parents: [folder] })], { type: 'application/json' }));
  fd.append('file', file);
  return gApi(`${DRIVE_UP}/files?uploadType=multipart&fields=id,webViewLink,mimeType,size`, { method: 'POST', body: fd });
}
