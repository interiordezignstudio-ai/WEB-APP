// Site bills & measurement sheets, ported from the studio app (index.html: sbQty, sbTotals, saveSiteBill…).
// One measured sheet gives a client bill (client rates) and a labour / vendor bill (labour rates).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { getDateOffset } from './clients';
import { moneySum } from './payments';

export const SB_UNITS = ['sq ft', 'rft', 'nos', 'trips', 'sq m', 'lump sum'];
function defaultSiteRates() {
  return [
    { id: 'sr_1', desc: 'Floor tile laying (incl. adhesive)', unit: 'sq ft', clientRate: 70, labourRate: 40 },
    { id: 'sr_2', desc: 'Wall tile / dado fixing', unit: 'sq ft', clientRate: 80, labourRate: 45 },
    { id: 'sr_3', desc: 'Skirting fixing', unit: 'rft', clientRate: 45, labourRate: 25 },
    { id: 'sr_4', desc: 'Gypsum false ceiling', unit: 'sq ft', clientRate: 95, labourRate: 50 },
    { id: 'sr_5', desc: 'POP punning', unit: 'sq ft', clientRate: 35, labourRate: 20 },
    { id: 'sr_6', desc: 'Painting — putty + primer + 2 coats', unit: 'sq ft', clientRate: 30, labourRate: 14 },
    { id: 'sr_7', desc: 'Wardrobe / unit carpentry labour', unit: 'sq ft', clientRate: 260, labourRate: 160 },
    { id: 'sr_8', desc: 'Electrical point (new)', unit: 'nos', clientRate: 650, labourRate: 300 },
    { id: 'sr_9', desc: 'Plumbing point (new)', unit: 'nos', clientRate: 900, labourRate: 450 },
    { id: 'sr_10', desc: 'Granite platform fixing', unit: 'rft', clientRate: 250, labourRate: 120 },
    { id: 'sr_11', desc: 'Wallpaper fixing (labour)', unit: 'sq ft', clientRate: 25, labourRate: 12 },
    { id: 'sr_12', desc: 'Demolition / hacking', unit: 'sq ft', clientRate: 30, labourRate: 18 },
    { id: 'sr_13', desc: 'Debris removal', unit: 'lump sum', clientRate: 3500, labourRate: 2500 },
  ];
}
/** The rate list the studio app would show (its default list until one is saved). */
export const siteRates = (state: any) => (Array.isArray(state.siteRates) ? state.siteRates : defaultSiteRates());

export function sbQty(it: any) {
  const n = Number(it.nos) || 0, L = Number(it.l) || 0, W = Number(it.w) || 0;
  if (it.unit === 'lump sum') return 1;
  if (it.unit === 'nos' || it.unit === 'trips') return n || Number(it.qty) || 0;
  if (it.unit === 'rft') return L ? (n || 1) * L : Number(it.qty) || 0;
  if (L && W) return Number(((n || 1) * L * W).toFixed(2));
  return Number(it.qty) || 0;
}
/** Is the quantity worked out for you (from L × W, nos, or lump sum)? */
export const sbAutoQty = (it: any) => Boolean((it.unit === 'rft' && Number(it.l)) || (Number(it.l) && Number(it.w)) || it.unit === 'nos' || it.unit === 'lump sum');
export function sbTotals(state: any, b: any) {
  const items = b.items || [];
  const client = items.reduce((s: number, it: any) => s + sbQty(it) * (Number(it.clientRate) || 0), 0);
  const labour = items.reduce((s: number, it: any) => s + sbQty(it) * (Number(it.labourRate) || 0), 0);
  const gst = b.gst ? Math.round(client * 0.18) : 0;
  const clientTotal = Math.round(client) + gst;
  const recv = moneySum((state.money || []).filter((m: any) => m.siteBillId === b.id && m.dir === 'in'));
  const paid = moneySum((state.money || []).filter((m: any) => m.siteBillId === b.id && m.dir === 'out'));
  return { client: Math.round(client), gst, clientTotal, labour: Math.round(labour), margin: Math.round(client - labour), recv, paid, clientBal: Math.max(0, clientTotal - recv), labourBal: Math.max(0, Math.round(labour) - paid) };
}
export const billsOf = (state: any, clientId: string) => (Array.isArray(state.siteBills) ? state.siteBills : []).filter((b: any) => b.clientId === clientId).sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)));
export const blankItem = () => ({ id: uid('si'), desc: '', room: '', unit: 'sq ft', nos: 1 as any, l: '' as any, w: '' as any, qty: '' as any, clientRate: '' as any, labourRate: '' as any });
export function newBill(state: any, clientId: string) {
  const n = (Array.isArray(state.siteBills) ? state.siteBills : []).filter((b: any) => b.clientId === clientId).length + 1;
  return { clientId, billNo: `SB-${String(n).padStart(2, '0')}`, title: '', date: getDateOffset(0), vendorId: '', gst: false, note: '', items: [blankItem()], nvName: '', nvPhone: '' };
}

/** Save a site bill exactly as saveSiteBill does. Returns an error message, or '' when saved. */
export function saveSiteBill(id: string | null, draft: any, me: any): string {
  const d = JSON.parse(JSON.stringify(draft));
  if (!String(d.title || '').trim()) return 'Give the bill a title';
  d.items = d.items.filter((it: any) => String(it.desc || '').trim() || sbQty(it) || (it.photos || []).length);
  if (!d.items.length) return 'Add at least one line';
  d.items.forEach((it: any) => { it.qty = sbQty(it); ['nos', 'l', 'w', 'clientRate', 'labourRate'].forEach(k => { it[k] = it[k] === '' ? '' : Number(it[k]) || 0; }); });
  d.title = d.title.trim();
  if (d.vendorId === '__new' && !String(d.nvName || '').trim()) return 'Enter the labour / vendor name';
  let msg = '';
  const ok = saveStudio(data => {
    if (!Array.isArray(data.siteBills)) data.siteBills = [];
    if (!Array.isArray(data.siteRates)) data.siteRates = defaultSiteRates();
    if (!Array.isArray(data.vendors)) data.vendors = [];
    if (d.vendorId === '__new') {
      const name = String(d.nvName).trim();
      const same = data.vendors.find((v: any) => String(v.name).trim().toLowerCase() === name.toLowerCase());
      if (same) { if (!same.phone && d.nvPhone) same.phone = String(d.nvPhone).trim(); d.vendorId = same.id; }
      else { const nv = { id: uid('v'), name, phone: String(d.nvPhone || '').trim(), type: 'Labour', trade: '', work: '', createdAt: new Date().toISOString() }; data.vendors.push(nv); d.vendorId = nv.id; }
    }
    delete d.nvName; delete d.nvPhone;
    if (id) { const b = data.siteBills.find((x: any) => x.id === id); if (!b) return false; Object.assign(b, d, { editedBy: me.email || '' }); }
    else data.siteBills.push(Object.assign({ id: uid('sb'), createdAt: new Date().toISOString(), by: me.email || '' }, d));
    d.items.forEach((it: any) => {
      const name = String(it.desc || '').trim(); if (!name) return;
      if (!data.siteRates.find((x: any) => String(x.desc).toLowerCase() === name.toLowerCase())) data.siteRates.push({ id: uid('sr'), desc: name, unit: it.unit, clientRate: Number(it.clientRate) || 0, labourRate: Number(it.labourRate) || 0 });
    });
    const t = sbTotals(data, d); msg = `Site bill saved · client ${formatINR(t.clientTotal)} · labour ${formatINR(t.labour)}`;
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(msg);
  return '';
}
/** Delete a site bill (its payments stay in Payments). Goes to Trash; Undo puts it back. */
export function deleteSiteBill(id: string, me: any) {
  let trashId = '';
  const ok = saveStudio(data => {
    const list = Array.isArray(data.siteBills) ? data.siteBills : [];
    const idx = list.findIndex((x: any) => x.id === id); if (idx < 0) return false;
    const b = list[idx]; data.siteBills = list.filter((x: any) => x !== b);
    trashId = uid('tr');
    const keep = (Array.isArray(data.trash) ? data.trash : []).filter((e: any) => Date.now() - new Date(e.at).getTime() <= 30 * 86400000);
    const c = (data.clients || []).find((x: any) => x.id === b.clientId);
    data.trash = [{ id: trashId, at: new Date().toISOString(), by: me.email || '', label: `Site bill: ${b.billNo} · ${b.title || ''}`, icon: '📐', extra: 0, where: c ? `in ${c.name}` : '', parts: [{ t: 'arr', key: 'siteBills', idx, item: b }] }, ...keep];
  });
  if (!ok) { toast('Could not delete. Please try again.'); return; }
  toast('Site bill deleted · kept in Trash for 30 days', { label: 'Undo', run: () => saveStudio(data => {
    const e = (data.trash || []).find((x: any) => x.id === trashId); if (!e) return false; const p = e.parts[0];
    if (!Array.isArray(data.siteBills)) data.siteBills = [];
    if (!data.siteBills.some((x: any) => x.id === p.item.id)) data.siteBills.splice(Math.min(p.idx, data.siteBills.length), 0, p.item);
    data.trash = data.trash.filter((x: any) => x.id !== trashId);
  }) });
}
