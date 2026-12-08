// Sync, backup & branding — the parts that are safe to change from the new app.
// Same saved shapes as the studio app (index.html: fillBrandDetailsForm / saveBrandDetailsForm,
// processAndSaveBrandBannerFile, settings-footer-toggle, downloadFullBackup).
// The banner image lives in its own key (BANNER_KEY), exactly as the studio app stores it.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { engine } from './studio';
import { saveStudio, toast } from './save';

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
function savedBanner() { try { return localStorage.getItem(bannerKey()) || ''; } catch { return ''; } }
export function bannerView(state: any) {
  const sp = state.studioProfile || {};
  const custom = String(sp.bannerDataUrl || '') || savedBanner();
  return { url: custom || (sp.bannerHidden ? '' : DEFAULT_BANNER), custom: Boolean(custom) };
}
const bannerChanged = () => window.dispatchEvent(new Event('ids-saved'));

function putBanner(url: string, hidden: boolean): boolean {
  try { if (url) localStorage.setItem(bannerKey(), url); else localStorage.removeItem(bannerKey()); } catch { return false; }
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

export function downloadFullBackup(): boolean {
  const E = engine(); if (!E) return false;
  const keys = E.backupKeys();
  if (!keys[E.STORAGE_KEY]) { toast('Nothing saved on this device yet'); return false; }
  const now = new Date();
  const file = { format: E.FULL_BACKUP_FORMAT, version: 1, app: 'Interior Dezign Studio OS', createdAt: now.toISOString(), summary: E.backupSummary(keys[E.STORAGE_KEY]), keys };
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}${p(now.getMinutes())}`;
  const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `IDS_full-backup_${stamp}.json`; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  try { localStorage.setItem(LAST_BACKUP_KEY, now.toISOString()); } catch { /* ignore */ }
  toast('Full backup downloaded');
  return true;
}
