/* eslint-disable @typescript-eslint/no-explicit-any */
// "Our work" — the public photo page at /work/. Its data lives in the repository (work/data.json and work/photos/),
// published with the admin's GitHub key; state.portfolio is the local copy. Same as the studio app (index.html, "Our work").
import { saveStudio, toast } from './save';
import { compressImageFile } from './selections';
import { firstNameOf, whatsappLink } from './clients';
import { isTeamManager } from './access';
import { formatINR } from './home';

export const PF_CATS = ['Living room', 'Kitchen', 'Bedroom', 'Wardrobe', 'Kids room', 'Dining', 'TV unit', 'Pooja unit', 'Bathroom', 'False ceiling', 'Balcony', 'Office', 'Commercial', '3D design'];
export const PF_DEFAULT_STUDIO: Record<string, string> = { name: 'Interior Dezign Studio', tagline: 'Homes and workspaces designed and built end-to-end in Pune.', phone: '+91 80939 35151', whatsapp: '918093935151', instagram: '', address: 'Baner, Pune', email: 'interiordezignstudio@gmail.com', facebook: '', behance: '' };
const GH_TOKEN_KEY = 'ids_github_key';
const TIER_DEFAULTS: Record<string, any> = {
  A: { name: 'Essential', title: 'Option A: Essential Laminate', scope: 'Essential 1mm Matte Laminate & BWP Marine Ply Package', pct: 0 },
  B: { name: 'Premium', title: 'Option B: Premium PU & Acrylic', scope: 'Premium High-Gloss Acrylic Kitchen & Matte PU Finish Package', pct: 20 },
  C: { name: 'Luxury', title: 'Option C: Luxury Veneer & Custom', scope: 'Bespoke Natural Veneer, Brass Inlay & Architectural Lighting Package', pct: 45 },
};
export const tierCfg = (state: any, k: string) => Object.assign({}, TIER_DEFAULTS[k], (((state.studioProfile || {}).tiers || {})[k]) || {});
const refTierInfo = (state: any) => { const o: any = {}; ['A', 'B', 'C'].forEach(k => { const t = tierCfg(state, k); o[k] = { name: t.name, title: t.title, scope: t.scope }; }); return o; };

export function ghRepo() {
  const h = location.hostname;
  if (/\.github\.io$/i.test(h)) { const seg = location.pathname.split('/').filter(Boolean)[0]; if (seg && !/\.html?$/i.test(seg)) return { owner: h.split('.')[0], repo: seg }; }
  return { owner: 'interiordezignstudio-ai', repo: 'WEB-APP' };
}
export function siteBase() { const r = ghRepo(); return /\.github\.io$/i.test(location.hostname) ? `${location.origin}/${r.repo}/` : `https://${r.owner}.github.io/${r.repo}/`; }
export const workLink = (cat?: string) => siteBase() + 'work/' + (cat ? `?c=${encodeURIComponent(cat)}` : '');
export const refLink = (k: string) => siteBase() + 'work/?o=' + k;
export function ghToken() { try { return localStorage.getItem(GH_TOKEN_KEY) || ''; } catch { return ''; } }
export const amAdmin = (state: any, me: any) => !!me && (me.role === 'Principal / Admin' || isTeamManager(state, me));
export const pfCanEdit = (state: any, me: any) => !!ghToken() && amAdmin(state, me);

async function gh(path: string, method?: string, body?: any) {
  const r = ghRepo(); let res: Response;
  try {
    res = await fetch(`https://api.github.com/repos/${r.owner}/${r.repo}${path}`, { method: method || 'GET', cache: 'no-store',
      headers: { Authorization: `Bearer ${ghToken()}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined });
  } catch { throw Object.assign(new Error('network'), { status: 0 }); }
  if (!res.ok) throw Object.assign(new Error((await res.text().catch(() => '')).slice(0, 300)), { status: res.status });
  return res.status === 204 ? null : res.json();
}
export function ghErr(e: any) {
  const st = e && e.status;
  if (st === 0) return 'No internet connection';
  if (st === 401) return 'the GitHub key is wrong or expired — paste a new one in “GitHub connection” below';
  if (st === 403) return 'the GitHub key is not allowed to write — it needs “Contents: Read and write” for the WEB-APP repository';
  if (st === 404) return 'the WEB-APP repository was not found with this key — choose it under “Repository access” when creating the key';
  if (st === 409 || st === 422) return 'GitHub was busy — please try again';
  return `GitHub error ${st || ''}`.trim();
}
async function ghCommit(files: any[], deletes: string[], message: string, onStep?: (i: number, n: number) => void) {
  const info = await gh(''); const branch = info.default_branch || 'main';
  const blobs: any[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    if (f.b64) { onStep?.(i + 1, files.length); const b = await gh('/git/blobs', 'POST', { content: f.b64, encoding: 'base64' }); blobs.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha }); }
    else blobs.push({ path: f.path, mode: '100644', type: 'blob', content: f.text });
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await gh(`/git/ref/heads/${branch}`); const head = await gh(`/git/commits/${ref.object.sha}`);
    const tree = blobs.concat((deletes || []).map(path => ({ path, mode: '100644', type: 'blob', sha: null })));
    let t;
    try { t = await gh('/git/trees', 'POST', { base_tree: head.tree.sha, tree }); }
    catch (e: any) { if (e.status === 422 && deletes && deletes.length) { deletes = []; continue; } throw e; }
    const c = await gh('/git/commits', 'POST', { message, tree: t.sha, parents: [ref.object.sha] });
    try { await gh(`/git/refs/heads/${branch}`, 'PATCH', { sha: c.sha }); return c.sha; }
    catch (e: any) { if (e.status !== 422 || attempt === 2) throw e; }
  }
}
function b64ToText(b64: string) { const bin = atob(String(b64 || '').replace(/\s/g, '')); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new TextDecoder().decode(bytes); }
async function readRepo() {
  try { const f = await gh('/contents/work/data.json'); return JSON.parse(b64ToText(f.content)); }
  catch (e: any) { if (e.status === 404) return { studio: { ...PF_DEFAULT_STUDIO }, items: [] }; throw e; }
}
export function pfData(state: any) { const d = state.portfolio || {}; return { studio: { ...PF_DEFAULT_STUDIO, ...(d.studio || {}) }, items: (Array.isArray(d.items) ? d.items : []) as any[], updated: d.updated || '' }; }
const adopt = (d: any) => saveStudio(data => { data.portfolio = { studio: d.studio || {}, items: Array.isArray(d.items) ? d.items : [], updated: d.updated || '' }; });

/** Load the page's data from the website; only writes when it differs from the local copy. */
export async function pfRefresh(state: any, quiet: boolean) {
  try {
    let d;
    if (ghToken()) d = await readRepo();
    else { const r = ghRepo(); const res = await fetch(`https://raw.githubusercontent.com/${r.owner}/${r.repo}/main/work/data.json?t=${Date.now()}`, { cache: 'no-store' }); if (!res.ok) throw new Error(); d = await res.json(); }
    if (JSON.stringify(d.items || []) !== JSON.stringify(pfData(state).items) || JSON.stringify(d.studio || {}) !== JSON.stringify((state.portfolio || {}).studio || {})) adopt(d);
    if (!quiet) toast('Up to date');
  } catch { if (!quiet) toast('Could not load from the website — check the internet'); }
}
/** Read the latest from GitHub, change it, publish in one commit. */
export async function pfPublish(state: any, me: any, label: string, mutate: (d: any) => void, files: any[], deletes: string[], busy: (s: string | null) => void) {
  if (!pfCanEdit(state, me)) { toast('Connect GitHub first (admin only)'); return false; }
  busy(label);
  try {
    const d = await readRepo();
    d.studio = { ...PF_DEFAULT_STUDIO, ...(d.studio || {}) }; d.items = Array.isArray(d.items) ? d.items : [];
    mutate(d);
    d.tiers = refTierInfo(state);
    d.updated = new Date().toISOString();
    await ghCommit((files || []).concat([{ path: 'work/data.json', text: JSON.stringify(d, null, 2) + '\n' }]), deletes || [], `Our work: ${label}`, (i, n) => busy(`${label} — uploading ${i} of ${n}…`));
    adopt(d);
    toast('Published · live on the link in about a minute');
    return true;
  } catch (e) { toast(`Not published: ${ghErr(e)}`); return false; }
  finally { busy(null); }
}
export const pfPreview: Record<string, string> = {};
export function pfImg(it: any) { if (pfPreview[it.id]) return pfPreview[it.id]; const r = ghRepo(); return `https://raw.githubusercontent.com/${r.owner}/${r.repo}/main/work/${it.thumb || it.file}`; }
export function pfVideo(url: string) {
  const u = String(url || '');
  let m = u.match(/instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i);
  if (m) return { kind: 'ig', label: 'Instagram', code: m[2] };
  m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  if (m) return { kind: 'yt', label: 'YouTube', code: m[1] };
  return null;
}
export async function pfImage(file: File, max: number, q: number) {
  const url = await compressImageFile(file, max, q);
  const dims = await new Promise<{ w: number; h: number }>(res => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => res({ w: 0, h: 0 }); im.src = url; });
  return { url, ...dims };
}
export const pfId = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const catsInUse = (items: any[]) => [...new Set(items.filter(x => !x.tier).map(x => x.category).filter(Boolean))] as string[];
export const catOptions = (items: any[]) => [...new Set([...catsInUse(items), ...PF_CATS])];
export const projects = (items: any[]) => [...new Set(items.map(x => x.project).filter(Boolean))] as string[];
export function moveFirst(d: any, id: string) {
  const i = d.items.findIndex((x: any) => x.id === id); if (i < 0) return;
  const it = d.items.splice(i, 1)[0];
  const j = d.items.findIndex((x: any) => (x.tier || '') === (it.tier || ''));
  d.items.splice(j < 0 ? 0 : Math.min(j, d.items.length), 0, it);
}
export async function connectKey(key: string) {
  if (!/^(github_pat_|ghp_)\w{20,}/.test(key)) { toast('That does not look like a GitHub key (starts with github_pat_)'); return false; }
  const old = ghToken();
  try { localStorage.setItem(GH_TOKEN_KEY, key); } catch { /* ignore */ }
  try { await gh(''); toast('GitHub connected on this device'); return true; }
  catch (err) { try { if (old) localStorage.setItem(GH_TOKEN_KEY, old); else localStorage.removeItem(GH_TOKEN_KEY); } catch { /* ignore */ } toast(`Not connected: ${ghErr(err)}`); return false; }
}
export function disconnectKey() { try { localStorage.removeItem(GH_TOKEN_KEY); } catch { /* ignore */ } }

/** The "Our past work" WhatsApp message for a lead (saved message wa_work, filled like the studio app does). */
const WA_WORK = 'Hi {first_name}, here are photos and videos of homes we have designed and built:\n{work_link}\nHappy to show you more at our studio or on a call.\n– {staff}, {studio}';
export function leadWorkText(state: any, lead: any, me: any) {
  const own = Array.isArray(state.waTemplates) ? state.waTemplates.find((t: any) => t.id === 'wa_work') : null;
  const prof = state.studioProfile || {};
  const meetings = lead.meetings || [];
  const upcoming = meetings.filter((m: any) => m.status === 'scheduled').sort((a: any, b: any) => String(a.start).localeCompare(String(b.start)));
  const m = upcoming[0] || meetings[0]; const mt = m && m.start ? new Date(m.start) : null;
  const req = lead.requirements || {};
  const vals: Record<string, string> = {
    '{first_name}': firstNameOf(lead.name), '{name}': lead.name || '', '{staff}': me ? firstNameOf(me.name) : '', '{studio}': prof.name || 'our studio', '{studio_address}': prof.address || '',
    '{area}': req.area || lead.location || '', '{property}': req.propertyType || lead.property || 'home',
    '{meeting_type}': m ? String(m.kind || '').toLowerCase() : '', '{meeting_time}': mt && !isNaN(+mt) ? mt.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '',
    '{meeting_place}': m ? (m.meetLink || m.location || (m.kind === 'Office meeting' ? prof.address : '') || '') : '',
    '{estimate_amount}': lead.estimate && lead.estimate.amount ? formatINR(lead.estimate.amount) : '', '{possession}': lead.possession ? String(lead.possession).toLowerCase() : '',
    '{amount}': '', '{pay_date}': '', '{pay_mode}': '', '{work}': '', '{project}': '', '{ref}': '', '{designer}': '', '{site_person}': '', '{site_address}': '', '{work_link}': workLink(),
  };
  const blanks: Record<string, string> = { '{possession}': '[possession]', '{meeting_type}': 'meeting', '{meeting_time}': '[day & time]', '{meeting_place}': '[place]', '{estimate_amount}': '[amount]', '{area}': '[area]', '{amount}': '[amount]', '{pay_date}': '[date]', '{work}': '[work]', '{project}': '[project]', '{first_name}': '', '{name}': '' };
  return String(own ? own.body : WA_WORK).replace(/\{[a-z_]+\}/g, k => (k in vals ? (vals[k] || (k in blanks ? blanks[k] : '')) : k)).replace(/Hi ,/g, 'Hi,').replace(/Namaste ,/g, 'Namaste,');
}
export const leadWaLink = (state: any, lead: any, me: any) => whatsappLink(lead.phone) + '?text=' + encodeURIComponent(leadWorkText(state, lead, me));
