/* eslint-disable @typescript-eslint/no-explicit-any */
// Site requirements: room by room, recorded at the site meeting (lead.siteReq) — same data, PDF and WhatsApp as the studio app.
import { changeLead, getDateOffset, phoneDigits } from './leads';
import { whatsappLink } from './clients';
import { fmtDay } from './site';
import { toast } from './save';
import { brandBannerUrl, brandFooterUrl, deliverPdfFile, ensureJsPdf, fileSafe, isTouchDevice, loadImg, pdfAddress, pdfTxt } from './pdf';

const SR_BED = ['Bed with storage', 'Wardrobe', 'Side tables', 'Dressing unit', 'Study table', 'TV unit', 'Bed back panel', 'Loft', 'False ceiling', 'Curtains & blinds', 'Wallpaper', 'Painting', 'Lights'];
export const SR_ROOMS: [string, string[]][] = [
  ['Living room', ['TV unit', 'Sofa', 'Center table', 'Side table', 'Wall paneling', 'False ceiling', 'Shoe rack', 'Crockery unit', 'Bar unit', 'Bookshelf / display', 'Partition / jaali', 'Curtains & blinds', 'Wallpaper', 'Painting', 'Lights']],
  ['Master bedroom', SR_BED],
  ['Bedroom', SR_BED],
  ['Kids bedroom', ['Bed with storage', 'Bunk bed', 'Wardrobe', 'Study table', 'Bookshelf', 'Toy storage', 'Side tables', 'Loft', 'False ceiling', 'Wallpaper', 'Curtains & blinds', 'Painting', 'Lights']],
  ['Guest bedroom', SR_BED],
  ['Kitchen', ['Modular kitchen', 'Tall unit', 'Loft cabinets', 'Chimney & hob', 'Built-in appliances', 'Breakfast counter', 'Countertop', 'Dado / backsplash', 'Sink & tap', 'Pantry unit', 'Lights']],
  ['Dining', ['Dining table', 'Crockery unit', 'Wash basin counter', 'Mirror', 'Wall paneling', 'False ceiling', 'Lights']],
  ['Foyer / entrance', ['Shoe rack', 'Console & mirror', 'Main door', 'Name plate', 'Wall paneling', 'Key holder', 'Lights']],
  ['Pooja room', ['Pooja unit', 'Back panel', 'Doors / jaali', 'Storage', 'Lights']],
  ['Study / office', ['Study table', 'Bookshelf', 'Chair', 'Storage', 'Lights']],
  ['Bathroom', ['Vanity unit', 'Mirror cabinet', 'Shower partition', 'Tiles', 'Fittings', 'Lights']],
  ['Balcony', ['Seating', 'Planters', 'Deck flooring', 'Blinds', 'Swing', 'Lights']],
  ['Utility', ['Washing machine unit', 'Storage', 'Drying rack']],
  ['Whole house', ['Painting', 'False ceiling', 'Electrical work', 'Lights', 'Flooring', 'Curtains', 'Civil changes', 'Home automation']],
];
const SR_OTHER = ['Storage', 'Wall paneling', 'False ceiling', 'Curtains & blinds', 'Painting', 'Lights'];

/** The lead's list, with the studio app's defaults (a copy; the lead is not changed). */
export function srData(l: any) {
  const s = l.siteReq && typeof l.siteReq === 'object' ? JSON.parse(JSON.stringify(l.siteReq)) : { rooms: [], notes: '', date: getDateOffset(0) };
  if (!Array.isArray(s.rooms)) s.rooms = [];
  return s;
}
export const srHasAny = (l: any) => { const s = l && l.siteReq; return Boolean(s && ((s.rooms || []).some((r: any) => (r.items || []).length) || String(s.notes || '').trim())); };
export const srCount = (s: any) => (s.rooms || []).reduce((n: number, r: any) => n + (r.items || []).filter((i: any) => String(i.name || '').trim()).length, 0);
export const srSuggest = (room: any) => { const hit = SR_ROOMS.find(([n]) => n === room.type); return hit ? hit[1] : SR_OTHER; };
/** Save the edited list on the lead (stamped like the studio app). */
export function srSave(leadId: string, me: any, s: any) {
  return changeLead(leadId, me, l => { l.siteReq = Object.assign({}, s, { updatedAt: new Date().toISOString(), by: me.email }); });
}
const staffName = (state: any, email: string) => { const s = (state.staff || []).find((x: any) => x.email === email); return s ? s.name : (email || 'Someone'); };

export async function siteReqPdf(state: any, l: any, me: any): Promise<Blob | null> {
  if (!(await ensureJsPdf())) return null;
  const s = srData(l);
  const doc = new (window as any).jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, H = 297, M = 16, CW = W - M * 2;
  const [banner, footer] = await Promise.all([loadImg(await brandBannerUrl(state)), loadImg(await brandFooterUrl(state))]);
  const imgFmt = (im: HTMLImageElement) => (/^data:image\/png/i.test(im.src) ? 'PNG' : 'JPEG');
  const footH = footer && footer.naturalWidth ? W * footer.naturalHeight / footer.naturalWidth : 0;
  const bottom = H - Math.max(footH, 6) - 10;
  const sp = state.studioProfile || {};
  let y = M;
  if (banner && banner.naturalWidth) {
    const bh = W * banner.naturalHeight / banner.naturalWidth;
    try { doc.addImage(banner, imgFmt(banner), 0, 0, W, bh); y = bh + 9; } catch { y = M; }
  }
  if (y === M) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(28, 25, 23); doc.text(pdfTxt(sp.name || 'Interior studio'), M, y + 2);
    const addr = pdfAddress(state); if (addr) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(98, 90, 83); doc.text(doc.splitTextToSize(pdfTxt(addr), CW), M, y + 8); }
    y += 18;
  }
  const newPage = () => { doc.addPage(); y = M + 4; };
  const need = (h: number) => { if (y + h > bottom) newPage(); };
  doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.setTextColor(28, 25, 23);
  doc.text('Site requirements', M, y); y += 4;
  doc.setDrawColor(164, 74, 34); doc.setLineWidth(0.7); doc.line(M, y, M + 22, y); y += 7;
  const info = [['Client', l.name], ['Phone', l.phone], ['Site', l.location || (l.requirements || {}).area], ['Property', l.property], ['Site meeting', s.date ? fmtDay(s.date) : ''], ['Noted by', staffName(state, s.by || me.email)]].filter(([, v]) => String(v || '').trim());
  const rowsN = Math.ceil(info.length / 2);
  const boxH = rowsN * 10 + 4;
  doc.setFillColor(247, 244, 239); doc.setDrawColor(236, 230, 222); doc.setLineWidth(0.3); doc.roundedRect(M, y, CW, boxH, 2, 2, 'FD');
  info.forEach(([k, v], i) => {
    const cx = M + 5 + (i % 2) * (CW / 2), cy = y + 6 + Math.floor(i / 2) * 10;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(163, 154, 144); doc.text(String(k).toUpperCase(), cx, cy);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(28, 25, 23);
    doc.text(doc.splitTextToSize(pdfTxt(v), CW / 2 - 10)[0] || '', cx, cy + 4.6);
  });
  y += boxH + 9;
  const rooms = s.rooms.map((r: any) => ({ name: r.name || 'Room', items: (r.items || []).filter((i: any) => String(i.name || '').trim()) })).filter((r: any) => r.items.length);
  rooms.forEach((r: any) => {
    need(20);
    doc.setFillColor(30, 25, 22); doc.roundedRect(M, y, CW, 8.5, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(255, 255, 255);
    doc.text(pdfTxt(r.name), M + 4, y + 5.8);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(220, 211, 200);
    doc.text(`${r.items.length} item${r.items.length === 1 ? '' : 's'}`, W - M - 4, y + 5.8, { align: 'right' });
    y += 8.5 + 1;
    r.items.forEach((it: any, i: number) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      const noteLines = it.note ? doc.splitTextToSize(pdfTxt(it.note), CW - 60) : [];
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      const nameLines = doc.splitTextToSize(pdfTxt(it.name), 50);
      const h = Math.max(nameLines.length * 4.6, noteLines.length * 4.3) + 4.4;
      need(h + 1);
      const by = y + 4.6;
      doc.setTextColor(164, 74, 34); doc.setFontSize(9.5); doc.text(`${i + 1}.`, M + 2, by);
      doc.setTextColor(28, 25, 23); doc.setFontSize(10.5); doc.text(nameLines, M + 9, by, { lineHeightFactor: 1.25 });
      if (noteLines.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(98, 90, 83); doc.text(noteLines, M + 62, by, { lineHeightFactor: 1.3 }); }
      y += h;
      if (i < r.items.length - 1) { doc.setDrawColor(236, 230, 222); doc.setLineWidth(0.2); doc.line(M + 9, y, W - M, y); }
    });
    y += 4;
  });
  if (String(s.notes || '').trim()) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
    const nl = doc.splitTextToSize(pdfTxt(s.notes), CW - 8);
    need(14 + Math.min(nl.length, 6) * 4.3);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(28, 25, 23); doc.text('Other notes', M, y); y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(64, 58, 52);
    nl.forEach((line: string) => { need(5); doc.text(line, M, y); y += 4.3; });
    y += 4;
  }
  need(16);
  doc.setDrawColor(236, 230, 222); doc.setLineWidth(0.3); doc.line(M, y, W - M, y); y += 6;
  doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.setTextColor(98, 90, 83);
  doc.text(doc.splitTextToSize('This is what we noted at your site meeting. If anything is missing or different, just let us know and we will update it before preparing your design and estimate.', CW), M, y);
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    if (footer && footH) { try { doc.addImage(footer, imgFmt(footer), 0, H - footH, W, footH); } catch { /* skip */ } }
    if (pages > 1) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(163, 154, 144); doc.text(`Page ${p} of ${pages}`, W - M, H - footH - 4, { align: 'right' }); }
  }
  return doc.output('blob');
}

let busy = false;
/** Download the PDF, or send it to the client (phone: share sheet; computer: save + open their WhatsApp chat). */
export async function sendSiteReq(state: any, l: any, me: any, toClient: boolean) {
  if (!srHasAny(l)) { toast('Add at least one item first'); return; }
  if (busy) return; busy = true;
  toast('Making the PDF…');
  let blob: Blob | null = null;
  try { blob = await siteReqPdf(state, l, me); } catch (err) { console.error(err); blob = null; }
  busy = false;
  if (!blob) { toast('The PDF could not be made — check the internet and try again'); return; }
  const fileName = `Site_requirements_${fileSafe(l.name)}.pdf`;
  if (!toClient) { deliverPdfFile(blob, fileName); return; }
  const sp = state.studioProfile || {};
  const first = String(l.name || '').trim().split(/\s+/)[0] || '';
  const msg = `Hi ${first}, thank you for meeting us at your site. Here is the room-by-room list of what we noted. Please have a look and tell us if anything needs to be added or changed.\n– ${me.name}, ${sp.name || ''}`.replace(/, $/, '');
  const markSent = () => changeLead(l.id, me, x => { const s = x.siteReq && typeof x.siteReq === 'object' ? x.siteReq : (x.siteReq = srData(x)); s.sentAt = new Date().toISOString(); s.sentBy = me.email; });
  let file: File | null = null; try { file = new File([blob], fileName, { type: 'application/pdf' }); } catch { file = null; }
  if (isTouchDevice() && file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: msg, title: 'Site requirements' }); markSent(); toast('Sent'); }
    catch (err: any) { if (!err || err.name !== 'AbortError') deliverPdfFile(blob, fileName); }
    return;
  }
  deliverPdfFile(blob, fileName);
  const digits = phoneDigits(l.phone || '');
  const url = (digits ? whatsappLink(l.phone) : 'https://wa.me/') + '?text=' + encodeURIComponent(msg);
  window.open(url, '_blank', 'noopener');
  markSent();
  toast('PDF saved — attach it in the WhatsApp chat that just opened');
}
