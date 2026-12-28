// Notifications with the app closed (Web Push): this device registers with the studio's helper, which sends a
// notification for each new Meta lead (sync/sync-helper.gs → pushLeads_). Kept on this device only, under its own
// key: ids_push_v1 = { endpoint, at }.
import { helperCall } from './cloud';

const KEY = 'ids_push_v1';
const DAY = 86400000;
const bytes = (s: string) => { const t = String(s).replace(/-/g, '+').replace(/_/g, '/'); const b = atob(t + '==='.slice((t.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array) => { if (!a) return false; const x = new Uint8Array(a); return x.length === b.length && x.every((v, i) => v === b[i]); };
const ready = () => Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new Error('The app is not installed on this device yet — reload the page and try again')), 10000))]);

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushInfo = (): { endpoint: string; at: number } | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
export type PushResult = '' | 'helper' | 'old' | 'unsupported' | 'permission';

/** Turn on notifications with the app closed for this device ('' = on). Re-registers at most once a day unless forced. */
export async function pushOn(name: string, opts: { force?: boolean } = {}): Promise<PushResult> {
  const call = helperCall(); if (!call) return 'helper';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission !== 'granted') return 'permission';
  const info = pushInfo(); if (!opts.force && info && Date.now() - info.at < DAY) return '';
  const reg = await ready();
  let r: any;
  try { r = await call({ a: 'pushKey' }); } catch (e: any) { if (/unknown action/i.test(e.message || '')) return 'old'; throw e; }
  const key = bytes(r.key);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options.applicationServerKey, key)) { await sub.unsubscribe().catch(() => false); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await call({ a: 'pushSub', sub: sub.toJSON(), name, site: location.origin });
  try { localStorage.setItem(KEY, JSON.stringify({ endpoint: sub.endpoint, at: Date.now() })); } catch { /* ignore */ }
  return '';
}
/** A test notification to this device through the helper and the phone's push service. */
export async function pushTest(): Promise<string> {
  const call = helperCall(); if (!call || !pushSupported()) return 'Not set up on this device';
  const sub = await (await ready()).pushManager.getSubscription(); if (!sub) return 'Not set up on this device';
  const r = await call({ a: 'pushTest', sub: sub.toJSON(), site: location.origin });
  return r.ok ? '' : (r.error || 'The notification could not be sent');
}
/** Stop notifications with the app closed on this device. */
export async function pushOff() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription();
  if (!sub) return;
  const call = helperCall();
  if (call) await call({ a: 'pushUnsub', sub: sub.toJSON() }).catch(() => null);
  await sub.unsubscribe().catch(() => false);
}
/** What to tell the person when it could not be turned on. */
export const pushWhy = (r: PushResult) => ({
  '': '',
  helper: 'With the app closed: set up the free helper first (Sync & Backup → Staff phones). On a staff phone, link it with the code from the admin.',
  old: 'Your helper is an older copy — in Staff phones tap Copy helper script, paste it over the old one and deploy a new version. Then turn this on again.',
  unsupported: 'This browser cannot get notifications with the app closed. On iPhone/iPad add the app to the Home Screen and open it from there.',
  permission: 'Allow notifications for this site first.',
} as Record<PushResult, string>)[r];
