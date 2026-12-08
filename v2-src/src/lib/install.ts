/* eslint-disable @typescript-eslint/no-explicit-any */
// Install as an app + the service worker (works offline, phone notifications) — as the studio app does.
import { useSyncExternalStore } from 'react';
import { toast } from './save';

let installEvt: any = null;
const subs = new Set<() => void>(); let ver = 0;
const bump = () => { ver++; subs.forEach(f => f()); };

export const isPhoneLike = () => window.matchMedia('(max-width: 1023px)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
export const isIosDevice = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const appIsInstalled = () => (matchMedia('(display-mode: standalone)').matches) || (window.navigator as any).standalone === true;
const hiddenPref = () => { try { return localStorage.getItem('ids_install_hide') === '1'; } catch { return false; } };

/** Call once when the app starts. */
export function startInstall() {
  if (appIsInstalled()) document.documentElement.classList.add('standalone');
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; bump(); });
  window.addEventListener('appinstalled', () => { installEvt = null; try { localStorage.setItem('ids_install_hide', '1'); } catch { /* ignore */ } bump(); toast('App installed — open it from your Home Screen'); });
  // the studio's service worker lives next to the studio app and covers this page too (only on the web address)
  if ('serviceWorker' in navigator && (/^https:$/.test(location.protocol) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => { /* optional */ });
  }
}

/** Whether to show the "Install the app on this phone" card. */
export function useInstallCard() {
  useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => ver);
  return !appIsInstalled() && !hiddenPref() && isPhoneLike() && Boolean(installEvt || isIosDevice());
}
export function hideInstallCard() { try { localStorage.setItem('ids_install_hide', '1'); } catch { /* ignore */ } bump(); }
/** Returns 'ios' when the iPhone/iPad steps should be shown instead. */
export async function installApp(): Promise<'ios' | ''> {
  if (installEvt) { installEvt.prompt(); try { const r = await installEvt.userChoice; if (r && r.outcome === 'accepted') installEvt = null; } catch { /* ignore */ } bump(); return ''; }
  if (isIosDevice()) return 'ios';
  toast('Open your browser menu (⋮) and choose “Install app” or “Add to Home screen”');
  return '';
}
