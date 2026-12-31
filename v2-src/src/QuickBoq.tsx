/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Icon } from './icons';
import { scoped, staffPerms } from './lib/access';
import { formatINR } from './lib/home';
import { CLOSED } from './lib/leads';
import { whatsappLink } from './lib/clients';
import { toast } from './lib/save';
import { QB_BASIS, QB_COM_TYPES, QB_RES_TYPES, QB_TIERS, SEG_LABEL, addRate, delRate, pickLead, qbChange, qbCompute, qbLabel, qbMessage, qbMoney, qbRange, qbRound, resetQuick, resetRates, saveToLead, setRate, tierName } from './lib/quickboq';

/** Text box that keeps what you type while it has focus, and follows the saved value otherwise. */
export function Field({ value, onValue, onDone, ...rest }: { value: any; onValue: (v: string) => void; onDone?: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [v, setV] = useState<string | null>(null);
  return <input {...rest} value={v ?? String(value ?? '')} onFocus={() => setV(String(value ?? ''))} onChange={e => { setV(e.target.value); onValue(e.target.value); }} onBlur={e => { setV(null); onDone?.(e.target.value); }} />;
}

export default function QuickBoq({ state, staff }: { state: any; staff: any }) {
  const perms = staffPerms(state, staff);
  const canRates = Boolean(perms.canManageCatalog || perms.canEditBoq);
  const [editing, setEditing] = useState(false);
  const { q, rates, lines, tot } = qbCompute(state);
  const res = q.seg === 'residential';
  const ti = ({ E: 0, P: 1, L: 2 } as Record<string, number>)[q.tier];
  const leads = scoped(state, staff).leads.filter((l: any) => !CLOSED.includes(l.stage)).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const [lo, hi] = qbRange(tot[q.tier]);
  const area = Number(res ? q.area : q.comArea) || 0;
  const setF = (k: string, v: any) => qbChange(x => { x[k] = v; });
  const num = (k: string, label: string) => <label className="fl"><small>{label}</small><Field className="inp full num" type="number" inputMode="numeric" min={0} value={q[k]} onValue={v => setF(k, v)} /></label>;
  const copy = async () => { try { await navigator.clipboard.writeText(qbMessage(state, staff)); toast('Message copied — paste it in WhatsApp or SMS'); } catch { toast('Could not copy'); } };
  const wa = () => { const phone = String(q.phone || '').trim(); if (!phone) { toast('Add the client’s phone number first'); document.querySelector<HTMLInputElement>('.qb-phone')?.focus(); return; } window.open(whatsappLink(phone) + '?text=' + encodeURIComponent(qbMessage(state, staff)), '_blank', 'noopener'); };
  const seg = rates[q.seg] || [];
  return (
    <div className="wrap qbx">
      <div className="ph"><div><h1 className="ttl">Quick BOQ</h1><p className="pmut">A rough cost while the client is still on the phone.</p></div></div>
      <div className="qb-grid">
        <div className="qb-main">
          <section className="card">
            <h3>1. Project<span className="seg qb-seg" role="group" aria-label="Project type">{(['residential', 'commercial'] as const).map(s => <button type="button" key={s} className={q.seg === s ? 'on' : ''} aria-pressed={q.seg === s} onClick={() => setF('seg', s)}><Icon name={s === 'residential' ? 'dashboard' : 'clients'} size={15}/>{s === 'residential' ? 'Residential' : 'Commercial'}</button>)}</span></h3>
            <div className="chips" role="group" aria-label={res ? 'Home type' : 'Space type'}>
              {res ? QB_RES_TYPES.map(([t, n, a]) => <button type="button" key={t} className={'chip' + (q.resType === t ? ' on' : '')} aria-pressed={q.resType === t} onClick={() => qbChange(x => { x.resType = t; x.beds = n; x.baths = n; x.area = a; })}>{t}</button>)
                : QB_COM_TYPES.map(t => <button type="button" key={t} className={'chip' + (q.comType === t ? ' on' : '')} aria-pressed={q.comType === t} onClick={() => setF('comType', t)}>{t}</button>)}
            </div>
            <div className="qb-fields">{res ? <>{num('area', 'Carpet area (sq ft)')}{num('beds', 'Bedrooms')}{num('baths', 'Bathrooms')}</> : <>{num('comArea', 'Carpet area (sq ft)')}{num('seats', 'Workstations')}{num('cabins', 'Cabins')}</>}</div>
            <small className="qb-lbl">Finish</small>
            <div className="chips" role="group" aria-label="Finish">{QB_TIERS.map(([k, n]) => <button type="button" key={k} className={'chip' + (q.tier === k ? ' on' : '')} aria-pressed={q.tier === k} onClick={() => setF('tier', k)}>{n}</button>)}</div>
          </section>
          <section className="card">
            <h3>2. What's included{canRates && <button type="button" className={'btn sm' + (editing ? ' pri' : '')} onClick={() => { if (editing) toast('Rates saved'); setEditing(!editing); }}>{editing ? 'Done editing rates' : '✎ Edit rates'}</button>}</h3>
            {editing ? <>
              <p className="mut sm">{SEG_LABEL[q.seg]} rate card. Rates are saved for everyone and used for every quick BOQ.</p>
              <div className="qb-erow qb-head"><span>Item</span><span>Charged</span><span>Essential ₹</span><span>Premium ₹</span><span>Luxury ₹</span><span /></div>
              {seg.map((line: any, i: number) => (
                <div className="qb-erow" key={line.id || i}>
                  <Field className="inp" aria-label="Item name" value={line.name} onValue={v => setRate(q.seg, i, l => { l.name = v; })} />
                  <select className="inp" aria-label="How it is charged" value={line.basis} onChange={e => setRate(q.seg, i, l => { l.basis = e.target.value; })}>{QB_BASIS.map(([b, lbl]) => <option key={b} value={b}>{lbl}</option>)}</select>
                  {[0, 1, 2].map(t => <label key={t} className="qb-r"><small>{QB_TIERS[t][1]} ₹</small><Field className="inp num" type="number" inputMode="numeric" min={0} aria-label={`${QB_TIERS[t][1]} rate`} value={line.r[t]} onValue={v => setRate(q.seg, i, l => { l.r[t] = Number(v) || 0; })} /></label>)}
                  <button type="button" className="btn sm" aria-label={`Remove ${line.name}`} onClick={() => { if (window.confirm(`Remove “${line.name}” from the ${SEG_LABEL[q.seg].toLowerCase()} rate card?`)) delRate(q.seg, i); }}>✕</button>
                </div>
              ))}
              <div className="qb-btns"><button type="button" className="btn sm" onClick={() => { addRate(q.seg); setTimeout(() => { const l = document.querySelectorAll<HTMLInputElement>('.qb-erow input[aria-label="Item name"]'); l[l.length - 1]?.focus(); l[l.length - 1]?.select(); }, 30); }}><Icon name="plus" size={16}/>Add item</button><button type="button" className="btn sm" onClick={() => { if (window.confirm(`Reset the ${SEG_LABEL[q.seg].toLowerCase()} rate card to the starter rates?\n\nYour changes to these rates will be replaced.`)) resetRates(q.seg); }}>Reset {SEG_LABEL[q.seg].toLowerCase()} rates to starter rates</button></div>
            </> : <>
              <div className="qb-row qb-head"><span /><span>Item</span><span>Qty</span><span className="qb-rate">Rate</span><span className="qb-amt">Amount</span></div>
              {lines.map((x: any) => { const b = QB_BASIS.find(bb => bb[0] === x.line.basis) || QB_BASIS[6]; return (
                <div className={'qb-row' + (x.on ? '' : ' off')} key={x.line.id} data-id={x.line.id}>
                  <input type="checkbox" checked={x.on} aria-label={`Include ${x.line.name}`} onChange={e => qbChange(qq => { qq.inc[x.line.id] = e.target.checked; })} />
                  <span className="qb-n">{x.line.name}</span>
                  <span className="qb-q">{x.line.basis === 'lump' ? <small>lump sum</small> : <><Field className={'inp num' + (x.overridden ? ' ov' : '')} type="number" inputMode="decimal" min={0} aria-label={`${x.line.name} quantity`} title={x.overridden ? 'Changed by you — clear it to use the automatic number' : 'Worked out automatically — you can change it'} value={x.qty} onValue={v => qbChange(qq => { qq.qty[x.line.id] = v; })} onDone={v => { if (v === '') qbChange(qq => { delete qq.qty[x.line.id]; }); }} /><small>{b[2]}</small></>}</span>
                  <span className="qb-rate">{formatINR(x.line.r[ti])}{x.line.basis === 'lump' ? '' : ' / ' + b[2].replace(/s$/, '')}</span>
                  <span className="qb-amt">{x.on ? qbMoney(x.amt[q.tier]) : '—'}</span>
                </div>
              ); })}
            </>}
          </section>
        </div>
        <section className="card qb-result">
          <h3>Rough cost</h3>
          <div className="qb-big">{tot[q.tier] ? `${qbMoney(lo)} – ${qbMoney(hi)}` : '—'}</div>
          <p className="mut">{qbLabel(q)} · {tierName(q.tier)} finish{area && tot[q.tier] ? ` · about ${formatINR(Math.round(tot[q.tier] / area))} per sq ft` : ''}</p>
          <div className="qb-tiers">{QB_TIERS.map(([k, n]) => <div key={k} className={q.tier === k ? 'on' : ''}><small>{n}</small><b>{qbMoney(qbRound(tot[k]))}</b></div>)}</div>
          <p className="mut sm">Range is ±10% of the {tierName(q.tier).toLowerCase()} total. Taxes extra. Final cost after site visit &amp; design.</p>
          <div className="qb-acts">
            <div className="qb-2"><Field className="inp" aria-label="Client name" placeholder="Client name" value={q.name || ''} onValue={v => setF('name', v)} /><Field className="inp qb-phone" type="tel" inputMode="tel" aria-label="Phone (WhatsApp)" placeholder="Phone (WhatsApp)" value={q.phone || ''} onValue={v => setF('phone', v)} /></div>
            <div className="qb-2"><button type="button" className="btn" onClick={copy}>Copy message</button><button type="button" className="btn wa" onClick={wa}>WhatsApp</button></div>
            {perms.canEditLeads && <div className="qb-lead"><select className="inp" aria-label="Lead" value={q.leadId || ''} onChange={e => pickLead(state, e.target.value)}><option value="">Save to a lead…</option>{leads.map((l: any) => <option key={l.id} value={l.id}>{l.name}{l.phone ? ' · ' + l.phone : ''}</option>)}</select><button type="button" className="btn pri" disabled={!q.leadId} onClick={() => saveToLead(state)}>Save</button></div>}
            <button type="button" className="linkbtn" onClick={() => { resetQuick(q); setEditing(false); setTimeout(() => document.querySelector<HTMLInputElement>('.qb-fields input')?.focus(), 30); }}>Start a new quick BOQ</button>
          </div>
        </section>
      </div>
    </div>
  );
}
