/* eslint-disable @typescript-eslint/no-explicit-any */
// Material calculator — the same thumb-rules, maths and saved data as the studio app (index.html,
// "Material calculator"). If the maths changes there, change it here too.
import { saveStudio, toast, uid } from './save';
import { fmtDay, getDateOffset } from './tasks';
import { formatINR } from './home';
import type { Spec, SpecBlock, SpecCol } from './docspec';

export const MC_TYPES: Record<string, any> = {
  wardrobe: { label: 'Wardrobe (hinged)', W: 6, H: 7, D: 2, s: 4, p: 2, dr: 2, kind: 'hinged', rod: true },
  sliding: { label: 'Wardrobe (sliding)', W: 7, H: 7, D: 2, s: 4, p: 2, dr: 2, kind: 'sliding', rod: true },
  loft: { label: 'Loft', W: 6, H: 1.5, D: 2, s: 0, p: 1, dr: 0, kind: 'hinged' },
  kbase: { label: 'Kitchen base unit', W: 10, H: 2.8, D: 1.9, s: 1, p: 3, dr: 3, kind: 'hinged' },
  kwall: { label: 'Kitchen wall unit', W: 8, H: 2.3, D: 1.1, s: 1, p: 3, dr: 0, kind: 'hinged' },
  tv: { label: 'TV unit', W: 6, H: 1.5, D: 1.5, s: 1, p: 2, dr: 2, kind: 'hinged' },
  bed: { label: 'Bed with box storage', W: 5, H: 1.2, D: 6.5, s: 0, p: 1, dr: 0, kind: 'lift' },
  shoe: { label: 'Shoe rack', W: 3, H: 3.5, D: 1.2, s: 4, p: 1, dr: 0, kind: 'hinged' },
  book: { label: 'Bookshelf / study (open)', W: 4, H: 6, D: 1, s: 5, p: 1, dr: 0, kind: 'open' },
  vanity: { label: 'Vanity unit', W: 3, H: 2.5, D: 1.75, s: 1, p: 1, dr: 1, kind: 'hinged' },
  crockery: { label: 'Crockery unit', W: 4, H: 6, D: 1.5, s: 4, p: 1, dr: 2, kind: 'hinged' },
  custom: { label: 'Custom unit', W: 4, H: 4, D: 1.5, s: 2, p: 1, dr: 0, kind: 'hinged' },
};
export const MC_TILES: Record<string, [string, number]> = { '600x600': ['600×600 mm (2×2 ft)', 15.5], '600x1200': ['600×1200 mm (2×4 ft)', 15.5], '800x1600': ['800×1600 mm slab', 27.5], '300x300': ['300×300 mm (1×1 ft)', 9.7], '300x600': ['300×600 mm (wall/bath)', 15.5], wood: ['Wooden laminate flooring', 21.5] };
export const MC_LUX: Record<string, [string, number]> = { living: ['Living / dining', 25], bedroom: ['Bedroom', 30], kitchen: ['Kitchen', 20], bath: ['Bathroom', 25], study: ['Study / office', 20], passage: ['Passage / foyer', 30] };
export const MC_CFG: [string, string, number][] = [
  ['plyWaste', 'Ply & laminate wastage %', 12], ['sheet', 'Sheet size (sq ft, 8×4 = 32)', 32], ['shutterW', 'Auto shutter width (ft)', 1.5],
  ['door', 'Door size (sq ft)', 21], ['window', 'Window size (sq ft)', 16],
  ['emulsion', 'Emulsion coverage (sq ft / L / coat)', 120], ['coats', 'Emulsion coats', 2], ['primer', 'Primer coverage (sq ft / L)', 110], ['putty', 'Putty coverage (sq ft / kg, 2 coats)', 18],
  ['board', 'Gypsum board size (sq ft, 6×4 = 24)', 24], ['fcWaste', 'Ceiling wastage %', 8], ['popBag', 'POP: sq ft per 25 kg bag', 25],
  ['tileWaste', 'Tile wastage %', 8], ['adhesive', 'Tile adhesive: sq ft per 20 kg bag', 45], ['grout', 'Grout: sq ft per kg', 40],
  ['strip', 'LED strip roll length (ft, 5 m ≈ 16)', 16], ['wpRoll', 'Wallpaper usable sq ft per roll', 50],
];
export const mcDefCfg = (): Record<string, number> => Object.fromEntries(MC_CFG.map(([k, , v]) => [k, v]));
export const mcNum = (v: any) => Math.max(0, Number(v) || 0);
export const mcUnit = (l: any) => (l.qty === 1 ? String(l.unit).replace(/xes$/, 'x').replace(/(sheet|board|bag|roll|pair|set|box)s$/, '$1') : l.unit);
const mcNew = () => ({ id: uid('mc'), name: '', clientId: '', rooms: [] as any[], units: [] as any[], cfg: mcDefCfg(), tab: 'rooms' });
function cur(data: any) { if (!data.matCalc || !Array.isArray(data.matCalc.rooms)) data.matCalc = mcNew(); if (!data.matCalc.cfg) data.matCalc.cfg = mcDefCfg(); return data.matCalc; }
/** The current calculation for showing, without writing anything. */
export function mcView(state: any) { const d = { matCalc: state.matCalc ? JSON.parse(JSON.stringify(state.matCalc)) : null }; const mc = cur(d); if (!Array.isArray(mc.units)) mc.units = []; return mc; }
export const mcRates = (state: any): Record<string, number> => (state.matRates && typeof state.matRates === 'object' ? state.matRates : {});
export const mcChange = (fn: (mc: any, data: any) => void | false) => saveStudio(data => fn(cur(data), data));
function mcPacks(l: number, sizes: number[]) {
  const need = Math.ceil(l); let best: any = null;
  (function go(i: number, left: number, used: [number, number][]) {
    if (left <= 0) { const waste = -left, n = used.reduce((a, x) => a + x[0], 0); if (!best || waste < best.waste || (waste === best.waste && n < best.n)) best = { waste, n, used: used.slice() }; return; }
    if (i >= sizes.length) return;
    const sz = sizes[i], max = Math.ceil(left / sz);
    for (let k = max; k >= 0; k--) { if (k) used.push([k, sz]); go(i + 1, left - k * sz, used); if (k) used.pop(); }
  })(0, need, []);
  return best ? best.used.map(([k, sz]: [number, number]) => `${k}×${sz}`).join(' + ') : '';
}
export type McLine = { sec: string; key: string; name: string; qty: number; unit: string; note: string };
export function mcCompute(mc: any): McLine[] {
  const C: any = Object.assign(mcDefCfg(), mc.cfg || {});
  const L: McLine[] = []; const add = (sec: string, key: string, name: string, qty: number, unit: string, note?: string) => { if (qty > 0) L.push({ sec, key, name, qty, unit, note: note || '' }); };
  let c18 = 0, s18 = 0, b8 = 0, d12 = 0, outer = 0, liner = 0, edge = 0, hinges = 0, handles = 0, channels = 0, rods = 0, tracks = 0, lifts = 0;
  (mc.units || []).forEach((u: any) => {
    const T = MC_TYPES[u.type] || MC_TYPES.custom; const n = Math.max(1, Math.round(mcNum(u.qty) || 1));
    const W = mcNum(u.W), H = mcNum(u.H), D = mcNum(u.D), sh0 = mcNum(u.s), pt = mcNum(u.p), dr = Math.round(mcNum(u.dr));
    const shutters = T.kind === 'open' || T.kind === 'lift' ? 0 : (u.sh === '' || u.sh == null ? (T.kind === 'sliding' ? Math.max(2, Math.round(W / 3)) : Math.max(1, Math.round(W / C.shutterW))) : Math.round(mcNum(u.sh)));
    const carcass = 2 * H * D + 2 * W * D + sh0 * W * D + pt * H * D;
    const shutterArea = shutters ? W * H : 0;
    const back = u.back === false ? 0 : W * H;
    const exposed = Math.min(2, Math.round(mcNum(u.exp))) * H * D;
    c18 += carcass * n; s18 += (T.kind === 'lift' ? W * D : shutterArea) * n; b8 += back * n; d12 += dr * 4 * n;
    outer += (shutterArea + exposed + (T.kind === 'lift' ? W * D : 0)) * n;
    liner += Math.max(0, carcass * 2 + shutterArea + back - exposed) * n;
    const shW = shutters ? W / shutters : 0;
    edge += (shutters * 2 * (H + shW) + sh0 * W + 2 * H + 2 * W + pt * H + dr * 2 * (W / Math.max(1, pt + 1) + 0.8)) * n;
    if (T.kind === 'hinged' && shutters) hinges += shutters * (H <= 3 ? 2 : H <= 5 ? 3 : H <= 7 ? 4 : 5) * n;
    if (T.kind === 'sliding') tracks += n;
    if (T.kind === 'lift') lifts += n;
    handles += (shutters + dr) * n; channels += dr * n;
    if (T.rod) rods += Math.max(1, Math.round(W / 3)) * n;
  });
  const w = 1 + C.plyWaste / 100, sh = C.sheet || 32;
  const sheets = (a: number) => Math.ceil(a * w / sh);
  add('Plywood', 'ply18c', 'Plywood 18 mm (carcass) — BWP / MR', sheets(c18), 'sheets', `${Math.round(c18)} sq ft + ${C.plyWaste}% wastage`);
  add('Plywood', 'ply18s', 'Plywood 18 mm (shutters / bed top)', sheets(s18), 'sheets', `${Math.round(s18)} sq ft`);
  add('Plywood', 'ply12', 'Plywood 12 mm (drawer boxes)', sheets(d12), 'sheets', `${Math.round(d12)} sq ft`);
  add('Plywood', 'ply8', 'Plywood 8 mm (back panels)', sheets(b8), 'sheets', `${Math.round(b8)} sq ft`);
  add('Laminate', 'lam1', 'Laminate 1 mm (outer finish)', sheets(outer), 'sheets', `${Math.round(outer)} sq ft — shutters & exposed sides`);
  add('Laminate', 'liner', 'Liner laminate 0.8 mm (inside)', sheets(liner), 'sheets', `${Math.round(liner)} sq ft`);
  add('Laminate', 'edge', 'Edge band tape', Math.ceil(edge * 1.1), 'rft', 'shutter, shelf & carcass edges');
  const totSheets = sheets(c18) + sheets(s18) + sheets(d12) + sheets(b8);
  add('Hardware', 'hinge', 'Soft-close hinges', hinges, 'nos', '2–5 per shutter by height');
  add('Hardware', 'handle', 'Handles / profile handles', handles, 'nos', 'one per shutter & drawer');
  add('Hardware', 'channel', 'Telescopic drawer channels', channels, 'pairs');
  add('Hardware', 'rod', 'Wardrobe hanging rods + brackets', rods, 'nos');
  add('Hardware', 'track', 'Sliding wardrobe track & roller sets', tracks, 'sets');
  add('Hardware', 'lift', 'Bed lift mechanism (hydraulic)', lifts, 'sets');
  add('Hardware', 'glue', 'Adhesive (Fevicol SH / Heatx)', Math.ceil(totSheets * 0.5), 'kg', '≈ ½ kg per ply sheet');
  add('Hardware', 'screws', 'Screws, nails & small fittings', totSheets ? 1 : 0, 'lot');
  let wall = 0, ceilPaint = 0, gyp = 0, pop = 0, perim = 0, cove = 0, wp = 0, adh = 0, groutA = 0, skirt = 0, down = 0;
  const tiles: Record<string, number> = {};
  (mc.rooms || []).forEach((r: any) => {
    const Lr = mcNum(r.L), Wr = mcNum(r.W), Hr = mcNum(r.H) || 10, area = Lr * Wr, per = 2 * (Lr + Wr);
    if (area) {
      const walls = Math.max(0, per * Hr - mcNum(r.doors) * C.door - mcNum(r.windows) * C.window);
      if (r.paint) wall += walls;
      if (r.ceilPaint) ceilPaint += area;
      if (r.fc && r.fc !== 'none') {
        const b = Math.min(mcNum(r.band) || 2, Math.min(Lr, Wr) / 2);
        const fcA = r.fc === 'band' ? area - Math.max(0, Lr - 2 * b) * Math.max(0, Wr - 2 * b) : area;
        const inner = r.fc === 'band' ? 2 * (Math.max(0, Lr - 2 * b) + Math.max(0, Wr - 2 * b)) : 0;
        if (r.fcType === 'pop') pop += fcA; else gyp += fcA;
        perim += per + inner;
        if (r.cove) cove += r.fc === 'band' ? inner : per;
      }
      if (r.floor && r.floor !== 'none') {
        tiles[r.floor] = (tiles[r.floor] || 0) + area;
        if (r.floor !== 'wood') { adh += area; groutA += area; }
        if (r.skirting) skirt += Math.max(0, per - mcNum(r.doors) * 3);
      }
    } else {
      const sqEdge = (a: number) => 4 * Math.sqrt(a);
      if (r.paint && mcNum(r.paintSqft)) wall += mcNum(r.paintSqft);
      if (r.fc && r.fc !== 'none' && mcNum(r.fcSqft)) { const a = mcNum(r.fcSqft); if (r.fcType === 'pop') pop += a; else gyp += a; perim += sqEdge(a) * (r.fc === 'band' ? 2 : 1); if (r.cove) cove += sqEdge(a); }
      if (r.floor && r.floor !== 'none' && mcNum(r.floorSqft)) { const a = mcNum(r.floorSqft); tiles[r.floor] = (tiles[r.floor] || 0) + a; if (r.floor !== 'wood') { adh += a; groutA += a; } if (r.skirting) skirt += sqEdge(a); }
    }
    if (area && r.light && r.light !== 'none') down += Math.max(1, Math.round(area / (MC_LUX[r.light] || MC_LUX.living)[1]));
    wp += mcNum(r.wp);
  });
  const paintA = wall + ceilPaint;
  if (paintA) {
    const putty = Math.ceil(paintA / C.putty); add('Paint', 'putty', 'Wall putty (2 coats)', putty, 'kg', `${Math.round(paintA)} sq ft · bags: ${mcPacks(putty, [40, 20, 5])} kg`);
    const pr = Math.ceil(paintA / C.primer); add('Paint', 'primer', 'Primer (1 coat)', pr, 'L', `tins: ${mcPacks(pr, [20, 10, 4, 1])} L`);
    if (wall) { const em = Math.ceil(wall * C.coats / C.emulsion); add('Paint', 'emulsion', `Wall emulsion (${C.coats} coats)`, em, 'L', `${Math.round(wall)} sq ft walls · tins: ${mcPacks(em, [20, 10, 4, 1])} L`); }
    if (ceilPaint) { const ce = Math.ceil(ceilPaint * C.coats / C.emulsion); add('Paint', 'ceilEmul', `Ceiling white (${C.coats} coats)`, ce, 'L', `${Math.round(ceilPaint)} sq ft ceilings · tins: ${mcPacks(ce, [20, 10, 4, 1])} L`); }
  }
  const fcA = gyp + pop, fw = 1 + C.fcWaste / 100;
  if (fcA) {
    if (gyp) add('False ceiling', 'gyp', 'Gypsum board 12.5 mm (6×4 ft)', Math.ceil(gyp * fw / (C.board || 24)), 'boards', `${Math.round(gyp)} sq ft`);
    if (pop) { add('False ceiling', 'pop', 'POP (plaster of Paris) 25 kg', Math.ceil(pop * fw / C.popBag), 'bags', `${Math.round(pop)} sq ft`); add('False ceiling', 'mesh', 'Chicken mesh', Math.ceil(pop * 1.1), 'sq ft'); }
    add('False ceiling', 'perim', 'GI perimeter channel (12 ft)', Math.ceil(perim * 1.05 / 12), 'nos', `${Math.round(perim)} rft of edges`);
    add('False ceiling', 'ceilsec', 'GI ceiling section (12 ft, @ 1.5 ft)', Math.ceil(fcA / 1.5 / 12 * 1.1), 'nos');
    add('False ceiling', 'inter', 'GI intermediate channel (12 ft, @ 4 ft)', Math.ceil(fcA / 4 / 12 * 1.1), 'nos');
    add('False ceiling', 'clip', 'Connecting clips', Math.ceil(fcA / 6), 'nos');
    add('False ceiling', 'cleat', 'Soffit cleats + anchor fasteners', Math.ceil(fcA / 16), 'sets');
    if (gyp) { const bd = Math.ceil(gyp * fw / (C.board || 24)); add('False ceiling', 'fcscrew', 'Drywall screws 25 mm', bd * 30, 'nos'); add('False ceiling', 'tape', 'Jointing tape', bd * 10, 'rft'); add('False ceiling', 'compound', 'Jointing compound', Math.ceil(gyp * 0.035), 'kg'); }
  }
  Object.entries(tiles).forEach(([k, a]) => { const [nm, perBox] = MC_TILES[k] || MC_TILES['600x600']; add('Flooring & tiles', 'tile_' + k, nm, Math.ceil(a * (1 + C.tileWaste / 100) / perBox), 'boxes', `${Math.round(a)} sq ft + ${C.tileWaste}% · ${perBox} sq ft/box`); });
  if (adh) add('Flooring & tiles', 'adhesive', 'Tile adhesive (20 kg)', Math.ceil(adh / C.adhesive), 'bags');
  if (groutA) add('Flooring & tiles', 'grout', 'Tile grout / epoxy', Math.ceil(groutA / C.grout), 'kg');
  if (skirt) add('Flooring & tiles', 'skirting', 'Skirting (4 in)', Math.ceil(skirt * 1.05), 'rft');
  if (down) add('Lights', 'downlight', 'LED downlights / COB (12 W)', down, 'nos', 'one per 20–30 sq ft by room');
  if (cove) { const rolls = Math.ceil(cove / (C.strip || 16)); add('Lights', 'strip', 'LED cove strip (5 m roll)', rolls, 'rolls', `${Math.round(cove)} rft cove`); add('Lights', 'profile', 'Aluminium profile for strip', Math.ceil(cove), 'rft'); add('Lights', 'driver', 'LED driver / SMPS', Math.ceil(rolls / 2), 'nos'); }
  if (wp) add('Wallpaper', 'wallpaper', 'Wallpaper roll (≈ 57 sq ft)', Math.ceil(wp * 1.1 / (C.wpRoll || 50)), 'rolls', `${Math.round(wp)} sq ft`);
  return L;
}
export const wallArea = (r: any, C: any) => Math.round(Math.max(0, 2 * (mcNum(r.L) + mcNum(r.W)) * (mcNum(r.H) || 10) - mcNum(r.doors) * C.door - mcNum(r.windows) * C.window));
export function addRoom(name: string) {
  const id = uid('mr');
  mcChange(mc => { mc.rooms.push({ id, name, L: '', W: '', H: '', doors: 1, windows: name === 'Passage' ? 0 : 1, paint: true, ceilPaint: true, fc: 'none', fcType: 'gypsum', floor: 'none', light: /kitchen/i.test(name) ? 'kitchen' : /bath/i.test(name) ? 'bath' : /bed/i.test(name) ? 'bedroom' : /passage/i.test(name) ? 'passage' : 'living' }); });
  return id;
}
export function addUnit(type: string) { const T = MC_TYPES[type]; mcChange(mc => { if (!Array.isArray(mc.units)) mc.units = []; mc.units.push({ id: uid('mu'), type, name: '', qty: 1, W: T.W, H: T.H, D: T.D, s: T.s, p: T.p, sh: '', dr: T.dr, exp: 0, back: true }); mc.tab = 'furniture'; }); }
export const setRoom = (id: string, k: string, v: any) => mcChange(mc => { const r = mc.rooms.find((x: any) => x.id === id); if (!r) return false; r[k] = v; if (k === 'fc' && v === 'band' && !r.band) r.band = 2; });
export const setUnit = (id: string, k: string, v: any) => mcChange(mc => { const u = (mc.units || []).find((x: any) => x.id === id); if (!u) return false; u[k] = v; if (k === 'type') { const T = MC_TYPES[v]; Object.assign(u, { W: T.W, H: T.H, D: T.D, s: T.s, p: T.p, dr: T.dr, sh: '' }); } });
export const delRoom = (id: string) => mcChange(mc => { mc.rooms = mc.rooms.filter((x: any) => x.id !== id); });
export const delUnit = (id: string) => mcChange(mc => { mc.units = (mc.units || []).filter((x: any) => x.id !== id); });
export const toggleAll = (k: string) => mcChange(mc => { const on = !mc.rooms.every((r: any) => r[k]); mc.rooms.forEach((r: any) => { r[k] = on; }); });
export const setCfg = (k: string, v: string) => mcChange(mc => { mc.cfg[k] = Number(v) || 0; });
export const resetCfg = () => mcChange(mc => { mc.cfg = mcDefCfg(); }) && toast('Standard values restored');
export const setRate = (k: string, v: string) => saveStudio(data => { if (!data.matRates || typeof data.matRates !== 'object') data.matRates = {}; data.matRates[k] = Number(v) || 0; });
export const newCalc = () => saveStudio(data => { data.matCalc = mcNew(); });
export function openCalc(state: any, id: string) { const x = (state.matCalcs || []).find((y: any) => y.id === id); if (!x) return; saveStudio(data => { data.matCalc = JSON.parse(JSON.stringify(x)); }); toast(`Opened “${x.name || 'Untitled'}”`); }
export function saveCalc(state: any, me: any) {
  let name = '';
  saveStudio(data => {
    const mc = cur(data);
    if (!mc.name) mc.name = mc.clientId ? `${((state.clients || []).find((c: any) => c.id === mc.clientId) || {}).name || 'Client'} — material` : `Material calculation ${fmtDay(getDateOffset(0))}`;
    if (!Array.isArray(data.matCalcs)) data.matCalcs = [];
    const copy = JSON.parse(JSON.stringify(mc)); delete copy._mt; copy.savedAt = new Date().toISOString(); copy.by = me.email || '';
    const i = data.matCalcs.findIndex((x: any) => x.id === mc.id); if (i >= 0) data.matCalcs[i] = copy; else data.matCalcs.push(copy);
    name = mc.name;
  });
  toast(`Saved “${name}”`);
}
export function mcWaText(state: any, mc: any) {
  const lines = mcCompute(mc); const groups = [...new Set(lines.map(l => l.sec))];
  const c = (state.clients || []).find((x: any) => x.id === mc.clientId);
  return `${mc.name || 'Material list'}${mc.clientId ? ' — ' + ((c || {}).name || '') : ''}\n` + groups.map(g => `\n*${g}*\n` + lines.filter(l => l.sec === g).map(l => `• ${l.name}: ${l.qty} ${mcUnit(l)}`).join('\n')).join('\n') + `\n\n– ${(state.studioProfile || {}).name || ''}`;
}
/** The material list as a printable document (studio app: data-mc-pdf). */
export function mcSpec(state: any, mc: any, canSeeMoney: boolean): Spec {
  const lines = mcCompute(mc); const R = mcRates(state); const money = canSeeMoney && lines.some(l => R[l.key]);
  const groups = [...new Set(lines.map(l => l.sec))]; const rows: any[] = [];
  groups.forEach(g => { rows.push({ group: g }); lines.filter(l => l.sec === g).forEach(l => { const c2: any[] = [{ main: l.name, sub: l.note }, `${l.qty.toLocaleString('en-IN')} ${mcUnit(l)}`]; if (money) c2.push(R[l.key] ? formatINR(R[l.key]) : '—', R[l.key] ? formatINR(R[l.key] * l.qty) : '—'); rows.push({ cells: c2 }); }); });
  const cols: SpecCol[] = money ? [{ label: 'Material', w: 104 }, { label: 'Qty', w: 30, align: 'right' }, { label: 'Rate', w: 24, align: 'right' }, { label: 'Amount', w: 28, align: 'right' }] : [{ label: 'Material', w: 146 }, { label: 'Qty', w: 40, align: 'right' }];
  const blocks: SpecBlock[] = [];
  if (mc.rooms.length) blocks.push({ type: 'text', text: 'Rooms: ' + mc.rooms.map((r: any) => `${r.name || 'Room'} ${mcNum(r.L)}×${mcNum(r.W)} ft`).join(' · ') });
  if (mc.units.length) blocks.push({ type: 'text', text: 'Furniture: ' + mc.units.map((u: any) => `${(MC_TYPES[u.type] || MC_TYPES.custom).label}${u.name ? ' (' + u.name + ')' : ''} ${mcNum(u.W)}×${mcNum(u.H)}×${mcNum(u.D)} ft${mcNum(u.qty) > 1 ? ' ×' + mcNum(u.qty) : ''}`).join(' · ') });
  blocks.push({ type: 'table', cols, rows });
  if (money) blocks.push({ type: 'totals', rows: [['Estimated material cost', formatINR(lines.reduce((a, l) => a + mcNum(R[l.key]) * l.qty, 0)), { bold: true, fill: '#F8E9DF', color: '#A44A22' }]] });
  blocks.push({ type: 'text', text: 'Quantities are estimates from standard thumb-rules including wastage; confirm with site measurement before ordering.' });
  const c = (state.clients || []).find((x: any) => x.id === mc.clientId) || {};
  return { title: 'MATERIAL ESTIMATE', docTitle: `Material estimate — ${mc.name || c.name || ''}`, filename: `Material_${String(mc.name || c.name || 'estimate').replace(/[^\w]+/g, '_')}`,
    info: { leftLabel: c.name ? 'Project' : 'Calculation', leftName: c.name || mc.name || 'Material estimate', leftSub: c.address || '', rightLabel: 'Details', rightLines: [mc.name || '', `Date: ${fmtDay(getDateOffset(0))}`].filter(Boolean) }, blocks, signatures: ['', ''] };
}
