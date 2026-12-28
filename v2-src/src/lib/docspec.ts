/* eslint-disable @typescript-eslint/no-explicit-any */
// Printable documents built from one description (screen preview + PDF) — port of the studio app's
// specToHtml / openSpecPreview / the 'generic' PDF drawer. Used by the MOU, statements, selections, timeline…
import { brandBannerUrl, brandFooterUrl, ensureJsPdf, loadImg, pdfAddress, pdfTxt } from './pdf';

export type SpecCol = { label: string; w: number; align?: 'right'; type?: 'img' | 'check'; contain?: boolean; muted?: boolean };
export type SpecBlock =
  | { type: 'heading'; text: string; right?: string; band?: boolean }
  | { type: 'text'; text: string; body?: boolean; color?: string }
  | { type: 'table'; cols: SpecCol[]; rows: any[]; imgH?: number }
  | { type: 'totals'; rows: [string, string, any?][] }
  | { type: 'gantt'; from: string; to: string; rows: any[] }
  | { type: 'bank'; rows: [string, string][] }
  | { type: 'photos'; label: string; items: { src: string; cap: string }[] }
  /** A label → text table (specifications). `heads` = the option names for a side-by-side table; a row with one cell spans them. */
  | { type: 'kv'; title: string; note?: string; heads?: string[]; rows: ({ h: string } | { l: string; cells: string[] })[] }
  /** Numbered notes & terms; `by` = one line per option. */
  | { type: 'terms'; title: string; note?: string; rows: ({ h: string } | { l: string; t?: string; by?: [string, string][] })[] }
  | { type: 'signs'; boxes: [string, string][]; note: string }
  | { type: 'links'; items: { kicker: string; title: string; sub?: string; url: string }[] }
  /** A drawing on its own page, full width. */
  | { type: 'svg'; svg: string };
export type Spec = {
  title: string; docTitle?: string; filename?: string;
  info?: { leftLabel?: string; leftName?: string; leftSub?: string; rightLabel?: string; rightLines?: string[]; rows?: [string, string][] };
  blocks: SpecBlock[]; signatures?: [string, string];
  /** Show the brand footer image at the end of the screen preview too (the GST invoice does). */
  footer?: boolean;
};

const esc = (v: any) => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));
export const pdfGstin = (state: any) => { const sp = state.studioProfile || {}; return sp.hideGstin ? '' : String(sp.gstin || '').trim(); };

// ---- timeline helpers (same as the studio app) ----
const pad2 = (n: number) => String(n).padStart(2, '0');
const parseD = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const isoDay = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const addDays = (iso: string, n: number) => { const d = parseD(iso) || new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
const daysBetween = (a: string, b: string) => { const x = parseD(a), y = parseD(b); return x && y ? Math.round((y.getTime() - x.getTime()) / 86400000) : 0; };
const shortDay = (iso: string) => { const d = parseD(iso); return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''; };
export const TL_COLORS: Record<string, string> = { 'Done': '#0F7457', 'In progress': '#D98A3D', 'Delayed': '#B4233F', 'Not started': '#A8A29E' };
export function phaseState(ph: any) {
  if (ph.status === 'Done') return 'Done';
  if (ph.end && ph.end < isoDay(new Date())) return 'Delayed';
  return ph.status || 'Not started';
}

function cellHtml(v: any) {
  if (v && typeof v === 'object') return `<strong>${esc(v.main || '')}</strong>${v.sub ? `<div style="color:#57534E; font-size:11.5px; margin-top:2px; white-space:pre-wrap;">${esc(v.sub)}</div>` : ''}`;
  return esc(v).replace(/\n/g, '<br>');
}
function ganttHtml(bl: any) {
  const from = bl.from, to = bl.to, days = Math.max(1, daysBetween(from, to) + 1);
  const pct = (iso: string) => Math.max(0, Math.min(100, daysBetween(from, iso) / days * 100));
  const today = isoDay(new Date());
  const ticks: string[] = []; for (let k = 0; k < days; k += 7) ticks.push(addDays(from, k));
  return `<div style="font-size:11.5px; margin-top:8px;">
    <div style="display:flex; border-bottom:1px solid #D6D3D1; padding:4px 0; color:#57534E; font-weight:700; text-transform:uppercase; font-size:10.5px;"><div style="width:34%;">Phase</div>
      <div style="position:relative; flex:1; height:16px;">${ticks.map(t => `<span style="position:absolute; left:${pct(t)}%; font-size:10px; color:#78716C; white-space:nowrap;">${esc(shortDay(t))}</span>`).join('')}</div></div>
    ${bl.rows.map((r: any) => { const left = pct(r.start); const w = Math.max(1.2, (daysBetween(r.start, r.end) + 1) / days * 100); return `
      <div style="display:flex; align-items:center; border-bottom:1px solid #EFEBE6; padding:5px 0;"><div style="width:34%;"><strong>${esc(r.name)}</strong><small style="display:block; color:#78716C;">${esc(shortDay(r.start))} – ${esc(shortDay(r.end))}${r.vendors ? ' · ' + esc(r.vendors) : ''}</small></div>
        <div style="position:relative; flex:1; height:14px; background:#F5F3F0; border-radius:4px;"><span style="position:absolute; left:${left}%; width:${Math.min(w, 100 - left)}%; top:2px; bottom:2px; border-radius:4px; background:${TL_COLORS[phaseState(r)]};"></span>
        ${today >= from && today <= to ? `<span style="position:absolute; left:${pct(today)}%; top:-2px; bottom:-2px; width:2px; background:#B4233F;"></span>` : ''}</div></div>`; }).join('')}
    <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:8px; font-size:11px; color:#57534E;">${Object.entries(TL_COLORS).map(([k, c]) => `<span><span style="display:inline-block; width:10px; height:10px; border-radius:3px; background:${c}; margin-right:4px; vertical-align:-1px;"></span>${k}</span>`).join('')}<span><span style="display:inline-block; width:2px; height:10px; background:#B4233F; margin-right:4px; vertical-align:-1px;"></span>Today</span></div></div>`;
}

/** The document as HTML (screen preview, print and the HTML copy). */
export async function specHtml(state: any, spec: Spec) {
  const banner = await brandBannerUrl(state); const sp = state.studioProfile || {};
  const addr = pdfAddress(state), gst = pdfGstin(state);
  const parts = [banner
    ? `<div style="margin-bottom:14px; border-bottom:2px solid #A44A22; padding-bottom:8px;"><img src="${esc(banner)}" alt="${esc(sp.name)}" style="width:100%; max-height:150px; object-fit:contain; display:block; border-radius:6px;" />
        <div style="display:flex; justify-content:space-between; align-items:baseline; gap:12px; flex-wrap:wrap; font-size:11.5px; color:#57534E; margin-top:6px;"><span>${esc(addr)}${gst ? `${addr ? ' · ' : ''}GSTIN: <strong style="color:#1C1917;">${esc(gst)}</strong>` : ''}</span>
        <strong style="color:#A44A22; letter-spacing:0.04em; font-size:12.5px;">${esc(spec.title)}</strong></div></div>`
    : `<div class="hdr" style="border-bottom:2px solid #A44A22; padding-bottom:12px; margin-bottom:18px; display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap;"><div><div style="font-family:Georgia,serif; font-size:22px; font-weight:700;">${esc(sp.name || 'Interior Dezign Studio')}</div><div style="font-size:11.5px; color:#57534E;">${esc(addr)}${gst ? ` · GSTIN: <strong>${esc(gst)}</strong>` : ''}</div></div><strong style="color:#A44A22; font-size:13px;">${esc(spec.title)}</strong></div>`];
  const i = spec.info;
  if (i) parts.push(`<div style="display:grid; grid-template-columns:1.2fr 1fr; gap:12px; background:#FAF9F6; border:1px solid #E7E5E4; border-radius:8px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">
      <div><div style="font-size:10.5px; font-weight:700; text-transform:uppercase; color:#57534E;">${esc(i.leftLabel)}</div><div style="font-size:15px; font-weight:700; margin-top:2px;">${esc(i.leftName)}</div><div style="color:#57534E;">${esc(i.leftSub)}</div></div>
      <div style="border-left:1px solid #E7E5E4; padding-left:12px;"><div style="font-size:10.5px; font-weight:700; text-transform:uppercase; color:#A44A22;">${esc(i.rightLabel)}</div>${(i.rightLines || []).map((l, k) => `<div style="${k === 0 ? 'font-weight:700; margin-top:2px;' : ''}">${esc(l)}</div>`).join('')}</div>
      ${(i.rows || []).map(([l, t]) => `<div style="grid-column:1 / -1; border-top:1px solid #E7E5E4; padding-top:8px;"><div style="font-size:10.5px; font-weight:700; text-transform:uppercase; color:#57534E;">${esc(l)}</div><div style="margin-top:2px; line-height:1.45;">${esc(t)}</div></div>`).join('')}</div>`);
  let roomOpen = false; // a room (heading(s) + its table) is printed as one block that does not split across pages
  spec.blocks.forEach((bl: any, bi: number) => {
    const prev: any = bi ? spec.blocks[bi - 1] : null;
    if (bl.type === 'heading' && (!prev || prev.type !== 'heading')) {
      let k = bi; while (k < spec.blocks.length && spec.blocks[k].type === 'heading') k++;
      if (spec.blocks[k] && spec.blocks[k].type === 'table') { parts.push('<div class="doc-room" style="break-inside:avoid; page-break-inside:avoid;">'); roomOpen = true; }
    }
    if (bl.type === 'heading') parts.push(bl.band
      ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:22px; padding:8px 12px; border-radius:6px; background:#A44A22; color:#FFF;"><strong style="font-size:14px; letter-spacing:.04em; text-transform:uppercase;">${esc(bl.text)}</strong>${bl.right ? `<strong style="font-size:12.5px;">${esc(bl.right)}</strong>` : ''}</div>`
      : bl.right ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin:16px 0 -8px;"><h4 style="font-size:14px; color:#1C1917; margin:0;">${esc(bl.text)}</h4><span style="font-size:12px; font-weight:700; color:#57534E;">${esc(bl.right)}</span></div>`
      : `<h3 style="color:#A44A22; font-size:14px; margin:16px 0 6px;">${esc(bl.text)}</h3>`);
    if (bl.type === 'kv' || bl.type === 'terms') parts.push(`<div style="font-size:13px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase; color:#A44A22; border-bottom:2px solid #A44A22; padding-bottom:6px; margin:26px 0 10px;">${esc(bl.title)}${bl.note ? `<span style="font-size:11px; letter-spacing:0; text-transform:none; color:#57534E; font-weight:600; margin-left:8px;">— ${esc(bl.note)}</span>` : ''}</div>`);
    if (bl.type === 'kv') { const cell = 'padding:7px 10px; border:1px solid #D6D3D1; vertical-align:top;'; const n = bl.heads ? bl.heads.length : 1;
      parts.push(`<table style="width:100%; border-collapse:collapse; font-size:11.5px; margin-top:0;">${bl.heads ? `<thead><tr><th style="${cell} width:19%; background:#F5F5F4;"></th>${bl.heads.map((t: string) => `<th style="${cell} background:#F5F5F4; text-align:left; font-size:11px;">${esc(t)}</th>`).join('')}</tr></thead>` : ''}<tbody>
        ${bl.rows.map((r: any) => r.h !== undefined ? `<tr><td colspan="${n + 1}" style="${cell} background:${bl.heads ? '#FAF9F6' : '#F5F5F4'}; font-weight:700; color:#1C1917;">${esc(r.h)}</td></tr>`
          : `<tr style="page-break-inside:avoid;"><td style="${cell} width:${bl.heads ? 19 : 30}%; font-weight:600; color:#1C1917;">${esc(r.l || '—')}</td>${r.cells.length === 1 ? `<td colspan="${n}" style="${cell} color:#44403C; line-height:1.45;">${esc(r.cells[0])}</td>` : r.cells.map((c: string) => `<td style="${cell} color:#44403C; line-height:1.45;">${esc(c || '—')}</td>`).join('')}</tr>`).join('')}</tbody></table>`); }
    if (bl.type === 'terms') { let n = 0; parts.push(`<div style="font-size:11.5px; color:#44403C; line-height:1.5;">${bl.rows.map((r: any) => {
      if (r.h !== undefined) return `<div style="font-weight:700; color:#1C1917; margin:12px 0 4px; font-size:12px;">${esc(r.h)}</div>`;
      n += 1; const lab = r.l ? `<strong style="color:#1C1917;">${esc(r.l)}:</strong> ` : '';
      const body = r.by ? lab + r.by.map(([k, t]: any) => `<div style="margin-top:2px;"><strong style="color:#A44A22;">Option ${esc(k)}:</strong> ${esc(t)}</div>`).join('') : lab + esc(r.t);
      return `<div style="display:flex; gap:8px; margin:0 0 5px; page-break-inside:avoid;"><span style="min-width:20px; color:#A44A22; font-weight:700;">${n}.</span><span style="flex:1;">${body}</span></div>`; }).join('')}</div>`); }
    if (bl.type === 'signs') parts.push(`<div style="display:flex; gap:16px; flex-wrap:wrap; margin-top:22px; page-break-inside:avoid;">${bl.boxes.map(([t, who]: any) => `<div style="flex:1; min-width:220px; border:1px solid #D6D3D1; border-radius:8px; padding:12px 14px;"><div style="font-size:10px; font-weight:700; text-transform:uppercase; color:#57534E; letter-spacing:0.05em;">${esc(t)}</div><div style="height:42px; border-bottom:1px solid #A8A29E; margin-bottom:6px;"></div><div style="font-size:12px; font-weight:700; color:#1C1917;">${esc(who)}</div><div style="font-size:11px; color:#57534E; margin-top:2px;">Signature &amp; Date</div></div>`).join('')}</div><div style="font-size:10.5px; color:#78716C; margin-top:8px;">${esc(bl.note)}</div>`);
    if (bl.type === 'links' && bl.items.length) parts.push(`<div style="display:flex; gap:10px; flex-wrap:wrap; margin:14px 0 4px;">${bl.items.map((it: any) => `<a href="${esc(it.url)}" target="_blank" rel="noopener" style="flex:1 1 180px; display:flex; align-items:center; gap:12px; text-decoration:none; border:1.4px solid #A44A22; background:#FFF7F2; border-radius:10px; padding:10px 14px; color:#1C1917;"><span style="flex:1; min-width:0;"><span style="display:block; font-size:10.5px; font-weight:700; letter-spacing:.06em; color:#A44A22;">${esc(it.kicker)}</span><span style="display:block; font-size:13px; font-weight:600;">${esc(it.title)}${it.sub ? ` — <span style="font-weight:400; color:#57534E;">${esc(it.sub)}</span>` : ''}</span></span><span style="background:#A44A22; color:#FFF; border-radius:8px; padding:6px 10px; font-size:12px; font-weight:700; white-space:nowrap;">View photos ›</span></a>`).join('')}</div>`);
    if (bl.type === 'svg') parts.push(`<div style="page-break-before:always; break-before:page; margin-top:28px;">${String(bl.svg).replace(/width="[\d.]+mm" height="[\d.]+mm"/, 'width="100%" style="display:block; height:auto;"')}</div>`);
    if (bl.type === 'text') parts.push(`<p style="font-size:${bl.body ? '13px' : '12px'}; color:${bl.color || (bl.body ? '#1C1917' : '#57534E')}; line-height:${bl.body ? 1.6 : 1.45}; white-space:pre-wrap; margin:8px 0;">${esc(bl.text)}</p>`);
    if (bl.type === 'table') parts.push(`<table><thead><tr>${bl.cols.map((c: any) => `<th class="${c.align === 'right' ? 'right' : ''}" style="width:${Math.round(c.w / 1.86)}%">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>
      ${bl.rows.map((r: any) => r.group ? `<tr><td colspan="${bl.cols.length}" style="background:#FBF6F1; color:#7C3618; font-weight:700;">${esc(r.group)}</td></tr>` : `<tr${r.fill ? ` style="background:${esc(r.fill)}"` : ''}>${bl.cols.map((c: any, k: number) => {
        const v = r.cells[k];
        if (c.type === 'img') return `<td>${v ? `<img src="${esc(v)}" alt="" style="width:${Math.round(c.w * 3)}px; max-height:${Math.round((r.imgH ?? (bl.imgH || 20)) * 3.2)}px; object-fit:${c.contain?'contain; max-width:100%':'cover'}; border-radius:6px; display:block;" />` : ''}</td>`;
        if (c.type === 'check') return `<td style="font-size:16px; text-align:center;">${v ? '☑' : '☐'}</td>`;
        return `<td class="${c.align === 'right' ? 'right' : ''}"${r.bold ? ' style="font-weight:700;"' : ''}>${cellHtml(v)}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table>`);
    if (bl.type === 'table' && roomOpen) { parts.push('</div>'); roomOpen = false; }
    if (bl.type === 'totals') parts.push(`<table class="doc-totals" style="margin-top:0;"><tbody>${bl.rows.map(([l, v, o = {}]: any) => `<tr style="${o.fill ? `background:${o.fill};` : ''}"><td class="right" style="${o.bold ? 'font-weight:700;' : ''}">${esc(l)}</td><td class="right" style="width:22%; font-weight:700;${o.color ? `color:${o.color};` : ''}">${esc(v)}</td></tr>`).join('')}</tbody></table>`);
    if (bl.type === 'gantt') parts.push(ganttHtml(bl));
    if (bl.type === 'bank' && bl.rows.length) parts.push(`<div style="margin-top:16px; border:1px solid #E7E5E4; background:#FAF9F6; border-radius:8px; padding:10px 14px; page-break-inside:avoid; font-size:12px;">
      <div style="font-size:10.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:#A44A22; margin-bottom:6px;">Bank details for payment</div>
      <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:3px 18px;">${bl.rows.map(([l, v]: any) => `<div><span style="color:#57534E;">${esc(l)}:</span> <strong style="color:#1C1917;">${esc(v)}</strong></div>`).join('')}</div></div>`);
    if (bl.type === 'photos' && bl.items.length) parts.push(`<div style="margin-top:16px; page-break-inside:avoid;"><div style="font-size:10.5px; font-weight:700; text-transform:uppercase; color:#57534E; margin-bottom:6px;">${esc(bl.label)}</div>
      <div style="display:flex; flex-wrap:wrap; gap:8px;">${bl.items.map((it: any) => `<figure style="margin:0; width:150px;"><img src="${esc(it.src)}" alt="" style="width:150px; height:112px; object-fit:cover; border-radius:6px; border:1px solid #E7E5E4; display:block;" /><figcaption style="font-size:10.5px; color:#57534E; margin-top:2px;">${esc(it.cap)}</figcaption></figure>`).join('')}</div></div>`);
  });
  const foot = spec.footer ? await brandFooterUrl(state) : '';
  if (foot) parts.push(`<div class="doc-footer" style="margin-top:26px;"><img src="${esc(foot)}" alt="Interior Dezign Studio contact details" style="width:100%; display:block;" /></div>`);
  if (spec.signatures) parts.push(`<div style="display:flex; justify-content:space-between; gap:20px; margin-top:42px; font-size:12px; color:#57534E;"><div style="border-top:1px solid #A8A29E; padding-top:6px; min-width:180px;">${esc(spec.signatures[0])}</div><div style="border-top:1px solid #A8A29E; padding-top:6px; min-width:180px; text-align:right;">${esc(spec.signatures[1])}</div></div>`);
  return parts.join('');
}
export const DOC_CSS = '@media print{.doc-totals,.doc-footer{break-inside:avoid;page-break-inside:avoid;}.doc-room>div,h3,h4,thead{break-after:avoid;page-break-after:avoid;}table{overflow-wrap:anywhere;}html,body{color-scheme:light!important;background:white!important;color:#1C1917;}*,*::before,*::after{animation:none!important;transition:none!important;box-shadow:none!important;font-variant-numeric:tabular-nums;}}*{-webkit-print-color-adjust:exact;print-color-adjust:exact;}thead{display:table-header-group;}tr{break-inside:avoid;page-break-inside:avoid;}table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px;}th,td{border:1px solid #D6D3D1;padding:8px 10px;text-align:left;vertical-align:top;}th{background:#F5F5F4;}.right{text-align:right;}';
export const fullHtml = (title: string, inner: string) => `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${esc(title)}</title><style>@page{size:A4;margin:14mm;}body{font-family:Arial,sans-serif;color:#1C1917;padding:24px;max-width:850px;margin:auto;}${DOC_CSS}</style></head><body>${inner}</body></html>`;

/** A drawing (SVG text) as a PNG data URL, for the PDF. */
function svgPng(svg: string, pxW = 2000): Promise<{ url: string; w: number; h: number } | null> {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => { try { const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg); const ar = vb ? +vb[2] / +vb[1] : im.naturalHeight / im.naturalWidth; const c = document.createElement('canvas'); c.width = pxW; c.height = Math.round(pxW * ar); const g = c.getContext('2d') as CanvasRenderingContext2D; g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); res({ url: c.toDataURL('image/png'), w: c.width, h: c.height }); } catch { res(null); } };
    im.onerror = () => res(null);
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
const rgb = (hex: string): [number, number, number] => { const h = hex.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };

/** The same document as an A4 PDF. */
export async function specPdf(state: any, spec: Spec): Promise<Blob | null> {
  if (!(await ensureJsPdf())) return null;
  const doc = new (window as any).jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, H = 297, M = 12, CW = W - M * 2, X = M;
  const imgs: Record<string, HTMLImageElement | null> = {};
  const srcs = new Set<string>();
  spec.blocks.forEach((bl: any) => { if (bl.type === 'photos') bl.items.forEach((it: any) => it.src && srcs.add(it.src)); if (bl.type === 'table') bl.cols.forEach((c: any, k: number) => { if (c.type === 'img') bl.rows.forEach((r: any) => { if (!r.group && r.cells[k]) srcs.add(r.cells[k]); }); }); });
  const [banner, footer] = await Promise.all([loadImg(await brandBannerUrl(state)), loadImg(await brandFooterUrl(state)), ...[...srcs].map(async s => { imgs[s] = await loadImg(s); })]);
  const svgs = await Promise.all(spec.blocks.map((bl: any) => (bl.type === 'svg' ? svgPng(bl.svg) : Promise.resolve(null))));
  const fmt = (im: HTMLImageElement) => (/^data:image\/png/i.test(im.src) || /\.png($|\?)/i.test(im.src) ? 'PNG' : 'JPEG');
  const footH = footer && footer.naturalWidth ? W * footer.naturalHeight / footer.naturalWidth : 0;
  const bottom = H - Math.max(footH, 6) - 8;
  let y = M;
  const text = (t: any, x: number, yy: number, o: { bold?: boolean; size?: number; color?: string; align?: 'right' } = {}) => {
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.size || 8.5); doc.setTextColor(...rgb(o.color || '#1C1917'));
    doc.text(pdfTxt(t), x, yy, { baseline: 'top', align: o.align || 'left' });
  };
  const wrap = (t: any, w: number, size: number, bold?: boolean): string[] => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); return doc.splitTextToSize(pdfTxt(t), w); };
  const box = (x: number, yy: number, w: number, h: number, fill: string, stroke: string, r = 0) => {
    doc.setFillColor(...rgb(fill)); doc.setDrawColor(...rgb(stroke)); doc.setLineWidth(0.25);
    if (r) doc.roundedRect(x, yy, w, h, r, r, 'FD'); else doc.rect(x, yy, w, h, 'FD');
  };
  const ensure = (h: number) => { if (y + h > bottom) { doc.addPage(); y = M; return true; } return false; };
  // letterhead
  const addr = pdfAddress(state), gst = pdfGstin(state);
  if (banner && banner.naturalWidth) {
    const bh = Math.min(38, CW * banner.naturalHeight / banner.naturalWidth);
    try { doc.addImage(banner, fmt(banner), X, y, CW, bh); } catch { /* skip */ }
    y += bh + 1.5;
    const line = `${addr}${gst ? (addr ? '  ·  ' : '') + 'GSTIN: ' + gst : ''}`;
    if (line) text(wrap(line, CW - 60, 7.6)[0], X, y, { size: 7.6, color: '#57534E' });
    text(spec.title, X + CW, y - 0.2, { bold: true, size: 8.6, color: '#A44A22', align: 'right' });
    y += 4.8;
  } else {
    doc.setFont('times', 'bold'); doc.setFontSize(17.5); doc.setTextColor(28, 25, 23); doc.text(pdfTxt((state.studioProfile || {}).name || 'Interior Dezign Studio'), X, y, { baseline: 'top' });
    text(spec.title, X + CW, y + 1.5, { bold: true, size: 9, color: '#A44A22', align: 'right' });
    y += 8;
    const line = `${addr}${gst ? (addr ? '  ·  ' : '') + 'GSTIN: ' + gst : ''}`;
    if (line) { text(wrap(line, CW, 7.8)[0], X, y, { size: 7.8, color: '#57534E' }); y += 4.5; }
  }
  doc.setFillColor(164, 74, 34); doc.rect(X, y, CW, 0.65, 'F'); y += 5;
  const inf = spec.info;
  if (inf) {
    const extra = (inf.rows || []).map(([l, t]) => ({ l, lines: wrap(t, CW - 8, 8.3) }));
    const exH = extra.reduce((a, r) => a + 5.5 + r.lines.length * 3.8, 0);
    box(X, y, CW, 21 + exH, '#FAF9F6', '#E7E5E4', 2.5);
    let ey = y + 21;
    extra.forEach(r => { doc.setDrawColor(231, 229, 228); doc.setLineWidth(0.25); doc.line(X + 4, ey, X + CW - 4, ey); text(String(r.l).toUpperCase(), X + 4, ey + 1.8, { bold: true, size: 7.2, color: '#57534E' }); r.lines.forEach((ln: string, k: number) => text(ln, X + 4, ey + 5.4 + k * 3.8, { size: 8.3 })); ey += 5.5 + r.lines.length * 3.8; });
    text(String(inf.leftLabel || '').toUpperCase(), X + 4, y + 2.5, { bold: true, size: 7.2, color: '#57534E' });
    const nameL = wrap(inf.leftName || '', 104, 10.5, true);
    text(nameL[0] || '', X + 4, y + 7, { bold: true, size: 10.5 });
    if (inf.leftSub) text(wrap(inf.leftSub, 104, 8)[0] || '', X + 4, y + 12.5, { size: 8, color: '#57534E' });
    else if (nameL[1]) text(nameL.slice(1).join(' '), X + 4, y + 11.8, { bold: true, size: 10.5 });
    text(String(inf.rightLabel || '').toUpperCase(), X + 115, y + 2.5, { bold: true, size: 7.2, color: '#A44A22' });
    (inf.rightLines || []).slice(0, 3).forEach((l, k) => text(wrap(l, 68, 8.4)[0] || '', X + 115, y + 7 + k * 4.2, { bold: k === 0, size: k === 0 ? 8.8 : 8.3, color: k === 0 ? '#1C1917' : '#57534E' }));
    y += 26 + exH;
  }
  const secHead = (t: string, note?: string) => { ensure(22); y += 6; text(String(t).toUpperCase(), X, y, { bold: true, size: 9.2, color: '#A44A22' }); if (note) { doc.setFont('helvetica', 'bold'); doc.setFontSize(9.2); text(`— ${note}`, X + doc.getTextWidth(pdfTxt(String(t).toUpperCase())) + 2.5, y + 0.4, { bold: true, size: 7.8, color: '#57534E' }); } y += 4.6; doc.setFillColor(164, 74, 34); doc.rect(X, y, CW, 0.6, 'F'); y += 3.5; };
  // height of one table row (same measuring as the drawing below)
  const tableRowH = (bl: any, r: any) => {
    if (r.group) return 7.5;
    const lines = bl.cols.map((c: any, i: number) => {
      const v = r.cells[i];
      if (c.type === 'img' || c.type === 'check') return [];
      if (v && typeof v === 'object') return [...wrap(v.main || '', c.w - 4, 8.4, true), ...String(v.sub || '').split('\n').filter(Boolean).flatMap(par => wrap(par, c.w - 4, 7.6))];
      return String(v == null ? '' : v).split('\n').flatMap(par => wrap(par, c.w - 4, 8.1));
    });
    let h = Math.max(1, ...lines.map((l: any[]) => l.length)) * 3.7 + 3.6;
    if (bl.cols.some((c: any) => c.type === 'img')) h = Math.max(h, (r.imgH ?? (bl.imgH || 20)) + 3);
    return h;
  };
  const headH = (bl: any) => (bl.band ? 14 : bl.right ? 6.5 : 8.5);
  // A room = its heading(s) + the table under them. If it does not fit in the space left on this page, start it on a
  // new page. A room taller than a whole page carries on where it is, as long as its heading and first rows fit.
  const keepRoomTogether = (bi: number) => {
    let k = bi, need = 0;
    while (k < spec.blocks.length && spec.blocks[k].type === 'heading') { need += headH(spec.blocks[k]); k++; }
    const t: any = spec.blocks[k];
    if (!t || t.type !== 'table') return;
    const rows = t.rows.map((r: any) => tableRowH(t, r) + 0.2);
    const whole = need + 8 + rows.reduce((a: number, b: number) => a + b, 0) + 3;
    const first = need + 8 + rows.slice(0, 3).reduce((a: number, b: number) => a + b, 0);
    const page = bottom - M;
    if (y + whole <= bottom) return;            // fits where it is
    if ((whole <= page || y + first > bottom) && y > M + 1) { doc.addPage(); y = M; }
  };
  spec.blocks.forEach((bl: any, bi: number) => {
    if (bl.type === 'heading' && (bi === 0 || spec.blocks[bi - 1].type !== 'heading')) keepRoomTogether(bi);
    if (bl.type === 'heading' && bl.band) { ensure(26); y += 4; doc.setFillColor(164, 74, 34); doc.roundedRect(X, y, CW, 8.5, 1.5, 1.5, 'F'); text(String(bl.text).toUpperCase(), X + 3, y + 2.4, { bold: true, size: 9.4, color: '#FFFFFF' }); if (bl.right) text(bl.right, X + CW - 3, y + 2.6, { bold: true, size: 8.6, color: '#FFFFFF', align: 'right' }); y += 10; }
    else if (bl.type === 'heading' && bl.right) { ensure(24); y += 3; text(bl.text, X, y, { bold: true, size: 10 }); text(bl.right, X + CW, y + 0.4, { bold: true, size: 8.4, color: '#57534E', align: 'right' }); y += 3.5; }
    else if (bl.type === 'heading') { ensure(14); y += 2; text(bl.text, X, y, { bold: true, size: 10.5, color: '#A44A22' }); y += 6.5; }
    if (bl.type === 'kv') {
      secHead(bl.title, bl.note);
      const n = bl.heads ? bl.heads.length : 1; const lw = bl.heads ? CW * 0.19 : CW * 0.3; const cw = (CW - lw) / n;
      const kvHead = () => { if (!bl.heads) return; box(X, y, CW, 7, '#F5F5F4', '#D6D3D1'); bl.heads.forEach((t: string, k: number) => text(wrap(t, cw - 3, 7.4, true)[0] || '', X + lw + k * cw + 2, y + 2, { bold: true, size: 7.4 })); y += 7; };
      kvHead();
      bl.rows.forEach((r: any) => {
        if (r.h !== undefined) { if (ensure(9)) kvHead(); box(X, y, CW, 6.8, bl.heads ? '#FAF9F6' : '#F5F5F4', '#D6D3D1'); text(r.h, X + 2, y + 1.9, { bold: true, size: 8 }); y += 6.8; return; }
        const span = r.cells.length === 1; const ls = wrap(r.l || '—', lw - 4, 7.8, true);
        const cs = (span ? [r.cells[0]] : r.cells).map((c: string) => wrap(c || '—', (span ? cw * n : cw) - 4, 7.8));
        const h = Math.max(ls.length, ...cs.map((c: string[]) => c.length)) * 3.5 + 3.4;
        if (ensure(h + 1)) kvHead();
        box(X, y, CW, h, '#FFFFFF', '#D6D3D1');
        doc.setDrawColor(214, 211, 209); doc.line(X + lw, y, X + lw, y + h); if (!span) for (let k = 1; k < n; k++) doc.line(X + lw + k * cw, y, X + lw + k * cw, y + h);
        ls.forEach((t: string, j: number) => text(t, X + 2, y + 1.8 + j * 3.5, { bold: true, size: 7.8 }));
        cs.forEach((c: string[], k: number) => c.forEach((t: string, j: number) => text(t, X + lw + k * cw + 2, y + 1.8 + j * 3.5, { size: 7.8, color: '#44403C' })));
        y += h;
      });
      y += 2;
    }
    if (bl.type === 'terms') {
      secHead(bl.title, bl.note); let n = 0;
      bl.rows.forEach((r: any) => {
        if (r.h !== undefined) { ensure(12); y += 2.5; text(r.h, X, y, { bold: true, size: 8.6 }); y += 5; return; }
        n += 1; const lab = r.l ? `${r.l}: ` : '';
        const lines: { t: string; b?: boolean; k?: string }[] = r.by
          ? [...(lab ? [{ t: lab, b: true }] : []), ...r.by.flatMap(([k, t]: any) => wrap(`Option ${k}: ${t}`, CW - 8, 8).map((x: string) => ({ t: x, k })))]
          : wrap(lab + (r.t || ''), CW - 8, 8).map((x: string) => ({ t: x }));
        ensure(lines.length * 3.7 + 1.5);
        text(`${n}.`, X, y, { bold: true, size: 8, color: '#A44A22' });
        lines.forEach((ln, j) => {
          const yy = y + j * 3.7;
          if (j === 0 && lab && !r.by && ln.t.startsWith(lab.trim())) { text(lab, X + 7, yy, { bold: true, size: 8 }); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); text(ln.t.slice(lab.length), X + 7 + doc.getTextWidth(pdfTxt(lab)), yy, { size: 8, color: '#44403C' }); }
          else text(ln.t, X + 7, yy, { bold: ln.b, size: 8, color: ln.b ? '#1C1917' : '#44403C' });
        });
        y += lines.length * 3.7 + 1.4;
      });
      y += 2;
    }
    if (bl.type === 'signs') {
      ensure(36); y += 6; const bw = (CW - 6) / 2;
      bl.boxes.forEach(([t, who]: any, k: number) => { const x = X + k * (bw + 6); box(x, y, bw, 26, '#FFFFFF', '#D6D3D1', 2); text(String(t).toUpperCase(), x + 4, y + 2.5, { bold: true, size: 6.8, color: '#57534E' }); doc.setDrawColor(168, 162, 158); doc.line(x + 4, y + 15, x + bw - 4, y + 15); text(wrap(who, bw - 8, 8, true)[0] || '', x + 4, y + 17, { bold: true, size: 8 }); text('Signature & Date', x + 4, y + 21, { size: 7.2, color: '#57534E' }); });
      y += 28; wrap(bl.note, CW, 7.2).forEach((t: string) => { text(t, X, y, { size: 7.2, color: '#78716C' }); y += 3.4; }); y += 2;
    }
    if (bl.type === 'links' && bl.items.length) {
      const n = bl.items.length, gap = 3, w = (CW - gap * (n - 1)) / n; ensure(18); y += 3;
      bl.items.forEach((it: any, k: number) => {
        const x = X + k * (w + gap); box(x, y, w, 13, '#FFF7F2', '#A44A22', 2);
        text(it.kicker, x + 3, y + 2.2, { bold: true, size: 6.6, color: '#A44A22' });
        text(wrap(it.title + (it.sub ? ` — ${it.sub}` : ''), w - 30, 7.8, true)[0] || '', x + 3, y + 6.6, { bold: true, size: 7.8 });
        doc.setFillColor(164, 74, 34); doc.roundedRect(x + w - 25, y + 3.5, 22, 6, 1.4, 1.4, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); text('View photos >', x + w - 14 - doc.getTextWidth('View photos >') / 2, y + 5.1, { bold: true, size: 7, color: '#FFFFFF' });
        try { doc.link(x, y, w, 13, { url: it.url }); } catch { /* skip */ }
      });
      y += 16;
    }
    if (bl.type === 'svg') { const im = svgs[bi]; if (im) { doc.addPage(); y = M; const h = CW * im.h / im.w; try { doc.addImage(im.url, 'PNG', X, y, CW, Math.min(h, bottom - y), undefined, 'FAST'); } catch { /* skip */ } /* 'FAST' = lossless zip: stored raw, this picture made every PDF ~16 MB */ y += Math.min(h, bottom - y) + 4; } }
    if (bl.type === 'text') {
      const sz = bl.body ? 9.4 : 8.3, lh = bl.body ? 4.6 : 3.9;
      String(bl.text || '').split('\n').forEach(par => wrap(par, CW, sz).forEach(ln => { ensure(5.5); text(ln, X, y, { size: sz, color: bl.color || (bl.body ? '#1C1917' : '#57534E') }); y += lh; }));
      y += bl.body ? 3.2 : 2.5;
    }
    if (bl.type === 'totals') {
      bl.rows.forEach(([label, val, o = {}]: any) => { ensure(9); box(X, y, CW, 8.5, o.fill || '#FFFFFF', '#D6D3D1'); text(label, X + CW - 40, y + 2.5, { bold: o.bold, size: o.bold ? 9 : 8.5, align: 'right' }); text(val, X + CW - 2.5, y + 2.3, { bold: true, size: o.bold ? 10 : 8.6, color: o.color || '#1C1917', align: 'right' }); y += 8.5; });
      y += 3;
    }
    if (bl.type === 'table') {
      const cols = bl.cols; const xs: number[] = []; let acc = X; cols.forEach((c: any) => { xs.push(acc); acc += c.w; });
      const head = () => { box(X, y, CW, 8, '#F5F5F4', '#D6D3D1'); cols.forEach((c: any, i: number) => text(String(c.label).toUpperCase(), c.align === 'right' ? xs[i] + c.w - 2 : xs[i] + 2, y + 2.4, { bold: true, size: 7, color: '#57534E', align: c.align === 'right' ? 'right' : undefined })); y += 8; };
      head();
      bl.rows.forEach((r: any) => {
        if (r.group) { if (ensure(18)) head(); box(X, y, CW, 7.5, '#FBF6F1', '#D6D3D1'); text(r.group, X + 2, y + 2.1, { bold: true, size: 8.4, color: '#7C3618' }); y += 7.5; return; }
        const lines = cols.map((c: any, i: number) => {
          const v = r.cells[i];
          if (c.type === 'img' || c.type === 'check') return [];
          if (v && typeof v === 'object') return [...wrap(v.main || '', c.w - 4, 8.4, true).map(t => ({ t, b: true })), ...String(v.sub || '').split('\n').filter(Boolean).flatMap(par => wrap(par, c.w - 4, 7.6)).map(t => ({ t, m: true }))];
          return String(v == null ? '' : v).split('\n').flatMap(par => wrap(par, c.w - 4, 8.1)).map(t => ({ t }));
        });
        let h = Math.max(1, ...lines.map((l: any[]) => l.length)) * 3.7 + 3.6;
        if (cols.some((c: any) => c.type === 'img')) h = Math.max(h, (r.imgH ?? (bl.imgH || 20)) + 3);
        if (ensure(h + 1)) head();
        box(X, y, CW, h, r.fill || '#FFFFFF', '#D6D3D1');
        cols.forEach((c: any, i: number) => {
          const x = xs[i]; const v = r.cells[i];
          if (c.type === 'img') {
            const im = v && imgs[v];
            if (im && im.naturalWidth) {
              const bw = c.w - 3, bh = r.imgH ?? (bl.imgH || 20); const sc = Math.min(bw / im.naturalWidth, bh / im.naturalHeight);
              const dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
              try { doc.addImage(im, fmt(im), x + 1.5 + (bw - dw) / 2, y + 1.5 + (bh - dh) / 2, dw, dh); } catch { /* skip */ }
            } else if (v) text('photo', x + 3, y + 3, { size: 7, color: '#A8A29E' });
            return;
          }
          if (c.type === 'check') {
            const bx = x + (c.w - 4) / 2; box(bx, y + 1.8, 4, 4, '#FFFFFF', '#57534E', 0.6);
            if (v) { doc.setDrawColor(15, 116, 87); doc.setLineWidth(0.55); doc.lines([[0.8, 0.9], [1.5, -2]], bx + 0.9, y + 3.9); }
            return;
          }
          lines[i].forEach((ln: any, j: number) => text(ln.t, c.align === 'right' ? x + c.w - 2 : x + 2, y + 1.9 + j * 3.7, { size: ln.b ? 8.4 : ln.m ? 7.6 : 8.1, bold: ln.b || r.bold, color: ln.m || c.muted ? '#57534E' : '#1C1917', align: c.align === 'right' ? 'right' : undefined }));
        });
        y += h;
      });
      y += 3;
    }
    if (bl.type === 'bank' && bl.rows.length) {
      const h = 9 + Math.ceil(bl.rows.length / 2) * 4.4;
      ensure(h + 6); y += 4;
      box(X, y, CW, h, '#FAF9F6', '#E7E5E4', 2);
      text('BANK DETAILS FOR PAYMENT', X + 4, y + 2.6, { bold: true, size: 7.4, color: '#A44A22' });
      const colW = (CW - 8) / 2;
      bl.rows.forEach(([l, v]: any, i: number) => {
        const x = X + 4 + (i % 2) * colW, yy = y + 7.2 + Math.floor(i / 2) * 4.4;
        text(`${l}: `, x, yy, { size: 8.2, color: '#57534E' });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2);
        text(v, x + doc.getTextWidth(pdfTxt(`${l}: `)), yy, { bold: true, size: 8.2 });
      });
      y += h + 2;
    }
    if (bl.type === 'photos' && bl.items.length) {
      const pw = 40, ph = 30, gap = 4, per = Math.floor((CW + gap) / (pw + gap));
      ensure(ph + 14); y += 4; text(String(bl.label).toUpperCase(), X, y, { bold: true, size: 7.2, color: '#57534E' }); y += 5;
      bl.items.forEach((it: any, i: number) => {
        const col = i % per;
        if (col === 0 && i) y += ph + 7;
        if (col === 0 && ensure(ph + 7)) { /* new page */ }
        const x = X + col * (pw + gap); const im = imgs[it.src];
        box(x, y, pw, ph, '#FFFFFF', '#E7E5E4', 1);
        if (im && im.naturalWidth) { const sc = Math.min(pw / im.naturalWidth, ph / im.naturalHeight); const dw = im.naturalWidth * sc, dh = im.naturalHeight * sc; try { doc.addImage(im, fmt(im), x + (pw - dw) / 2, y + (ph - dh) / 2, dw, dh); } catch { /* skip */ } }
        text(wrap(it.cap, pw, 7)[0] || '', x, y + ph + 1, { size: 7, color: '#57534E' });
      });
      y += ph + 8;
    }
    if (bl.type === 'gantt' && bl.from && bl.to) {
      const LW = 66, CX = X + LW, GW = CW - LW;
      const days = Math.max(1, daysBetween(bl.from, bl.to) + 1);
      const xAt = (iso: string) => CX + Math.max(0, Math.min(1, daysBetween(bl.from, iso) / days)) * GW;
      const gHead = () => {
        box(X, y, CW, 8, '#F5F5F4', '#D6D3D1'); text('PHASE', X + 2, y + 2.4, { bold: true, size: 7, color: '#57534E' });
        const step = days > 120 ? 14 : 7;
        for (let k = 0; k < days; k += step) { const iso = addDays(bl.from, k); const xx = xAt(iso); if (xx < CX + GW - 8) text(shortDay(iso), xx + 0.6, y + 2.6, { size: 6.4, color: '#78716C' }); }
        y += 8;
      };
      gHead();
      const today = isoDay(new Date());
      bl.rows.forEach((r: any) => {
        const h = r.vendors ? 10.5 : 8.5;
        if (ensure(h + 1)) gHead();
        box(X, y, CW, h, '#FFFFFF', '#E7E5E4');
        text(wrap(r.name, LW - 3, 8, true)[0] || '', X + 2, y + 1.6, { bold: true, size: 8 });
        text(`${shortDay(r.start)} – ${shortDay(r.end)}`, X + 2, y + 5.2, { size: 6.8, color: '#78716C' });
        if (r.vendors) text(wrap(r.vendors, LW - 3, 6.6)[0] || '', X + 2, y + 8, { size: 6.6, color: '#78716C' });
        doc.setFillColor(245, 243, 240); doc.rect(CX, y + 2.2, GW - 1, h - 4.4, 'F');
        const col = TL_COLORS[phaseState(r)] || '#A8A29E';
        const x1 = xAt(r.start); const wb = Math.max(1.4, (daysBetween(r.start, r.end) + 1) / days * GW);
        doc.setFillColor(...rgb(col)); doc.roundedRect(x1, y + 2.5, Math.max(0.5, Math.min(wb, CX + GW - x1 - 0.5)), h - 5, 1, 1, 'F');
        if (today >= bl.from && today <= bl.to) { doc.setFillColor(180, 35, 63); doc.rect(xAt(today), y, 0.45, h, 'F'); }
        y += h;
      });
      ensure(8); y += 2;
      let lx = X; Object.entries(TL_COLORS).forEach(([k, col]) => { doc.setFillColor(...rgb(col)); doc.roundedRect(lx, y + 0.6, 3, 3, 0.6, 0.6, 'F'); text(k, lx + 4.2, y + 0.3, { size: 7, color: '#57534E' }); lx += 30; });
      doc.setFillColor(180, 35, 63); doc.rect(lx, y, 0.45, 4, 'F'); text('Today', lx + 1.6, y + 0.3, { size: 7, color: '#57534E' });
      y += 8;
    }
  });
  if (spec.signatures) {
    ensure(26); y += 16;
    doc.setFillColor(168, 162, 158); doc.rect(X, y, 62, 0.3, 'F'); doc.rect(X + CW - 62, y, 62, 0.3, 'F');
    text(spec.signatures[0], X, y + 1.5, { size: 8, color: '#57534E' });
    text(spec.signatures[1], X + CW, y + 1.5, { size: 8, color: '#57534E', align: 'right' });
  }
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    if (footer && footH) { try { doc.addImage(footer, fmt(footer), 0, H - footH, W, footH); } catch { /* skip */ } }
    if (pages > 1) text(`Page ${p} of ${pages}`, W - M, H - footH - 6, { size: 7.5, color: '#A39A90', align: 'right' });
  }
  return doc.output('blob');
}
