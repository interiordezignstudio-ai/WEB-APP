// Selections & purchase orders, ported from the studio app (index.html: saveSelection, poTotals, savePO, poWaText…).
// Same records: state.selections, state.pos, state.selCats, state.vendors; PO payments live in state.money (poId).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { firstNameOf, getDateOffset } from './clients';
import { moneySum } from './payments';
import { fmtDay } from './site';
import type { Spec } from './docspec';

export const SEL_CATS = ['Lights', 'Tiles & flooring', 'Sanitaryware & CP fittings', 'Hardware & handles', 'Laminates & veneers', 'Paint shades & wallpaper', 'Fabric & upholstery', 'Countertops & stone', 'Appliances', 'Furniture & decor', 'Glass & mirrors', 'Other'];
export const SEL_STATUSES = ['Proposed', 'Approved by client', 'Ordered', 'Delivered', 'Installed'];
export const SEL_UNITS = ['nos', 'sq ft', 'rft', 'set', 'box', 'roll', 'm', 'trips', 'lump sum'];
export const PO_STATUSES = ['Draft', 'Sent', 'Delivered', 'Cancelled'];
export const PO_TERMS = 'Rates are inclusive of delivery to site unless stated.\nMaterial must match the approved sample, brand and code.\nDamaged or wrong material will be returned at the vendor’s cost.\nPayment as agreed after delivery and checking on site.';
export const GST_RATES = [0, 5, 12, 18, 28];

const defaultCats = () => SEL_CATS.map((n, i) => ({ id: `sc_${i + 1}`, name: n }));
export const selCatNames = (state: any): string[] => (Array.isArray(state.selCats) ? state.selCats : defaultCats()).map((c: any) => c.name);
export const selAmt = (s: any) => Math.round((Number(s.qty) || 0) * (Number(s.rate) || 0));
export const selRights = (perms: any) => ({ editSel: Boolean(perms.canEditClients || perms.canEditBoq), money: Boolean(perms.canSeeMoney), po: Boolean(perms.canEditBilling) });
export function poTotals(state: any, po: any) {
  const sub = Math.round((po.items || []).reduce((a: number, it: any) => a + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0));
  const gst = Math.round(sub * (Number(po.gstRate) || 0) / 100);
  const total = sub + gst;
  const paid = moneySum((state.money || []).filter((m: any) => m.poId === po.id && m.dir === 'out'));
  return { sub, gst, total, paid, due: Math.max(0, total - paid), payState: po.status === 'Cancelled' ? 'cancelled' : paid >= total - 1 && total > 0 ? 'paid' : paid > 0 ? 'part' : 'due' };
}
export function poWaText(state: any, p: any, me: any) {
  const c = (state.clients || []).find((x: any) => x.id === p.clientId) || {}; const v = (state.vendors || []).find((x: any) => x.id === p.vendorId) || {}; const t = poTotals(state, p);
  return `Namaste ${firstNameOf(v.name || '')}, purchase order ${p.poNo} for ${c.name || 'our site'}:\n${(p.items || []).map((it: any) => `• ${it.name}${it.desc ? ' — ' + it.desc : ''}: ${it.qty} ${it.unit} × ${formatINR(it.rate)} = ${formatINR((Number(it.qty) || 0) * (Number(it.rate) || 0))}`).join('\n')}\nTotal: ${formatINR(t.total)}${t.gst ? ` (incl. GST ${p.gstRate}%)` : ''}${p.deliveryDate ? `\nDeliver by ${fmtDay(p.deliveryDate)}` : ''} at ${p.address || c.address || 'site'}.\nPlease confirm.\n– ${firstNameOf((me || {}).name || '')}, ${(state.studioProfile || {}).name || ''}`;
}

/** Shrink a photo the way the studio app does (JPEG, longest side `max`). */
export function compressImageFile(file: File, max = 560, quality = 0.66): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('read'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new Error('image'));
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(im.width * sc)); cv.height = Math.max(1, Math.round(im.height * sc));
        const cx = cv.getContext('2d'); if (!cx) { reject(new Error('canvas')); return; }
        cx.fillStyle = '#FFFFFF'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', quality));
      };
      im.src = String(fr.result);
    };
    fr.readAsDataURL(file);
  });
}

// vendor pick: a saved vendor, or a typed new name (same rules as resolveVendorPick)
function resolveVendor(data: any, vendorId: string, nvName: string, nvPhone: string, trade: string, type?: string) {
  if (vendorId !== '__new') return vendorId || '';
  const name = String(nvName || '').trim(); if (!name) return null;
  if (!Array.isArray(data.vendors)) data.vendors = [];
  const same = data.vendors.find((v: any) => String(v.name).trim().toLowerCase() === name.toLowerCase());
  if (same) { if (!same.phone && nvPhone) same.phone = String(nvPhone).trim(); return same.id; }
  const nv = { id: uid('v'), name, phone: String(nvPhone || '').trim(), type: type || 'Vendor / supplier', trade: String(trade || '').trim(), work: '', createdAt: new Date().toISOString() };
  data.vendors.push(nv); return nv.id;
}
function ensureCat(data: any, name: string) {
  if (!Array.isArray(data.selCats)) data.selCats = defaultCats();
  if (!data.selCats.some((c: any) => String(c.name).toLowerCase() === name.toLowerCase())) data.selCats.push({ id: uid('sc'), name });
}

export function newSelection(state: any, clientId: string) {
  const last = (state.selections || []).filter((x: any) => x.clientId === clientId).slice(-1)[0];
  return { clientId, category: (last && last.category) || 'Lights', room: (last && last.room) || '', name: '', brand: '', code: '', description: '', qty: 1 as any, unit: 'nos', rate: '' as any, vendorId: '', status: 'Proposed', photo: '', note: '', nvName: '', nvPhone: '' };
}
/** Save like saveSelection. Returns '' when saved, else the message to show. */
export function saveSelection(id: string | null, draft: any, me: any): string {
  const d = JSON.parse(JSON.stringify(draft));
  if (!String(d.name || '').trim()) return 'Enter the product name';
  d.name = d.name.trim(); d.category = String(d.category || '').trim() || 'Other';
  d.qty = Number(d.qty) || 0; d.rate = d.rate === '' ? '' : Number(d.rate) || 0;
  if (d.vendorId === '__new' && !String(d.nvName || '').trim()) return 'Enter the vendor / shop name';
  const ok = saveStudio(data => {
    if (!Array.isArray(data.selections)) data.selections = [];
    if (!Array.isArray(data.pos)) data.pos = [];
    d.vendorId = resolveVendor(data, d.vendorId, d.nvName, d.nvPhone, d.category); delete d.nvName; delete d.nvPhone;
    if (!selCatNames(data).some(n => n.toLowerCase() === d.category.toLowerCase())) ensureCat(data, d.category);
    if (id) { const s = data.selections.find((x: any) => x.id === id); if (!s) return false; Object.assign(s, d, { editedBy: me.email || '' }); }
    else data.selections.push(Object.assign({ id: uid('sel'), createdAt: new Date().toISOString(), by: me.email || '' }, d));
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(`${d.name} saved`);
  return '';
}
export function setSelectionStatus(id: string, status: string) {
  return saveStudio(data => { const s = (data.selections || []).find((x: any) => x.id === id); if (!s || s.status === status) return false; s.status = status; });
}
export function trashArr(data: any, key: string, idx: number, item: any, label: string, icon: string, where: string, me: any) {
  const id = uid('tr');
  const keep = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => Date.now() - new Date(e.at).getTime() <= 30 * 86400000);
  data.trash = [{ id, at: new Date().toISOString(), by: me.email || '', label, icon, extra: 0, where, parts: [{ t: 'arr', key, idx, item }] }, ...keep];
  return id;
}
export function deleteSelection(id: string, me: any) {
  let tid = '';
  const ok = saveStudio(data => {
    const list = Array.isArray(data.selections) ? data.selections : []; const idx = list.findIndex((x: any) => x.id === id); if (idx < 0) return false;
    const s = list[idx]; data.selections = list.filter((x: any) => x !== s);
    const c = (data.clients || []).find((x: any) => x.id === s.clientId);
    tid = trashArr(data, 'selections', idx, s, `Selection: ${s.name}`, '🎨', c ? `in ${c.name}` : '', me);
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast('Selection deleted · kept in Trash for 30 days', { label: 'Undo', run: () => saveStudio(data => {
    const e = (data.trash || []).find((x: any) => x.id === tid); if (!e) return false; const p = e.parts[0];
    if (!Array.isArray(data.selections)) data.selections = [];
    if (!data.selections.some((x: any) => x.id === p.item.id)) data.selections.splice(Math.min(p.idx, data.selections.length), 0, p.item);
    data.trash = data.trash.filter((x: any) => x.id !== tid);
  }) });
}

// ---- purchase orders ----
export function nextPoNo(state: any) {
  const pos = state.pos || []; const y = new Date().getFullYear(); let n = pos.length + 1; let no = "";
  do { no = `PO-${y}-${String(n).padStart(3, '0')}`; n++; } while (pos.some((p: any) => p.poNo === no));
  return no;
}
export const blankPoItem = () => ({ id: uid('pi'), name: '', desc: '', qty: 1 as any, unit: 'nos', rate: '' as any });
export const selToItem = (s: any) => ({ id: uid('pi'), selId: s.id, name: s.name + (s.brand ? ` (${s.brand}${s.code ? ' ' + s.code : ''})` : ''), desc: [s.room, s.description].filter(Boolean).join(' — '), qty: s.qty || 1, unit: s.unit || 'nos', rate: s.rate || '', photo: s.photo || '' });
export function newPO(state: any, c: any, selIds: string[]) {
  const sels = selIds.map(id => (state.selections || []).find((s: any) => s.id === id)).filter(Boolean);
  const vend = sels.map((s: any) => s.vendorId).find(Boolean) || '';
  return { clientId: c.id, poNo: nextPoNo(state), vendorId: vend, date: getDateOffset(0), deliveryDate: getDateOffset(7), category: (sels[0] && sels[0].category) || 'Other', address: c.address || '', gstRate: 18, terms: PO_TERMS, note: '', status: 'Draft', items: sels.length ? sels.map(selToItem) : [blankPoItem()] };
}
/** Save like savePO, including linking the selections it was made from. */
export function savePO(id: string | null, draft: any, me: any): string {
  const d = JSON.parse(JSON.stringify(draft));
  if (!d.vendorId) return 'Choose the vendor';
  d.items = d.items.filter((it: any) => String(it.name || '').trim());
  if (!d.items.length) return 'Add at least one item';
  d.items.forEach((it: any) => { it.qty = Number(it.qty) || 0; it.rate = Number(it.rate) || 0; it.name = it.name.trim(); });
  d.category = String(d.category || '').trim() || 'Other'; d.gstRate = Number(d.gstRate) || 0;
  let msg = '';
  const ok = saveStudio(data => {
    if (!Array.isArray(data.pos)) data.pos = [];
    if (!Array.isArray(data.selections)) data.selections = [];
    let pid = id;
    if (pid) { const p = data.pos.find((x: any) => x.id === pid); if (!p) return false; Object.assign(p, d, { editedBy: me.email || '' }); }
    else { pid = uid('po'); data.pos.push(Object.assign({ id: pid, createdAt: new Date().toISOString(), by: me.email || '' }, d)); }
    data.selections.forEach((s: any) => {
      const inPo = d.items.some((it: any) => it.selId === s.id);
      if (inPo) { s.poId = pid; if (['Proposed', 'Approved by client'].includes(s.status)) s.status = 'Ordered'; if (!s.vendorId) s.vendorId = d.vendorId; }
      else if (s.poId === pid) { delete s.poId; if (s.status === 'Ordered') s.status = 'Approved by client'; }
    });
    msg = `${d.poNo} saved · ${formatINR(poTotals(data, data.pos.find((x: any) => x.id === pid)).total)}`;
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(msg);
  return '';
}
export function setPOStatus(id: string, status: string) {
  const ok = saveStudio(data => {
    const p = (data.pos || []).find((x: any) => x.id === id); if (!p || p.status === status) return false;
    p.status = status;
    if (status === 'Delivered') (data.selections || []).forEach((s: any) => { if (s.poId === p.id && s.status === 'Ordered') s.status = 'Delivered'; });
  });
  if (ok) toast(`Purchase order: ${status}`);
  return ok;
}
/** Mark a PO as sent (WhatsApp sends a Draft PO, like the studio app). */
export const markPOSent = (id: string) => saveStudio(data => { const p = (data.pos || []).find((x: any) => x.id === id); if (!p || p.status !== 'Draft') return false; p.status = 'Sent'; });
/** Delete a PO like the studio app: linked selections go back to approved, its payments stay (noted). Undo restores all of it. */
export function deletePO(id: string, me: any) {
  let snap: any = null; let tid = '';
  const ok = saveStudio(data => {
    const list = Array.isArray(data.pos) ? data.pos : []; const idx = list.findIndex((x: any) => x.id === id); if (idx < 0) return false;
    const p = list[idx];
    snap = { po: JSON.parse(JSON.stringify(p)), idx, sels: (data.selections || []).filter((s: any) => s.poId === p.id).map((s: any) => [s.id, s.status]), money: (data.money || []).filter((m: any) => m.poId === p.id).map((m: any) => [m.id, m.note]) };
    data.pos = list.filter((x: any) => x !== p);
    (data.selections || []).forEach((s: any) => { if (s.poId === p.id) { delete s.poId; if (s.status === 'Ordered') s.status = 'Approved by client'; } });
    (data.money || []).forEach((m: any) => { if (m.poId === p.id) { m.note = [m.note, `PO ${p.poNo} (deleted)`].filter(Boolean).join(' · '); delete m.poId; } });
    const c = (data.clients || []).find((x: any) => x.id === p.clientId);
    tid = trashArr(data, 'pos', idx, p, `Purchase order: ${p.poNo}`, '🧾', c ? `in ${c.name}` : '', me);
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast(`${snap.po.poNo} deleted · kept in Trash for 30 days`, { label: 'Undo', run: () => saveStudio(data => {
    if (!Array.isArray(data.pos)) data.pos = [];
    if (!data.pos.some((x: any) => x.id === snap.po.id)) data.pos.splice(Math.min(snap.idx, data.pos.length), 0, snap.po);
    snap.sels.forEach(([sid, st]: any) => { const s = (data.selections || []).find((x: any) => x.id === sid); if (s) { s.poId = snap.po.id; s.status = st; } });
    snap.money.forEach(([mid, note]: any) => { const m = (data.money || []).find((x: any) => x.id === mid); if (m) { m.poId = snap.po.id; if (note === undefined) delete m.note; else m.note = note; } });
    data.trash = (data.trash || []).filter((x: any) => x.id !== tid);
  }) });
}

// ---- printable selection sheet and purchase order (the studio app's selectionSpec / poSpec) ----
export type SelFilter = { cat: string; status: string; q: string };
export function selectionSpec(state: any, c: any, f: SelFilter, showRates: boolean): Spec {
  const q = (f.q || '').toLowerCase();
  const list = (state.selections || []).filter((s: any) => s.clientId === c.id && (!f.cat || s.category === f.cat) && (!f.status || s.status === f.status) && (!q || [s.name, s.brand, s.code, s.description, s.room, s.category].join(' ').toLowerCase().includes(q)));
  const cats = [...new Set([...selCatNames(state), ...list.map((s: any) => s.category)])].filter(x => list.some((s: any) => s.category === x));
  const cols: any[] = [{ label: 'Photo', w: 28, type: 'img' }, { label: 'Item', w: showRates ? 66 : 92 }, { label: 'Room', w: 26, muted: true }, { label: 'Qty', w: showRates ? 20 : 40, align: 'right' }];
  if (showRates) cols.push({ label: 'Rate', w: 22, align: 'right' }, { label: 'Amount', w: 24, align: 'right' });
  const rows: any[] = [];
  cats.forEach(cat => {
    const l = list.filter((s: any) => s.category === cat);
    rows.push({ group: `${cat}${showRates ? ' — ' + formatINR(l.reduce((a: number, s: any) => a + selAmt(s), 0)) : ''}` });
    l.forEach((s: any) => {
      const cells: any[] = [s.photo || '', { main: s.name, sub: [[s.brand, s.code].filter(Boolean).join(' · '), s.description].filter(Boolean).join('\n') }, s.room || '', `${s.qty || 0} ${s.unit || ''}`];
      if (showRates) cells.push(formatINR(s.rate), formatINR(selAmt(s)));
      rows.push({ cells });
    });
  });
  const blocks: any[] = [{ type: 'table', cols, rows, imgH: 22 }];
  if (showRates) blocks.push({ type: 'totals', rows: [['Total', formatINR(list.reduce((a: number, s: any) => a + selAmt(s), 0)), { bold: true, fill: '#F8E9DF', color: '#A44A22' }]] });
  blocks.push({ type: 'text', text: showRates ? 'Rates are per unit and may change with brand availability. Final quantities are as measured on site.' : 'Please confirm your selections. Colours and finishes may vary slightly from photos.' });
  return {
    title: 'SELECTIONS', docTitle: `Selections — ${c.name}`, filename: `Selections_${String(c.name).replace(/[^\w]+/g, '_')}`,
    info: { leftLabel: 'Prepared for', leftName: c.name, leftSub: c.address || '', rightLabel: 'Selection sheet', rightLines: [`${list.length} item${list.length === 1 ? '' : 's'}${f.cat ? ' · ' + f.cat : ''}`, `Date: ${fmtDay(getDateOffset(0))}`, showRates ? 'With rates' : 'Without rates'] },
    blocks, signatures: ['Client approval', `For ${(state.studioProfile || {}).name || 'Studio'}`],
  };
}
export function poSpec(state: any, p: any): Spec {
  const c = (state.clients || []).find((x: any) => x.id === p.clientId) || {}; const v = (state.vendors || []).find((x: any) => x.id === p.vendorId) || {}; const t = poTotals(state, p);
  const hasPh = (p.items || []).some((it: any) => it.photo);
  const rows = (p.items || []).map((it: any, i: number) => ({ cells: [String(i + 1), ...(hasPh ? [it.photo || ''] : []), { main: it.name, sub: it.desc || '' }, String(it.qty), it.unit || '', formatINR(it.rate), formatINR((Number(it.qty) || 0) * (Number(it.rate) || 0))] }));
  const tot: any[] = [['Sub-total', formatINR(t.sub)]];
  if (t.gst) tot.push([`GST @ ${p.gstRate}%`, formatINR(t.gst)]);
  tot.push(['PO total', formatINR(t.total), { bold: true, fill: '#F8E9DF', color: '#A44A22' }]);
  if (t.paid) tot.push(['Paid so far', formatINR(t.paid)], ['Balance', formatINR(t.due), { bold: true }]);
  return {
    title: 'PURCHASE ORDER', docTitle: `Purchase order — ${p.poNo}`, filename: `${p.poNo}_${String(v.name || 'Vendor').replace(/[^\w]+/g, '_')}`,
    info: { leftLabel: 'To (vendor)', leftName: v.name || '', leftSub: [v.trade, v.phone].filter(Boolean).join(' · '), rightLabel: 'PO details', rightLines: [`PO No: ${p.poNo} • ${fmtDay(p.date)}`, p.deliveryDate ? `Deliver by: ${fmtDay(p.deliveryDate)}` : '', `Project: ${c.name || ''}`].filter(Boolean) },
    blocks: [
      { type: 'text', text: `Deliver to: ${p.address || c.address || ''}${p.category ? '   •   Category: ' + p.category : ''}` },
      { type: 'table', cols: [{ label: '#', w: 8 }, ...(hasPh ? [{ label: 'Photo', w: 24, type: 'img' as const }] : []), { label: 'Item & description', w: hasPh ? 62 : 86 }, { label: 'Qty', w: 16, align: 'right' }, { label: 'Unit', w: 16 }, { label: 'Rate', w: 28, align: 'right' }, { label: 'Amount', w: 32, align: 'right' }], rows, imgH: 20 },
      { type: 'totals', rows: tot },
      ...(p.terms ? [{ type: 'heading' as const, text: 'Terms' }, { type: 'text' as const, text: p.terms }] : []),
      ...(p.note ? [{ type: 'text' as const, text: `Note: ${p.note}` }] : []),
    ],
    signatures: ['Vendor acceptance', `For ${(state.studioProfile || {}).name || 'Studio'} (authorised signatory)`],
  };
}
/** "Show rates" on the selections list and PDF — saved like the studio app (state.selShowRates). */
export const setSelShowRates = (on: boolean) => saveStudio(data => { if ((data.selShowRates !== false) === on) return false; data.selShowRates = on; });

// ---- category list editor (the studio app's saveSelCats) ----
export const selCatRows = (state: any) => (Array.isArray(state.selCats) ? state.selCats : defaultCats()).map((c: any) => ({ id: c.id, name: c.name, orig: c.name }));
export const starterSelCats = () => defaultCats().map(c => ({ ...c, orig: c.name }));
export const selCatUsed = (state: any, n: string) => { const k = String(n || '').toLowerCase(); return [...(state.selections || []), ...(state.pos || [])].filter((x: any) => String(x.category || '').toLowerCase() === k).length; };
export function saveSelCats(rows: { id: string; name: string; orig: string }[]) {
  const seen = new Set<string>(); const clean: any[] = [];
  rows.map(r => ({ id: r.id, name: String(r.name || '').trim(), orig: r.orig })).filter(r => r.name).forEach(r => { const k = r.name.toLowerCase(); if (!seen.has(k)) { seen.add(k); clean.push(r); } });
  let renamed = 0;
  const ok = saveStudio(data => {
    renamed = 0;
    clean.forEach(r => {
      if (!r.orig || r.orig === r.name) return;
      [...(data.selections || []), ...(data.pos || [])].forEach((x: any) => { if (String(x.category || '').toLowerCase() === r.orig.toLowerCase()) { x.category = r.name; renamed++; } });
    });
    data.selCats = clean.map(r => ({ id: r.id, name: r.name }));
  });
  if (ok) toast(`Categories saved${renamed ? ` · ${renamed} item${renamed === 1 ? '' : 's'} renamed` : ''}`);
  return ok;
}

// ---- add many selections at once, one row per photo (the studio app's saveSelBulk) ----
export function nameFromFile(fname: string) {
  const base = String(fname || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base || /^(img|dsc|pxl|photo|image|whatsapp|screenshot|wa\d|mvimg|signal)/i.test(base) || (base.replace(/\D/g, '').length > base.length / 2)) return '';
  return base.charAt(0).toUpperCase() + base.slice(1);
}
export const selbBlankRow = (photo = '', name = '') => ({ id: uid('sb'), photo, name, brand: '', qty: 1 as any, unit: 'nos', rate: '' as any, description: '' });
export function newSelBulk(state: any, clientId: string, filterCat: string) {
  const last = (state.selections || []).filter((x: any) => x.clientId === clientId).slice(-1)[0];
  return { category: filterCat || (last && last.category) || 'Lights', room: (last && last.room) || '', vendorId: '', nvName: '', nvPhone: '', status: 'Proposed' };
}
/** Returns '' when saved (or the message to show and the row id to focus). */
export function saveSelBulk(clientId: string, cm: any, allRows: any[], me: any): { err: string; focus?: string } {
  const rows = allRows.filter(x => x.photo || String(x.name || '').trim());
  if (!rows.length) return { err: 'Add at least one item' };
  const noName = rows.find(x => !String(x.name || '').trim());
  if (noName) return { err: 'Enter a name for every item', focus: noName.id };
  if (cm.vendorId === '__new' && !String(cm.nvName || '').trim()) return { err: 'Enter the vendor / shop name' };
  const ok = saveStudio(data => {
    if (!Array.isArray(data.selections)) data.selections = [];
    if (!Array.isArray(data.pos)) data.pos = [];
    const vid = resolveVendor(data, cm.vendorId, cm.nvName, cm.nvPhone, cm.category);
    const cat = String(cm.category || '').trim() || 'Other';
    if (!selCatNames(data).some(n => n.toLowerCase() === cat.toLowerCase())) ensureCat(data, cat);
    const now = new Date().toISOString();
    rows.forEach(x => data.selections.push({ id: uid('sel'), createdAt: now, by: me.email || '', clientId, category: cat, room: String(cm.room || '').trim(), name: x.name.trim(), brand: String(x.brand || '').trim(), code: '', description: String(x.description || '').trim(), qty: Number(x.qty) || 0, unit: x.unit || 'nos', rate: x.rate === '' ? '' : Number(x.rate) || 0, vendorId: vid, status: cm.status || 'Proposed', photo: x.photo || '', note: '' }));
  });
  if (!ok) return { err: 'Could not save. Please try again.' };
  toast(`${rows.length} item${rows.length === 1 ? '' : 's'} added to selections`);
  return { err: '' };
}
