/* eslint-disable @typescript-eslint/no-explicit-any */
// Meta (Facebook / Instagram) lead ads straight into Leads — no Google Sheet in between.
// The studio signs in with Facebook (the studio's own Meta app, App ID saved on this device), picks the Page,
// and the app reads that Page's lead forms from Meta every 2 minutes while it is open.
// Leads go through applyMetaRows, the same path as the Meta sheet, so they share state.metaImportedIds:
// a lead that also arrives through the sheet (or on another device) is added once.
// Saved on this device only, under its own key: ids_meta_ads_v1 = { appId, pageId, pageName, lastAt }.
import { applyMetaRows, type MetaResult } from './leadimport';
import { saveStudio } from './save';
import { adminHelper, helperCall } from './cloud';

const KEY = 'ids_meta_ads_v1';
export const GRAPH = 'https://graph.facebook.com/v24.0';
const SCOPES = 'pages_show_list,pages_read_engagement,pages_manage_ads,leads_retrieval,business_management';
const DAY = 86400000;
const KEEP_DAYS = 90; // Meta keeps lead-form answers for 90 days

export type MetaAdsCfg = { appId?: string; pageId?: string; pageName?: string; lastAt?: number; helper?: boolean; configId?: string };
export type MetaPage = { id: string; name: string; access_token: string };
export const metaAdsCfg = (): MetaAdsCfg => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
export function setMetaAdsCfg(patch: MetaAdsCfg | null) {
  const next = patch === null ? {} : Object.assign(metaAdsCfg(), patch);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  window.dispatchEvent(new Event('ids-meta-ads'));
}
export const metaAdsOn = () => { const c = metaAdsCfg(); return Boolean(c.appId && c.pageId); };

// ---------- Facebook sign-in (Meta's JavaScript SDK) ----------
let sdk: Promise<any> | null = null; let sdkApp = '';
function loadSdk(appId: string): Promise<any> {
  const w = window as any;
  if (sdk && sdkApp === appId) return sdk;
  sdkApp = appId;
  sdk = new Promise((resolve, reject) => {
    const init = () => { try { w.FB.init({ appId, cookie: true, xfbml: false, version: 'v24.0' }); resolve(w.FB); } catch (e) { reject(e); } };
    if (w.FB) { init(); return; }
    w.fbAsyncInit = init;
    const s = document.createElement('script');
    s.src = 'https://connect.facebook.net/en_US/sdk.js'; s.async = true; s.crossOrigin = 'anonymous';
    s.onerror = () => { sdk = null; reject(new Error('Could not reach Facebook — check the internet connection')); };
    document.head.appendChild(s);
  });
  return sdk;
}

async function graph(path: string, token: string): Promise<any> {
  const url = path.startsWith('http') ? path : `${GRAPH}${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e: any = new Error((body.error && body.error.message) || `Facebook said no (${res.status})`);
    e.code = body.error && body.error.code; throw e;
  }
  return body;
}
async function pagesOf(userToken: string): Promise<MetaPage[]> {
  const r = await graph('/me/accounts?fields=id,name,access_token&limit=100', userToken);
  return (r.data || []).filter((p: any) => p.access_token);
}

let pageToken = ''; // kept in memory only; asked for again after a reload
let needLogin = false; // Facebook would not give the key back without the sign-in pop-up
/** "Connect with Facebook": opens Facebook's sign-in, then lists the Pages this account manages. */
export async function metaLogin(appId: string): Promise<MetaPage[]> { return (await metaLoginFull(appId)).pages; }
export async function metaLoginFull(appId: string): Promise<{ pages: MetaPage[]; userToken: string }> {
  const FB = await loadSdk(appId);
  // Business-type Meta apps sign in with a "Facebook Login for Business" configuration (its ID); others with a list of permissions
  const configId = metaAdsCfg().configId;
  const resp: any = await new Promise(resolve => FB.login(resolve, configId ? { config_id: configId } : { scope: SCOPES, return_scopes: true }));
  const tok = resp && resp.authResponse && resp.authResponse.accessToken;
  if (!tok) throw new Error('Facebook sign-in was cancelled');
  const pages = await pagesOf(tok);
  if (!pages.length) throw new Error('No Facebook Pages found — sign in with the account that manages the studio’s Page, and tick the Page when Facebook asks');
  return { pages, userToken: tok };
}
/** After a reload: get the Page's key again without a pop-up while this browser is still signed in to Facebook. */
async function resume(): Promise<boolean> {
  if (pageToken) return true;
  const c = metaAdsCfg(); if (!c.appId || !c.pageId) return false;
  const FB = await loadSdk(c.appId);
  const resp: any = await new Promise(resolve => FB.getLoginStatus(resolve));
  const tok = resp && resp.status === 'connected' && resp.authResponse && resp.authResponse.accessToken;
  if (!tok) return false;
  const p = (await pagesOf(tok)).find(x => x.id === c.pageId);
  if (!p) return false;
  pageToken = p.access_token; return true;
}
export const metaAdsNeedsLogin = () => metaAdsOn() && needLogin;

// ---------- reading the leads ----------
const cell = (v: any) => (Array.isArray(v) ? v.join(', ') : String(v == null ? '' : v));
/** Meta's leads as sheet-style rows (header first), so applyMetaRows reads them like the Meta sheet. */
export function leadsToRows(leads: any[]): string[][] {
  const fixed = ['lead_id', 'created_time', 'form_name', 'campaign_name', 'ad_name', 'platform'];
  const asked: string[] = [];
  leads.forEach(l => (l.field_data || []).forEach((f: any) => { if (f && f.name && !asked.includes(f.name) && !fixed.includes(f.name)) asked.push(f.name); }));
  const header = fixed.concat(asked);
  const rows = leads.map(l => {
    const ans: Record<string, string> = {};
    (l.field_data || []).forEach((f: any) => { if (f && f.name) ans[f.name] = cell(f.values); });
    // Facebook writes times like 2026-12-09T08:30:00+0000; iPhones only read +00:00
    const created = String(l.created_time || '').replace(/([+-]\d\d)(\d\d)$/, '$1:$2');
    return [l.id, created, l.form_name, l.campaign_name, l.ad_name, l.platform].map(cell).concat(asked.map(k => ans[k] || ''));
  });
  return [header].concat(rows);
}
async function fetchLeads(pageId: string, token: string, sinceMs: number): Promise<any[]> {
  const out: any[] = [];
  let next: string | null = `/${pageId}/leadgen_forms?fields=id,name&limit=100`;
  const forms: any[] = [];
  while (next) { const r: any = await graph(next, token); forms.push(...(r.data || [])); next = r.paging && r.paging.next ? r.paging.next : null; }
  const filter = encodeURIComponent(JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: Math.floor(sinceMs / 1000) }]));
  for (const f of forms) {
    let url: string | null = `/${f.id}/leads?fields=id,created_time,field_data,campaign_name,ad_name,platform&limit=100&filtering=${filter}`;
    let pages = 0;
    while (url && pages++ < 50) {
      const r: any = await graph(url, token);
      (r.data || []).forEach((l: any) => out.push(Object.assign({ form_name: f.name }, l)));
      url = r.paging && r.paging.next ? r.paging.next : null;
    }
  }
  return out;
}

export type MetaAdsCheck = { added: any[]; msg: string; needsLogin?: boolean };
let busy = false;
/**
 * Read the Page's new leads and add them to Leads.
 * first: 'new' remembers the leads already there (only later ones are added); 'all' also adds the last 90 days.
 */
export async function checkMetaAds(me: any, opts: { first?: 'new' | 'all'; manual?: boolean } = {}): Promise<MetaAdsCheck> {
  const c = metaAdsCfg();
  if (!c.appId || !c.pageId || busy || navigator.onLine === false) return { added: [], msg: '' };
  busy = true;
  try {
    const ok = await resume();
    if (needLogin === ok) { needLogin = !ok; window.dispatchEvent(new Event('ids-meta-ads')); }
    if (!ok) return { added: [], msg: opts.manual ? 'Sign in to Facebook again to keep receiving Meta leads' : '', needsLogin: true };
    const started = Date.now();
    const since = opts.first || !c.lastAt ? started - KEEP_DAYS * DAY : c.lastAt - 3600000; // an hour of overlap; repeats are skipped
    let leads: any[];
    try { leads = await fetchLeads(c.pageId, pageToken, since); }
    catch (e: any) { if (e.code === 190) { pageToken = ''; needLogin = true; window.dispatchEvent(new Event('ids-meta-ads')); } throw e; }
    setMetaAdsCfg({ lastAt: started });
    if (!leads.length) return { added: [], msg: opts.manual ? 'No new Meta leads' : '' };
    let r: MetaResult | null = null;
    saveStudio(d => { r = applyMetaRows(d, me, leadsToRows(leads), { ownColumns: true, markOnly: opts.first === 'new', all: opts.first === 'all' }); if (!r.changed) return false; });
    const got = r as MetaResult | null;
    const n = got ? got.added.length : 0;
    if (opts.first === 'new') return { added: [], msg: '' };
    return { added: got ? got.added : [], msg: n ? `${n} lead${n === 1 ? '' : 's'} imported from Meta` : (opts.manual ? 'No new Meta leads' : '') };
  } finally { busy = false; }
}
/** Pick the Page after signing in; then bring in only new leads, or the last 90 days too. */
export async function connectMetaPage(me: any, page: MetaPage, mode: 'new' | 'all'): Promise<MetaAdsCheck> {
  pageToken = page.access_token; needLogin = false;
  setMetaAdsCfg({ pageId: page.id, pageName: page.name, lastAt: 0 });
  return checkMetaAds(me, { first: mode, manual: true });
}
export function disconnectMetaAds() { pageToken = ''; const c = metaAdsCfg(); setMetaAdsCfg(null); if (c.appId) setMetaAdsCfg({ appId: c.appId }); }

// ---------- 24/7 through the studio's helper (sync/sync-helper.gs on the studio Google account) ----------
// The helper keeps a Page key that never runs out and collects new leads every 5 minutes, even with every device closed.
// Any device that can reach the helper (the admin's computer, or a linked staff phone) brings them into Leads.
const AFTER_KEY = 'ids_meta_inbox_after'; // this device: the newest batch it has brought in
export const helperReady = () => Boolean(adminHelper());
export type HelperMeta = { connected: boolean; pageName?: string; last?: number; error?: string; merge?: boolean; mail?: boolean; mailError?: string } | null;
let helperMeta: HelperMeta = null; let helperOld = 0;
export const helperMetaStatus = () => helperMeta;
/** Connect the Page on the helper: Facebook's short sign-in is swapped there (with the App Secret) for one that doesn't run out. */
export async function connectMetaViaHelper(me: any, appId: string, appSecret: string, userToken: string, page: MetaPage, mode: 'new' | 'all'): Promise<MetaAdsCheck> {
  const call = helperCall(); if (!call || !adminHelper()) throw new Error('Set up the helper first (Staff phones card)');
  let r: any;
  try { r = await call({ a: 'metaConnect', appId, appSecret: appSecret.trim(), userToken, pageId: page.id, mode }); }
  catch (e: any) { if (/unknown action/i.test(e.message || '')) throw new Error('Your helper is an older copy. In Staff phones, tap “Copy helper script”, paste it over the old one in script.google.com, then Deploy → Manage deployments → edit → New version → Deploy. Then connect again.'); throw e; }
  setMetaAdsCfg({ appId, helper: true, pageName: r.pageName || page.name, pageId: undefined } as any);
  try { localStorage.removeItem(AFTER_KEY); } catch { /* ignore */ }
  helperOld = 0;
  const got = await pullHelperInbox(me, { manual: true });
  if (r.error) got.msg = 'Connected — but Facebook said: ' + r.error;
  return got;
}
export async function disconnectMetaHelper() {
  const call = helperCall(); if (call) await call({ a: 'metaDisconnect' });
  helperMeta = { connected: false }; const c = metaAdsCfg(); setMetaAdsCfg(null); if (c.appId) setMetaAdsCfg({ appId: c.appId });
}
/** Bring in the leads the helper has collected since this device last looked. */
export async function pullHelperInbox(me: any, opts: { manual?: boolean } = {}): Promise<MetaAdsCheck> {
  const call = helperCall();
  if (!call || navigator.onLine === false || (!opts.manual && Date.now() - helperOld < 30 * 60000)) return { added: [], msg: '' };
  let after = 0; try { after = Number(localStorage.getItem(AFTER_KEY)) || 0; } catch { /* ignore */ }
  let r: any;
  try { r = await call({ a: 'metaInbox', after }); }
  catch (e: any) { if (/unknown action/i.test(e.message || '')) { helperOld = Date.now(); return { added: [], msg: opts.manual ? 'Your helper is an older copy — paste the new helper script and deploy a new version' : '' }; } throw e; }
  helperOld = 0;
  const was = helperMeta;
  helperMeta = { connected: Boolean(r.connected), pageName: r.pageName, last: r.last, error: r.error, merge: Boolean(r.merge), mail: Boolean(r.mail), mailError: r.mailError || '' }; // merge: the helper adds leads to Leads itself
  if (JSON.stringify(was) !== JSON.stringify(helperMeta)) window.dispatchEvent(new Event('ids-meta-ads'));
  const leads: any[] = r.leads || [];
  if (!leads.length) return { added: [], msg: opts.manual ? 'No new Meta leads' : '' };
  let res: MetaResult | null = null;
  saveStudio(d => { res = applyMetaRows(d, me, leadsToRows(leads), { ownColumns: true }); if (!res.changed) return false; });
  try { localStorage.setItem(AFTER_KEY, String(Math.max(after, ...leads.map(l => Number(l._in) || 0)))); } catch { /* ignore */ }
  const got = res as MetaResult | null; const n = got ? got.added.length : 0;
  return { added: got ? got.added : [], msg: n ? `${n} lead${n === 1 ? '' : 's'} imported from Meta` : (opts.manual ? 'No new Meta leads' : '') };
}
