/* eslint-disable @typescript-eslint/no-explicit-any */
import WorkPicker from './WorkPicker';
import { includesWork, CIVIL_WORK } from './lib/renovation';
import { calendarAuto, calendarCreate, calendarDelete, calendarUpdate } from './lib/phone';
import { readStudio } from './lib/studio';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from './icons';
import { scoped, staffPerms } from './lib/access';
import { formatINR, formatLakhs, whenLabel, type Due } from './lib/home';
import {
  CALL_TEXT, CLOSED, LEAD_STAGES, MEETING_KINDS, NEXT_PRESETS, NOT_INTERESTED_REASONS, POSSESSION_OPTIONS, PROPERTY_OPTIONS, SCOPE_OPTIONS, SOURCES, STYLE_OPTIONS,
  EDITABLE_ACTIVITY, activityText, addLead, callerName, dayKey, dayTitle, isCallLike, isOutsideCaller, leadMatchesSource, leadOrigin, sourceOptions, atTime, calendarLink, changeLead, editLeadDetails, getDateOffset, lastCall, leadInfoRows, leadNext, leadCallBucket, localDT, missedInARow, normalizeLead,
  ordinal, parseDT, phoneDigits, quickTimes, saveFlow, saveLeadScope, suggestNoAnswerTime, type Flow,
} from './lib/leads';
import { saveStudio, toast } from './lib/save';
import { estRecords, leadEstimateId, newLeadEstimate, selectEstimate, summary } from './lib/boq';
import { OPEN_LEAD_EVENT, takeLeadIntent } from './lib/alerts';
import Dialog from './ui/Dialog';
import LeadImport from './LeadImport';
import { AddDiscussion, CallLog, EditEntry } from './LeadCalls';
import WaSend from './WaSend';
import { SiteReqEditor, SiteReqSection } from './SiteReq';
import MeetForm, { MeetFormSection } from './MeetForm';
import DocPreview from './DocPreview';
import { mfSend, mfSpec } from './lib/meetform';
import LeadFiles from './LeadFiles';
import { convertLead } from './lib/onboard';
import { openClientHint } from './lib/clients';

const initials = (n: string) => String(n || '').replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const DueTag = ({ d }: { d: Due }) => <span className={'tag' + (d.tone ? ' ' + d.tone : '')}>{d.text}</span>;

/** Opened from the ?quick=lead shortcut: the Leads screen starts with the New lead window. */
let newLeadHint = false;
export function openNewLeadHint() { newLeadHint = true; }
function takeNewLeadHint() { const h = newLeadHint; newLeadHint = false; return h; }

// The filters are kept while the app is open (switching tabs) and when the browser's Back button brings the
// page back; a reload (or opening the app fresh) starts at All open leads · All sources · Everyone's leads · Newest first.
const FILTER_KEY = 'ids_leads_filters';
const cameBack = (() => { try { const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined; return !!n && n.type === 'back_forward'; } catch { return false; } })();
const savedFilters: any = (() => { if (!cameBack) return {}; try { return JSON.parse(sessionStorage.getItem(FILTER_KEY) || '{}') || {}; } catch { return {}; } })();
let srcMemo = typeof savedFilters.src === 'string' ? savedFilters.src : 'ALL';
let stageMemo = typeof savedFilters.stage === 'string' ? savedFilters.stage : 'ALL';
let mineMemo = savedFilters.mine === true;
let sortMemo: 'new' | 'due' = savedFilters.sort === 'due' ? 'due' : 'new';
const keepFilters = () => { try { sessionStorage.setItem(FILTER_KEY, JSON.stringify({ src: srcMemo, stage: stageMemo, mine: mineMemo, sort: sortMemo })); } catch { /* ignore */ } };

import {StageStrip} from './ui/Atelier';
export default function Leads({ state, staff, go }: { state: any; staff: any; go: (id: string) => void }) {
  const perms = staffPerms(state, staff);
  const [q, setQ] = useState('');
  const [filtersOpen,showFilters]=useState(false);
  const [stage, setStageRaw] = useState(stageMemo);
  const setStage = (v: string) => { stageMemo = v; keepFilters(); setStageRaw(v); };
  const [src, setSrcRaw] = useState<string>(srcMemo);
  const setSrc = (v: string) => { srcMemo = v; keepFilters(); setSrcRaw(v); };
  const [mine, setMineRaw] = useState(mineMemo);
  const setMine = (v: boolean) => { mineMemo = v; keepFilters(); setMineRaw(v); };
  const [sort, setSortRaw] = useState<'new' | 'due'>(sortMemo);
  const setSort = (v: 'new' | 'due') => { sortMemo = v; keepFilters(); setSortRaw(v); };
  const [view, setView] = useState<'todo' | 'due' | 'called' | 'all'>(['todo', 'due', 'called', 'all'].includes(state.leadCallView) ? state.leadCallView : 'todo');
  const [open, setOpen] = useState<string | null>(null);
  const [flow, setFlow] = useState<{ id: string; start: string; meetingId?: string } | null>(null);
  const [adding, setAdding] = useState(() => takeNewLeadHint() && Boolean(perms.canEditLeads));
  const [importing, setImporting] = useState(false);
  const [callLog, setCallLog] = useState(false);
  const [wa, setWa] = useState<string | null>(null); // lead id, or '' for the saved-messages editor
  const [board, setBoard] = useState(state.leadViewMode === 'kanban');
  const [toolsOpen,showTools]=useState(false);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  // a reminder or new-lead pop-up asked to open a lead (lib/alerts.ts)
  useEffect(() => {
    const on = () => { const i = takeLeadIntent(); if (!i) return; if (i.start) { setOpen(null); setFlow({ id: i.id, start: i.start, meetingId: i.meetingId }); } else { setFlow(null); setOpen(i.id); } };
    on(); window.addEventListener(OPEN_LEAD_EVENT, on); return () => window.removeEventListener(OPEN_LEAD_EVENT, on);
  }, []);

  const team: any[] = state.staff || [];
  const name = (email: string) => (team.find(s => s.email === email) || {}).name || email || 'Unassigned';
  const all: any[] = useMemo(() => scoped(state, staff).leads.map((l: any) => normalizeLead(JSON.parse(JSON.stringify(l)))), [state, staff]);

  const srcGroups = sourceOptions(state, all);
  const srcOk = src === 'ALL' || srcGroups.some(g => g.opts.some(o => o[0] === src));
  const source = srcOk ? src : 'ALL';
  const search = q.toLowerCase(); const searching = !!search.trim();
  const filtered = all.filter(l => {
    const text = [l.name, l.location, l.ownerEmail, l.importBatch, l.possession, l.city, l.area, l.propertyType, l.startPlan, l.email, l.metaLeadId, l.property].join(' ').toLowerCase().includes(search) || String(l.phone || '').includes(search);
    const st = stage === 'ALL' ? l.stage !== 'Not Interested' : stage === 'DUE' ? (() => { const n = leadNext(l); return !!(n && n.at && new Date(n.at) <= new Date()); })() : l.stage === stage;
    const ow = !mine || String(l.ownerEmail || '').toLowerCase() === String(staff.email).toLowerCase();
    return text && st && ow && leadMatchesSource(state, l, source);
  });
  const counts = { todo: 0, due: 0, called: 0, all: filtered.length };
  const bucket = new Map(filtered.map(l => { const b = leadCallBucket(l); counts[b]++; return [l.id, b]; }));
  const shown = view === 'all' || searching ? filtered.slice() : filtered.filter(l => bucket.get(l.id) === view);
  const pos = new Map(all.map((l, i) => [l.id, i]));
  shown.sort((a, b) => {
    const won = (x: any) => (CLOSED.includes(x.stage) ? 1 : 0);
    if (won(a) !== won(b)) return won(a) - won(b);
    if (sort === 'due') { const at = (x: any) => { const n = leadNext(x); return n && n.at ? n.at : '9999'; }; return at(a).localeCompare(at(b)); }
    const t = (x: any) => Date.parse(x.createdAt || '') || 0;
    return (t(b) - t(a)) || ((pos.get(a.id) as number) - (pos.get(b.id) as number));
  });
  const hidden = staff.scope === 'Assigned Only' ? (state.leads || []).length - all.length : 0;
  const lead = open ? all.find(l => l.id === open) : null;
  const flowLead = flow ? all.find(l => l.id === flow.id) : null;
  const call = (l: any) => { setTimeout(() => setFlow({ id: l.id, start: 'outcome' }), 700); };
  const boqOk = perms.tabs.includes('boq');
  const toBoq = (l: any) => {
    const id = leadEstimateId(state, l) || (perms.canEditBoq ? newLeadEstimate(l) : '');
    if (!id) { toast('Could not create the estimate. Please try again.'); return; }
    selectEstimate(id); setOpen(null); go('boq');
  };
  const toClient = (l: any) => {
    const id = convertLead(l.id, staff); if (!id) { toast('Could not convert. Please try again.'); return; }
    setFlow(null); setOpen(null); openClientHint(id, 'overview'); go('clients');
    toast(`Converted ${l.name} to Client Hub & 3-Version Estimate!`);
  };
  // List / Board (saved on this device as in the studio app: leadViewMode)
  const showBoard = (on: boolean) => { setBoard(on); saveStudio(d => { const v = on ? 'kanban' : 'list'; if (d.leadViewMode === v) return false; d.leadViewMode = v; }); };
  const boardStages = LEAD_STAGES.filter(st => st !== 'Not Interested' || stage === 'Not Interested');
  const moveStage = (l: any, v: string) => changeLead(l.id, staff, (x, h) => { if (x.stage === v) return false; h.act({ type: 'stage', stage: v }); x.stage = v; }) && toast('Stage → ' + v);
  // select many → delete (with Undo)
  const canBulk = Boolean(perms.canEditLeads);
  const pickedNow = new Set([...picked].filter(id => all.some(l => l.id === id)));
  const togglePick = (id: string) => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const batch = source.startsWith('batch:') ? source.slice(6) : '';
  const bulkDelete = () => {
    const ids = new Set(pickedNow); const n = ids.size; if (!n || !canBulk) return;
    if (!window.confirm(`Delete ${n} lead${n === 1 ? '' : 's'}?\n\nThey will be removed from Leads (and from every device after Drive sync). Clients already onboarded are not affected. You can press Undo right after.`)) return;
    let removed: [number, any][] = [];
    const ok = saveStudio(d => { removed = []; (d.leads || []).forEach((l: any, i: number) => { if (ids.has(l.id)) removed.push([i, l]); }); if (!removed.length) return false; d.leads = d.leads.filter((l: any) => !ids.has(l.id)); });
    if (!ok) return;
    setPicked(new Set());
    toast(`${n} lead${n === 1 ? '' : 's'} deleted`, { label: 'Undo', run: () => saveStudio(d => { d.leads = d.leads || []; removed.forEach(([i, l]) => { if (!d.leads.some((x: any) => x.id === l.id)) d.leads.splice(Math.min(i, d.leads.length), 0, l); }); }) });
  };
  const pickBox = (l: any) => picking && <label className="lpick"><input type="checkbox" checked={pickedNow.has(l.id)} onChange={() => togglePick(l.id)} aria-label={'Select ' + l.name} /></label>;

  return (
    <div className="wrap leads" data-tools={toolsOpen} data-picking={picking}>
      <div className="ph">
        <button className="phone-tools" type="button" aria-expanded={toolsOpen} onClick={()=>showTools(!toolsOpen)}><Icon name={toolsOpen?'close':'more'} size={20}/>{toolsOpen?'Close':'Lead tools'}</button>
        <div><h1 className="ttl">Leads</h1><p className="pmut">Manage enquiries, calls and upcoming visits.</p></div>
        {!perms.canEditLeads && <span className="ph-acts"><button type="button" className="btn" onClick={() => setWa('')}>WhatsApp messages</button><button type="button" className="btn" onClick={() => setCallLog(true)}>Call log</button></span>}
        {perms.canEditLeads && <span className="ph-acts"><button type="button" className="btn" onClick={() => setWa('')}>WhatsApp messages</button><button type="button" className="btn" onClick={() => setCallLog(true)}>Call log</button><button type="button" className="btn" onClick={() => setImporting(true)}>Import leads</button><button type="button" className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" size={16}/>New lead</button></span>}
      </div>

      <StageStrip all={all} stage={stage} setStage={value=>{setStage(value);setView('all')}}/>
      <div className="card filters" data-expanded={filtersOpen}>
        <input className="inp" type="search" aria-label="Search leads" placeholder="Search leads or phone" value={q} onChange={e => setQ(e.target.value)} />
        <button type="button" className="btn filter-switch" aria-expanded={filtersOpen} onClick={()=>showFilters(!filtersOpen)}><Icon name="tune" size={16}/>Filters{[stage!=='ALL',source!=='ALL',mine,sort!=='new'].some(Boolean)&&<span className="count">{[stage!=='ALL',source!=='ALL',mine,sort!=='new'].filter(Boolean).length}</span>}</button>
        <select className="inp" aria-label="Stage" value={stage} onChange={e => setStage(e.target.value)}>
          <option value="ALL">All open leads</option><option value="DUE">Calls due now</option>
          {LEAD_STAGES.map(s => <option key={s} value={s}>{s === 'Not Interested' ? 'Not Interested (hidden)' : s}</option>)}
        </select>
        <select className="inp" aria-label="Source" value={source} onChange={e => setSrc(e.target.value)}>
          <option value="ALL">All sources</option>
          {srcGroups.map(g => <optgroup key={g.label} label={g.label}>{g.opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</optgroup>)}
        </select>
        <select className="inp" aria-label="Owner" value={mine ? 'MINE' : 'ALL'} onChange={e => setMine(e.target.value === 'MINE')}><option value="ALL">Everyone's leads</option><option value="MINE">Only my leads</option></select>
        <select className="inp" aria-label="Sort" value={sort} onChange={e => setSort(e.target.value as any)}><option value="new">Newest first</option><option value="due">Next call due first</option></select>
      </div>

      {hidden > 0 && <p className="note">Showing only leads assigned to you. {hidden} other studio lead{hidden === 1 ? ' is' : 's are'} hidden.</p>}
      <div className="chips views" role="tablist" aria-label="Which leads to show">
        {([['todo', 'To call'], ['due', 'Follow-ups due'], ['called', 'Called'], ['all', 'All leads']] as const).map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={view === k} className={'chip' + (view === k ? ' on' : '')} onClick={() => setView(k)}>{t} <b>{counts[k]}</b></button>
        ))}
        <span className="hint">{searching ? 'Searching all leads' : view === 'todo' ? 'New leads not called yet. A lead leaves this list when you log a call.' : view === 'due' ? 'Called before, and the next call is due now.' : view === 'called' ? 'Called leads waiting for their next follow-up.' : ''}</span>
        <span className="sp" />
        <span className="seg" role="group" aria-label="Layout"><button type="button" className={board ? '' : 'on'} aria-pressed={!board} onClick={() => showBoard(false)}><Icon name="list" size={16}/>List</button><button type="button" className={board ? 'on' : ''} aria-pressed={board} onClick={() => showBoard(true)}><Icon name="board" size={16}/>Board</button></span>
        {canBulk && <button type="button" className="btn sm" onClick={() => { setPicking(!picking); setPicked(new Set()); }}>{picking ? 'Done selecting' : 'Select & delete'}</button>}
      </div>

      {picking && <div className="card bulkbar" role="region" aria-label="Selected leads">
        <div><b>{pickedNow.size} lead{pickedNow.size === 1 ? '' : 's'} selected</b><small>{batch ? `Showing uploaded list “${batch}”. Press “Select all shown” to delete the whole list.` : 'Tip: pick an uploaded list in the “All sources” filter, then “Select all shown” to delete that whole upload.'}</small></div>
        <span className="bulk-acts">
          <button type="button" className="btn sm" disabled={!shown.length} onClick={() => setPicked(p => new Set([...p, ...shown.map(l => l.id)]))}>Select all shown ({shown.length})</button>
          <button type="button" className="btn sm" disabled={!pickedNow.size} onClick={() => setPicked(new Set())}>Clear</button>
          <button type="button" className="btn sm danger" disabled={!pickedNow.size} onClick={bulkDelete}>Delete selected{pickedNow.size ? ` (${pickedNow.size})` : ''}</button>
          <button type="button" className="btn sm" onClick={() => { setPicking(false); setPicked(new Set()); }}>Done</button>
        </span>
      </div>}

      {board ? <div className="kanban" aria-label="Leads board">
        {boardStages.map(st => { const col = shown.filter(l => l.stage === st); return (
          <section className="kcol" key={st} aria-label={st}>
            <h3>{st}<span className="count">{col.length}</span></h3>
            {col.map(l => { const nx = leadNext(l); const d = nx && nx.at ? whenLabel(nx.at) : null; return (
              <div className={'card kcard' + (pickedNow.has(l.id) ? ' picked' : '')} key={l.id}>
                {pickBox(l)}
                <button type="button" className="rt lname" onClick={() => setOpen(l.id)}><b>{l.name}</b></button>
                {d && <small className={'kdue ' + (d.tone || '')}>{nx.label} · {d.text}</small>}
                <small>{[l.property, l.location].filter(Boolean).join(' • ')}</small>
                {l.possession && <span className="tag poss">🔑 {l.possession}</span>}
                {perms.canSeeMoney && l.budget ? <b className="kamt">{formatLakhs(l.budget)}</b> : null}
                <select className="inp" aria-label={'Stage for ' + l.name} value={l.stage} disabled={!perms.canEditLeads} onChange={e => moveStage(l, e.target.value)}>{boardStages.map(x => <option key={x} value={x}>{x}</option>)}</select>
              </div>
            ); })}
          </section>
        ); })}
      </div> : <section className="card list" aria-label="Leads">
        {shown.length>0 && <div className="lead-strip"><b>{board?'Board':view==='todo' && !searching?'Call queue':view==='due' && !searching?'Follow-ups due':view==='called' && !searching?'Called leads':'Enquiries'}</b><span className="count">{shown.length}</span><small>Stage &amp; follow-up{perms.canSeeMoney?' · Budget':''}</small></div>}
        {shown.length ? shown.map(l => {
          const closed = CLOSED.includes(l.stage); const nx = leadNext(l);
          const org = leadOrigin(state, l);
          const due: Due | null = !closed && nx && nx.at ? whenLabel(nx.at) : (!closed ? { text: 'Call now', tone: 'today' } : null);
          return (
            <div className={'lrow' + (pickedNow.has(l.id) ? ' picked' : '')} key={l.id}>
              {picking ? pickBox(l) : <span className="av" aria-hidden="true">{initials(l.name)}</span>}
              <button type="button" className="rt lname" onClick={() => setOpen(l.id)}>
                <b>{l.name}</b><small>{[l.property, l.location].filter(Boolean).join(' · ') || l.phone || ''}</small>
              </button>
              <span className="lmeta"><span className="lead-status">
                {org && <span className={'tag src-' + org.tone} title={org.title}>{org.text}</span>}
                <span className="tag stage-tag" data-stage={l.stage}>{l.stage === 'Closed Won' ? 'Won' : l.stage}</span>
                {due && <DueTag d={due} />}
                </span>{perms.canSeeMoney && l.budget ? <span className="tag amt">{formatLakhs(l.budget)}</span> : null}
              </span>
              {!closed && <span className="lacts">
                {l.phone && <a className="btn icon g" href={'tel:' + phoneDigits(l.phone)} onClick={() => call(l)} aria-label={'Call ' + l.name}><Icon name="phone" size={17} /></a>}
                <button type="button" className="btn sm" onClick={() => setFlow({ id: l.id, start: 'outcome' })}>Log call</button>
              </span>}
            </div>
          );
        }) : <p className="none">{view === 'todo' && !searching && counts.all ? 'All caught up — no new leads waiting for a first call. Tap Follow-ups due or Called to see the rest.' : view === 'due' && !searching && counts.all ? 'No follow-ups due right now.' : 'No leads match.'}</p>}
      </section>}

      {lead && !flow && <LeadDetail state={state} l={lead} perms={perms} staff={staff} team={team} name={name} close={() => setOpen(null)} startFlow={(s, mid) => setFlow({ id: lead.id, start: s, meetingId: mid })} onCall={() => call(lead)} onWa={() => setWa(lead.id)} onBoq={boqOk && (perms.canEditBoq || leadEstimateId(state, lead)) ? () => toBoq(lead) : undefined} onConvert={() => toClient(lead)} />}
      {flowLead && flow && <CallFlow l={flowLead} start={flow.start} meetingId={flow.meetingId} state={state} staff={staff} team={team} money={perms.canSeeMoney} close={() => setFlow(null)} onConvert={() => toClient(flowLead)} />}
      {wa !== null && <WaSend state={state} staff={staff} ctx={wa ? { kind: 'lead', id: wa } : null} close={() => setWa(null)} />}
      {callLog && <CallLog state={state} staff={staff} close={() => setCallLog(false)} openLead={id => setOpen(id)} />}
      {importing && <LeadImport state={state} staff={staff} close={() => setImporting(false)} done={batch => { if (batch) { setSrc('batch:' + batch); setStage('ALL'); setQ(''); } }} />}
      {adding && <NewLead staff={staff} team={team} money={perms.canSeeMoney} close={() => setAdding(false)} />}
    </div>
  );
}

function ScopePicker({selected,change}:{selected:string[];change:(v:string[])=>void}) {
  const other=selected.filter(name=>!includesWork(SCOPE_OPTIONS,name)&&!includesWork(CIVIL_WORK,name));
  return <WorkPicker label="Project scope" options={[...SCOPE_OPTIONS,...new Set(other)]} selected={selected} change={change}/>;
}

function LeadDetail({ state, l, perms, staff, team, name, close, startFlow, onCall, onWa, onConvert, onBoq }: { onConvert: () => void; onBoq?: () => void; l: any; perms: any; staff: any; team: any[]; name: (e: string) => string; close: () => void; startFlow: (s: string, meetingId?: string) => void; onCall: () => void; onWa: () => void; state: any }) {
  const [scopeEdit,setScopeEdit]=useState<string[]|null>(null);
  const [sr, setSr] = useState(false);
  const [mf, setMf] = useState(false); const [mfDoc, setMfDoc] = useState<any>(null);
  const closed = CLOSED.includes(l.stage); const nx = leadNext(l); const due = nx && nx.at ? whenLabel(nx.at) : null;
  const r = l.requirements || {};
  const upcoming = (l.meetings || []).filter((m: any) => m.status === 'scheduled').sort((a: any, b: any) => String(a.start).localeCompare(String(b.start)));
  const setStage = (v: string) => changeLead(l.id, staff, (x, h) => { if (x.stage === v) return false; h.act({ type: 'stage', stage: v }); x.stage = v; }) && toast('Stage → ' + v);
  const setOwner = (v: string) => changeLead(l.id, staff, x => { if (x.ownerEmail === v) return false; x.ownerEmail = v; }) && toast('Lead given to ' + name(v));
  const reopen = () => changeLead(l.id, staff, (x, h) => { x.stage = 'Interested'; h.act({ type: 'stage', stage: 'Interested' }); h.next(x, 'followup', localDT(atTime(1, 11)), 'Follow up'); }) && toast('Lead re-opened');
  const lc = lastCall(l);
  const [disc, setDisc] = useState(false);
  const [editAct, setEditAct] = useState<string | null>(null);
  const hist = (l.activities || []).slice().sort((a: any, b: any) => String(b.at).localeCompare(String(a.at)));
  const editing = editAct ? hist.find((a: any) => a.id === editAct) : null;
  const calls = hist.filter(isCallLike).length;
  return (
    <Dialog title={l.name} onClose={close} wide>
      <div className="ld-top">
        <span className={'tag' + (l.stage === 'Closed Won' ? ' ok' : l.stage === 'Not Interested' ? '' : ' today')}>{l.stage}</span>
        <span className="pmut0">{[l.source, 'assigned to ' + name(l.ownerEmail)].filter(Boolean).join(' · ')}</span>
        <span className="sp" />
        {l.phone && <a className="btn sm" href={'tel:' + phoneDigits(l.phone)} onClick={closed ? undefined : onCall}><Icon name="phone" size={15} />Call</a>}
        {l.phone && <button type="button" className="btn sm" onClick={onWa}>WhatsApp</button>}
      </div>

      {!closed ? (
        <div className={'ld-next' + (due && due.tone ? ' ' + due.tone : '')}>
          <div><small>Next</small><b>{nx.label || 'Follow up'}</b><span>{due ? due.text : 'not scheduled'}</span>{nx.note && <span className="pre">{nx.note}</span>}</div>
          {perms.canEditLeads && <button type="button" className="btn sm" onClick={() => startFlow('edit_next')}>Edit follow-up</button>}
        </div>
      ) : l.stage === 'Not Interested' ? (
        <div className="ld-next"><div><small>Not interested</small><b>{l.lostReason || 'No reason given'}</b></div><button type="button" className="btn sm" onClick={reopen}>Re-open lead</button></div>
      ) : null}

      {!closed && <div className="ld-acts">
        <button type="button" className="btn pri" onClick={() => startFlow('outcome')}>Log call</button>
        <button type="button" className="btn" onClick={() => startFlow('meeting')}>Book meeting</button>
        {onBoq && <button type="button" className="btn" onClick={onBoq}>{leadEstimateId(state, l) ? 'Open BOQ' : 'Make BOQ'}</button>}
        <button type="button" className="btn" onClick={() => startFlow('estimate')}>Estimate sent</button>
        {perms.canEditLeads && <button type="button" className="btn" onClick={onConvert}>Convert to client</button>}
      </div>}
      {lc && <p className="pmut0">Last call by <b>{name(lc.by)}</b> · {CALL_TEXT[lc.outcome] || 'Spoke'}{lc.outcome === 'no_answer' && missedInARow(l) > 1 ? ` (${missedInARow(l)} in a row)` : ''} · {whenLabel(lc.at).text.replace(/^0 min late$/, 'just now').replace(' late', ' ago')}</p>}

      <div className="facts">
        <div><small>Phone number</small><span>{l.phone ? <a href={'tel:' + phoneDigits(l.phone)}>{l.phone}</a> : <em>Not given</em>}</span></div>
        {leadInfoRows(l, perms.canSeeMoney).map(([k, v]) => <div key={k}><small>{k}</small><span>{v || <em>Not given</em>}</span></div>)}
      </div>

      {perms.canEditLeads && (
        <div className="add-row wrapit ld-edit">
          <label className="fl"><small>Stage</small><select className="inp" value={l.stage} onChange={e => setStage(e.target.value)}>{LEAD_STAGES.map(s => <option key={s}>{s}</option>)}</select></label>
          <label className="fl"><small>Owner</small><select className="inp" value={l.ownerEmail || ''} onChange={e => setOwner(e.target.value)}>{!l.ownerEmail && <option value="">Unassigned</option>}{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}</select></label>
          <span className="sp" />
          <button type="button" className="btn sm" onClick={() => startFlow('edit_lead')}>Edit details</button>
        </div>
      )}

      {upcoming.length > 0 && <div className="ld-sec"><h3>Meetings</h3>{upcoming.concat((l.meetings || []).filter((m: any) => m.status !== 'scheduled').slice(0, 3)).map((m: any) => {
        const st = parseDT(m.start); const past = Boolean(st && st < new Date()); const on = m.status === 'scheduled';
        return (
          <div className="ld-meet" key={m.id}>
            <span className="rt"><b>{m.kind} <span className={'tag' + (on ? ' today' : m.status === 'done' ? ' ok' : '')}>{({ scheduled: 'Booked', done: 'Done', no_show: 'No-show', cancelled: 'Cancelled', rescheduled: 'Moved' } as any)[m.status] || m.status}</span></b>
              <small>{whenLabel(m.start).text} · {m.duration || 60} min{m.location ? ' · ' + m.location : ''}</small>
              {m.meetLink && <a href={m.meetLink} target="_blank" rel="noopener">Join Google Meet ↗</a>}</span>
            {on && <span className="ld-meet-acts">
              {past && <button type="button" className="btn sm pri" onClick={() => startFlow('meeting_outcome', m.id)}>How did it go?</button>}
              <button type="button" className="btn sm" onClick={() => startFlow('meeting', m.id)}>Reschedule</button>
              {m.calEventId ? (m.calLink ? <a className="btn sm" href={m.calLink} target="_blank" rel="noopener">In Calendar ↗</a> : null) : <a className="btn sm" href={calendarLink(l, m)} target="_blank" rel="noopener">Add to Calendar</a>}
              {!past && <button type="button" className="btn sm" onClick={() => startFlow('meeting_outcome', m.id)}>Outcome</button>}
            </span>}
          </div>
        );
      })}</div>}
      {l.estimate && <div className="ld-sec"><h3>Estimate</h3><p className="pmut0">Sent {l.estimate.sentDate || ''}{perms.canSeeMoney && l.estimate.amount ? ' · ' + formatINR(l.estimate.amount) : ''}{l.estimate.estNo ? ' · ' + l.estimate.estNo : ''} · by {name(l.estimate.by)}</p></div>}
      {(perms.canEditLeads || r.scope?.length || r.style || r.decisionMaker || r.notes) ? <div className="ld-sec">
        <div className="ld-sec-h"><h3>Requirements</h3>
          {perms.canEditLeads && <button type="button" className="btn sm" onClick={()=>setScopeEdit(r.scope||[])}>
            {r.scope?.length?'Edit requirements':'+ Add requirements'}
          </button>}
        </div>
        <p className="pmut0">{[r.scope?.join(', '), r.style && r.style !== 'Not decided' ? r.style : '', r.decisionMaker ? 'Decides: ' + r.decisionMaker : '', r.notes].filter(Boolean).join(' · ')||'Choose rooms, finishes and civil work.'}</p>
      </div> : null}
      <MeetFormSection l={l} open={() => setMf(true)} preview={() => setMfDoc(mfSpec(state, l, staff, name))} send={() => mfSend(state, l, staff, name)} />
      <SiteReqSection state={state} l={l} staff={staff} name={name} edit={() => setSr(true)} />
      <LeadFiles l={l} staff={staff} canEdit={perms.canEditLeads !== false} />
      {l.notes && <div className="ld-sec"><h3>Notes</h3><p className="pre pmut0">{l.notes}</p></div>}
      <div className="ld-sec">
        <div className="ld-sec-h"><h3>Calls &amp; discussions <span className="mut">· {calls} call{calls === 1 ? '' : 's'}</span></h3>{perms.canEditLeads && <button type="button" className="btn sm pri" onClick={() => setDisc(true)}><Icon name="plus" size={16}/>Add call / discussion</button>}</div>
        {hist.length ? hist.map((a: any, i: number) => (
          <div key={a.id}>
            {(i === 0 || dayKey(a.at) !== dayKey(hist[i - 1].at)) && <div className="hist-day">{dayTitle(a.at)}</div>}
            <div className="hist"><b>{activityText(a)}</b>
              <small><span className={'ctag' + (isOutsideCaller(a) ? ' outside' : '')}>{isCallLike(a) ? '📞' : '👤'} {callerName(team, a)}{isOutsideCaller(a) ? ' (not in team)' : ''}</span> · {new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{a.editedBy ? ` · edited by ${name(a.editedBy).split(/\s+/)[0]}` : ''}
                {perms.canEditLeads && EDITABLE_ACTIVITY.includes(a.type) && <> · <button type="button" className="linkbtn hist-edit" onClick={() => setEditAct(a.id)}>Edit</button></>}</small>
              {a.note && a.type !== 'details' ? <span className="pre">{a.note}</span> : a.type === 'details' ? <span>{a.note}</span> : null}
            </div>
          </div>
        )) : <p className="none">No calls yet. Use “+ Add call / discussion” to record one, also for earlier dates.</p>}
      </div>
      {scopeEdit && perms.canEditLeads && <Dialog title="Requirements" onClose={()=>setScopeEdit(null)}>
        <p className="flow-q">What does {l.name} need?</p>
        <ScopePicker selected={scopeEdit} change={setScopeEdit}/>
        <div className="dlg-acts">
          <button type="button" className="btn" onClick={()=>setScopeEdit(null)}>Cancel</button>
          <button type="button" className="btn pri" onClick={()=>{
            if(!saveLeadScope(l.id,staff,scopeEdit)){toast('Could not save requirements. Try again.');return}
            setScopeEdit(null);toast('Requirements saved');
          }}>Save requirements</button>
        </div>
      </Dialog>}
      {sr && <SiteReqEditor l={l} staff={staff} close={() => setSr(false)} />}
      {mf && <MeetForm state={state} l={l} staff={staff} name={name} close={() => setMf(false)} />}
      {mfDoc && <DocPreview state={state} spec={mfDoc} close={() => setMfDoc(null)} />}
      {disc && <AddDiscussion l={l} staff={staff} team={team} close={() => setDisc(false)} />}
      {editing && <EditEntry l={l} a={editing} staff={staff} team={team} close={() => setEditAct(null)} />}
    </Dialog>
  );
}

function TimePick({ kind, value, set }: { kind: string; value: string; set: (v: string) => void }) {
  return (
    <>
      <div className="chips">{quickTimes(kind).map(([label, d]) => { const at = localDT(d); return <button type="button" key={label} className={'chip' + (at === value ? ' on' : '')} aria-pressed={at === value} onClick={() => set(at)}>{label}</button>; })}</div>
      <input type="datetime-local" className="inp full" aria-label="Date and time" value={value} onChange={e => set(e.target.value)} />
    </>
  );
}

const BigChoice = ({ items, pick }: { items: [string, string, string][]; pick: (k: string) => void }) => (
  <div className="big">{items.map(([k, t, s]) => <button type="button" key={k} className="g" onClick={() => pick(k)}><b>{t}</b><small>{s}</small></button>)}</div>
);

function CallFlow({ l, start, meetingId, state, staff, team, money, close, onConvert }: { onConvert: () => void; l: any; start: string; meetingId?: string; state: any; staff: any; team: any[]; money: boolean; close: () => void }) {
  const r = l.requirements || {};
  const mt = meetingId ? (l.meetings || []).find((x: any) => x.id === meetingId) || null : null;
  const fromMeet = (m: any): Partial<Flow> => (m ? { kind: m.kind || 'Site visit', when: m.start || '', duration: m.duration || 60, location: m.location } : {});
  const estAmt = (id: string) => { const b = (state.boqs || {})[id]; if (!b || !b.versions) return 0; const v = b.versions[b.approvedVersion || b.activeVersion || 'A']; return v ? Math.round(summary(v).grandTotal) : 0; };
  const [step, setStep] = useState(start === 'meet_resched' ? 'meeting' : start);
  const [hist, setHist] = useState<string[]>(['meet_done', 'meet_noshow', 'meet_resched'].includes(start) && mt ? ['meeting_outcome'] : []);
  const [f, setF] = useState<Flow>(() => {
    const nx = leadNext(l) || ({} as any);
    if (start === 'edit_next') return { step: start, when: nx.at || localDT(atTime(1, 11)), note: (l.next && l.next.note) || '', label: nx.label || 'Follow up', owner: l.ownerEmail || '' };
    if (start === 'estimate') { const linked = (state.clients || []).find((c: any) => c.name === l.name); const estId = linked && (state.boqs || {})[linked.id] ? linked.id : leadEstimateId(state, l); return { step: start, when: localDT(atTime(3, 11)), note: '', estId, amount: estId ? estAmt(estId) : '', sentDate: getDateOffset(0) }; }
    if (start === 'meet_done') return { step: start, when: localDT(atTime(2, 11)), note: '' };
    if (start === 'meet_noshow' || start === 'meet_cancel') return { step: start, when: localDT(quickTimes('call')[0][1]), note: '' };
    if ((start === 'meeting' || start === 'meet_resched') && mt) return { step: start, note: '', duration: 60, ...fromMeet(mt) } as Flow;
    return { step: start, when: '', note: '', owner: start === 'outcome' ? staff.email : undefined, kind: 'Site visit', duration: 60, scope: r.scope || [],
      req: { propertyType: r.propertyType || l.property || '', area: r.area || l.location || '', budgetLakhs: r.budgetLakhs || (l.budget ? Math.round(l.budget / 100000 * 10) / 10 : ''), possession: r.possession || l.possession || '', style: r.style || 'Not decided', decisionMaker: r.decisionMaker || '', notes: r.notes || '' } };
  });
  const [booked, setBooked] = useState<any>(null);
  const [calOn, setCalOn] = useState(true); const [invite, setInvite] = useState(false); const [gOpen, setGOpen] = useState(!document.getElementById('ids-test-bar'));
  const isCall = start === 'outcome';
  const set = (p: Partial<Flow>) => setF(x => ({ ...x, ...p }));
  const go = (s: string, p: Partial<Flow> = {}) => {
    const when = s === 'no_answer' ? suggestNoAnswerTime(l) : ['later'].includes(s) ? localDT(atTime(3, 11)) : ['considering', 'negotiating', 'meet_done'].includes(s) ? localDT(atTime(2, 11)) : ['meet_noshow', 'meet_cancel'].includes(s) ? localDT(quickTimes('call')[0][1]) : '';
    setHist(h => [...h, step]); setStep(s); set({ when, ...p });
  };
  const back = () => { if (!hist.length) { close(); return; } setStep(hist[hist.length - 1]); setHist(h => h.slice(0, -1)); set({ when: '' }); };
  const afterEstimate = ['Estimate Sent', 'Negotiation'].includes(l.stage);
  const save = () => {
    if (['no_answer', 'callback', 'later', 'considering', 'negotiating', 'meeting', 'edit_next', 'meet_done', 'meet_noshow', 'meet_cancel', 'estimate'].includes(step) && !f.when) { toast('Pick a date & time'); return; }
    const res = saveFlow(l.id, staff, team.map(s => s.email), { ...f, step, req: undefined, fromCall: isCall && step === 'meeting' }, { meetingId, boqs: state.boqs });
    if (!res.msg) { toast('Could not save. Please try again.'); return; }
    if (step === 'ready') { onConvert(); return; }
    if (step === 'meeting' && res.meeting) {
      const m = res.meeting; const wantCal = calendarAuto() && calOn;
      if (wantCal) { // straight into the studio's Google Calendar (as the studio app)
        close();
        (async () => {
          let msg = res.msg;
          try {
            const cur = (((readStudio() || {}).leads || []).find((x: any) => x.id === l.id) || res.lead);
            const cm = (cur.meetings || []).find((x: any) => x.id === m.id) || m;
            if (!cm.calEventId) { const ids = await calendarCreate(state, cur, cm, invite); changeLead(l.id, staff, lx => { const mm = (lx.meetings || []).find((x: any) => x.id === m.id); if (!mm) return false; Object.assign(mm, ids); }); }
            else await calendarUpdate(cur, cm);
            msg += ' · added to Google Calendar';
          } catch (err: any) { msg += ` · Calendar: ${(err && err.message) || 'could not add'}`; }
          toast(msg);
        })();
        return;
      }
      // open Google Calendar now, while the tap still counts as the user's own action (pop-up blockers allow it)
      let opened = false;
      if (gOpen) { try { const w = window.open(calendarLink(res.lead, m), '_blank'); if (w) { try { w.opener = null; } catch { /* ignore */ } opened = true; } } catch { opened = false; } }
      if (!gOpen && document.getElementById('ids-test-bar')) { toast(res.msg + ' · Review in Calendar'); close(); return; }
      toast(res.msg); setBooked({ lead: res.lead, m, opened }); return;
    }
    if (step === 'meet_cancel' && mt && mt.calEventId && calendarAuto()) { const id = mt.id; calendarDelete(mt).then(() => changeLead(l.id, staff, lx => { const mm = (lx.meetings || []).find((x: any) => x.id === id); if (!mm) return false; mm.calEventId = ''; })).catch(() => {}); }
    toast(res.msg);
    close();
  };
  const head = <div className="flow-lead"><b>{l.name}</b><span>{[l.phone, l.location].filter(Boolean).join(' · ')}</span></div>;
  const note = (ph = 'Anything worth remembering') => <label className="fl"><small>Note (optional)</small><textarea className="inp full ta" rows={2} placeholder={ph} value={f.note} onChange={e => set({ note: e.target.value })} /></label>;
  const ownerRow = isCall && <label className="fl"><small>Lead owner</small><select className="inp full" value={f.owner} onChange={e => set({ owner: e.target.value })}>{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}</select></label>;
  const actions = (label = 'Save') => <>{ownerRow}<div className="dlg-acts"><button type="button" className="btn" onClick={back}>{hist.length ? 'Back' : 'Cancel'}</button><button type="button" className="btn pri" onClick={save}>{label}</button></div></>;

  if (booked) return (
    <Dialog title="Meeting booked" onClose={close}>
      {head}
      <p className="pmut0">{booked.m.kind} · {whenLabel(booked.m.start).text}. {booked.opened ? <>Google Calendar opened in a new tab. Press <b>Save</b> there.</> : 'Add it to Google Calendar so nobody forgets.'}</p>
      {booked.opened && <p className="mut sm">Tab didn't open? Use the button below.</p>}
      <div className="dlg-acts">
        <a className="btn pri" href={calendarLink(booked.lead, booked.m)} target="_blank" rel="noopener">Add to Google Calendar</a>
        <button type="button" className="btn" onClick={close}>Done</button>
      </div>
    </Dialog>
  );

  let title = ''; let body: React.ReactNode = null;
  if (step === 'outcome') {
    title = 'Log a call';
    body = <><div className="flow-q">How did the call go?</div>
      <BigChoice pick={k => go(k)} items={[['no_answer', "Didn't pick up", 'No answer / switched off'], ['callback', 'Busy · call later', 'They asked to call back'], ['picked', 'Picked up', 'Spoke with them']]} />
      {missedInARow(l) > 0 && <p className="pmut0">{missedInARow(l)} unanswered call{missedInARow(l) === 1 ? '' : 's'} in a row so far.</p>}</>;
  } else if (step === 'no_answer' || step === 'callback') {
    title = step === 'no_answer' ? 'No answer' : 'Call back later';
    body = <><div className="flow-q">{step === 'no_answer' ? 'When should we try again?' : 'When did they ask us to call back?'}</div>
      <TimePick kind={step === 'no_answer' ? 'call' : 'callback'} value={f.when} set={v => set({ when: v })} />
      {step === 'no_answer' && <p className="pmut0">This will be the {ordinal(missedInARow(l) + 1)} unanswered call.</p>}
      {note(step === 'no_answer' ? 'e.g. switched off, rang out' : 'e.g. in a meeting, driving')}{actions('Save call')}</>;
  } else if (step === 'picked') {
    title = 'They picked up';
    body = <><div className="flow-q">What did they say?</div>
      <BigChoice pick={k => go(k)} items={[...(afterEstimate ? [['considering', 'Still considering', 'Follow up again later'], ['negotiating', 'Negotiating', 'Discussing price / scope'], ['ready', 'Ready to book', 'Convert to client']] : [['requirements', 'Interested', 'Note requirements & book a meeting']]) as [string, string, string][], ['not_interested', 'Not interested', 'Hide from the leads list']]} /></>;
  } else if (step === 'not_interested') {
    title = 'Not interested';
    body = <><div className="flow-q">Why? <span className="pmut0">(helps you see which leads waste time)</span></div>
      <div className="chips">{NOT_INTERESTED_REASONS.map(x => <button type="button" key={x} className={'chip' + (f.reason === x ? ' on' : '')} aria-pressed={f.reason === x} onClick={() => set({ reason: x })}>{x}</button>)}</div>
      {note()}<p className="pmut0">The lead is hidden from the list. Find it any time with Stage → Not Interested.</p>{actions('Mark not interested')}</>;
  } else if (step === 'requirements') {
    title = 'Requirements'; const q = f.req; const sr = (k: string, v: any) => set({ req: { ...q, [k]: v } });
    body = <><div className="flow-q">What do they need?</div>
      <div className="fgrid">
        <label className="fl"><small>Property size</small><input className="inp full" list="dl-prop" value={q.propertyType} onChange={e => sr('propertyType', e.target.value)} placeholder="3BHK, 1450 sq.ft…" /></label>
        <label className="fl"><small>Area / society</small><input className="inp full" value={q.area} onChange={e => sr('area', e.target.value)} placeholder="e.g. Baner" /></label>
        {money && <label className="fl"><small>Budget (₹ lakhs)</small><input className="inp full" type="number" inputMode="decimal" min="0" step="0.5" value={q.budgetLakhs} onChange={e => sr('budgetLakhs', e.target.value)} /></label>}
        <label className="fl"><small>Possession / start</small><input className="inp full" list="dl-poss" value={q.possession} onChange={e => sr('possession', e.target.value)} placeholder="e.g. Ready, Jan 2027" /></label>
        <div className="fl wide"><small>Scope</small><ScopePicker selected={f.scope||[]} change={scope=>set({scope})}/></div>
        <label className="fl"><small>Style</small><select className="inp full" value={q.style} onChange={e => sr('style', e.target.value)}>{STYLE_OPTIONS.map(o => <option key={o}>{o}</option>)}</select></label>
        <label className="fl"><small>Decision maker</small><input className="inp full" value={q.decisionMaker} onChange={e => sr('decisionMaker', e.target.value)} placeholder="e.g. Husband & wife" /></label>
        <label className="fl wide"><small>Other details</small><textarea className="inp full ta" rows={2} value={q.notes} onChange={e => sr('notes', e.target.value)} placeholder="Rooms, likes/dislikes, timeline…" /></label>
      </div>
      <div className="dlg-acts"><button type="button" className="btn" onClick={back}>Back</button><button type="button" className="btn pri" onClick={() => { if (!saveFlow(l.id, staff, team.map(s => s.email), { ...f, step: 'requirements', when: '', note: '' }).msg) { toast('Could not save. Please try again.'); return; } go('next'); }}>Next: book a meeting</button></div></>;
  } else if (step === 'next') {
    title = "What's next?";
    body = <><div className="flow-q">Book a meeting, or follow up later?</div><BigChoice pick={k => go(k)} items={[['meeting', 'Book a meeting', 'Site visit, office or online'], ['later', 'Follow up later', 'Not ready to meet yet']]} /></>;
  } else if (['later', 'considering', 'negotiating'].includes(step)) {
    title = step === 'negotiating' ? 'Negotiating' : 'Follow up later';
    body = <><div className="flow-q">When should we follow up?</div><TimePick kind="followup" value={f.when} set={v => set({ when: v })} />{note()}{actions('Save')}</>;
  } else if (step === 'ready') {
    title = 'Ready to book';
    body = <><div className="flow-q">Great! Convert {l.name} into a client?</div><p className="pmut0">This creates their client workspace with the estimate, and marks the lead as won.</p>{note()}{actions('Convert to client')}</>;
  } else if (step === 'meeting_outcome') {
    title = 'How did the meeting go?';
    body = <><div className="flow-q">{(mt && mt.kind) || 'Meeting'} · {mt ? whenLabel(mt.start).text : ''}</div>
      <BigChoice pick={k => (k === 'meet_resched' ? go('meeting', fromMeet(mt)) : go(k))} items={[['meet_done', 'Done', 'Meeting happened — next: estimate'], ['meet_resched', 'Rescheduled', 'Client asked for another time'], ['meet_noshow', "Client didn't show up", 'Call them to re-book'], ['meet_cancel', 'Cancelled', 'Remove from calendar']]} /></>;
  } else if (step === 'meet_done') {
    title = 'Meeting done';
    body = <><div className="flow-q">When will you send the estimate?</div><TimePick kind="followup" value={f.when} set={v => set({ when: v })} />{note('What was discussed / decided')}{actions('Save')}</>;
  } else if (step === 'meet_noshow' || step === 'meet_cancel') {
    title = step === 'meet_noshow' ? "Client didn't show up" : 'Meeting cancelled';
    body = <><div className="flow-q">When should we call them?</div><TimePick kind="call" value={f.when} set={v => set({ when: v })} />{note()}{actions('Save')}</>;
  } else if (step === 'estimate') {
    title = 'Estimate sent';
    const recs = estRecords(state, staff);
    body = <>
      <div className="fgrid">
        <label className="fl wide"><small>Which estimate (optional)</small><select className="inp full" value={f.estId} onChange={e => { const id = e.target.value; set({ estId: id, amount: id ? estAmt(id) : f.amount }); }}>
          <option value="">— not in the app —</option>{recs.map((x: any) => { const b = (state.boqs || {})[x.id] || {}; return <option key={x.id} value={x.id}>{(b.estimateNo ? b.estimateNo + ' · ' : '') + (b.clientName || x.label)}</option>; })}</select></label>
        <label className="fl"><small>Amount (₹)</small><input className="inp full" type="number" inputMode="numeric" value={f.amount} placeholder="e.g. 850000" onChange={e => set({ amount: e.target.value })} /></label>
        <label className="fl"><small>Sent on</small><input className="inp full" type="date" value={f.sentDate} onChange={e => set({ sentDate: e.target.value })} /></label>
      </div>
      <div className="flow-q">Follow up on the estimate</div><TimePick kind="followup" value={f.when} set={v => set({ when: v })} />{note('e.g. shared PDF on WhatsApp')}{actions('Save')}</>;
  } else if (step === 'meeting') {
    title = meetingId ? 'Reschedule meeting' : 'Book a meeting';
    const loc = f.location !== undefined ? f.location : (f.kind === 'Site visit' ? (r.area || l.location || '') : '');
    body = <><div className="flow-q">Type of meeting</div>
      <div className="chips">{MEETING_KINDS.map(k => <button type="button" key={k} className={'chip' + (f.kind === k ? ' on' : '')} aria-pressed={f.kind === k} onClick={() => set({ kind: k, location: undefined })}>{k}</button>)}</div>
      <div className="flow-q">Date &amp; time</div><TimePick kind="meeting" value={f.when} set={v => set({ when: v })} />
      <div className="fgrid">
        <label className="fl"><small>Duration</small><select className="inp full" value={f.duration} onChange={e => set({ duration: Number(e.target.value) })}>{[30, 45, 60, 90, 120].map(x => <option key={x} value={x}>{x < 60 ? x + ' min' : (x / 60) + ' hour' + (x > 60 ? 's' : '')}</option>)}</select></label>
        <label className="fl"><small>{f.kind === 'Online meeting' ? 'Meeting link (optional)' : 'Location'}</small><input className="inp full" value={loc} onChange={e => set({ location: e.target.value })} /></label>
      </div>
      {calendarAuto() ? <label className="alert-opt"><input type="checkbox" checked={calOn} onChange={e => setCalOn(e.target.checked)} /><span><b>Add to studio Google Calendar</b><small>{f.kind === 'Online meeting' ? 'A Google Meet link is created. ' : ''}{l.email ? <label className="chk-row"><input type="checkbox" checked={invite} onChange={e => setInvite(e.target.checked)} /> also email an invite to {l.email}</label> : 'Add the lead\'s email to send them an invite too.'}</small></span></label>
        : <label className="alert-opt"><input type="checkbox" checked={gOpen} onChange={e => setGOpen(e.target.checked)} /><span><b>Add to Google Calendar</b><small>Use Calendar in the app to review staff invitations. Tick here only for a separate, one-time Google draft.</small></span></label>}
      {note('e.g. bring laminate samples')}{actions(meetingId ? 'Save new time' : 'Book meeting')}</>;
  } else if (step === 'edit_next') {
    title = 'Edit follow-up';
    body = <><label className="fl"><small>What's next</small><div className="chips">{NEXT_PRESETS.map(p => <button type="button" key={p} className={'chip' + (f.label === p ? ' on' : '')} aria-pressed={f.label === p} onClick={() => set({ label: p })}>{p}</button>)}</div>
      <input className="inp full" value={f.label} onChange={e => set({ label: e.target.value })} placeholder="e.g. Share 3D views" /></label>
      <div className="flow-q">When</div><TimePick kind="followup" value={f.when} set={v => set({ when: v })} />
      <label className="fl"><small>Who follows up</small><select className="inp full" value={f.owner} onChange={e => set({ owner: e.target.value })}>{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}</select></label>
      {note('e.g. client travelling, call after 25th')}{actions('Save follow-up')}</>;
  } else if (step === 'edit_lead') {
    return <EditLead l={l} staff={staff} money={money} close={close} />;
  }
  return (
    <Dialog title={title} onClose={close}>
      {head}{body}
      <datalist id="dl-prop">{PROPERTY_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
      <datalist id="dl-poss">{POSSESSION_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
    </Dialog>
  );
}

function EditLead({ l, staff, money, close }: { l: any; staff: any; money: boolean; close: () => void }) {
  const [v, setV] = useState<Record<string, string>>({ name: l.name || '', phone: l.phone || '', city: l.city || '', area: l.area || (l.city ? '' : l.location) || '', propertyType: l.propertyType || '', startPlan: l.startPlan || '', property: l.property || '', budget: l.budget ? String(Math.round(l.budget / 100000 * 100) / 100) : '', possession: l.possession || '', email: l.email || '' });
  const F = (k: string, label: string, p: any = {}) => <label className={'fl' + (p.wide ? ' wide' : '')}><small>{label}</small><input className="inp full" value={v[k]} onChange={e => setV(x => ({ ...x, [k]: e.target.value }))} {...p.attrs} /></label>;
  const save = () => { if (!v.name.trim()) { toast('Name is required'); return; } const m = editLeadDetails(l.id, staff, v, money); if (!m) { toast('Could not save. Please try again.'); return; } toast(m); close(); };
  return (
    <Dialog title="Edit lead details" onClose={close}>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          {F('name', 'Name *', { attrs: { autoFocus: true } })}{F('phone', 'Contact number', { attrs: { type: 'tel', inputMode: 'tel' } })}
          {F('city', 'City', { attrs: { placeholder: 'e.g. Pune' } })}{F('area', 'Area / location')}
          {F('propertyType', 'Property type', { attrs: { placeholder: 'Apartment, villa, office…' } })}{F('startPlan', 'Planning to start')}
          {F('property', 'Property size', { attrs: { list: 'dl-prop2' } })}
          {money && F('budget', 'Budget (₹ lakhs)', { attrs: { type: 'number', inputMode: 'decimal', min: 0, step: 0.5 } })}
          {F('possession', 'Possession status', { attrs: { list: 'dl-poss2' } })}{F('email', 'Email', { wide: true, attrs: { type: 'email' } })}
        </div>
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">Save details</button></div>
      </form>
      <datalist id="dl-prop2">{PROPERTY_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
      <datalist id="dl-poss2">{POSSESSION_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
    </Dialog>
  );
}

function NewLead({ staff, team, money, close }: { staff: any; team: any[]; money: boolean; close: () => void }) {
  const [v, setV] = useState<Record<string, string>>({ name: '', phone: '', location: '', property: '3BHK', budgetLakhs: '', possession: '', email: '', source: 'BNI', ownerEmail: staff.email, followup: '', notes: '' });
  const s = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV(x => ({ ...x, [k]: e.target.value }));
  const save = () => {
    if (!v.name.trim() || !v.phone.trim()) { toast('Name and contact number are needed'); return; }
    if (!addLead(v, staff)) { toast('Could not save. Please try again.'); return; }
    toast('New lead added'); close();
  };
  return (
    <Dialog title="New lead" onClose={close} wide>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          <label className="fl"><small>Name *</small><input className="inp full" required autoFocus value={v.name} onChange={s('name')} placeholder="e.g. Rohan Kulkarni" /></label>
          <label className="fl"><small>Contact number *</small><input className="inp full" required type="tel" inputMode="tel" value={v.phone} onChange={s('phone')} placeholder="9822012345" /></label>
          <label className="fl"><small>Location</small><input className="inp full" value={v.location} onChange={s('location')} placeholder="Baner, Aundh, society name" /></label>
          <label className="fl"><small>Property size</small><input className="inp full" list="dl-prop3" value={v.property} onChange={s('property')} /></label>
          {money && <label className="fl"><small>Budget (₹ lakhs)</small><input className="inp full" type="number" inputMode="decimal" min="0" step="0.5" value={v.budgetLakhs} onChange={s('budgetLakhs')} placeholder="e.g. 18" /></label>}
          <label className="fl"><small>Possession status</small><input className="inp full" list="dl-poss3" value={v.possession} onChange={s('possession')} placeholder="Ready, within 3 months…" /></label>
          <label className="fl"><small>Email (optional)</small><input className="inp full" type="email" value={v.email} onChange={s('email')} /></label>
          <label className="fl"><small>Lead source</small><select className="inp full" value={v.source} onChange={s('source')}>{SOURCES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label className="fl"><small>Owner</small><select className="inp full" value={v.ownerEmail} onChange={s('ownerEmail')}>{team.map(x => <option key={x.email} value={x.email}>{x.name}</option>)}</select></label>
          <label className="fl"><small>Next follow-up date</small><input className="inp full" type="date" value={v.followup} onChange={s('followup')} placeholder={getDateOffset(1)} /></label>
          <label className="fl wide"><small>Notes / client brief</small><textarea className="inp full ta" rows={2} value={v.notes} onChange={s('notes')} placeholder="Modular kitchen, wardrobes, false ceiling…" /></label>
        </div>
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">Save lead</button></div>
      </form>
      <datalist id="dl-prop3">{PROPERTY_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
      <datalist id="dl-poss3">{POSSESSION_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
    </Dialog>
  );
}
