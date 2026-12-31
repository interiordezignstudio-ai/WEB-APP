/* eslint-disable @typescript-eslint/no-explicit-any */
// Making and handing over PDFs — same library (jsPDF 2.5.1, same CDNs), branding and delivery as the studio app.
import { toast } from './save';
import * as store from './store';

const SOURCES = [
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js',
];
let loading: Promise<boolean> | null = null;
/** Load jsPDF once (tries each CDN in turn). */
export function ensureJsPdf(): Promise<boolean> {
  const w = window as any;
  if (w.jspdf && w.jspdf.jsPDF) return Promise.resolve(true);
  if (loading) return loading;
  loading = new Promise(resolve => {
    let i = 0;
    const next = () => {
      if (w.jspdf && w.jspdf.jsPDF) { resolve(true); return; }
      if (i >= SOURCES.length) { loading = null; resolve(false); return; }
      const sc = document.createElement('script'); sc.src = SOURCES[i++]; sc.async = true;
      sc.onload = () => { if (w.jspdf && w.jspdf.jsPDF) resolve(true); else next(); };
      sc.onerror = () => { sc.remove(); next(); };
      document.head.appendChild(sc);
    };
    next();
  });
  return loading;
}

const BANNER_KEY = 'interior_dezign_brand_banner_v1';
/** The banner on top of PDFs: the studio's own, else the default one (unless hidden). */
export async function brandBannerUrl(state: any) {
  const prof = state.studioProfile || {};
  let own = prof.bannerDataUrl || '';
  if (!own) { try { own = store.getItem(((window as any).IDSEngine || {}).BANNER_KEY || BANNER_KEY) || ''; } catch { own = ''; } }
  if (own) return own;
  return prof.bannerHidden ? '' : (await import('./brandImages')).DEFAULT_BRAND_BANNER;
}
/** The contact strip at the bottom of every PDF page (unless hidden). */
export async function brandFooterUrl(state: any) {
  return (state.studioProfile && state.studioProfile.footerHidden) ? '' : (await import('./brandImages')).DEFAULT_BRAND_FOOTER;
}
export const pdfAddress = (state: any) => { const sp = state.studioProfile || {}; return sp.hideAddress ? '' : String(sp.address || '').trim(); };
export function loadImg(url: string): Promise<HTMLImageElement | null> {
  return new Promise(res => { if (!url) { res(null); return; } const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
}
/** PDF text: the built-in PDF fonts only know Western letters, so swap the rest. */
export const pdfTxt = (v: any) => String(v == null ? '' : v).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[•●]/g, '\u00B7').replace(/₹/g, 'Rs.').replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
export const fileSafe = (n: any) => String(n || '').replace(/[\\/:*?"<>|#%]+/g, '-').replace(/\s+/g, '_').replace(/_+/g, '_').slice(0, 80) || 'file';

export const isTouchDevice = () => (navigator.maxTouchPoints || 0) > 1 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
export const isAppleTouch = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
/** iPhone / iPad → share sheet (Save to Files, WhatsApp, Mail…), everything else → normal download. */
export function deliverPdfFile(blob: Blob, fileName: string) {
  const triggerDownload = () => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = fileName; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast(`PDF downloaded: ${fileName}`);
  };
  let file: File | null = null; try { file = new File([blob], fileName, { type: 'application/pdf' }); } catch { file = null; }
  if (isAppleTouch() && file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: fileName }).then(() => toast('PDF ready to save or send')).catch(err => { if (err && err.name === 'AbortError') return; triggerDownload(); });
    return;
  }
  triggerDownload();
}
