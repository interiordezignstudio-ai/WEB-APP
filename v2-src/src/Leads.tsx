/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import { Icon } from './icons';
import { scoped, staffPerms } from './lib/access';
import { formatINR, formatLakhs, whenLabel, type Due } from './lib/home';
import {
  CALL_TEXT, CLOSED, LEAD_STAGES, MEETING_KINDS, NEXT_PRESETS, NOT_INTERESTED_REASONS, POSSESSION_OPTIONS, PROPERTY_OPTIONS, SCOPE_OPTIONS, SOURCES, STYLE_OPTIONS,
  activityText, addLead, leadMatchesSource, leadOrigin, sourceOptions, atTime, calendarLink, changeLead, editLeadDetails, getDateOffset, lastCall, leadInfoRows, leadNext, leadToCall, localDT, missedInARow, normalizeLead,
  ordinal, phoneDigits, quickTimes, saveFlow, suggestNoAnswerTime, type Flow,
} from './lib/leads';
import { toast } from './lib/save';
import { OPEN_LEAD_EVENT, takeLeadIntent } from './lib/alerts';
import Dialog from './ui/Dialog';

const CLASSIC = '../?classic=1';
const initials = (n: string) => String(n || '').replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const DueTag = ({ d }: { d: Due }) => <span className={'tag' + (d.tone ? ' ' + d.tone : '')}>{d.text}</span>;

export default function Leads({ state, staff }: { state: any; staff: any }) {
  const perms = staffPerms(state, staff);
  const [q, setQ] = useState('');
  const [stage, setStage] = useState('ALL');
  const [src, setSrc] = useState<string>(() => String(state.leadSourceFilter || 'ALL'));
  const [mine, setMine] = useState(false);
  const [sort, setSort] = useState<'new' | 'due'>(state.leadSort === 'due' ? 'due' : 'new');
  const [view, setView] = useState<'todo' | 'called' | 'all'>(['todo', 'called', 'all'].includes(state.leadCallView) ? state.leadCallView : 'todo');
  const [open, setOpen] = useState<string | null>(null);
  const [flow, setFlow] = useState<{ id: string; start: string } | null>(null);
  const [adding, setAdding] = useState(false);
  // a reminder or new-lead pop-up asked to open a lead (lib/alerts.ts)
  useEffect(() => {
    const on = () => { const i = takeLeadIntent(); if (!i) return; if (i.start) { setOpen(null); setFlow({ id: i.id, start: i.start }); } else { setFlow(null); setOpen(i.id); } };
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
  const counts = { todo: 0, called: 0, all: filtered.length };
  const bucket = new Map(filtered.map(l => { const b = leadToCall(l) ? 'todo' : 'called'; counts[b]++; return [l.id, b]; }));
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

  return (
    <div className="wrap leads">
      <div className="ph">
        <div><h1 className="ttl">Leads</h1><p className="pmut">Track enquiries, follow up on time, and turn won leads into clients.</p></div>
        {perms.canEditLeads && <button type="button" className="btn pri" onClick={() => setAdding(true)}>+ New lead</button>}
      </div>

      <div className="card filters">
        <input className="inp" type="search" aria-label="Search leads" placeholder="Search name, phone…" value={q} onChange={e => setQ(e.target.value)} />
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
        {([['todo', 'To call'], ['called', 'Called'], ['all', 'All leads']] as const).map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={view === k} className={'chip' + (view === k ? ' on' : '')} onClick={() => setView(k)}>{t} <b>{counts[k]}</b></button>
        ))}
        <span className="hint">{searching ? 'Searching all leads' : view === 'todo' ? 'Not called yet, and follow-ups due now. A lead leaves this list when you log a call.' : view === 'called' ? 'Called leads waiting for their next follow-up.' : ''}</span>
      </div>

      <section className="card list" aria-label="Leads">
        {shown.length ? shown.map(l => {
          const closed = CLOSED.includes(l.stage); const nx = leadNext(l);
          const org = leadOrigin(state, l);
          const due: Due | null = !closed && nx && nx.at ? whenLabel(nx.at) : (!closed ? { text: 'Call now', tone: 'today' } : null);
          return (
            <div className="lrow" key={l.id}>
              <span className="av" aria-hidden="true">{initials(l.name)}</span>
              <button type="button" className="rt lname" onClick={() => setOpen(l.id)}>
                <b>{l.name}</b><small>{[l.property, l.location].filter(Boolean).join(' · ') || l.phone || ''}</small>
              </button>
              <span className="lmeta">
                {org && <span className={'tag src-' + org.tone} title={org.title}>{org.text}</span>}
                <span className="tag">{l.stage === 'Closed Won' ? 'Won' : l.stage}</span>
                {due && <DueTag d={due} />}
                {perms.canSeeMoney && l.budget ? <span className="tag amt">{formatLakhs(l.budget)}</span> : null}
              </span>
              {!closed && <span className="lacts">
                {l.phone && <a className="btn icon g" href={'tel:' + phoneDigits(l.phone)} onClick={() => call(l)} aria-label={'Call ' + l.name}><Icon name="phone" size={17} /></a>}
                <button type="button" className="btn sm" onClick={() => setFlow({ id: l.id, start: 'outcome' })}>Log call</button>
              </span>}
            </div>
          );
        }) : <p className="none">{view === 'todo' && !searching && counts.all ? 'All caught up — no leads waiting for a call right now. Tap Called or All leads to see the rest.' : 'No leads match.'}</p>}
      </section>
      <p className="foot">Kanban board, import, call log, WhatsApp messages, files and “Convert to client” are in the <a href={CLASSIC}>studio app</a> for now.</p>

      {lead && !flow && <LeadDetail l={lead} perms={perms} staff={staff} team={team} name={name} close={() => setOpen(null)} startFlow={s => setFlow({ id: lead.id, start: s })} onCall={() => call(lead)} />}
      {flowLead && flow && <CallFlow l={flowLead} start={flow.start} staff={staff} team={team} money={perms.canSeeMoney} close={() => setFlow(null)} />}
      {adding && <NewLead staff={staff} team={team} money={perms.canSeeMoney} close={() => setAdding(false)} />}
    </div>
  );
}

function LeadDetail({ l, perms, staff, team, name, close, startFlow, onCall }: { l: any; perms: any; staff: any; team: any[]; name: (e: string) => string; close: () => void; startFlow: (s: string) => void; onCall: () => void }) {
  const closed = CLOSED.includes(l.stage); const nx = leadNext(l); const due = nx && nx.at ? whenLabel(nx.at) : null;
  const r = l.requirements || {};
  const upcoming = (l.meetings || []).filter((m: any) => m.status === 'scheduled').sort((a: any, b: any) => String(a.start).localeCompare(String(b.start)));
  const setStage = (v: string) => changeLead(l.id, staff, (x, h) => { if (x.stage === v) return false; h.act({ type: 'stage', stage: v }); x.stage = v; }) && toast('Stage → ' + v);
  const setOwner = (v: string) => changeLead(l.id, staff, x => { if (x.ownerEmail === v) return false; x.ownerEmail = v; }) && toast('Lead given to ' + name(v));
  const reopen = () => changeLead(l.id, staff, (x, h) => { x.stage = 'Interested'; h.act({ type: 'stage', stage: 'Interested' }); h.next(x, 'followup', localDT(atTime(1, 11)), 'Follow up'); }) && toast('Lead re-opened');
  const lc = lastCall(l);
  return (
    <Dialog title={l.name} onClose={close} wide>
      <div className="ld-top">
        <span className={'tag' + (l.stage === 'Closed Won' ? ' ok' : l.stage === 'Not Interested' ? '' : ' today')}>{l.stage}</span>
        <span className="pmut0">{[l.source, 'assigned to ' + name(l.ownerEmail)].filter(Boolean).join(' · ')}</span>
        <span className="sp" />
        {l.phone && <a className="btn sm" href={'tel:' + phoneDigits(l.phone)} onClick={closed ? undefined : onCall}><Icon name="phone" size={15} />Call</a>}
        {l.phone && <a className="btn sm" href={'https://wa.me/' + phoneDigits(l.phone).replace(/^\+/, '').replace(/^(\d{10})$/, '91$1')} target="_blank" rel="noopener">WhatsApp</a>}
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
        <a className="btn" href={CLASSIC}>Estimate sent / convert <Icon name="out" size={15} /></a>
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

      {upcoming.length > 0 && <div className="ld-sec"><h3>Meetings</h3>{upcoming.map((m: any) => (
        <div className="row" key={m.id}><span className="rt"><b>{m.kind}</b><small>{whenLabel(m.start).text} · {m.duration || 60} min{m.location ? ' · ' + m.location : ''}</small></span>
          <a className="btn sm" href={calendarLink(l, m)} target="_blank" rel="noopener">Add to Calendar</a></div>
      ))}</div>}
      {l.estimate && <div className="ld-sec"><h3>Estimate</h3><p className="pmut0">Sent {l.estimate.sentDate || ''}{perms.canSeeMoney && l.estimate.amount ? ' · ' + formatINR(l.estimate.amount) : ''}{l.estimate.estNo ? ' · ' + l.estimate.estNo : ''}</p></div>}
      {(r.scope?.length || r.style || r.decisionMaker || r.notes) ? <div className="ld-sec"><h3>Requirements</h3><p className="pmut0">{[r.scope?.join(', '), r.style && r.style !== 'Not decided' ? r.style : '', r.decisionMaker ? 'Decides: ' + r.decisionMaker : '', r.notes].filter(Boolean).join(' · ')}</p></div> : null}
      {l.notes && <div className="ld-sec"><h3>Notes</h3><p className="pre pmut0">{l.notes}</p></div>}
      <div className="ld-sec"><h3>History</h3>
        {l.activities.length ? l.activities.slice(0, 40).map((a: any) => (
          <div className="hist" key={a.id}><b>{activityText(a)}</b>{a.note && a.type !== 'details' ? <span className="pre">{a.note}</span> : a.type === 'details' ? <span>{a.note}</span> : null}
            <small>{name(a.by)} · {new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></div>
        )) : <p className="none">Nothing logged yet.</p>}
      </div>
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

function CallFlow({ l, start, staff, team, money, close }: { l: any; start: string; staff: any; team: any[]; money: boolean; close: () => void }) {
  const r = l.requirements || {};
  const [step, setStep] = useState(start);
  const [hist, setHist] = useState<string[]>([]);
  const [f, setF] = useState<Flow>(() => {
    const nx = leadNext(l) || ({} as any);
    if (start === 'edit_next') return { step: start, when: nx.at || localDT(atTime(1, 11)), note: (l.next && l.next.note) || '', label: nx.label || 'Follow up', owner: l.ownerEmail || '' };
    return { step: start, when: '', note: '', owner: start === 'outcome' ? staff.email : undefined, kind: 'Site visit', duration: 60, scope: r.scope || [],
      req: { propertyType: r.propertyType || l.property || '', area: r.area || l.location || '', budgetLakhs: r.budgetLakhs || (l.budget ? Math.round(l.budget / 100000 * 10) / 10 : ''), possession: r.possession || l.possession || '', style: r.style || 'Not decided', decisionMaker: r.decisionMaker || '', notes: r.notes || '' } };
  });
  const [booked, setBooked] = useState<any>(null);
  const isCall = start === 'outcome';
  const set = (p: Partial<Flow>) => setF(x => ({ ...x, ...p }));
  const go = (s: string, p: Partial<Flow> = {}) => {
    const when = s === 'no_answer' ? suggestNoAnswerTime(l) : ['later'].includes(s) ? localDT(atTime(3, 11)) : ['considering', 'negotiating'].includes(s) ? localDT(atTime(2, 11)) : '';
    setHist(h => [...h, step]); setStep(s); set({ when, ...p });
  };
  const back = () => { if (!hist.length) { close(); return; } setStep(hist[hist.length - 1]); setHist(h => h.slice(0, -1)); set({ when: '' }); };
  const afterEstimate = ['Estimate Sent', 'Negotiation'].includes(l.stage);
  const save = () => {
    if (['no_answer', 'callback', 'later', 'considering', 'negotiating', 'meeting', 'edit_next'].includes(step) && !f.when) { toast('Pick a date & time'); return; }
    const res = saveFlow(l.id, staff, team.map(s => s.email), { ...f, step, req: undefined, fromCall: isCall && step === 'meeting' });
    if (!res.msg) { toast('Could not save. Please try again.'); return; }
    toast(res.msg);
    if (step === 'meeting' && res.meeting) { setBooked({ lead: res.lead, m: res.meeting }); return; }
    if (step === 'ready') { setBooked({ ready: true }); return; }
    close();
  };
  const head = <div className="flow-lead"><b>{l.name}</b><span>{[l.phone, l.location].filter(Boolean).join(' · ')}</span></div>;
  const note = (ph = 'Anything worth remembering') => <label className="fl"><small>Note (optional)</small><textarea className="inp full ta" rows={2} placeholder={ph} value={f.note} onChange={e => set({ note: e.target.value })} /></label>;
  const ownerRow = isCall && <label className="fl"><small>Lead owner</small><select className="inp full" value={f.owner} onChange={e => set({ owner: e.target.value })}>{team.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}</select></label>;
  const actions = (label = 'Save') => <>{ownerRow}<div className="dlg-acts"><button type="button" className="btn" onClick={back}>{hist.length ? 'Back' : 'Cancel'}</button><button type="button" className="btn pri" onClick={save}>{label}</button></div></>;

  if (booked) return (
    <Dialog title={booked.ready ? 'Ready to book' : 'Meeting booked'} onClose={close}>
      {head}
      {booked.ready ? <p className="pmut0">Saved. Turn {l.name} into a client in the studio app — it creates their workspace and estimate.</p> : <p className="pmut0">{booked.m.kind} · {whenLabel(booked.m.start).text}. Add it to Google Calendar so nobody forgets.</p>}
      <div className="dlg-acts">
        {booked.ready ? <a className="btn pri" href={CLASSIC}>Open the studio app</a> : <a className="btn pri" href={calendarLink(booked.lead, booked.m)} target="_blank" rel="noopener">Add to Google Calendar</a>}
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
        <div className="fl wide"><small>Scope</small><div className="chips">{SCOPE_OPTIONS.map(o => { const on = (f.scope || []).includes(o); return <button type="button" key={o} className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => set({ scope: on ? f.scope!.filter(x => x !== o) : [...(f.scope || []), o] })}>{o}</button>; })}</div></div>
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
    body = <><div className="flow-q">Great! {l.name} is ready to become a client.</div><p className="pmut0">This saves the call. You then convert them in the studio app.</p>{note()}{actions('Save call')}</>;
  } else if (step === 'meeting') {
    title = 'Book a meeting';
    const loc = f.location !== undefined ? f.location : (f.kind === 'Site visit' ? (r.area || l.location || '') : '');
    body = <><div className="flow-q">Type of meeting</div>
      <div className="chips">{MEETING_KINDS.map(k => <button type="button" key={k} className={'chip' + (f.kind === k ? ' on' : '')} aria-pressed={f.kind === k} onClick={() => set({ kind: k, location: undefined })}>{k}</button>)}</div>
      <div className="flow-q">Date &amp; time</div><TimePick kind="meeting" value={f.when} set={v => set({ when: v })} />
      <div className="fgrid">
        <label className="fl"><small>Duration</small><select className="inp full" value={f.duration} onChange={e => set({ duration: Number(e.target.value) })}>{[30, 45, 60, 90, 120].map(x => <option key={x} value={x}>{x < 60 ? x + ' min' : (x / 60) + ' hour' + (x > 60 ? 's' : '')}</option>)}</select></label>
        <label className="fl"><small>{f.kind === 'Online meeting' ? 'Meeting link (optional)' : 'Location'}</small><input className="inp full" value={loc} onChange={e => set({ location: e.target.value })} /></label>
      </div>
      {note('e.g. bring laminate samples')}{actions('Book meeting')}</>;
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
