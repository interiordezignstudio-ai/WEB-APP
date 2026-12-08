/* eslint-disable @typescript-eslint/no-explicit-any */
// Quick BOQ — rough cost on a phone call. Same rate card, numbers and message as the studio app.
import { firstNameOf } from './clients';
import { formatINR } from './home';
import { saveStudio, toast, uid } from './save';
import { fmtDay, getDateOffset } from './tasks';

export const QB_TIERS: [string, string][] = [['E', 'Essential'], ['P', 'Premium'], ['L', 'Luxury']];
export const QB_BASIS: [string, string, string][] = [['sqft', 'per sq ft (carpet area)', 'sq ft'], ['bedroom', 'per bedroom', 'bedrooms'], ['bathroom', 'per bathroom', 'baths'], ['kitchen', 'per kitchen', 'kitchen'], ['seat', 'per workstation', 'seats'], ['cabin', 'per cabin', 'cabins'], ['lump', 'lump sum', 'lump sum']];
export const QB_RES_TYPES: [string, number, number][] = [['1BHK', 1, 450], ['2BHK', 2, 700], ['3BHK', 3, 1050], ['4BHK', 4, 1450], ['Villa', 4, 2400]];
export const QB_COM_TYPES = ['Office', 'Shop / showroom', 'Restaurant / café', 'Clinic', 'Other'];
export const SEG_LABEL: Record<string, string> = { residential: 'Residential', commercial: 'Commercial' };
export function qbDefaults(): any {
  const L = (id: string, name: string, basis: string, r: number[], on = true) => ({ id, name, basis, r, on });
  return {
    residential: [
      L('r_kit', 'Modular kitchen', 'kitchen', [180000, 280000, 450000]),
      L('r_ward', 'Wardrobes', 'bedroom', [90000, 140000, 220000]),
      L('r_bed', 'Beds with storage', 'bedroom', [45000, 70000, 110000]),
      L('r_tv', 'TV unit & living room storage', 'lump', [60000, 100000, 170000]),
      L('r_misc', 'Shoe rack, crockery & other storage', 'lump', [50000, 85000, 140000]),
      L('r_ceil', 'False ceiling', 'sqft', [75, 110, 160]),
      L('r_elec', 'Electrical & lights', 'sqft', [60, 90, 140]),
      L('r_paint', 'Painting', 'sqft', [45, 65, 95]),
      L('r_bath', 'Bathroom vanity & accessories', 'bathroom', [25000, 40000, 70000]),
      L('r_civil', 'Civil & flooring changes', 'sqft', [150, 250, 400], false),
      L('r_decor', 'Curtains, decor & loose furniture', 'sqft', [120, 200, 350], false),
    ],
    commercial: [
      L('c_civil', 'Civil, flooring & partitions', 'sqft', [250, 400, 650]),
      L('c_ceil', 'False ceiling', 'sqft', [110, 160, 240]),
      L('c_elec', 'Electrical, lighting & data cabling', 'sqft', [180, 260, 380]),
      L('c_paint', 'Painting & wall finishes', 'sqft', [60, 90, 140]),
      L('c_ws', 'Workstations', 'seat', [18000, 28000, 45000]),
      L('c_cab', 'Cabins (partition, desk & storage)', 'cabin', [150000, 250000, 400000]),
      L('c_rec', 'Reception & pantry', 'lump', [150000, 250000, 450000]),
      L('c_chair', 'Chairs & loose furniture', 'seat', [8000, 14000, 25000], false),
      L('c_ac', 'Air conditioning', 'sqft', [150, 220, 320], false),
      L('c_sign', 'Branding & signage', 'lump', [50000, 90000, 150000], false),
    ],
  };
}
/** Fill in missing defaults exactly like the studio app (only ever called inside a save). */
function fill(data: any) {
  if (!data.quickRates || !Array.isArray(data.quickRates.residential) || !Array.isArray(data.quickRates.commercial)) data.quickRates = qbDefaults();
  if (!data.quickBoq) data.quickBoq = {};
  const q = data.quickBoq;
  if (!q.seg) q.seg = 'residential';
  if (!q.resType) { q.resType = '3BHK'; q.area = 1050; q.beds = 3; q.baths = 3; }
  if (!q.comType) { q.comType = 'Office'; q.comArea = 1500; q.seats = 20; q.cabins = 2; }
  if (!q.tier) q.tier = 'P';
  if (!q.inc) q.inc = {};
  if (!q.qty) q.qty = {};
  return q;
}
/** Read-only view with defaults, without writing anything. */
export function qbView(state: any) { const d = JSON.parse(JSON.stringify({ quickRates: state.quickRates, quickBoq: state.quickBoq })); const q = fill(d); return { q, rates: d.quickRates }; }
export function qbChange(fn: (q: any, data: any) => void | false) { return saveStudio(data => { const q = fill(data); return fn(q, data); }); }
function qbAuto(line: any, q: any) {
  const area = Number(q.seg === 'residential' ? q.area : q.comArea) || 0;
  return ({ sqft: area, bedroom: Number(q.beds) || 0, bathroom: Number(q.baths) || 0, kitchen: 1, seat: Number(q.seats) || 0, cabin: Number(q.cabins) || 0, lump: 1 } as Record<string, number>)[line.basis] ?? 1;
}
export function qbCompute(state: any) {
  const { q, rates } = qbView(state); const lines = rates[q.seg] || [];
  const out = lines.map((line: any) => {
    const on = q.inc[line.id] !== undefined ? q.inc[line.id] : line.on !== false;
    const ov = q.qty[line.id];
    const overridden = ov !== undefined && ov !== '';
    const qty = overridden ? Number(ov) || 0 : qbAuto(line, q);
    const amt: Record<string, number> = { E: qty * (Number(line.r[0]) || 0), P: qty * (Number(line.r[1]) || 0), L: qty * (Number(line.r[2]) || 0) };
    return { line, on, qty, amt, overridden };
  });
  const tot: Record<string, number> = { E: 0, P: 0, L: 0 };
  out.filter((x: any) => x.on).forEach((x: any) => { tot.E += x.amt.E; tot.P += x.amt.P; tot.L += x.amt.L; });
  return { q, rates, lines: out, tot };
}
export const qbRound = (n: number) => Math.round(n / 25000) * 25000;
export function qbMoney(n: any) {
  n = Number(n) || 0;
  if (n >= 10000000) return '₹' + (n / 10000000).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
  if (n >= 100000) return '₹' + (n / 100000).toFixed(1).replace(/\.0$/, '') + ' L';
  return formatINR(n);
}
export const qbRange = (total: number) => [qbRound(total * 0.9), qbRound(total * 1.1)];
export const qbLabel = (q: any) => (q.seg === 'residential' ? `${q.resType} of about ${Number(q.area) || 0} sq ft` : `${q.comType.toLowerCase()} of about ${Number(q.comArea) || 0} sq ft`);
export const tierName = (k: string) => (QB_TIERS.find(t => t[0] === k) || [])[1] || '';
export function qbMessage(state: any, me: any) {
  const { q, lines, tot } = qbCompute(state);
  const [lo, hi] = qbRange(tot[q.tier]);
  const lead = q.leadId ? (state.leads || []).find((l: any) => l.id === q.leadId) : null;
  const who = (q.name || (lead && lead.name) || '').trim();
  const inc = lines.filter((x: any) => x.on).map((x: any) => x.line.name);
  return `Namaste${who ? ' ' + firstNameOf(who) : ''},\nThank you for your enquiry. For your ${qbLabel(q)} with a ${tierName(q.tier).toLowerCase()} finish, the interior work would roughly cost ${qbMoney(lo)} – ${qbMoney(hi)}.\n\nThis includes: ${inc.join(', ')}.\n\nThis is an approximate figure. We will share an exact estimate after a site visit and design discussion.\n– ${firstNameOf((me && me.name) || '')}, ${(state.studioProfile || {}).name || ''}`;
}
export const setRate = (seg: string, i: number, fn: (line: any) => void) => qbChange((_q, data) => { const line = data.quickRates[seg][i]; if (!line) return false; fn(line); });
export const addRate = (seg: string) => qbChange((_q, data) => { data.quickRates[seg].push({ id: uid('qb'), name: 'New item', basis: 'sqft', r: [0, 0, 0], on: true }); });
export const delRate = (seg: string, i: number) => qbChange((_q, data) => { if (!data.quickRates[seg][i]) return false; data.quickRates[seg].splice(i, 1); });
export const resetRates = (seg: string) => qbChange((_q, data) => { data.quickRates[seg] = qbDefaults()[seg]; }) && toast('Starter rates restored');
export function pickLead(state: any, id: string) {
  qbChange(q => { q.leadId = id; const l = id ? (state.leads || []).find((x: any) => x.id === id) : null; if (l) { if (!q.name) q.name = l.name; if (!q.phone) q.phone = l.phone || ''; } });
}
export function saveToLead(state: any) {
  const { q, tot } = qbCompute(state);
  const l0 = q.leadId ? (state.leads || []).find((x: any) => x.id === q.leadId) : null; if (!l0) { toast('Choose a lead'); return; }
  const [lo, hi] = qbRange(tot[q.tier]);
  const note = `Quick BOQ ${fmtDay(getDateOffset(0))}: ${qbLabel(q)}, ${tierName(q.tier)} finish → ${qbMoney(lo)} – ${qbMoney(hi)}`;
  if (saveStudio(data => { const l = (data.leads || []).find((x: any) => x.id === l0.id); if (!l) return false; l.notes = (l.notes ? String(l.notes).trim() + '\n' : '') + note; if (!Number(l.budget)) l.budget = qbRound(tot[q.tier]); if (!l.property) l.property = q.seg === 'residential' ? q.resType : q.comType; })) toast(`Saved on ${l0.name}'s lead`);
}
export const resetQuick = (q0: any) => saveStudio(data => { data.quickBoq = { seg: q0.seg, tier: q0.tier }; });
