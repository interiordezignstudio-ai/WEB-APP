/* eslint-disable @typescript-eslint/no-explicit-any */
// Social media calendar — same posts and rules as the studio app.
import { saveStudio, toast, uid } from './save';
import { trashArr } from './selections';
import { fmtDay } from './site';

export const SP_PLATFORMS: [string, string][] = [['Instagram', 'IG'], ['Facebook', 'FB'], ['YouTube', 'YT'], ['LinkedIn', 'IN'], ['Pinterest', 'PIN'], ['WhatsApp status', 'WA']];
export const SP_TYPES = ['Reel', 'Post', 'Carousel', 'Story', 'Video', 'Short'];
export const SP_STATUSES = ['Idea', 'Draft', 'Scheduled', 'Posted'];
export const SP_THEMES = ['Before / after', 'Project walkthrough', 'Site progress', 'Design tips', 'Client testimonial', 'Material spotlight', 'Behind the scenes', 'Team', 'Festival / greeting', 'Offer / announcement', '3D render', 'Quote / inspiration'];
export const SP_DOT: Record<string, string> = { Idea: '#A39A90', Draft: '#46606E', Scheduled: '#A67C52', Posted: '#3E5A3B' };
const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const spShort = (n: string) => (SP_PLATFORMS.find(x => x[0] === n) || [n, n])[1];
export const posts = (s: any) => (Array.isArray(s.posts) ? s.posts : []);
export const spDueNow = (s: any) => { const now = Date.now(); return posts(s).filter((x: any) => x.date && x.status !== 'Posted' && x.status !== 'Idea' && new Date(`${x.date}T${x.time || '10:00'}`).getTime() <= now); };
export function monthDays(month: string) {
  const [Y, M] = month.split('-').map(Number); const first = new Date(Y, M - 1, 1);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const days: Date[] = []; for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
  while (days.length > 35 && days[days.length - 7].getMonth() !== M - 1) days.splice(-7, 7);
  return days;
}
export type PostDraft = { title: string; date: string; time: string; platforms: string[]; type: string; status: string; theme: string; caption: string; hashtags: string; photo: string; ownerEmail: string; clientId: string; link: string; [k: string]: any };
export const newPost = (me: any, preset: Partial<PostDraft> = {}): PostDraft => ({ title: '', date: '', time: '', platforms: ['Instagram'], type: 'Reel', status: 'Draft', theme: '', caption: '', hashtags: '', photo: '', ownerEmail: (me && me.email) || '', clientId: '', link: '', ...preset });
export function savePost(id: string | null, d0: PostDraft, me: any, extra?: any): string {
  const d: any = { ...d0, ...(extra || {}), title: String(d0.title || '').trim(), theme: String(d0.theme || '').trim(), hashtags: String(d0.hashtags || '').trim(), link: String(d0.link || '').trim() };
  if (!d.title) return 'Add a title';
  if (d.status === 'Idea' && d.date) d.status = 'Draft';
  const ok = saveStudio(data => {
    if (!Array.isArray(data.posts)) data.posts = [];
    if (id) { const x = data.posts.find((p: any) => p.id === id); if (!x) return false; Object.assign(x, d, { editedBy: me.email || '', editedAt: new Date().toISOString() }); }
    else { ['id', 'createdAt', 'by'].forEach(k => delete d[k]); data.posts.push({ id: uid('sp'), createdAt: new Date().toISOString(), by: me.email || '', ...d }); }
  });
  if (!ok) return 'Could not save. Please try again.';
  toast(extra && extra.status === 'Posted' ? 'Marked as posted' : 'Saved');
  return '';
}
export function movePost(id: string, date: string) {
  saveStudio(data => { const x = posts(data).find((p: any) => p.id === id); if (!x) return false; x.date = date; if (x.status === 'Idea') x.status = 'Draft'; });
  toast(`Moved to ${fmtDay(date)}`);
}
export function deletePost(id: string, me: any) {
  let snap: any = null, at = -1, tid = '';
  const ok = saveStudio(data => { const l = posts(data); at = l.findIndex((p: any) => p.id === id); if (at < 0) return false; snap = l[at]; data.posts = l.filter((p: any) => p.id !== id); tid = trashArr(data, 'posts', at, snap, `Post: ${snap.title}`, '📅', '', me); });
  if (!ok) return;
  toast('Post deleted · kept in Trash for 30 days', { label: 'Undo', run: () => saveStudio(data => { if (!Array.isArray(data.posts)) data.posts = []; if (!data.posts.some((p: any) => p.id === id)) data.posts.splice(Math.min(at, data.posts.length), 0, snap); data.trash = (data.trash || []).filter((x: any) => x.id !== tid); }) });
}
