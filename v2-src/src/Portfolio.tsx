/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import WaSend from './WaSend';
import Dialog from './ui/Dialog';
import { scoped } from './lib/access';
import { toast } from './lib/save';
import { PF_CATS, amAdmin, catOptions, catsInUse, connectKey, disconnectKey, ghToken, moveFirst, pfCanEdit, pfData, pfId, pfImage, pfImg, pfPreview, pfPublish, pfRefresh, pfVideo, projects, refLink, tierCfg, workLink } from './lib/portfolio';

let refreshed = false;
type Draft = { project: string; category: string; title: string; photos: { full: any; thumb: any }[] };

function CatSelect({ items, value, onValue, id, label }: { items: any[]; value: string; onValue: (v: string) => void; id?: string; label: string }) {
  const [extra, setExtra] = useState<string[]>([]);
  const opts = [...new Set([...extra, ...catOptions(items)])];
  return <select id={id} className="inp full" aria-label={label} value={value} onChange={e => {
    if (e.target.value !== '__new') { onValue(e.target.value); return; }
    const name = (window.prompt('New category name (e.g., Study room)') || '').trim();
    if (!name) { onValue(PF_CATS[0]); return; }
    setExtra(x => [name, ...x]); onValue(name);
  }}>{value && !opts.includes(value) && <option value={value}>{value}</option>}{opts.map(c => <option key={c} value={c}>{c}</option>)}<option value="__new">+ New category…</option></select>;
}

export default function Portfolio({ state, staff }: { state: any; staff: any }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [shareCat, setShareCat] = useState('');
  const [refTier, setRefTier] = useState('A');
  const [draft, setDraft] = useState<Draft>({ project: '', category: 'Living room', title: '', photos: [] });
  const [video, setVideo] = useState('');
  const [leadId, setLeadId] = useState('');
  const [waLead, setWaLead] = useState<string | null>(null);
  const [edit, setEdit] = useState<any>(null);
  const [setup, setSetup] = useState(false);
  const [key, setKey] = useState('');
  const [, tick] = useState(0);
  useEffect(() => { if (!refreshed) { refreshed = true; setTimeout(() => pfRefresh(state, true), 50); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const d = pfData(state); const items = d.items;
  const canEdit = pfCanEdit(state, staff); const admin = amAdmin(state, staff);
  const studio = d.studio;
  const [st, setSt] = useState<Record<string, string>>(() => ({ ...studio }));
  const studioJson = JSON.stringify(studio);
  useEffect(() => { setSt(JSON.parse(studioJson)); }, [studioJson]);
  const nPh = items.filter(x => x.type === 'photo' && !x.tier).length, nV = items.filter(x => x.type === 'video' && !x.tier).length;
  const cats = catsInUse(items);
  const link = workLink(shareCat);
  const shown = items.filter(x => !x.tier).filter(x => filter === 'all' || (filter === '__v' ? x.type === 'video' : x.category === filter));
  const refItems = items.filter(x => x.tier === refTier);
  const refCount = (k: string) => items.filter(x => x.tier === k).length;
  const leads = scoped(state, staff).leads.filter((l: any) => l.phone).slice(0, 400);
  const publish = (label: string, mutate: (d: any) => void, files: any[] = [], deletes: string[] = []) => pfPublish(state, staff, label, mutate, files, deletes, setBusy);
  const copy = async (l: string) => { try { await navigator.clipboard.writeText(l); toast('Link copied'); } catch { window.prompt('Copy this link', l); } };

  const readPhotos = async (files: File[], label: string) => {
    setBusy(label); const out: { full: any; thumb: any }[] = [];
    for (const f of files) { try { out.push({ full: await pfImage(f, 1600, 0.82), thumb: await pfImage(f, 640, 0.76) }); } catch { toast(`Could not read ${f.name}`); } }
    setBusy(null); return out;
  };
  const addDraftPhotos = async (files: File[]) => { if (!files.length) return; const got = await readPhotos(files, `Preparing ${files.length} photo${files.length === 1 ? '' : 's'}…`); setDraft(x => ({ ...x, photos: x.photos.concat(got) })); };
  const upload = async () => {
    const dr = draft; if (!dr.photos.length) return;
    const made = dr.photos.map(ph => { const id = pfId(); return { id, ph, item: { id, type: 'photo', file: `photos/${id}.jpg`, thumb: `photos/${id}_t.jpg`, w: ph.full.w, h: ph.full.h, title: dr.title.trim(), category: dr.category || '', project: dr.project.trim(), added: new Date().toISOString() } }; });
    const files: any[] = []; made.forEach(m => files.push({ path: `work/${m.item.file}`, b64: m.ph.full.url.split(',')[1] }, { path: `work/${m.item.thumb}`, b64: m.ph.thumb.url.split(',')[1] }));
    if (await publish(`added ${made.length} photo${made.length === 1 ? '' : 's'}`, x => { x.items = made.map(m => m.item).concat(x.items); }, files)) { made.forEach(m => { pfPreview[m.id] = m.ph.thumb.url; }); setDraft({ photos: [], project: dr.project, category: dr.category, title: '' }); }
  };
  const addRef = async (files: File[]) => {
    if (!files.length) return; const tier = refTier;
    const got = await readPhotos(files, `Preparing ${files.length} photo${files.length === 1 ? '' : 's'} for Option ${tier}…`); if (!got.length) return;
    const made = got.map(ph => { const id = pfId(); return { id, ph, item: { id, type: 'photo', tier, file: `photos/${id}.jpg`, thumb: `photos/${id}_t.jpg`, w: ph.full.w, h: ph.full.h, title: '', category: '', added: new Date().toISOString() } }; });
    const upl: any[] = []; made.forEach(m => upl.push({ path: `work/${m.item.file}`, b64: m.ph.full.url.split(',')[1] }, { path: `work/${m.item.thumb}`, b64: m.ph.thumb.url.split(',')[1] }));
    if (await publish(`Option ${tier}: added ${made.length} reference photo${made.length === 1 ? '' : 's'}`, x => { x.items = x.items.concat(made.map(m => m.item)); }, upl)) made.forEach(m => { pfPreview[m.id] = m.ph.thumb.url; });
  };
  const addVideo = async () => {
    const url = video.trim(); if (!pfVideo(url)) { toast('Paste an Instagram reel/post link or a YouTube link'); return; }
    const item = { id: pfId(), type: 'video', url, title: draft.title.trim(), category: draft.category || '', project: draft.project.trim(), added: new Date().toISOString() };
    if (await publish('added a video', x => { x.items = [item].concat(x.items); })) setVideo('');
  };
  const del = async (it: any) => {
    if (!window.confirm(`Remove this ${it.type} from your page?\n\n${it.title || it.category || ''}`.trim())) return;
    await publish(`removed a ${it.type}`, x => { x.items = x.items.filter((y: any) => y.id !== it.id); }, [], it.type === 'photo' ? [`work/${it.file}`, `work/${it.thumb}`].filter((x, i, a) => x !== 'work/undefined' && a.indexOf(x) === i) : []);
  };
  const saveEdit = async () => {
    const patch: any = { title: edit.title.trim(), category: edit.category, project: edit.project.trim() };
    if (edit.type === 'video') { if (!pfVideo(edit.url.trim())) { toast('That video link is not Instagram or YouTube'); return; } patch.url = edit.url.trim(); }
    const id = edit.id; setEdit(null);
    await publish('updated a caption', x => { const it = x.items.find((y: any) => y.id === id); if (it) Object.assign(it, patch); });
  };
  const saveStudioDetails = async () => {
    const s2: any = { tagline: (st.tagline || '').trim(), phone: (st.phone || '').trim(), whatsapp: (st.whatsapp || '').replace(/\D/g, ''), instagram: (st.instagram || '').trim(), address: (st.address || '').trim(), email: (st.email || '').trim(), facebook: (st.facebook || '').trim(), behance: (st.behance || '').trim() };
    if (s2.whatsapp.length === 10) s2.whatsapp = '91' + s2.whatsapp;
    await publish('page details', x => { x.studio = { ...x.studio, ...s2, name: (state.studioProfile || {}).name || x.studio.name }; });
  };
  const connect = async () => { if (await connectKey(key.trim())) { setSetup(false); setKey(''); await pfRefresh(state, true); } tick(n => n + 1); };
  const disconnect = () => { if (!window.confirm('Disconnect GitHub on this device?\n\nYour page stays online. You can connect again any time.')) return; disconnectKey(); tick(n => n + 1); };

  const tile = (it: any, list: any[]) => {
    const v = it.type === 'video' ? pfVideo(it.url) : null; const idx = list.indexOf(it);
    return <div className="pf-item" key={it.id} data-id={it.id}>
      <div className="pf-thumb">
        {it.type === 'photo' ? <img src={pfImg(it)} alt="" loading="lazy" /> : v && v.kind === 'yt' ? <><img src={`https://img.youtube.com/vi/${v.code}/hqdefault.jpg`} alt="" loading="lazy" /><div className="pf-play yt"><span>▶</span>YouTube</div></> : <div className="pf-play"><span>▶</span>Instagram</div>}
        {idx === 0 && <span className="pf-badge">First</span>}
      </div>
      <div className="pf-meta"><b>{it.title || (it.tier ? `Option ${it.tier}` : it.category) || (it.type === 'video' ? 'Video' : 'Photo')}</b><small>{(it.tier ? [it.category] : [it.category, it.project]).filter(Boolean).join(' · ') || '—'}</small></div>
      {canEdit && <div className="pf-btns">
        {idx > 0 && <button type="button" className="btn sm" title="Show first on the page" disabled={!!busy} onClick={() => publish('moved a photo to first', x => moveFirst(x, it.id))}>↑ First</button>}
        <button type="button" className="btn sm" disabled={!!busy} onClick={() => setEdit({ id: it.id, type: it.type, title: it.title || '', category: it.category || '', project: it.project || '', url: it.url || '' })}>Edit</button>
        <button type="button" className="btn sm danger" aria-label="Delete" disabled={!!busy} onClick={() => del(it)}>✕</button>
      </div>}
    </div>;
  };
  const sf = (k: string, label: string, ph = '', wide = false, type = 'text') => <label className={'fl' + (wide ? ' pf-wide' : '')}><small>{label}</small><input className="inp full" type={type} value={st[k] || ''} placeholder={ph} onChange={e => setSt(x => ({ ...x, [k]: e.target.value }))} /></label>;

  return (
    <div className="wrap pfx">
      <div className="ph"><div><h1 className="ttl">Our work</h1><p className="pmut">Your public photo page — share it with leads, no sign-in needed.</p></div></div>
      {busy && <div className="pf-busy" role="status">⏳ {busy}</div>}
      <section className="card">
        <h3>Share link</h3>
        <div className="pf-link"><code>{link.replace(/^https:\/\//, '')}</code>
          {cats.length > 0 && <select className="inp" aria-label="What to show" value={shareCat} onChange={e => setShareCat(e.target.value)}><option value="">Whole portfolio</option>{cats.map(c => <option key={c}>{c}</option>)}</select>}
        </div>
        <div className="pf-acts">
          <button type="button" className="btn sm pri" onClick={() => copy(link)}>Copy link</button>
          <a className="btn sm" href={link} target="_blank" rel="noopener">Open page</a>
          <a className="btn sm wa" href={`https://wa.me/?text=${encodeURIComponent(`Photos & videos of homes we have designed and built — ${studio.name}:\n${link}`)}`} target="_blank" rel="noopener">Share on WhatsApp</a>
          {'share' in navigator && <button type="button" className="btn sm" onClick={async () => { try { await navigator.share({ title: `Our work — ${studio.name}`, url: link }); } catch { /* cancelled */ } }}>Share…</button>}
        </div>
        {leads.length > 0 && <div className="pf-lead">
          <select className="inp grow" aria-label="Lead" value={leadId} onChange={e => setLeadId(e.target.value)}><option value="">Send to a lead…</option>{leads.map((l: any) => <option key={l.id} value={l.id}>{l.name}{l.location ? ' · ' + l.location : ''}</option>)}</select>
          <button type="button" className="btn sm" onClick={() => { const l = leads.find((x: any) => x.id === leadId); if (!l) { toast('Choose a lead first'); return; } setWaLead(l.id); }}>Send on WhatsApp</button>
        </div>}
        {waLead && <WaSend state={state} staff={staff} ctx={{ kind: 'lead', id: waLead }} tplId="wa_work" close={() => setWaLead(null)} />}
        <p className="mc-note">Leads open it without signing in. When pasted in WhatsApp it shows your logo as a preview. Also in every lead’s WhatsApp messages as “Our past work”.</p>
      </section>

      {canEdit && <section className="card">
        <h3>Add photos &amp; videos</h3>
        <div className="pf-form">
          <label className="fl"><small>Project (optional)</small><input className="inp full" list="pf-projects" placeholder="e.g., 3BHK · Mahalunge" value={draft.project} onChange={e => setDraft(x => ({ ...x, project: e.target.value }))} /><datalist id="pf-projects">{projects(items).map(x => <option key={x} value={x} />)}</datalist></label>
          <label className="fl"><small>Room / category</small><CatSelect items={items} label="Room / category" value={draft.category} onValue={v => setDraft(x => ({ ...x, category: v }))} /></label>
          <label className="fl pf-wide"><small>Caption (optional)</small><input className="inp full" placeholder="e.g., Italian marble TV wall with fluted panels" value={draft.title} onChange={e => setDraft(x => ({ ...x, title: e.target.value }))} /></label>
        </div>
        <div className="pf-acts"><label className={'btn sm pri' + (busy ? ' dis' : '')}>📷 Choose photos<input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={e => { addDraftPhotos([...(e.target.files || [])]); e.target.value = ''; }} /></label><span className="mut sm">Many at once is fine. They are resized for fast loading on phones.</span></div>
        {draft.photos.length > 0 && <><div className="pf-new">{draft.photos.map((x, i) => <img key={i} src={x.thumb.url} alt="" />)}</div>
          <div className="pf-acts"><button type="button" className="btn sm pri" disabled={!!busy} onClick={upload}>Publish {draft.photos.length} photo{draft.photos.length === 1 ? '' : 's'}</button><button type="button" className="btn sm" onClick={() => setDraft(x => ({ ...x, photos: [] }))}>Cancel</button></div></>}
        <div className="pf-video">
          <label className="fl"><small>Video link — Instagram reel / post or YouTube</small>
            <span className="pf-lead"><input className="inp grow" placeholder="https://www.instagram.com/reel/…" value={video} onChange={e => setVideo(e.target.value)} /><button type="button" className="btn sm pri" disabled={!!busy} onClick={addVideo}>Add video</button></span></label>
          <p className="mc-note">On Instagram: open the reel → ⋯ / Share → Copy link, then paste here. It plays right on your page.</p>
        </div>
      </section>}

      <section className="card">
        <h3><span>On the page <span className="mut sm">· {nPh} photo{nPh === 1 ? '' : 's'} · {nV} video{nV === 1 ? '' : 's'}</span></span><button type="button" className="btn sm" onClick={() => pfRefresh(state, false)}>↻ Refresh</button></h3>
        {items.length > 0 && <div className="chips pf-filters">{[['all', 'All'], ...cats.map(c => [c, c]), ...(nV ? [['__v', 'Videos']] : [])].map(([k, l]) => <button type="button" key={k} className={'chip' + (filter === k ? ' on' : '')} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}</div>}
        {shown.length ? <div className="pf-grid">{shown.map(it => tile(it, items))}</div> : <p className="mut pf-empty">{items.some(x => !x.tier) ? 'Nothing in this filter.' : canEdit ? 'Nothing yet — add your first photos above.' : 'Nothing on the page yet.'}</p>}
      </section>

      <section className="card">
        <h3>Reference images for estimate options</h3>
        <p className="mut sm">Show clients what each option looks like (e.g., laminate for A, PU / acrylic for B, veneer for C). Estimates and the 3-option comparison PDF get a “See how it looks” link when an option has photos here.</p>
        <div className="chips pf-filters">{['A', 'B', 'C'].map(k => <button type="button" key={k} className={'chip' + (refTier === k ? ' on' : '')} aria-pressed={refTier === k} onClick={() => setRefTier(k)}>Option {k} · {tierCfg(state, k).name} <span className="pf-n">({refCount(k)})</span></button>)}</div>
        <p className="pf-tier"><b>{tierCfg(state, refTier).title}</b> <span className="mut">— {tierCfg(state, refTier).scope}</span></p>
        <div className="pf-acts">
          {canEdit && <label className={'btn sm pri' + (busy ? ' dis' : '')}>📷 Add photos to Option {refTier}<input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={e => { addRef([...(e.target.files || [])]); e.target.value = ''; }} /></label>}
          {refCount(refTier) > 0 && <><a className="btn sm" href={refLink(refTier)} target="_blank" rel="noopener">Open Option {refTier} page</a><button type="button" className="btn sm" onClick={() => copy(refLink(refTier))}>Copy link</button></>}
        </div>
        {refItems.length ? <div className="pf-grid">{refItems.map(it => tile(it, refItems))}</div> : <p className="mut pf-empty">No reference photos for Option {refTier} yet.</p>}
      </section>

      {canEdit && <section className="card">
        <h3>Page details</h3>
        <div className="pf-form">
          {sf('tagline', 'Line under your name', '', true)}{sf('phone', 'Phone (Call button)')}{sf('whatsapp', 'WhatsApp number', '91XXXXXXXXXX')}{sf('instagram', 'Instagram page', '@yourstudio or https://instagram.com/…')}
          {sf('address', 'Location (footer)')}{sf('email', 'Email (footer)', '', false, 'email')}{sf('facebook', 'Facebook page', 'https://facebook.com/…')}{sf('behance', 'Behance', 'https://behance.net/…')}
        </div>
        <div className="pf-acts"><button type="button" className="btn sm pri" disabled={!!busy} onClick={saveStudioDetails}>Save &amp; publish</button></div>
      </section>}

      {admin && <section className="card">
        <h3><span>GitHub connection <span className="mut sm">· {ghToken() ? '✓ connected on this device' : 'not connected on this device'}</span></span></h3>
        {ghToken() && !setup ? <>
          <p className="mut sm">Photos are published to your website. The key is kept only on this device.</p>
          <div className="pf-acts"><button type="button" className="btn sm" onClick={() => setSetup(true)}>Change key</button><button type="button" className="btn sm" onClick={disconnect}>Disconnect this device</button></div>
        </> : <>
          <p className="mut sm">One-time, about 2 minutes, on the laptop you will add photos from. Only the admin needs this — staff can still share the link.</p>
          <ol className="pf-steps">
            <li>Sign in to <b>github.com</b> (the interiordezignstudio-ai account).</li>
            <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a></li>
            <li>Name: <b>Dezign Studio – Our work</b>. Expiration: the longest offered.</li>
            <li>Repository access: <b>Only select repositories</b> → <b>WEB-APP</b>.</li>
            <li>Permissions → Repository permissions → <b>Contents</b> → <b>Read and write</b>.</li>
            <li>Press <b>Generate token</b>, copy it, paste below.</li>
          </ol>
          <div className="pf-lead"><input className="inp grow" type="password" autoComplete="off" aria-label="GitHub key" placeholder="github_pat_…" value={key} onChange={e => setKey(e.target.value)} /><button type="button" className="btn sm pri" onClick={connect}>Connect</button>{ghToken() && <button type="button" className="btn sm" onClick={() => setSetup(false)}>Cancel</button>}</div>
        </>}
      </section>}
      {!admin && <p className="foot">Only the admin can add or remove photos.</p>}

      {edit && <Dialog title={edit.type === 'video' ? 'Edit video' : 'Edit photo'} onClose={() => setEdit(null)}>
        <label className="fl"><small>Caption</small><input className="inp full" value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /></label>
        <label className="fl"><small>Room / category</small><CatSelect items={items} label="Room / category" value={edit.category} onValue={v => setEdit((x: any) => ({ ...x, category: v }))} /></label>
        <label className="fl"><small>Project</small><input className="inp full" list="pf-projects" value={edit.project} onChange={e => setEdit({ ...edit, project: e.target.value })} /></label>
        {edit.type === 'video' && <label className="fl"><small>Video link</small><input className="inp full" value={edit.url} onChange={e => setEdit({ ...edit, url: e.target.value })} /></label>}
        <div className="dlg-acts"><button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button><button type="button" className="btn pri" onClick={saveEdit}>Save &amp; publish</button></div>
      </Dialog>}
    </div>
  );
}
