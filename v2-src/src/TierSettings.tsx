/* eslint-disable @typescript-eslint/no-explicit-any */
// "⚙ Option A/B/C settings" — names, titles, scope, price % and default specs & terms (studio app: modal-tiers).
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { KEYS } from './lib/boq';
import { saveTierSettings, tierDrafts, tierStarter, type TierDraft } from './lib/estdoc';

export default function TierSettings({ state, boq, boqId, close }: { state: any; boq?: any; boqId?: string; close: () => void }) {
  const [d, setD] = useState<Record<string, TierDraft>>(() => tierDrafts(state));
  const [k, setK] = useState<string>((boq && boq.activeVersion) || 'A');
  const t = d[k];
  const set = (f: Partial<TierDraft>) => setD(x => ({ ...x, [k]: { ...x[k], ...f } }));
  const save = (apply: boolean) => { saveTierSettings(state, d, apply && boqId ? boqId : null); close(); };
  return (
    <Dialog title="Option A, B & C settings" onClose={close} wide>
      <p className="mut sm">These are your studio defaults for the three options. New estimates start with them, and estimate PDFs use the specifications &amp; terms below unless you changed them for one estimate.</p>
      <div className="seg" role="tablist" aria-label="Option">{KEYS.map(x => <button type="button" role="tab" key={x} className={x === k ? 'on' : ''} aria-selected={x === k} onClick={() => setK(x)}>Option {x} · {d[x].name}</button>)}</div>
      <div className="tier-grid">
        <label className="fl"><small>Short name</small><input className="inp full" placeholder="e.g. Essential" value={t.name} onChange={e => set({ name: e.target.value })} /></label>
        <label className="fl"><small>{k === 'A' ? 'Price level' : 'Price vs Option A (%)'}</small>{k === 'A' ? <span className="inp full mut">Base rates from the catalog</span> : <input className="inp full" type="number" inputMode="decimal" step={0.5} value={t.pct} onChange={e => set({ pct: e.target.value })} />}</label>
        <label className="fl full"><small>Option title on estimates</small><input className="inp full" placeholder={`e.g. Option ${k}: Essential Laminate`} value={t.title} onChange={e => set({ title: e.target.value })} /></label>
        <label className="fl full"><small>Scope of work &amp; finishes</small><textarea className="inp full" rows={2} value={t.scope} onChange={e => set({ scope: e.target.value })} /></label>
        <label className="fl full"><small>Material specifications &amp; craftsmanship</small><textarea className="inp full appx-text" rows={9} value={t.specs} onChange={e => set({ specs: e.target.value })} /></label>
        <label className="fl full"><small>Notes &amp; terms of agreement</small><textarea className="inp full appx-text" rows={9} value={t.terms} onChange={e => set({ terms: e.target.value })} /></label>
      </div>
      <p className="mut sm">Start a line with <code>##</code> for a heading. Write <code>Label: text</code> for a two-column row.{k !== 'A' && ` Option ${k} catalog rates are worked out as Option A + ${t.pct}% unless an item has its own Option ${k} rate.`}</p>
      <div className="dlg-acts">
        <button type="button" className="btn" onClick={() => { if (window.confirm(`Reset Option ${k} to the starter name, title, scope, specifications and terms?`)) set(tierStarter(k)); }}>Reset Option {k} to starter text</button>
        <span className="grow" />
        <button type="button" className="btn" onClick={close}>Cancel</button>
        {boq && boqId && <button type="button" className="btn" title="Also update the titles, scope, specs, terms and Option B/C prices of the open estimate" onClick={() => save(true)}>Save &amp; apply to {boq.estimateNo || 'this estimate'}</button>}
        <button type="button" className="btn pri" onClick={() => save(false)}>Save defaults</button>
      </div>
    </Dialog>
  );
}
