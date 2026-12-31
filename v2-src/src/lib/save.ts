// Saving from the new app. Always read → change → write on the freshest saved copy, so a change made
// in the studio app (another tab) is never overwritten. Records that changed get the same `_mt` stamp
// the studio app gives them (stampChanges in index.html), so Google Drive sync merges them the same way.
// Only the main data key is written here; the banner key is never touched. Catalog changes also write
// the catalog key (lib/catalog.ts), exactly as the studio app does on every save.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { engine } from './studio';
import * as store from './store';

export const SAVED_EVENT = 'ids-saved';

export const uid = (prefix: string) => prefix + '_' + Math.random().toString(36).slice(2, 9);

/** Apply `change` to the saved data and write it. Returns false if nothing was saved. */
export function saveStudio(change: (data: any) => void | false): boolean {
  const E = engine(); if (!E) return false;
  if ((window as any).__idsRestoring) return false; // a backup is being restored; the app reopens in a moment
  let raw: string | null = null;
  try { raw = store.getItem(E.STORAGE_KEY); } catch { return false; }
  if (!raw) return false;
  let data: any;
  try { data = JSON.parse(raw); } catch { return false; }

  const snap = (r: any) => r.bannerDataUrl !== undefined ? E.recJson(Object.assign({}, r, { bannerDataUrl: String(r.bannerDataUrl || '').length })) : E.recJson(r);
  const before = new Map<string, string>(E.recordsOf(data).map(([k, r]: [string, any]) => [k, snap(r)]));
  if (change(data) === false) return false;

  const now = Date.now(); let edited = false;
  E.recordsOf(data).forEach(([k, r]: [string, any]) => { if (before.get(k) !== snap(r)) { r._mt = now; edited = true; } });
  const json = JSON.stringify(data);
  if (json === raw) return true;
  try { store.setItem(E.STORAGE_KEY, json); } catch { return false; }
  if (edited) { try { localStorage.setItem('ids_last_edit', String(now)); } catch { /* ignore */ } }
  window.dispatchEvent(new Event(SAVED_EVENT));
  return true;
}

// Small messages at the bottom of the screen, with an optional action (e.g. Undo)
export type ToastMsg = { text: string; action?: { label: string; run: () => void } };
export function toast(text: string, action?: ToastMsg['action']) { window.dispatchEvent(new CustomEvent<ToastMsg>('ids-toast', { detail: { text, action } })); }
