// Sync, backup & branding — the parts that are safe to change from the new app.
// Same saved shapes as the studio app (index.html: fillBrandDetailsForm / saveBrandDetailsForm,
// processAndSaveBrandBannerFile, settings-footer-toggle, downloadFullBackup).
// The banner image lives in its own key (BANNER_KEY), exactly as the studio app stores it.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { engine } from './studio';
import { saveStudio, toast } from './save';
import * as store from './store';

export const BANK_FIELDS: [string, string][] = [['accName', 'Account name'], ['bankName', 'Bank'], ['accNo', 'A/C No.'], ['ifsc', 'IFSC'], ['branch', 'Branch'], ['upi', 'UPI ID']];
export const DEFAULT_BANNER = './brand-banner.jpg';
export const DEFAULT_FOOTER = './brand-footer.png';
const LAST_BACKUP_KEY = 'ids_last_full_backup';

// The studio app's studioBank(): turns an old one-line `bank` into fields. Pure: works on a copy for display.
function bankOf(sp: any) {
  if (sp.bankInfo) return sp.bankInfo;
  const old = String(sp.bank || '');
  const ac = (old.match(/A\/?C(?:\s*No\.?)?\s*[:-]?\s*([0-9 ]{6,})/i) || [])[1] || '';
  const ifsc = (old.match(/IFSC\s*[:-]?\s*([A-Z]{4}0[A-Z0-9]{6})/i) || [])[1] || '';
  const first = old.split(/[•|,]/)[0].trim();
  return { accName: sp.name || '', bankName: /A\/?C|IFSC/i.test(first) ? '' : first, accNo: ac.trim(), ifsc: ifsc.toUpperCase(), branch: '', upi: '' };
}

/** Bank lines printed on a document kind ('estimate' | 'invoice' | 'sitebill') — the studio app's bankRowsFor. */
export function bankRowsFor(state: any, kind: string): [string, string][] {
  const sp = state.studioProfile || {};
  if ((sp.bankShow || {})[kind] === false) return [];
  const b = bankOf(sp);
  return BANK_FIELDS.map(([k, l]) => [l, String(b[k] || '').trim()] as [string, string]).filter(([, v]) => v);
}

/** What the form shows. Opening the screen writes nothing. */
export function brandView(state: any) {
  const sp = state.studioProfile || {};
  const bank = bankOf(sp);
  const show = sp.bankShow || {};
  return {
    name: String(sp.name || ''), address: String(sp.address || ''), gstin: String(sp.gstin || ''),
    showAddress: !sp.hideAddress, showGstin: !sp.hideGstin,
    bank: Object.fromEntries(BANK_FIELDS.map(([k]) => [k, String(bank[k] || '')])) as Record<string, string>,
    bankShow: { estimate: show.estimate !== false, invoice: show.invoice !== false, sitebill: show.sitebill !== false } as Record<string, boolean>,
    footerOn: !sp.footerHidden,
  };
}

/** Change one brand detail, with the same clean-up the studio app does when it saves the form. */
export function setBrand(field: string, value: string | boolean) {
  return saveStudio(d => {
    if (!d.studioProfile) d.studioProfile = {};
    const sp = d.studioProfile;
    if (!sp.bankInfo) sp.bankInfo = bankOf(sp);
    if (!sp.bankShow) sp.bankShow = { estimate: true, invoice: true, sitebill: true };
    const bk = sp.bankInfo;
    const v = typeof value === 'string' ? value : '';
    if (field === 'name') sp.name = v.trim() || sp.name || '';
    else if (field === 'address') sp.address = v.trim();
    else if (field === 'gstin') sp.gstin = v.trim().toUpperCase();
    else if (field === 'showAddress') sp.hideAddress = !value;
    else if (field === 'showGstin') sp.hideGstin = !value;
    else if (field.startsWith('bank.')) { const k = field.slice(5); bk[k] = (k === 'ifsc' ? v.toUpperCase() : v).trim(); }
    else if (field.startsWith('show.')) sp.bankShow[field.slice(5)] = Boolean(value);
    sp.bank = BANK_FIELDS.map(([k, l]) => bk[k] ? `${l}: ${bk[k]}` : '').filter(Boolean).join(' • ');
  });
}

export function setFooter(on: boolean) {
  if (saveStudio(d => { if (!d.studioProfile) d.studioProfile = {}; d.studioProfile.footerHidden = !on; })) toast(on ? 'Footer strip will print on every PDF page' : 'Footer strip switched off');
}

// ---- banner ----
function bannerKey() { const E = engine(); return E ? E.BANNER_KEY : 'interior_dezign_brand_banner_v1'; }
function savedBanner() { try { return store.getItem(bannerKey()) || ''; } catch { return ''; } }
export function bannerView(state: any) {
  const sp = state.studioProfile || {};
  const custom = String(sp.bannerDataUrl || '') || savedBanner();
  return { url: custom || (sp.bannerHidden ? '' : DEFAULT_BANNER), custom: Boolean(custom) };
}
const bannerChanged = () => window.dispatchEvent(new Event('ids-saved'));

function putBanner(url: string, hidden: boolean): boolean {
  try { if (url) store.setItem(bannerKey(), url); else store.removeItem(bannerKey()); } catch { return false; }
  saveStudio(d => { if (!d.studioProfile) d.studioProfile = {}; d.studioProfile.bannerDataUrl = ''; d.studioProfile.bannerHidden = hidden; });
  bannerChanged();
  return true;
}

export function uploadBanner(file: File | undefined) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    if (putBanner(String(r.result || ''), false)) toast('Brand banner saved!');
    else toast('This banner image is too large to keep on this device. Please upload a smaller image.');
  };
  r.readAsDataURL(file);
}

export function removeBanner(state: any) {
  const sp = state.studioProfile || {};
  const before = String(sp.bannerDataUrl || '') || savedBanner(); const wasHidden = Boolean(sp.bannerHidden);
  if (!putBanner('', true)) return;
  toast('Banner switched off — using text header', { label: 'Undo', run: () => { putBanner(before, wasHidden); } });
}
export function restoreDefaultBanner() { if (putBanner('', false)) toast('Studio banner switched on'); }

// ---- full backup (same file as the studio app's "Download full backup") ----
export function lastBackup(): string { try { return localStorage.getItem(LAST_BACKUP_KEY) || ''; } catch { return ''; } }

/** The full backup file (as text), or '' when nothing is saved on this device yet. Also used for the weekly Drive copy. */
export function fullBackupJson(now = new Date()): string {
  const E = engine(); if (!E) return '';
  const keys = Object.assign(E.backupKeys(), store.storedKeys()); // the large keys are in IndexedDB, not localStorage
  if (!keys[E.STORAGE_KEY]) return '';
  return JSON.stringify({ format: E.FULL_BACKUP_FORMAT, version: 1, app: 'Interior Dezign Studio OS', createdAt: now.toISOString(), summary: E.backupSummary(keys[E.STORAGE_KEY]), keys });
}

export function downloadFullBackup(label = 'full-backup'): boolean {
  const now = new Date();
  const json = fullBackupJson(now);
  if (!json) { if (engine()) toast('Nothing saved on this device yet'); return false; }
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}${p(now.getMinutes())}`;
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `IDS_${label}_${stamp}.json`; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  try { localStorage.setItem(LAST_BACKUP_KEY, now.toISOString()); } catch { /* ignore */ }
  if (label === 'full-backup') toast('Full backup downloaded');
  return true;
}

/** Restore a full backup file — same checks and steps as the studio app's restoreFullBackup:
 *  only a full backup from this app is accepted, a backup of what is on this device downloads first,
 *  and only the app's own keys are written (sign-in keys are never touched). */
export async function restoreFullBackup(fileObj: File) {
  const E = engine(); if (!E) return;
  let file: any;
  try { file = JSON.parse(await fileObj.text()); } catch { alert('This file could not be read. Please choose a backup file downloaded from this app.'); return; }
  if (!file || file.format !== E.FULL_BACKUP_FORMAT || !file.keys || typeof file.keys[E.STORAGE_KEY] !== 'string') { alert('This is not a full backup from this app, so nothing was changed.'); return; }
  try { JSON.parse(file.keys[E.STORAGE_KEY]); } catch { alert('This backup file is damaged, so nothing was changed.'); return; }
  const s = file.summary || E.backupSummary(file.keys[E.STORAGE_KEY]);
  const when = file.createdAt ? new Date(file.createdAt).toLocaleString('en-IN') : 'unknown date';
  const msg = `Restore this backup from ${when}?\n\n${s.leads} leads · ${s.clients} clients · ${s.estimates} estimates · ${s.bills} bills · ${s.tasks} tasks · ${s.vendors} vendors\n\nFirst, a backup of what is on this device now will download, so you can go back. If Google Drive sync is on, newer changes saved in Drive will be merged back in after restoring.`;
  if (!window.confirm(msg)) return;
  downloadFullBackup('before-restore');
  (window as any).__idsRestoring = true;
  try {
    Object.keys(file.keys).forEach(k => {
      if (E.FULL_BACKUP_SKIP.has(k) || !(k.startsWith('interior_dezign') || k.startsWith('ids_'))) return;
      if (typeof file.keys[k] === 'string' && k !== store.MOVED_KEY) store.setItem(k, file.keys[k]);
    });
  } catch {
    (window as any).__idsRestoring = false;
    alert('Restoring stopped because this device ran out of storage space. Your previous data was downloaded as a file just now; nothing else was deleted.');
    return;
  }
  await store.flush();
  toast('Backup restored, reopening the app…');
  setTimeout(() => location.reload(), 1500);
}
