// @ts-nocheck
/* eslint-disable */
// Material calculator: take rooms, furniture and sizes from an estimate — word-for-word copy of the studio app
// (index.html: MC_MATCH, mcKindOf, mcFromEstimate and the data-mcest-go merge). Generated from index.html.
import { uid } from './save';
import { MC_TYPES, mcChange, mcNum } from './matcalc';
import { toast } from './save';

const MC_MATCH = [
  [/\bloft\b/i, 'loft'], [/sliding/i, 'sliding', /wardrobe|closet|almirah/i], [/wardrobe|almirah|closet/i, 'wardrobe'],
  [/(wall|upper|overhead|tall)\s*(unit|cabinet)|kitchen.*(wall|upper|overhead)/i, 'kwall'], [/modular kitchen|kitchen|base unit|base cabinet/i, 'kbase'],
  [/\btv\b|entertainment/i, 'tv'], [/\bbed\b|cot/i, 'bed'], [/shoe/i, 'shoe'], [/vanity/i, 'vanity'],
  [/crockery|bar unit|sideboard|buffet|pooja|mandir|console/i, 'crockery'], [/book|study|shelf|library|display|office table|work ?station/i, 'book'],
  [/cabinet|storage|unit|panel/i, 'custom']
];
export function mcKindOf(it) {
  const t = `${it.desc || ''} ${it.specs || ''}`;
  const d = it.desc || '';
  // furniture names first (e.g. "Floor-to-ceiling sliding wardrobe" is a wardrobe, not a ceiling)
  for (const [re, type, also] of MC_MATCH.slice(0, -1)) if (re.test(d) && (!also || also.test(d))) return { sec: 'unit', type };
  if (/false ceiling|gypsum|\bpop\b|plaster of paris/i.test(d)) return { sec: 'fc', pop: /\bpop\b|plaster of paris/i.test(t) };
  if (/wallpaper/i.test(d)) return { sec: 'wp' };
  if (/paint|putty|emulsion|texture|polish(?!ed)|primer/i.test(d)) return { sec: 'paint' };
  if (/ceiling/i.test(d) && !/tile|floor/i.test(d)) return { sec: 'fc', pop: /\bpop\b/i.test(t) };
  if (/tile|tiling|flooring|vitrified|marble|granite|wooden floor|laminate floor|skirting/i.test(d)) return { sec: 'floor', wood: /wooden|laminate floor/i.test(t), size: /800\s*[x×]\s*1600/i.test(t) ? '800x1600' : /600\s*[x×]\s*1200|2\s*[x×]\s*4/i.test(t) ? '600x1200' : /300\s*[x×]\s*600/i.test(t) ? '300x600' : /300\s*[x×]\s*300|1\s*[x×]\s*1/i.test(t) ? '300x300' : '600x600' };
  if (/electric|wiring|light|fan|switch|plumb|civil|demolition|breaking|cleaning|transport|labour/i.test(d) && !/cabinet|unit|wardrobe/i.test(d)) return null;
  for (const [re, type, also] of MC_MATCH) if (re.test(d) && (!also || also.test(d))) return { sec: 'unit', type };
  return null;
}
// what would come from this estimate
export function mcFromEstimate(ver) {
  const rooms = []; const units = []; const skipped = [];
  (ver.rooms || []).forEach(rm => {
    const room = { id: uid('mr'), name: rm.name || 'Room', L: '', W: '', H: '', doors: 1, windows: 1, paint: false, ceilPaint: false, fc: 'none', fcType: 'gypsum', floor: 'none', light: /kitchen/i.test(rm.name) ? 'kitchen' : /bath|toilet|wash/i.test(rm.name) ? 'bath' : /bed/i.test(rm.name) ? 'bedroom' : /passage|foyer|lobby/i.test(rm.name) ? 'passage' : /study|office/i.test(rm.name) ? 'study' : 'living' };
    let used = false;
    (rm.items || []).forEach(it => {
      const k = mcKindOf(it); const qty = Number(it.qty) || 0; const unit = String(it.unit || '');
      if (!k) { skipped.push(`${rm.name}: ${it.desc}`); return; }
      used = true;
      if (k.sec === 'fc') { room.fc = 'full'; room.fcType = k.pop ? 'pop' : 'gypsum'; if (/sq ?ft/i.test(unit)) room.fcSqft = (mcNum(room.fcSqft) + qty); if (/cove|profile|led/i.test(`${it.desc} ${it.specs}`)) room.cove = true; return; }
      if (k.sec === 'paint') { room.paint = true; room.ceilPaint = true; if (/sq ?ft/i.test(unit)) room.paintSqft = (mcNum(room.paintSqft) + qty); return; }
      if (k.sec === 'floor') { room.floor = k.wood ? 'wood' : k.size; if (/sq ?ft/i.test(unit)) room.floorSqft = (mcNum(room.floorSqft) + qty); if (/skirting/i.test(`${it.desc} ${it.specs}`)) room.skirting = true; return; }
      if (k.sec === 'wp') { room.wp = mcNum(room.wp) + (/sq ?ft/i.test(unit) ? qty : 0); return; }
      const T = MC_TYPES[k.type]; let W = Number(it.len) || 0, H = Number(it.ht) || 0, n = 1;
      if (/sq ?ft/i.test(unit)) { if (!W || !H) { H = T.H; W = qty ? Math.round(qty / H * 10) / 10 : T.W; } }
      else if (/rft|running/i.test(unit)) { W = qty || T.W; H = H || T.H; }
      else { n = Math.max(1, Math.round(qty) || 1); W = W || T.W; H = H || T.H; }
      let D2 = T.D;
      const m2 = `${it.desc || ''} ${it.specs || ''}`.match(/(\d+(?:\.\d+)?)\s*(?:ft|')?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|')/i);
      if (m2 && !(Number(it.len) && Number(it.ht))) { const a = Number(m2[1]), b2 = Number(m2[2]); if (k.type === 'bed') { W = a; D2 = b2; } else { W = a; H = b2; } }
      units.push({ id: uid('mu'), type: k.type, name: `${rm.name} — ${it.desc}`.slice(0, 80), qty: n, W, H, D: D2, s: T.s, p: T.p, sh: '', dr: T.dr, exp: 0, back: true, src: it.id });
    });
    if (used || units.some(u => u.name.startsWith(rm.name + ' — '))) rooms.push(room);
  });
  return { rooms, units, skipped };
}

/** "Use this estimate" / "Replace with this" (mode 'replace') or "Add to this calculation" (mode 'add'). */
export function mcMerge(mc, result, mode) {
  const R = JSON.parse(JSON.stringify(result));
  if (mode === 'replace') { mc.rooms = R.rooms; mc.units = R.units; }
  else { R.rooms.forEach(r => { const ex = mc.rooms.find(x => String(x.name).toLowerCase() === String(r.name).toLowerCase()); if (ex) { ['fc', 'fcType', 'cove', 'paint', 'ceilPaint', 'floor', 'skirting'].forEach(k => { if (r[k] && r[k] !== 'none' && (!ex[k] || ex[k] === 'none')) ex[k] = r[k]; }); ['fcSqft', 'floorSqft', 'paintSqft', 'wp'].forEach(k => { if (r[k]) ex[k] = r[k]; }); } else mc.rooms.push(r); }); mc.units = mc.units.concat(R.units); }
}

/** Estimates with at least one item (studio app: renderMcEst's list). */
export const mcEstClients = (state) => (state.clients || []).filter(c => state.boqs && state.boqs[c.id] && ['A', 'B', 'C'].some(k => ((state.boqs[c.id].versions || {})[k] || {}).rooms && state.boqs[c.id].versions[k].rooms.some(r => (r.items || []).length)));
/** data-mcest-go: put the estimate's rooms and furniture into the open calculation. */
export function mcImport(state, clientId, ver, result, mode) {
  mcChange(mc => {
    if (!Array.isArray(mc.units)) mc.units = [];
    mcMerge(mc, result, mode);
    mc.clientId = mc.clientId || clientId;
    const c = (state.clients || []).find(x => x.id === clientId);
    if (!mc.name && c) mc.name = `${c.name} — material (Option ${ver})`;
    mc.tab = result.units.length ? 'furniture' : 'rooms';
  });
  toast(`Added ${result.units.length} furniture unit${result.units.length === 1 ? '' : 's'} and ${result.rooms.length} room${result.rooms.length === 1 ? '' : 's'} — check the sizes`);
}
