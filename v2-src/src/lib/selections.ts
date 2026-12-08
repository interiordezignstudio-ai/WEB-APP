// Selections & purchase orders, ported from the studio app (index.html: saveSelection, poTotals, savePO, poWaText…).
// Same records: state.selections, state.pos, state.selCats, state.vendors; PO payments live in state.money (poId).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { firstNameOf, getDateOffset } from './clients';
import { moneySum } from './payments';
import { fmtDay } from './site';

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
