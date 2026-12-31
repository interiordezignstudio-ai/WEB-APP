// Where the large studio data lives on this device: the main data, the catalog and the banner image.
// They used to be in localStorage, which allows a site only about 5 MB. They now live in IndexedDB, which has far
// more room. Reading stays instant: everything is loaded into memory once, before the app opens (loadStore), and
// each change is written to IndexedDB in the background. Other keys (settings, sign-in, sync) stay in localStorage.
//
// Moving over happens once per device: the data is copied, read back and compared, and only then is the
// localStorage copy removed. If anything goes wrong the app keeps using localStorage and tries again next time.
/* eslint-disable @typescript-eslint/no-explicit-any */

const DB_NAME = 'ids-store', OS = 'kv';
/** Set once this device's data has moved to IndexedDB. From then on IndexedDB is the only copy. */
export const MOVED_KEY = 'studio_data_in_indexeddb';

const mem = new Map<string, string>();
const pending = new Map<string, string | null>();
let big = new Set<string>();
let useIdb = false;
let failed = false;
let db: IDBDatabase | null = null;
let chain: Promise<void> = Promise.resolve();
let chan: BroadcastChannel | null = null;

function bigKeys(): string[] {
  const E = (window as any).IDSEngine;
  return E ? [E.STORAGE_KEY, E.UNIVERSAL_CATALOG_KEY, E.BANNER_KEY] : [];
}

function open(): Promise<IDBDatabase> {
  if (db) return Promise.resolve(db);
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(OS);
    r.onsuccess = () => { db = r.result; db.onclose = () => { db = null; }; ok(db); };
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('blocked'));
  });
}
async function readAll(): Promise<Map<string, string>> {
  const d = await open();
  return new Promise((ok, no) => {
    const out = new Map<string, string>();
    const tx = d.transaction(OS, 'readonly'), st = tx.objectStore(OS);
    big.forEach(k => { const r = st.get(k); r.onsuccess = () => { if (typeof r.result === 'string') out.set(k, r.result); }; });
    tx.oncomplete = () => ok(out); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error);
  });
}
async function writeAll(batch: Map<string, string | null>): Promise<void> {
  const d = await open();
  return new Promise((ok, no) => {
    const tx = d.transaction(OS, 'readwrite'), st = tx.objectStore(OS);
    batch.forEach((v, k) => { if (v === null) st.delete(k); else st.put(v, k); });
    tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error);
  });
}
const retry = async <T>(f: () => Promise<T>): Promise<T> => { try { return await f(); } catch { db = null; return f(); } };

/** Load the studio data into memory, moving it from localStorage first if this device hasn't moved yet.
 *  Call once, before anything reads the data. */
export async function loadStore(): Promise<void> {
  big = new Set(bigKeys());
  let moved = false; try { moved = localStorage.getItem(MOVED_KEY) === '1'; } catch { /* ignore */ }
  if (!big.size || typeof indexedDB === 'undefined') { failed = moved; return; }

  let saved: Map<string, string>;
  try { saved = await retry(readAll); } catch { failed = moved; return; } // not moved yet: keep using localStorage

  if (!moved) {
    const E = (window as any).IDSEngine;
    const local = new Map<string, string | null>();
    try { big.forEach(k => local.set(k, localStorage.getItem(k))); } catch { return; }
    if (local.get(E.STORAGE_KEY)) {
      // localStorage holds this device's data: copy it, read it back, and only then remove the old copy
      try {
        await retry(() => writeAll(local));
        saved = await retry(readAll);
      } catch { return; }
      for (const [k, v] of local) if ((saved.get(k) ?? null) !== v) return; // copy doesn't match: try again next time
    }
    // else: nothing in localStorage (a new device, or IndexedDB already holds the data), so IndexedDB is used as it is
    try {
      localStorage.setItem(MOVED_KEY, '1');
      big.forEach(k => localStorage.removeItem(k));
    } catch { return; }
  }
  saved.forEach((v, k) => mem.set(k, v));
  useIdb = true;

  if (typeof BroadcastChannel !== 'undefined') {
    // another tab or window of the app saved: take its copy, and tell this tab's screens (as localStorage did)
    chan = new BroadcastChannel(DB_NAME);
    chan.onmessage = (ev: MessageEvent) => {
      const { k, v } = ev.data || {};
      if (!big.has(k)) return;
      if (typeof v === 'string') mem.set(k, v); else mem.delete(k);
      window.dispatchEvent(new StorageEvent('storage', { key: k }));
    };
  }
}

/** True when this device's data is in IndexedDB but could not be opened. Nothing may be saved or synced then. */
export function storeFailed() { return failed; }

export function getItem(k: string): string | null {
  if (useIdb && big.has(k)) return mem.get(k) ?? null;
  return localStorage.getItem(k);
}
/** Like localStorage.setItem (it throws when localStorage is full). For the large keys the write finishes in the
 *  background; call flush() to wait for it. */
export function setItem(k: string, v: string) {
  if (failed && big.has(k)) throw new Error('The studio data could not be opened on this device');
  if (!(useIdb && big.has(k))) { localStorage.setItem(k, v); return; }
  mem.set(k, v); pending.set(k, v); void flush();
}
export function removeItem(k: string) {
  if (failed && big.has(k)) return;
  if (!(useIdb && big.has(k))) { localStorage.removeItem(k); return; }
  mem.delete(k); pending.set(k, null); void flush();
}
/** The large keys and their values, for a full backup (they are no longer in localStorage). */
export function storedKeys(): Record<string, string> {
  const out: Record<string, string> = {};
  if (useIdb) mem.forEach((v, k) => { out[k] = v; });
  return out;
}

/** Write every change not yet in IndexedDB. Resolves when they are written (or could not be). */
export function flush(): Promise<void> { chain = chain.then(writePending); return chain; }
async function writePending() {
  if (!pending.size) return;
  const batch = new Map(pending); pending.clear();
  try { await retry(() => writeAll(batch)); }
  catch {
    batch.forEach((v, k) => { if (!pending.has(k)) pending.set(k, v); }); // tried again with the next change
    window.dispatchEvent(new CustomEvent('ids-toast', { detail: { text: 'This change could not be saved on this device. Please keep the app open and try again.' } }));
    return;
  }
  if (chan) batch.forEach((v, k) => chan!.postMessage({ k, v }));
}
