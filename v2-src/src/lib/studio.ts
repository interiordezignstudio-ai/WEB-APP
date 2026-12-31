// Reads the studio data saved on this device, through the shared engine (../engine/ids-engine.js).
// Saving goes through ./save.ts.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import * as store from './store';

declare global { interface Window { IDSEngine?: any } }

export function engine() { return window.IDSEngine; }

export function readStudio(): any | null {
  const E = engine(); if (!E) return null;
  try { const raw = store.getItem(E.STORAGE_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** The saved studio data, refreshed when the studio app saves in another tab or window. */
export function useStudio() {
  const [state, setState] = useState(readStudio);
  useEffect(() => {
    const E = engine(); if (!E) return;
    const on = (e: StorageEvent) => { if (e.key === E.STORAGE_KEY || e.key === null) setState(readStudio()); };
    const mine = () => setState(readStudio());
    window.addEventListener('storage', on);
    window.addEventListener('ids-saved', mine);
    return () => { window.removeEventListener('storage', on); window.removeEventListener('ids-saved', mine); };
  }, []);
  return state;
}

// Display settings shared with the studio app (same keys, same values)
export function getTheme(): 'light' | 'dark' { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
export function setTheme(t: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', t);
  try { localStorage.setItem('ids_theme', t); } catch { /* ignore */ }
}
export function getMenuOpen() { try { return localStorage.getItem('ids_navlabels') !== 'off'; } catch { return true; } }
export function setMenuOpen(open: boolean) { try { localStorage.setItem('ids_navlabels', open ? 'on' : 'off'); } catch { /* ignore */ } }
