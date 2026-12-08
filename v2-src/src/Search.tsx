import { useEffect, useRef, useState } from 'react';
import { scoped, staffPerms } from './lib/access';
import { STAGE_SHORT, EXEC_STAGES, clientInitials, openClientHint } from './lib/clients';
import { estRecords, newEstimate } from './lib/boq';
import { requestLead } from './lib/alerts';
import { setHint } from './lib/hints';
import { saveStudio } from './lib/save';
import { openNewLeadHint } from './Leads';

type Hit = { kind: string; id: string; title: string; sub?: string; ico: string; tag?: string; tone: string };
const SUBS: Record<string, string> = { dashboard: 'Today’s work, follow-ups & payments', leads: 'Enquiries & follow-ups', clients: 'Client workspaces', catalog: 'Rates & specifications', boq: 'Estimates with Options A, B & C', billing: 'Milestone invoices', team: 'Staff access', backup: 'Google Drive, Meta leads, banner & footer' };

/** As searchScore: starts with 3, a word starts with 2, contains 1. */
export function searchScore(text: any, q: string) {
  const t = String(text || '').toLowerCase();
  if (!q) return 1;
  if (t.startsWith(q)) return 3;
  if (t.split(/[\s,·/()-]+/).some(w => w.startsWith(q))) return 2;
  return t.includes(q) ? 1 : 0;
}

/** The results for a search, in groups (as renderSearchResults). */
export function searchGroups(state: any, staff: any, screens: { id: string; label: string }[], query: string): [string, Hit[]][] {
  const q = String(query || '').trim().toLowerCase();
  const perms = staffPerms(state, staff); const sc = scoped(state, staff);
  const groups: [string, Hit[]][] = [];
  const add = (g: string, items: Hit[]) => { if (items.length) groups.push([g, items]); };
  const pick = <T,>(list: T[], fields: (x: T) => any[], limit: number) => list
    .map(x => ({ x, s: Math.max(...fields(x).map(f => searchScore(f, q))) })).filter(r => r.s > 0)
    .sort((a, b) => b.s - a.s).slice(0, limit).map(r => r.x);
  if (!q) {
    const quick: Hit[] = [];
    if (perms.canEditLeads) quick.push({ kind: 'act', id: 'lead', title: 'New lead', sub: 'Add an enquiry', ico: '+', tone: 't1' });
    if (perms.tabs.includes('boq') && perms.canEditBoq) quick.push({ kind: 'act', id: 'estimate', title: 'New estimate', sub: 'Start a BOQ with Options A, B & C', ico: '+', tone: 't1' });
    quick.push({ kind: 'act', id: 'task', title: 'New task', sub: 'Assign work to a team member', ico: '+', tone: 't3' });
    if (perms.canEditBilling) quick.push({ kind: 'act', id: 'bill', title: 'New GST bill', sub: 'Milestone invoice', ico: '+', tone: 't5' });
    add('Quick actions', quick);
  }
  add('Clients', pick(sc.clients, (c: any) => [c.name, c.phone, c.address, c.scope, c.email], q ? 6 : 4)
    .map((c: any) => ({ kind: 'client', id: c.id, title: c.name, sub: `${c.scope || ''}${c.address ? ' · ' + c.address : ''}`, ico: clientInitials(c.name), tone: 't2', tag: c.stage ? STAGE_SHORT[Math.max(0, EXEC_STAGES.indexOf(c.stage))] : '' })));
  if (perms.tabs.includes('leads') && q) add('Leads', pick(sc.leads, (l: any) => [l.name, l.phone, l.location, l.property, l.source], 5)
    .map((l: any) => ({ kind: 'lead', id: l.id, title: l.name, sub: [l.property, l.location].filter(Boolean).join(' · '), ico: 'L', tone: 't1', tag: l.stage })));
  if (perms.tabs.includes('boq') && q) {
    const ests = estRecords(state, staff).map((r: any) => { const b = (state.boqs || {})[r.id] || {}; return { id: r.id, no: b.estimateNo || '', name: b.clientName || r.label }; });
    add('Estimates', pick(ests, e => [e.no, e.name], 5).map(e => ({ kind: 'estimate', id: e.id, title: e.no || 'Estimate', sub: e.name, ico: 'E', tone: 't4' })));
  }
  if (perms.tabs.includes('billing') && q) add('GST bills', pick(state.invoices || [], (i: any) => [i.invoiceNo, i.clientName, i.milestone], 5)
    .map((i: any) => ({ kind: 'bill', id: i.id, title: i.invoiceNo, sub: `${i.clientName} · ${i.milestone}`, ico: '₹', tone: 't5', tag: i.status })));
  if (perms.tabs.includes('catalog') && q) add('Catalog items', pick(state.catalog || [], (c: any) => [c.code, c.name, c.category], 5)
    .map((c: any) => ({ kind: 'item', id: c.id, title: c.name, sub: c.category, ico: '▦', tone: 't2' })));
  add('Go to', screens.filter(s => !q || searchScore(s.label, q) || searchScore(SUBS[s.id], q))
    .map(s => ({ kind: 'tab', id: s.id, title: s.label, sub: SUBS[s.id] || '', ico: '→', tone: 't4' })));
  return groups;
}

/** Search everything (Ctrl/⌘ K or /) — clients, leads, estimates, bills, catalog items and screens. */
export default function Search({ state, staff, screens, go, close }: { state: any; staff: any; screens: { id: string; label: string }[]; go: (id: string) => void; close: () => void }) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const groups = searchGroups(state, staff, screens, q);
  const items = groups.flatMap(g => g[1]);
  useEffect(() => { setAt(0); }, [q]);
  useEffect(() => { list.current?.querySelector('.cmdk-item.on')?.scrollIntoView({ block: 'nearest' }); }, [at]);
  const run = (it?: Hit) => {
    if (!it) return;
    close();
    if (it.kind === 'act') {
      if (it.id === 'lead') { openNewLeadHint(); go('leads'); }
      else if (it.id === 'estimate') { newEstimate(state); go('boq'); }
      else if (it.id === 'task') { setHint('newTask'); go('tasks'); }
      else if (it.id === 'bill') { setHint('newBill'); go('billing'); }
    } else if (it.kind === 'tab') go(it.id);
    else if (it.kind === 'client') { openClientHint(it.id, 'overview'); go('clients'); }
    else if (it.kind === 'estimate') { saveStudio(d => { d.activeBoqClientId = it.id; }); go('boq'); }
    else if (it.kind === 'lead') { requestLead(it.id); go('leads'); }
    else if (it.kind === 'bill') { setHint('bill', it.id); go('billing'); }
    else if (it.kind === 'item') { setHint('catalogSearch', it.title); go('catalog'); }
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); setAt((at + 1) % items.length); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); setAt((at - 1 + items.length) % items.length); }
    else if (e.key === 'Enter') { e.preventDefault(); run(items[at]); }
  };
  let n = 0;
  return (
    <div className="cmdk-wrap" role="dialog" aria-modal="true" aria-label="Search" onKeyDown={key}>
      <button type="button" className="dlg-scrim" aria-label="Close" tabIndex={-1} onClick={close} />
      <div className="cmdk">
        <div className="cmdk-in">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search clients, leads, estimates, bills, items…" aria-label="Search" autoComplete="off" spellCheck={false}
            role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-activedescendant={items.length ? 'cmdk-' + at : undefined} />
          <button type="button" className="cmdk-x" onClick={close} aria-label="Close search">Esc</button>
        </div>
        <div className="cmdk-list" id="cmdk-list" role="listbox" ref={list}>
          {!items.length ? <p className="cmdk-empty">Nothing found for “{q}”.</p> : groups.map(([g, hits]) => <div key={g}>
            <div className="cmdk-g">{g}</div>
            {hits.map(it => { const i = n++; return (
              <button type="button" key={it.kind + it.id} id={'cmdk-' + i} role="option" aria-selected={i === at} className={'cmdk-item' + (i === at ? ' on' : '')} onMouseMove={() => i !== at && setAt(i)} onClick={() => run(it)}>
                <span className={'cmdk-ico ' + it.tone} aria-hidden="true">{it.ico}</span>
                <span className="cmdk-m"><b>{it.title}</b>{it.sub ? <small>{it.sub}</small> : null}</span>
                {it.tag ? <span className="cmdk-tag">{it.tag}</span> : null}
              </button>
            ); })}
          </div>)}
        </div>
        <div className="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
      </div>
    </div>
  );
}
