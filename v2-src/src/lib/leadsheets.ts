/* eslint-disable @typescript-eslint/no-explicit-any */
// Settings for leads that come in by themselves: the Meta (Facebook / Instagram) leads sheet and linked sheets of
// purchased leads. Same steps and saved fields as the studio app (index.html: loadSheetForSetup, finishSheetSetup,
// createMetaSheet, importMetaLeads, importLeadFeed and the feed buttons). The reading itself is in leadimport.ts.
import { saveStudio } from './save';
import { askGoogle, askSheetsAccess, ensureFolder, gApi } from './cloud';
import { META_MAP_FIELDS, applyFeedRows, applyMetaRows, budgetColumns, budgetFromRow, metaSheetRange, parseSheetId, readFeedValues, resolveMetaColumns } from './leadimport';
import { readStudio } from './studio';

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE = 'https://www.googleapis.com/drive/v3';
export const META_SHEET_TITLE = 'Interior Dezign – Meta Leads';
const META_SHEET_TAB = 'Leads';
const META_HEADERS = ['lead_id', 'created_time', 'full_name', 'phone_number', 'email', 'city', 'property_type', 'budget', 'possession_status', 'form_name', 'campaign_name', 'ad_name', 'notes'];
const normHeader = (h: any) => String(h || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const colLetter = (i: number) => { let s = ''; i += 1; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

export const sheetError = (err: any, fallback: string) => (err && (err.code === 403 || err.code === 404) ? 'Could not open that sheet — make sure it belongs to (or is shared with) the studio Google account' : (err && err.message) || fallback);

// ---------- Meta leads sheet ----------
export type Pending = { id: string; title: string; tabs: string[]; tab: string; header: string[]; rows: any[][]; mapping: Record<string, string>; mode: 'new' | 'all' };
/** Read a sheet for the "match the columns" step (keeps earlier choices for the same sheet and tab). */
export async function loadSheetSetup(state: any, sheetId: string, tab: string | null, prev: Pending | null): Promise<Pending> {
  const info = await gApi(`${SHEETS}/${sheetId}?fields=properties.title,sheets.properties.title`);
  const tabs: string[] = (info.sheets || []).map((x: any) => x.properties.title);
  const chosen = tab && tabs.includes(tab) ? tab : tabs[0];
  const vals = await gApi(`${SHEETS}/${sheetId}/values/${metaSheetRange(chosen)}`);
  const rows = (vals && vals.values) || [];
  const header: string[] = rows[0] || [];
  const guess = resolveMetaColumns(header, null).idx;
  const keep = prev && prev.id === sheetId && prev.tab === chosen ? prev.mapping : null;
  const mapping = keep || (state.metaSheetId === sheetId && state.metaSheetTab === chosen && state.metaMapping) || {};
  const map: Record<string, string> = {};
  META_MAP_FIELDS.forEach(([k]) => { map[k] = Object.prototype.hasOwnProperty.call(mapping, k) ? mapping[k] : (guess[k] >= 0 ? header[guess[k]] : ''); });
  return { id: sheetId, title: (info.properties && info.properties.title) || 'Google Sheet', tabs, tab: chosen, header, rows, mapping: map, mode: (prev && prev.mode) || 'new' };
}
/** Paste-a-link: asks Google once for read access to Sheets, then reads the sheet. */
export async function connectSheetLink(state: any, link: string): Promise<Pending | string> {
  const id = parseSheetId(link);
  if (!id) return 'Paste the full link of your Google Sheet (it contains /spreadsheets/d/…)';
  await askSheetsAccess();
  return loadSheetSetup(state, id, null, null);
}
/** The first few rows as the studio app's preview shows them. */
export function sheetPreview(ps: Pending) {
  const idx = resolveMetaColumns(ps.header, ps.mapping).idx;
  const bCols = budgetColumns(ps.header.map(normHeader), idx, true);
  return ps.rows.slice(1, 4).map(r => { const v = (k: string) => (idx[k] >= 0 ? String(r[idx[k]] || '').replace(/^p:\s*/i, '') : ''); return { name: v('name'), phone: v('phone'), city: v('city'), budget: budgetFromRow(r, bCols) }; });
}

export type MetaInfo = { cols: string[]; found: number; total: number } | null;
export type MetaCheck = { added: any[]; msgs: string[]; info: MetaInfo };
/** Read the Meta sheet and bring in its leads (importMetaLeads). `all` also brings rows already seen; `markOnly` only remembers them. */
export async function metaCheck(me: any, opts: { manual?: boolean; silent?: boolean; all?: boolean; markOnly?: boolean } = {}): Promise<MetaCheck> {
  const out: MetaCheck = { added: [], msgs: [], info: null };
  const s0: any = readStudio();
  if (!s0 || !s0.metaSheetId) return out;
  const res = await gApi(`${SHEETS}/${s0.metaSheetId}/values/${metaSheetRange(s0.metaSheetTab)}`);
  const rows = (res && res.values) || [];
  if (rows.length < 2) { if (opts.manual) out.msgs.push('No Meta leads in the sheet yet'); return out; }
  const { headers, idx } = resolveMetaColumns(rows[0], s0.metaMapping);
  const bCols = budgetColumns(headers, idx, true);
  const dataRows = rows.slice(1).filter((r: any[]) => r.some(v => String(v || '').trim()));
  out.info = { cols: bCols.map(i => `${colLetter(i)} (${rows[0][i] || 'no heading'})`), found: dataRows.filter((r: any[]) => budgetFromRow(r, bCols) > 0).length, total: dataRows.length };
  let r: any = null;
  saveStudio(d => {
    if (d.metaSheetId !== s0.metaSheetId) return false;
    if (opts.all) d.leadSourceFilter = 'ALL';
    r = applyMetaRows(d, me, rows, { all: opts.all, markOnly: opts.markOnly });
    if (!r.changed && !opts.all) return false;
  });
  if (!r) return out;
  out.added = r.added;
  if (r.budgetFilled && (opts.manual || !opts.silent)) out.msgs.push(`Budget filled in for ${r.budgetFilled} Meta lead${r.budgetFilled === 1 ? '' : 's'}`);
  if (r.added.length) { if (opts.silent) out.msgs.push(`${r.added.length} lead${r.added.length === 1 ? '' : 's'} imported from Meta`); }
  else if (opts.manual) out.msgs.push('No new Meta leads');
  return out;
}
/** "Connect this sheet": saves the sheet and its columns; then brings in only new leads, or also the old ones. Returns the toast text. */
export async function finishSheetSetup(state: any, ps: Pending, me: any): Promise<{ msg: string; check: MetaCheck | null }> {
  if (!ps.mapping || (!ps.mapping.name && !ps.mapping.phone)) return { msg: 'Choose at least the Name or Phone column', check: null };
  const sameSheet = state.metaSheetId === ps.id && state.metaSheetTab === ps.tab;
  saveStudio(d => {
    Object.assign(d, { metaSheetId: ps.id, metaSheetTab: ps.tab, metaSheetTitle: ps.title, metaSheetExternal: true, metaMapping: Object.assign({}, ps.mapping) });
    delete d.metaMapping.budget2; delete d.metaMapping.budget3;
  });
  if (sameSheet && ps.mode !== 'all') return { msg: 'Column choices saved', check: null };
  const all = ps.mode === 'all';
  const check = all ? await metaCheck(me, { manual: true, silent: true, all: true }) : await metaCheck(me, { markOnly: true });
  const n = all ? check.added.length : 0;
  return { msg: all ? (n ? `Sheet connected — ${n} lead${n === 1 ? '' : 's'} imported (see Leads)` : 'Sheet connected — no new leads: every phone number in the sheet is already in Leads') : 'Sheet connected — new Meta leads will appear in Leads automatically', check };
}
/** "Change sheet": stop reading it. Leads already imported stay. */
export function stopMetaSheet() {
  return saveStudio(d => { ['metaSheetId', 'metaSheetTab', 'metaSheetTitle', 'metaSheetExternal', 'metaMapping'].forEach(k => { delete d[k]; }); });
}
/** "Create a new sheet" with the right columns, in the studio's Drive folder. */
export async function createMetaSheet() {
  await askGoogle();
  const folderId = await ensureFolder();
  const sheet = await gApi(SHEETS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ properties: { title: META_SHEET_TITLE }, sheets: [{ properties: { title: META_SHEET_TAB } }] }) });
  const id = sheet.spreadsheetId;
  // all 13 headings (A to M) — the studio app's range stopped at L, which Google refuses
  await gApi(`${SHEETS}/${id}/values/${encodeURIComponent(META_SHEET_TAB + '!A1:M1')}?valueInputOption=RAW`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values: [META_HEADERS] }) });
  try { await gApi(`${DRIVE}/files/${id}?addParents=${folderId}&removeParents=root&fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' }); } catch { /* stays in My Drive — fine */ }
  saveStudio(d => { Object.assign(d, { metaSheetId: id, metaSheetTab: META_SHEET_TAB, metaSheetTitle: META_SHEET_TITLE, metaSheetExternal: false }); delete d.metaMapping; });
  return id;
}

// ---------- linked sheets of purchased leads ----------
export const feedChecks: Record<string, { at: number; problem: string }> = {};
/** "Check now" on one linked sheet (importLeadFeed). Returns the added leads and a toast text. */
export async function feedCheck(me: any, feedId: string): Promise<{ added: any[]; msg: string }> {
  const s0: any = readStudio();
  const f = ((s0 && s0.leadFeeds) || []).find((x: any) => x.id === feedId); if (!f) return { added: [], msg: '' };
  const res = await gApi(`${SHEETS}/${f.sheetId}/values/${metaSheetRange(f.tab)}`);
  feedChecks[f.id] = { at: Date.now(), problem: '' };
  const read = readFeedValues((res && res.values) || [], f.mapping);
  if (!read) return { added: [], msg: `“${f.title}” is empty` };
  if ('problem' in read) { feedChecks[f.id].problem = read.problem; return { added: [], msg: read.problem }; }
  let out: any = null;
  saveStudio(d => { out = applyFeedRows(d, me, f.id, read.header, read.rows); if (!out.changed) return false; });
  if (!out || !out.changed) return { added: [], msg: `No new rows in “${f.title}”` };
  return { added: out.added, msg: out.added.length ? `${out.added.length} new lead${out.added.length === 1 ? '' : 's'} from “${f.title}”` : 'No new leads — the new rows are already in Leads' };
}
export function setFeedActive(feedId: string, on: boolean) { return saveStudio(d => { const f = (d.leadFeeds || []).find((x: any) => x.id === feedId); if (!f) return false; f.active = on; }); }
export function unlinkFeed(feedId: string) { return saveStudio(d => { if (!(d.leadFeeds || []).some((x: any) => x.id === feedId)) return false; d.leadFeeds = d.leadFeeds.filter((x: any) => x.id !== feedId); }); }
