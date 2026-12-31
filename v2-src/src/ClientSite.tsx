/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { getDateOffset, whatsappLink } from './lib/clients';
import {
  CK_TEMPLATE, PHASE_STATUSES, type PhaseDraft, type SiteVendorDraft, TL_COLORS, addDays, addItem, addStage, blankChecklist, daysBetween,
  deletePhase, depWaText, fmtDay, isoDay, loadChecklist, makeStandardTimeline, newPhase, phaseState, removeItem, removeSiteVendor, saveSiteVendor,
  savePhase, setPhaseStatus, shortDay, siteDeployments, siteRights, tickItem, tlRange, toggleConfirmed, timelineSpec, checklistSpec, setTlPdfVendors,
} from './lib/site';
import DocPreview from './DocPreview';
import type { Spec } from './lib/docspec';
import { Icon } from './icons';

const tel = (p: any) => 'tel:' + String(p || '').replace(/[^\d+]/g, '');

export default function ClientSite({ c, state, staff, perms }: { c: any; state: any; staff: any; perms: any }) {
  const r = siteRights(perms, staff);
  const [sub, setSub] = useState<string>(() => (['timeline', 'vendors', 'check'].includes(state.siteSub) ? state.siteSub : 'timeline'));
  const tl = c.timeline || []; const deps = siteDeployments(state, c); const ck = c.checklist || [];
  const tabs: [string, string, string][] = [['timeline', 'Timeline', String(tl.length)], ['vendors', 'Vendors on site', String(deps.filter(x => x.when !== 'done').length)], ['check', 'Checklist', ck.length ? `${ck.filter((x: any) => x.done).length}/${ck.length}` : '']];
  return (
    <div className="site">
      <div className="seg sub" role="tablist" aria-label="Site sections">
        {tabs.map(([k, l, n]) => <button type="button" role="tab" key={k} aria-selected={sub === k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>{l}{n && n !== '0' ? <b>{n}</b> : null}</button>)}
      </div>
      {sub === 'vendors' ? <SiteVendors c={c} state={state} staff={staff} r={r} deps={deps} /> : sub === 'check' ? <Checklist c={c} state={state} staff={staff} r={r} /> : <Timeline c={c} state={state} staff={staff} r={r} />}
    </div>
  );
}

function Timeline({ c, state, staff, r }: { c: any; state: any; staff: any; r: any }) {
  const tl = (c.timeline || []).slice().sort((a: any, b: any) => String(a.start).localeCompare(String(b.start)));
  const [start, setStart] = useState(c.startDate || getDateOffset(3));
  const [ed, setEd] = useState<{ id: string | null; orig: string; d: PhaseDraft } | null>(null);
  const [doc, setDoc] = useState<Spec | null>(null);
  const vById = (id: string) => (state.vendors || []).find((v: any) => v.id === id);
  const vnames = (p: any) => (p.vendorIds || []).map((id: string) => (vById(id) || {}).name).filter(Boolean).join(', ');
  const open = (p: any) => r.editSite && setEd({ id: p.id, orig: p.start, d: { name: p.name || '', start: p.start || '', end: p.end || '', status: p.status || 'Not started', vendorIds: (p.vendorIds || []).slice(), note: p.note || '', client: p.client !== false } });
  const dialog = ed && <PhaseForm c={c} state={state} staff={staff} ed={ed} close={() => setEd(null)} />;
  if (!tl.length) return (
    <section className="card"><h3>Project timeline</h3>
      <p className="mut sm">Plan each phase with dates and the vendors who will work on it. Share the timeline PDF with the client and track delays.</p>
      {r.editSite && <div className="irow end">
        <label className="fl"><small>Work starts on</small><input className="inp" type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
        <button type="button" className="btn pri" onClick={() => makeStandardTimeline(c.id, start)}>Create standard timeline (13 phases, ~60 days)</button>
        <button type="button" className="btn" onClick={() => setEd({ id: null, orig: '', d: newPhase(c) })}><Icon name="plus" size={16}/>Add phase myself</button>
      </div>}
      {dialog}
    </section>
  );
  const rng = tlRange(tl);
  const total = tl.reduce((a: number, p: any) => a + daysBetween(p.start, p.end) + 1, 0);
  const done = tl.filter((p: any) => p.status === 'Done').reduce((a: number, p: any) => a + daysBetween(p.start, p.end) + 1, 0);
  const delayed = tl.filter((p: any) => phaseState(p) === 'Delayed');
  const days = Math.max(1, daysBetween(rng.from, rng.to) + 1);
  const pct = (iso: string) => Math.max(0, Math.min(100, daysBetween(rng.from, iso) / days * 100));
  const today = isoDay(new Date());
  const ticks: string[] = []; for (let k = 0; k < days; k += 7) ticks.push(addDays(rng.from, k));
  return (
    <section className="card"><h3>Project timeline
      <span className="h-acts"><label className="chk-row sm"><input type="checkbox" checked={Boolean(state.tlPdfVendors)} onChange={e => setTlPdfVendors(e.target.checked)} /> Vendor names in PDF</label><button type="button" className="btn sm" onClick={() => setDoc(timelineSpec(state, c))}>Timeline PDF</button>{r.editSite && <button type="button" className="btn sm pri" onClick={() => setEd({ id: null, orig: '', d: newPhase(c) })}><Icon name="plus" size={16}/>Phase</button>}</span>
    </h3>
      <div className="kpis">
        <div className="card kpi k1"><small>Start</small><b className="sm">{fmtDay(rng.from)}</b></div>
        <div className="card kpi k2"><small>Handover</small><b className="sm">{fmtDay(rng.to)}</b></div>
        <div className="card kpi k4"><small>Progress</small><b>{total ? Math.round(done / total * 100) : 0}%</b></div>
        <div className="card kpi k3"><small>Delayed</small><b className={delayed.length ? 'late' : ''}>{delayed.length ? `${delayed.length} phase${delayed.length === 1 ? '' : 's'}` : 'None'}</b></div>
      </div>
      <div className="gantt" role="img" aria-label={`Timeline from ${fmtDay(rng.from)} to ${fmtDay(rng.to)}`}>
        <div className="g-row g-head"><span className="g-lab">Phase</span><span className="g-track">{ticks.map(t => <span key={t} className="g-tick" style={{ left: pct(t) + '%' }}>{shortDay(t)}</span>)}</span></div>
        {tl.map((p: any) => { const left = pct(p.start); const w = Math.max(1.2, (daysBetween(p.start, p.end) + 1) / days * 100); return (
          <div key={p.id} className="g-row"><span className="g-lab"><b>{p.name}</b><small>{shortDay(p.start)} – {shortDay(p.end)}</small></span>
            <span className="g-track"><i className="g-bar" style={{ left: left + '%', width: Math.min(w, 100 - left) + '%', background: TL_COLORS[phaseState(p)] }} />{today >= rng.from && today <= rng.to ? <i className="g-today" style={{ left: pct(today) + '%' }} /> : null}</span></div>
        ); })}
        <div className="g-legend">{Object.entries(TL_COLORS).map(([k, col]) => <span key={k}><i style={{ background: col }} />{k}</span>)}<span><i className="t" />Today</span></div>
      </div>
      <div className="tl-list">
        {tl.map((p: any) => { const s = phaseState(p); return (
          <div key={p.id} className="tl-row">
            <span className="dot" style={{ background: TL_COLORS[s] }} aria-hidden="true" />
            <div className="rt"><b>{p.name}{p.client === false ? <span className="tag">internal</span> : null}</b>
              <small>{shortDay(p.start)} – {shortDay(p.end)} · {daysBetween(p.start, p.end) + 1} days{vnames(p) ? ' · ' + vnames(p) : ''}{s === 'Delayed' ? <b className="late"> · delayed</b> : null}</small>
              {p.note ? <small>{p.note}</small> : null}</div>
            {r.editSite ? <>
              <select className="inp" aria-label={`Status of ${p.name}`} value={p.status || 'Not started'} onChange={e => setPhaseStatus(c.id, p.id, e.target.value)}>{PHASE_STATUSES.map(x => <option key={x}>{x}</option>)}</select>
              <button type="button" className="btn sm" onClick={() => open(p)}>Edit</button>
            </> : <span className="tag">{s}</span>}
          </div>
        ); })}
      </div>
      {dialog}
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
    </section>
  );
}

function PhaseForm({ c, state, staff, ed, close }: { c: any; state: any; staff: any; ed: { id: string | null; orig: string; d: PhaseDraft }; close: () => void }) {
  const [d, setD] = useState<PhaseDraft>(ed.d);
  const [shift, setShift] = useState(false);
  const vendors = (state.vendors || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const set = (k: keyof PhaseDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD(x => ({ ...x, [k]: e.target.value }));
  return (
    <Dialog title={ed.id ? 'Edit phase' : 'Add phase'} onClose={close}>
      <form onSubmit={e => { e.preventDefault(); if (savePhase(c.id, ed.id, ed.orig, d, shift)) close(); }}>
        <div className="fgrid">
          <label className="fl wide"><small>Phase / work *</small><input className="inp full" autoFocus value={d.name} onChange={set('name')} placeholder="e.g. False ceiling" /></label>
          <label className="fl"><small>Start</small><input className="inp full" type="date" value={d.start} onChange={set('start')} /></label>
          <label className="fl"><small>End</small><input className="inp full" type="date" value={d.end} onChange={set('end')} /></label>
          <label className="fl"><small>Status</small><select className="inp full" value={d.status} onChange={set('status')}>{PHASE_STATUSES.map(x => <option key={x}>{x}</option>)}</select></label>
          <div className="fl"><small>Days</small><span className="inp full ro">{daysBetween(d.start, d.end) + 1} days</span></div>
          <fieldset className="fl wide plain"><legend>Vendors / labour on site for this phase</legend>
            <div className="chips">{vendors.length ? vendors.map((v: any) => { const on = d.vendorIds.includes(v.id); return <button type="button" key={v.id} className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => setD(x => ({ ...x, vendorIds: on ? x.vendorIds.filter(y => y !== v.id) : [...x.vendorIds, v.id] }))}>{v.name}{v.trade ? ' · ' + v.trade : ''}</button>; }) : <span className="mut sm">Add vendors from “Vendors on site” or Payments first.</span>}</div>
          </fieldset>
          <label className="fl wide"><small>Note</small><input className="inp full" value={d.note} onChange={set('note')} placeholder="optional" /></label>
          <label className="chk-row wide"><input type="checkbox" checked={d.client} onChange={e => setD(x => ({ ...x, client: e.target.checked }))} /> Show this phase to the client (timeline PDF)</label>
          {ed.id && <label className="chk-row wide"><input type="checkbox" checked={shift} onChange={e => setShift(e.target.checked)} /> If the start date moves, move all later phases by the same number of days</label>}
        </div>
        <div className="dlg-acts">
          {ed.id && <button type="button" className="btn danger" onClick={() => { deletePhase(c.id, ed.id as string, staff); close(); }}>Delete phase</button>}
          <span className="sp" />
          <button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">Save</button>
        </div>
      </form>
    </Dialog>
  );
}

function SiteVendors({ c, state, staff, r, deps }: { c: any; state: any; staff: any; r: any; deps: any[] }) {
  const [ed, setEd] = useState<{ id: string | null; d: SiteVendorDraft } | null>(null);
  const [phaseEd, setPhaseEd] = useState<any>(null);
  const groups: [string, string][] = [['now', 'On site now'], ['soon', 'Coming in the next 14 days'], ['later', 'Later'], ['done', 'Finished']];
  const unassigned = (c.timeline || []).filter((p: any) => !(p.vendorIds || []).length && p.status !== 'Done');
  return (
    <section className="card"><h3>Vendors on site {r.editSite && <button type="button" className="btn sm pri" onClick={() => setEd({ id: null, d: { vendorId: '__new', nvName: '', nvPhone: '', trade: '', phaseId: '', work: '', from: getDateOffset(0), to: '' } })}><Icon name="plus" size={16}/>Add vendor</button>}</h3>
      {!deps.length && <p className="none">No vendors yet. Press “+ Add vendor” to add a carpenter, electrician, shop etc. working on this site. You can link them to a timeline phase or just list them.</p>}
      {groups.map(([k, label]) => { const l = deps.filter(x => x.when === k); return l.length ? (
        <div key={k}><h4 className="sub-h">{label}</h4>
          {l.map(x => (
            <div key={x.p.id + x.v.id} className={'dep' + (k === 'done' ? ' done' : '')}>
              <div className="rt"><b>{x.v.name}{x.v.trade ? <span className="mut"> · {x.v.trade}</span> : null}</b>
                <small>{x.p.name}{x.p.start ? ` · ${shortDay(x.p.start)}${x.p.end ? ' – ' + shortDay(x.p.end) : ' onwards'}` : ''}{x.v.phone ? ' · ' + x.v.phone : ''}</small></div>
              <span className="acts">
                {k !== 'done' && <button type="button" className={'tag btn-tag ' + (x.confirmed ? 'ok' : 'warn')} disabled={!r.editSite} aria-pressed={x.confirmed} onClick={() => toggleConfirmed(c.id, x.p.id, x.v.id)}>{x.confirmed ? '✓ Confirmed' : 'Not confirmed'}</button>}
                {x.v.phone && <a className="btn sm" href={tel(x.v.phone)}>Call</a>}
                {x.v.phone && k !== 'done' && <a className="btn sm" href={whatsappLink(x.v.phone) + '?text=' + encodeURIComponent(depWaText(state, c, x.extra ? { name: x.p.name, start: x.p.start, end: x.p.end } : x.p, x.v, staff))} target="_blank" rel="noopener">WhatsApp</a>}
                {x.extra && r.editSite && <>
                  <button type="button" className="btn sm" onClick={() => { const sv = (c.siteVendors || []).find((s: any) => s.id === x.p.id) || {}; setEd({ id: x.p.id, d: { vendorId: sv.vendorId || '', nvName: '', nvPhone: '', trade: '', phaseId: '', work: sv.work || '', from: sv.from || '', to: sv.to || '' } }); }}>Edit</button>
                  <button type="button" className="btn sm g" aria-label={`Remove ${x.v.name} from this site`} title="Remove from site" onClick={() => removeSiteVendor(c.id, x.p.id, staff)}>✕</button>
                </>}
              </span>
            </div>
          ))}
        </div>
      ) : null; })}
      {unassigned.length > 0 && r.editSite && <div><h4 className="sub-h">Phases without a vendor</h4>
        {unassigned.map((p: any) => <div key={p.id} className="dep"><div className="rt"><b>{p.name}</b><small>{shortDay(p.start)} – {shortDay(p.end)}</small></div><span className="acts"><button type="button" className="btn sm" onClick={() => setPhaseEd({ id: p.id, orig: p.start, d: { name: p.name || '', start: p.start || '', end: p.end || '', status: p.status || 'Not started', vendorIds: (p.vendorIds || []).slice(), note: p.note || '', client: p.client !== false } })}>Assign vendor</button></span></div>)}
      </div>}
      {ed && <SiteVendorForm c={c} state={state} ed={ed} close={() => setEd(null)} />}
      {phaseEd && <PhaseForm c={c} state={state} staff={staff} ed={phaseEd} close={() => setPhaseEd(null)} />}
    </section>
  );
}

function SiteVendorForm({ c, state, ed, close }: { c: any; state: any; ed: { id: string | null; d: SiteVendorDraft }; close: () => void }) {
  const [d, setD] = useState<SiteVendorDraft>(ed.d);
  const set = (k: keyof SiteVendorDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD(x => ({ ...x, [k]: e.target.value }));
  const vendors = (state.vendors || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const phases = (c.timeline || []).filter((p: any) => p.status !== 'Done');
  return (
    <Dialog title={ed.id ? 'Edit vendor on site' : 'Add vendor to site'} onClose={close}>
      <form onSubmit={e => { e.preventDefault(); if (saveSiteVendor(c.id, ed.id, d)) close(); }}>
        <div className="fgrid">
          <label className="fl wide"><small>Vendor / labour / shop *</small><select className="inp full" value={d.vendorId} onChange={set('vendorId')}>
            <option value="">— not decided —</option>{vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}<option value="__new">+ New vendor / shop name…</option>
          </select></label>
          {d.vendorId === '__new' && <>
            <label className="fl"><small>Vendor / shop name *</small><input className="inp full" autoFocus value={d.nvName} onChange={set('nvName')} /></label>
            <label className="fl"><small>Phone (optional)</small><input className="inp full" type="tel" inputMode="tel" value={d.nvPhone} onChange={set('nvPhone')} /></label>
          </>}
          <label className="fl wide"><small>Trade</small><input className="inp full" value={d.trade} onChange={set('trade')} placeholder="Carpenter, Electrician, Plumber… (for a new vendor)" /></label>
          {!ed.id && phases.length > 0 && <label className="fl wide"><small>Link to a timeline phase</small><select className="inp full" value={d.phaseId} onChange={set('phaseId')}>
            <option value="">— No, just add to this site —</option>{phases.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {shortDay(p.start)} – {shortDay(p.end)}</option>)}
          </select></label>}
          {!d.phaseId && <>
            <label className="fl wide"><small>Work on this site</small><input className="inp full" value={d.work} onChange={set('work')} placeholder="e.g. Wardrobe & kitchen carpentry" /></label>
            <label className="fl"><small>From</small><input className="inp full" type="date" value={d.from} onChange={set('from')} /></label>
            <label className="fl"><small>To (optional)</small><input className="inp full" type="date" value={d.to} onChange={set('to')} /></label>
          </>}
        </div>
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">{ed.id ? 'Save' : 'Add to site'}</button></div>
      </form>
    </Dialog>
  );
}

function Checklist({ c, state, staff, r }: { c: any; state: any; staff: any; r: any }) {
  const ck: any[] = c.checklist || [];
  const [pend, setPend] = useState(Boolean(state.ckPending));
  const [txt, setTxt] = useState<Record<string, string>>({});
  const [stage, setStage] = useState('');
  const [doc, setDoc] = useState<Spec | null>(null);
  const who = (email: string) => String(((state.staff || []).find((s: any) => s.email === email) || {}).name || email || '').split(/\s+/)[0];
  if (!ck.length) return (
    <section className="card"><h3>Site checklist</h3>
      <p className="mut sm">A stage-by-stage list so nothing is missed on site: before start, civil, electrical, plumbing, ceiling, carpentry, tiling, painting and handover. Tick items as they are done and print it for the site.</p>
      {r.editSite && <div className="irow"><button type="button" className="btn pri" onClick={() => loadChecklist(c.id)}>Load standard checklist ({Object.values(CK_TEMPLATE).reduce((a, l) => a + l.length, 0)} items)</button><button type="button" className="btn" onClick={() => blankChecklist(c.id)}>Start empty</button></div>}
    </section>
  );
  const stages = [...new Set(ck.map(x => x.stage))];
  const done = ck.filter(x => x.done).length;
  return (
    <section className="card"><h3>Site checklist · {done}/{ck.length} done
      <span className="h-acts"><label className="chk-row sm"><input type="checkbox" checked={pend} onChange={e => setPend(e.target.checked)} /> Pending only</label><button type="button" className="btn sm" onClick={() => setDoc(checklistSpec(state, c))}>Print / PDF</button></span>
    </h3>
      <div className="bar big" aria-hidden="true"><i style={{ width: (ck.length ? Math.round(done / ck.length * 100) : 0) + '%' }} /></div>
      {stages.map(stg => { const items = ck.filter(x => x.stage === stg); const sd = items.filter(x => x.done).length; const show = pend ? items.filter(x => !x.done) : items; return (
        <details key={stg} className="ck" open={sd < items.length || !pend}>
          <summary><b>{stg}</b><span className={sd === items.length ? 'amt in' : 'mut'}>{sd}/{items.length}{sd === items.length ? ' ✓' : ''}</span></summary>
          {show.length ? show.map(x => (
            <div key={x.id} className={'ck-it' + (x.done ? ' done' : '')}>
              <label><input type="checkbox" checked={Boolean(x.done)} onChange={e => tickItem(c.id, x.id, e.target.checked, staff)} /> <span>{x.text}</span></label>
              {x.done && x.by ? <small>{who(x.by)} · {shortDay(String(x.at || '').slice(0, 10))}</small> : null}
              {r.editSite && <button type="button" className="btn sm g" aria-label={`Remove item ${x.text}`} onClick={() => removeItem(c.id, x.id, staff)}>✕</button>}
            </div>
          )) : <p className="none">All done.</p>}
          {r.editSite && <form className="irow" onSubmit={e => { e.preventDefault(); if (addItem(c.id, stg, txt[stg] || '')) setTxt(t => ({ ...t, [stg]: '' })); }}>
            <input className="inp full" aria-label={`Add an item to ${stg}`} placeholder={`Add an item to ${stg}…`} value={txt[stg] || ''} onChange={e => setTxt(t => ({ ...t, [stg]: e.target.value }))} /><button type="submit" className="btn sm">Add</button>
          </form>}
        </details>
      ); })}
      {r.editSite && <form className="irow mt" onSubmit={e => { e.preventDefault(); if (addStage(c.id, stage)) setStage(''); }}>
        <input className="inp full" aria-label="New stage" placeholder="New stage, e.g. Wallpaper" value={stage} onChange={e => setStage(e.target.value)} /><button type="submit" className="btn sm"><Icon name="plus" size={16}/>Add stage</button>
      </form>}
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
    </section>
  );
}
