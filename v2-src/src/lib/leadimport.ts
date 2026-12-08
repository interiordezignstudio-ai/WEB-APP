// New leads that come in by themselves: Meta lead-form sheets and linked Google Sheets of purchased leads.
// The same steps as the studio app (index.html: importMetaLeads, importLeadFeed, buildImportLeads and the
// helpers next to them), reading the same Google Sheet and saving to the same fields — state.metaImportedIds,
// leadFeeds[].keys — so whichever app (or device) checks first, a lead is added once.
// Lead ids are made from the sheet row, the same way in both apps, so two apps checking at once can't add it twice.
// The sheet is read first; the result is then applied to the freshest saved copy inside saveStudio.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { engine } from './studio';
import { saveStudio, uid } from './save';
import { getDateOffset, joinPlace, normPossession, normProperty } from './leads';
import { cloudEnabled, googleToken, gApi } from './cloud';

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const META_SHEET_TAB = 'Leads';
export const POLL_MS = 120000; // every 2 minutes, like the studio app

const META_FIELD_ALIASES: Record<string, string[]> = {
  id: ['lead_id', 'id', 'leadgen_id', 'meta_lead_id', 'facebook_lead_id'],
  created: ['created_time', 'created_at', 'date', 'time', 'submitted_at'],
  name: ['full_name', 'name', 'client_name', 'your_name', 'customer_name', 'lead_name', 'contact_name', 'customer', 'client', 'prospect_name'],
  first: ['first_name'],
  last: ['last_name'],
  phone: ['phone_number', 'phone', 'mobile', 'mobile_number', 'whatsapp_number', 'contact_number', 'mobile_no', 'contact_no', 'phone_no', 'mob', 'mob_no', 'cell', 'contact', 'whatsapp'],
  email: ['email', 'email_address', 'email_id', 'mail', 'e_mail'],
  city: ['city', 'city_name', 'town', 'your_city'],
  area: ['area', 'locality', 'location', 'area_location', 'your_area', 'area_name', 'locality_name', 'address', 'site_location', 'project_location', 'society', 'project', 'project_name'],
  propertyType: ['property_type', 'type_of_property', 'home_type', 'flat_type', 'unit_type', 'apartment_type', 'type'],
  property: ['property_size', 'property', 'bhk', 'configuration', 'flat_size', 'home_size', 'apartment_size', 'size', 'carpet_area', 'requirement'],
  startPlan: ['when_are_you_planning_to_start_interior_work', 'when_do_you_plan_to_start', 'planning_to_start', 'when_to_start', 'start_date', 'interior_start', 'start_time', 'timeline'],
  possession: ['possession_status', 'possession', 'possession_date', 'possession_timeline', 'possession_time', 'possesion_status', 'possesion', 'property_status', 'ready_to_move', 'handover_date', 'handover'],
  budget: ['budget', 'your_budget', 'approx_budget', 'interior_budget', 'budget_range', 'budget_in_lakhs', 'budget_lakhs'],
  form: ['form_name', 'form'],
  campaign: ['campaign_name', 'campaign'],
  ad: ['ad_name', 'ad'],
  notes: ['notes', 'message', 'requirements', 'comments', 'remarks', 'remark', 'comment', 'details'],
  platform: ['platform', 'source_platform'],
};
const META_IGNORE_COLUMNS = ['ad_id', 'adset_id', 'adset_name', 'campaign_id', 'form_id', 'is_organic', 'lead_status', 'inbox_url', 'retailer_item_id', 'is_qualified', 'is_quality', 'is_converted'];
const META_BUDGET_COLS = [15, 16, 17]; // P, Q, R
const BUDGET_HEADER_RE = /budget|spend|investment|invest_|cost|price|how_much/;

const hashStr = (s: string): string => engine().hashStr(s);
export const metaSheetRange = (tab: any) => encodeURIComponent(`'${String(tab || META_SHEET_TAB).replace(/'/g, "''")}'!A1:ZZ10000`);
const normHeader = (h: any) => String(h || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const tidyAnswer = (v: any) => String(v || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().replace(/^./, c => c.toUpperCase());

export function resolveMetaColumns(headerRow: any[], mapping: any) {
  const headers = headerRow.map(normHeader);
  const idx: Record<string, number> = {};
  const hasMap = (k: string) => mapping && Object.prototype.hasOwnProperty.call(mapping, k);
  const taken = new Set<number>();
  Object.keys(META_FIELD_ALIASES).forEach(k => {
    if (!hasMap(k)) return;
    idx[k] = mapping[k] ? headers.indexOf(normHeader(mapping[k])) : -1;
    if (idx[k] >= 0) taken.add(idx[k]);
  });
  Object.keys(META_FIELD_ALIASES).forEach(k => {
    if (hasMap(k)) return;
    idx[k] = -1;
    for (const alias of META_FIELD_ALIASES[k]) { const i = headers.indexOf(alias); if (i >= 0 && !taken.has(i)) { idx[k] = i; taken.add(i); break; } }
  });
  // Meta custom questions, e.g. "what_is_your_budget?", "what_is_the_possession_status_of_your_flat?"
  const used = new Set(Object.values(idx).filter(i => i >= 0));
  ([['possession', ['possession', 'possesion', 'handover', 'ready_to_move']], ['budget', ['budget']], ['phone', ['phone', 'mobile']], ['email', ['email']],
    ['startPlan', ['start', 'planning', 'plan_to', 'timeline', 'when_']], ['propertyType', ['property_type', 'type_of', 'home_type', 'flat_type', 'apartment_type', 'kind_of']],
    ['property', ['bhk', 'property_size', 'size', 'configuration', 'carpet', 'property']], ['city', ['city', 'town']], ['area', ['area', 'locality', 'location', 'address', 'society']]] as [string, string[]][]).forEach(([k, hints]) => {
    if (idx[k] !== -1 || (mapping && Object.prototype.hasOwnProperty.call(mapping, k))) return;
    for (const hint of hints) { const i = headers.findIndex((h, j) => !used.has(j) && h.includes(hint) && (k === 'budget' || !BUDGET_HEADER_RE.test(h))); if (i >= 0) { idx[k] = i; used.add(i); break; } }
  });
  return { headers, idx };
}

function budgetColumns(headers: string[], idx: Record<string, number>, useMetaCols: boolean) {
  const taken = new Set(Object.entries(idx).filter(([k, i]) => k !== 'budget' && i >= 0 && !BUDGET_HEADER_RE.test(headers[i] || '')).map(([, i]) => i));
  const cols: number[] = [];
  if (idx.budget >= 0) cols.push(idx.budget);
  headers.forEach((h, i) => { if (BUDGET_HEADER_RE.test(h) && !taken.has(i) && !cols.includes(i)) cols.push(i); });
  if (useMetaCols) META_BUDGET_COLS.forEach(i => { if (i < headers.length && !taken.has(i) && !cols.includes(i)) cols.push(i); });
  return cols;
}

function parseBudget(v: any) {
  const s = String(v || '').toLowerCase().replace(/,/g, '').trim();
  if (!s) return 0;
  const nums = (s.match(/\d+(\.\d+)?/g) || []).map(Number);
  if (!nums.length) return 0;
  const n = Math.max(...nums);
  if (/cr|crore/.test(s)) return Math.round(n * 10000000);
  if (/l|lac|lakh/.test(s)) return Math.round(n * 100000);
  if (/k\b|thousand/.test(s)) return Math.round(n * 1000);
  return n < 1000 ? Math.round(n * 100000) : Math.round(n); // "15" on an interiors form usually means 15 lakh
}
function budgetFromRow(r: any[], cols: number[]) {
  for (const i of cols) {
    const raw = String((r && r[i]) || '').trim().replace(/^p:\s*/i, '');
    if (!raw) continue;
    if (/^\+?(91)?[6-9]\d{9}$/.test(raw.replace(/[\s-]/g, '')) && !/[a-z₹]/i.test(raw)) continue; // a mobile number, not a budget
    const n = parseBudget(raw.replace(/_/g, ' '));
    if (n > 0 && n < 1000000000) return n;
  }
  return 0;
}

// lead fields filled from a sheet row / notes; returns how many fields were added
function fillLeadDetails(l: any, get: (k: string) => string) {
  let n = 0;
  const put = (k: string, v: any) => { if (v && !l[k]) { l[k] = v; n++; } };
  put('email', get('email'));
  put('city', tidyAnswer(get('city')));
  put('area', tidyAnswer(get('area')));
  put('propertyType', tidyAnswer(get('propertyType')));
  put('startPlan', tidyAnswer(get('startPlan')));
  put('property', normProperty(get('property')));
  put('possession', normPossession(get('possession')));
  if (n && (l.city || l.area) && (!l.location || l.location === l.city || l.location === l.area)) l.location = joinPlace(l.area, l.city);
  return n;
}
function backfillDetailsFromNotes(state: any) {
  let n = 0;
  (state.leads || []).forEach((l: any) => {
    if (!l.notes) return;
    const pairs = String(l.notes).split(/\n/).map(line => line.match(/^([^:·]{2,90}):\s*(.+)$/)).filter(Boolean) as RegExpMatchArray[];
    if (!pairs.length) return;
    const { idx } = resolveMetaColumns(pairs.map(m => m[1]), null);
    const get = (k: string) => (idx[k] >= 0 ? pairs[idx[k]][2].trim() : '');
    if (fillLeadDetails(l, get)) n++;
  });
  return n;
}
function backfillBudgetFromNotes(state: any) {
  let n = 0;
  (state.leads || []).forEach((l: any) => {
    if (Number(l.budget) || !l.notes) return;
    for (const line of String(l.notes).split(/\n/)) {
      const m = line.match(/^([^:]{2,80}):\s*(.+)$/);
      if (!m || !BUDGET_HEADER_RE.test(normHeader(m[1]))) continue;
      const v = budgetFromRow([m[2]], [0]);
      if (v) { l.budget = v; n++; break; }
    }
  });
  return n;
}

function cleanCell(v: any) {
  if (v instanceof Date && !isNaN(+v)) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
  let s2 = String(v === undefined || v === null ? '' : v).trim();
  if (/^\d(\.\d+)?e\+\d+$/i.test(s2)) s2 = Number(s2).toFixed(0); // Excel shows long phone numbers as 9.88E+09
  return s2;
}
// Purchased lists often have a title or blank rows above the real column headings
function findHeaderRow(rows: string[][]) {
  const known = new Set(Object.values(META_FIELD_ALIASES).flat());
  let best = 0, bestScore = -1;
  rows.slice(0, 15).forEach((r, i) => {
    const cells = r.map(normHeader).filter(Boolean);
    if (cells.length < 2) return;
    const score = cells.filter(c => known.has(c) || /name|phone|mobile|contact|city|budget|email/.test(c)).length;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

function defaultLeadOwner(state: any, me: any) {
  const staff: any[] = state.staff || [];
  const sales = staff.find(s => s.role === 'Sales / BD Manager');
  return (sales || staff[0] || {}).email || state.activeStaffEmail || (me && me.email);
}

function buildImportLeads(state: any, me: any, job: any) {
  const { idx, headers } = resolveMetaColumns(job.header, job.mapping);
  const known = new Set(Object.values(idx).filter(i => i >= 0));
  const bCols = budgetColumns(headers, idx, false);
  bCols.forEach(i => known.add(i));
  const phones = new Set((state.leads || []).map((l: any) => String(l.phone || '').replace(/\D/g, '').slice(-10)).filter(Boolean));
  const normName = (n: any) => String(n || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const names = new Set((state.leads || []).map((l: any) => normName(l.name)).filter(Boolean));
  const out = { leads: [] as any[], dupes: 0, empty: 0 };
  job.rows.forEach((r: any[]) => {
    const get = (k: string) => (idx[k] >= 0 ? cleanCell(r[idx[k]]).replace(/^p:\s*/i, '') : '');
    const phoneRaw = get('phone');
    const phone10 = phoneRaw.replace(/\D/g, '').slice(-10);
    const name = get('name') || [get('first'), get('last')].filter(Boolean).join(' ');
    if (!name && phone10.length < 8) { out.empty += 1; return; }
    if (phone10 && phones.has(phone10)) { out.dupes += 1; return; }
    if (!phone10 && name && names.has(normName(name))) { out.dupes += 1; return; } // no phone: match by name
    if (phone10) phones.add(phone10);
    if (name) names.add(normName(name));
    const extras = headers.map((h, i) => (!known.has(i) && r[i] && !META_IGNORE_COLUMNS.includes(h) ? `${job.header[i]}: ${cleanCell(r[i])}` : '')).filter(Boolean);
    out.leads.push({
      id: uid('l'),
      createdAt: new Date().toISOString(),
      name: name || `Lead ${phoneRaw}`,
      phone: phoneRaw,
      email: get('email'),
      city: tidyAnswer(get('city')),
      area: tidyAnswer(get('area')),
      location: joinPlace(tidyAnswer(get('area')), tidyAnswer(get('city'))),
      propertyType: tidyAnswer(get('propertyType')),
      startPlan: tidyAnswer(get('startPlan')),
      property: normProperty(get('property')),
      budget: budgetFromRow(r.map(cleanCell), bCols),
      possession: normPossession(get('possession')),
      source: job.source || 'Purchased leads',
      stage: 'New Enquiry',
      ownerEmail: job.owner || defaultLeadOwner(state, me),
      followup: job.followup || getDateOffset(0),
      importBatch: (job.batch || '').trim() || job.fileName,
      ...(job.isGoogleSheet ? { sheetTitle: job.fileName, sheetTab: job.sheet || '' } : {}),
      importedAt: new Date().toISOString(),
      notes: [get('notes'), ...extras, `Imported from ${job.fileName}`].filter(Boolean).join('\n'),
    });
  });
  return out;
}

// ---------- Meta lead forms (a Google Sheet that Meta fills) ----------
export type MetaResult = { added: any[]; budgetFilled: number; detailsFilled: number; changed: boolean };
/** Apply the Meta sheet's rows to the saved data, exactly as the studio app's importMetaLeads. */
export function applyMetaRows(state: any, me: any, rows: any[][], opts: { all?: boolean; markOnly?: boolean } = {}): MetaResult {
  const { headers, idx } = resolveMetaColumns(rows[0], state.metaMapping);
  const known = new Set(Object.values(idx).filter(i => i >= 0));
  headers.forEach((h, i) => { if (META_IGNORE_COLUMNS.includes(h)) known.add(i); });
  const bCols = budgetColumns(headers, idx, true);
  bCols.forEach(i => known.add(i));
  let budgetFilled = backfillBudgetFromNotes(state);
  let detailsFilled = backfillDetailsFromNotes(state);
  if (!Array.isArray(state.metaImportedIds)) state.metaImportedIds = [];
  if (!Array.isArray(state.leads)) state.leads = [];
  const imported = new Set<string>(state.metaImportedIds);
  const phones = new Set(state.leads.map((l: any) => String(l.phone || '').replace(/\D/g, '').slice(-10)).filter(Boolean));
  const added: any[] = [];
  rows.slice(1).forEach(r => {
    const get = (k: string) => (idx[k] >= 0 ? String(r[idx[k]] || '').trim().replace(/^p:\s*/i, '') : '');
    const phoneRaw = get('phone');
    const phone10 = phoneRaw.replace(/\D/g, '').slice(-10);
    const name = get('name') || [get('first'), get('last')].filter(Boolean).join(' ');
    if (!name && !phone10) return;
    const key = get('id') || `row:${phone10}:${get('created')}`;
    const rowBudget = budgetFromRow(r, bCols);
    const mid = 'meta_' + hashStr(key).replace(/[^a-z0-9]/gi, '');
    if (opts.all && imported.has(key) && !state.leads.some((l: any) => l.id === mid || (get('id') && l.metaLeadId === get('id')))) imported.delete(key);
    if (imported.has(key)) {
      // already imported: fill in a budget that was missed before
      if (rowBudget) {
        const ex = state.leads.find((l: any) => l.id === mid || (get('id') && l.metaLeadId === get('id')) || (phone10 && l.source === 'Meta Ads' && String(l.phone || '').replace(/\D/g, '').slice(-10) === phone10));
        if (ex && !Number(ex.budget)) { ex.budget = rowBudget; budgetFilled++; }
      }
      const ex2 = state.leads.find((l: any) => l.id === mid || (get('id') && l.metaLeadId === get('id')));
      if (ex2) {
        if (fillLeadDetails(ex2, get)) detailsFilled++;
        if (!ex2.metaLeadId && get('id')) ex2.metaLeadId = get('id');
      }
      return;
    }
    imported.add(key);
    if (opts.markOnly) return;
    if (phone10 && phones.has(phone10)) return; // already in Leads
    phones.add(phone10);
    const extras = headers.map((_h, i) => (!known.has(i) && r[i] ? `${rows[0][i]}: ${r[i]}` : '')).filter(Boolean);
    const plat = get('platform').toLowerCase();
    const src = [plat && `Via ${plat === 'ig' ? 'Instagram' : plat === 'fb' ? 'Facebook' : plat}`, get('form') && `Form: ${get('form')}`, get('campaign') && `Campaign: ${get('campaign')}`, get('ad') && `Ad: ${get('ad')}`].filter(Boolean).join(' · ');
    added.push({
      id: mid,
      name: name || `Meta lead ${phoneRaw}`,
      phone: phoneRaw,
      email: get('email'),
      city: tidyAnswer(get('city')),
      area: tidyAnswer(get('area')),
      location: joinPlace(tidyAnswer(get('area')), tidyAnswer(get('city'))),
      propertyType: tidyAnswer(get('propertyType')),
      startPlan: tidyAnswer(get('startPlan')),
      property: normProperty(get('property')),
      budget: rowBudget,
      possession: normPossession(get('possession')),
      source: 'Meta Ads',
      stage: 'New Enquiry',
      ownerEmail: defaultLeadOwner(state, me),
      followup: getDateOffset(0),
      notes: [get('notes'), rowBudget ? '' : bCols.map(i => String(r[i] || '').trim()).filter(Boolean).map(v => `Budget: ${v.replace(/_/g, ' ')}`)[0], ...extras, src].filter(Boolean).join('\n'),
      metaLeadId: get('id') || '',
      platform: plat === 'ig' || plat === 'instagram' ? 'Instagram' : plat === 'fb' || plat === 'facebook' ? 'Facebook' : (plat ? plat.charAt(0).toUpperCase() + plat.slice(1) : ''),
      createdAt: get('created') || new Date().toISOString(),
    });
  });
  const before = state.metaImportedIds.length;
  state.metaImportedIds = Array.from(imported).slice(-20000);
  if (added.length) state.leads = added.concat(state.leads);
  // the studio app saves only when something was added or filled in, or the list of seen rows grew
  const changed = Boolean(added.length || budgetFilled || detailsFilled || state.metaImportedIds.length !== before);
  return { added, budgetFilled, detailsFilled, changed };
}

// ---------- linked Google Sheets of purchased leads ----------
const normLeadName = (n: any) => String(n || '').toLowerCase().replace(/\s+/g, ' ').trim();
function feedRowKey(get: (k: string) => string) {
  const p10 = String(get('phone') || '').replace(/\D/g, '').slice(-10);
  if (p10.length >= 8) return 'p:' + p10;
  const nm = normLeadName(get('name') || [get('first'), get('last')].filter(Boolean).join(' '));
  return nm ? 'n:' + nm : '';
}
const rowGet = (idx: Record<string, number>, r: any[]) => (k: string) => (idx[k] >= 0 ? cleanCell(r[idx[k]]).replace(/^p:\s*/i, '') : '');
const feedKeyOfLead = (l: any) => { const p10 = String(l.phone || '').replace(/\D/g, '').slice(-10); return p10.length >= 8 ? 'p:' + p10 : 'n:' + normLeadName(l.name); };
const feedLeadId = (feed: any, key: string) => 'pl_' + hashStr(feed.id + '|' + key).replace(/[^a-z0-9]/gi, '');

export type FeedRead = { header: string[]; rows: string[][] } | { problem: string } | null;
/** Turn what the sheet returned into a header and rows (null when the sheet is empty). */
export function readFeedValues(values: any[][], mapping: any): FeedRead {
  const raw = (values || []).map(r => r.map(cleanCell));
  const nonEmpty = raw.filter(r => r.some(c => c));
  if (!nonEmpty.length) return null;
  const h = findHeaderRow(nonEmpty);
  const header = (nonEmpty[h] || []).map((c, i) => c || `Column ${i + 1}`);
  const rows = nonEmpty.slice(h + 1);
  const { idx } = resolveMetaColumns(header, mapping);
  if (idx.name < 0 && idx.phone < 0) return { problem: 'The Name and Phone columns were not found — the column headings in the sheet may have changed. Unlink it and link it again.' };
  return { header, rows };
}
/** Add the sheet's new rows as leads, exactly as the studio app's importLeadFeed. */
export function applyFeedRows(state: any, me: any, feedId: string, header: string[], rows: string[][]): { added: any[]; changed: boolean } {
  const feed = (state.leadFeeds || []).find((f: any) => f.id === feedId);
  if (!feed) return { added: [], changed: false };
  const { idx } = resolveMetaColumns(header, feed.mapping);
  const known = new Set(feed.keys || []);
  const fresh = rows.filter(r => { const k = feedRowKey(rowGet(idx, r)); return k && !known.has(k); });
  if (!fresh.length) return { added: [], changed: false };
  const job = { header, rows: fresh, mapping: feed.mapping, source: feed.source, batch: feed.batch, owner: feed.owner || defaultLeadOwner(state, me), followup: getDateOffset(0), fileName: feed.title, isGoogleSheet: true, sheet: feed.tab };
  const out = buildImportLeads(state, me, job);
  const have = new Set((state.leads || []).map((l: any) => l.id));
  const added = out.leads.map(l => Object.assign(l, { id: feedLeadId(feed, feedKeyOfLead(l)), feedId: feed.id, notes: String(l.notes || '').replace(`Imported from ${feed.title}`, `From linked sheet “${feed.title}”`) })).filter(l => !have.has(l.id));
  feed.keys = Array.from(new Set((feed.keys || []).concat(fresh.map(r => feedRowKey(rowGet(idx, r))).filter(Boolean)))).slice(-20000);
  if (added.length) state.leads = added.concat(state.leads || []);
  return { added, changed: true };
}

// ---------- checking the sheets in the background ----------
const readSaved = () => { try { return JSON.parse(localStorage.getItem(engine().STORAGE_KEY) || 'null'); } catch { return null; } };
let busy = false;
/**
 * Check the Meta sheet and every linked sheet once. Calls onNew with the leads that were added.
 * Runs only on a device signed in to Google Drive (as the studio app); staff phones linked by code don't read sheets.
 */
export async function checkLeadSheets(me: any, onNew: (leads: any[], origin: 'meta' | 'sheet') => void, onInfo?: (text: string) => void) {
  if (busy || !cloudEnabled() || navigator.onLine === false) return;
  const tok = googleToken(); if (!tok) return;
  busy = true;
  try {
    const s0 = readSaved(); if (!s0) return;
    if (s0.metaSheetId && !(s0.metaSheetExternal && !tok.scopesOk)) {
      try {
        const res = await gApi(`${SHEETS}/${s0.metaSheetId}/values/${metaSheetRange(s0.metaSheetTab)}`);
        const rows = (res && res.values) || [];
        if (rows.length >= 2) {
          let r: MetaResult | null = null;
          saveStudio(d => { if (d.metaSheetId !== s0.metaSheetId) return false; r = applyMetaRows(d, me, rows); if (!r.changed) return false; });
          const got = r as MetaResult | null;
          if (got && got.added.length) onNew(got.added, 'meta');
          else if (got && got.budgetFilled && onInfo) onInfo(`Budget filled in for ${got.budgetFilled} Meta lead${got.budgetFilled === 1 ? '' : 's'}`);
        }
      } catch { /* try again next time, as the studio app does */ }
    }
    const feeds = (s0.leadFeeds || []).filter((f: any) => f.active !== false && f.sheetId);
    for (const f of feeds) {
      try {
        const res = await gApi(`${SHEETS}/${f.sheetId}/values/${metaSheetRange(f.tab)}`);
        const read = readFeedValues((res && res.values) || [], f.mapping);
        if (!read || 'problem' in read) continue;
        let out: { added: any[]; changed: boolean } | null = null;
        saveStudio(d => { out = applyFeedRows(d, me, f.id, read.header, read.rows); if (!out.changed) return false; });
        const got = out as { added: any[] } | null;
        if (got && got.added.length) onNew(got.added, 'sheet');
      } catch { /* the studio app shows the problem in its Leads settings */ }
    }
  } finally { busy = false; }
}
