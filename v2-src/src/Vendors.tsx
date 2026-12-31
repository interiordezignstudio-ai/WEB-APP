/* eslint-disable @typescript-eslint/no-explicit-any */
// Vendors & rates (layout B): Notion-style tabs — Vendors table, All rates, Compare matrix — and a vendor page with its rate card.
import { useMemo, useRef, useState } from 'react';
import Dialog from './ui/Dialog';
import { Icon } from './icons';
import { staffPerms } from './lib/access';
import { toast } from './lib/save';
import { deleteVendor } from './lib/paymain';
import {
  GST_RATES, RATE_KINDS, RATE_UNITS, VTYPES, type RDraft, type VDraft, allTrades, baseRate, catsOf, compareRows, deleteRate, downloadRates,
  importRates, isLowest, itemSuggestions, landed, rDraft, ratesAll, ratesOf, saveRate, saveVendorFull, togglePreferred, vDraft, vendorsOf, vtypeOf,
} from './lib/vendorrates';

const inr = (x: number) => '₹' + (Math.round(x * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const day = (s: string) => { const d = new Date(s); return isNaN(+d) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
const gstTxt = (r: any) => (Number(r.gstPct) ? `${r.gstPct}% ${r.gstIncl ? 'incl.' : 'extra'}` : 'No GST');
const digits = (p: string) => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; };
const TAG_TONES = 6;
const tone = (t: string) => { let h = 0; for (const c of String(t).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % TAG_TONES; };
const Tags = ({ list, max = 9 }: { list: string[]; max?: number }) => <>{list.slice(0, max).map(t => <span key={t} className={'vr-tag t' + tone(t)}>{t}</span>)}{list.length > max && <span className="vr-tag t5">+{list.length - max}</span>}</>;
const initials = (n: string) => String(n || '?').split(/\s+/).filter(w => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
const Av = ({ v, size = 30 }: { v: any; size?: number }) => <span className={'vr-av t' + tone(v.name)} style={{ width: size, height: size, fontSize: size / 2.8, borderRadius: size / 3.2 }} aria-hidden="true">{initials(v.name)}</span>;
const Star = ({ on, size = 15 }: { on: boolean; size?: number }) => <svg className={'vr-star' + (on ? ' on' : '')} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" /></svg>;
function Price({ r }: { r: any }) {
  return <><b className="num">{inr(baseRate(r))}</b><span className="mut sm"> / {r.unit}</span>{r.split && <div className="vr-split num">M {inr(r.mat)} + L {inr(r.lab)}</div>}</>;
}
function Hist({ r }: { r: any }) {
  const h = Array.isArray(r.history) ? r.history : []; if (!h.length) return null;
  const p = h[h.length - 1], pb = p.split ? (Number(p.mat) || 0) + (Number(p.lab) || 0) : Number(p.rate) || 0, d = baseRate(r) - pb;
  return <span className="vr-hist">{d > 0 ? <span className="up">▲</span> : d < 0 ? <span className="down">▼</span> : '•'} from {inr(pb)} · {h.length} change{h.length > 1 ? 's' : ''}</span>;
}
function Contact({ v }: { v: any }) {
  if (!v.phone) return null;
  return <span className="vr-contact">
    <a className="vr-ib vr-call" href={'tel:' + String(v.phone).replace(/\s/g, '')} aria-label={'Call ' + v.name} onClick={e => e.stopPropagation()}><Icon name="phone" size={16} /></a>
    <a className="vr-ib vr-wa" href={'https://wa.me/' + digits(v.phone)} target="_blank" rel="noreferrer" aria-label={'WhatsApp ' + v.name} onClick={e => e.stopPropagation()}><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2m5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.6-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 1.9 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2" /></svg></a>
  </span>;
}

type Tab = 'vendors' | 'rates' | 'compare';
export default function Vendors({ state, staff }: { state: any; staff: any }) {
  const perms = staffPerms(state, staff);
  const edit = Boolean(perms.canManageCatalog || perms.canEditBilling);
  const [tab, setTab] = useState<Tab>('vendors');
  const [openId, setOpenId] = useState('');
  const [f, setF] = useState({ q: '', trade: '', vtype: '', city: '', pref: false });
  const [landedView, setLandedView] = useState(true);
  const [vform, setVform] = useState<{ id: string | null; d: VDraft } | null>(null);
  const [rform, setRform] = useState<RDraft | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const vendors = vendorsOf(state);
  const rates = ratesAll(state);
  const trades = useMemo(() => allTrades(state), [state]);
  const cities = useMemo(() => [...new Set(vendors.map(v => String(v.city || '').trim()).filter(Boolean))].sort(), [vendors]);
  const qq = f.q.trim().toLowerCase();
  const vendorHit = (v: any) => {
    if (f.trade && !catsOf(v).some(t => t.toLowerCase() === f.trade.toLowerCase())) return false;
    if (f.vtype && vtypeOf(v) !== f.vtype) return false;
    if (f.city && String(v.city || '').trim() !== f.city) return false;
    if (f.pref && !v.preferred) return false;
    if (!qq) return true;
    const hay = [v.name, v.phone, v.contactPerson, v.city, v.email, v.gstin, ...catsOf(v), ...ratesOf(state, v.id).map(r => `${r.item} ${r.spec}`)].join(' ').toLowerCase();
    return hay.includes(qq) || hay.replace(/\s/g, '').includes(qq.replace(/\s/g, ''));
  };
  const shown = vendors.filter(vendorHit).sort((a, b) => Number(Boolean(b.preferred)) - Number(Boolean(a.preferred)) || String(a.name).localeCompare(String(b.name)));
  const shownIds = new Set(shown.map(v => v.id));
  const rateHit = (r: any) => shownIds.has(r.vendorId) && (!qq || `${r.item} ${r.spec} ${r.kind}`.toLowerCase().includes(qq) || vendorHit(vendors.find(v => v.id === r.vendorId)));
  const V = (id: string) => vendors.find(v => v.id === id);
  const lastUpd = (id: string) => ratesOf(state, id).map(r => r.updatedAt || '').sort().pop() || '';
  const open = openId ? V(openId) : null;

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) { toast('Please choose a .csv file (in Excel: File → Save as → CSV)'); return; }
    const res = importRates(await file.text());
    if (typeof res === 'string') { toast(res); return; }
    toast(`Imported: ${res.added} new, ${res.updated} updated${res.vendorsAdded ? `, ${res.vendorsAdded} new vendor${res.vendorsAdded > 1 ? 's' : ''}` : ''}${res.skipped ? ` · ${res.skipped} row${res.skipped > 1 ? 's' : ''} skipped` : ''}`);
  };

  const forms = <>
    {vform && <VendorForm state={state} staff={staff} trades={trades} id={vform.id} start={vform.d} close={() => setVform(null)} onDeleted={() => setOpenId('')} />}
    {rform && <RateForm state={state} staff={staff} start={rform} close={() => setRform(null)} />}
  </>;

  if (open) return (
    <div className="wrap vr vr-page">
      <button type="button" className="btn g sm vr-back" onClick={() => setOpenId('')}>‹ Vendors &amp; rates</button>
      <Av v={open} size={60} />
      <h1 className="vr-h1">{open.name}</h1>
      <div className="vr-plist">
        <span>Type</span><b><span className="vr-tag t5">{vtypeOf(open)}</span></b>
        <span>Trades</span><b>{catsOf(open).length ? <Tags list={catsOf(open)} /> : <i className="mut">—</i>}</b>
        <span>Preferred</span><b>{edit ? <button type="button" className="vr-pref" onClick={() => togglePreferred(open.id)} aria-pressed={Boolean(open.preferred)}><Star on={Boolean(open.preferred)} /> {open.preferred ? 'Yes' : 'No'}</button> : <><Star on={Boolean(open.preferred)} /> {open.preferred ? 'Yes' : 'No'}</>}</b>
        <span>Contact</span><b>{[open.contactPerson, open.phone].filter(Boolean).join(' · ') || <i className="mut">—</i>} <Contact v={open} /></b>
        <span>Email</span><b>{open.email ? <a href={'mailto:' + open.email}>{open.email}</a> : <i className="mut">—</i>}</b>
        <span>Location</span><b>{open.city || <i className="mut">—</i>}</b>
        <span>GSTIN</span><b className="num">{open.gstin || <i className="mut">—</i>}</b>
        <span>Payment terms</span><b>{open.paymentTerms || <i className="mut">—</i>}</b>
        <span>Lead time</span><b>{open.leadTime || <i className="mut">—</i>}</b>
        {open.notes && <><span>Notes</span><b className="mut">{open.notes}</b></>}
      </div>
      <div className="vr-rch">
        <h2>Rate card <span className="mut sm">{ratesOf(state, open.id).length}</span></h2><span className="sp" />
        {edit && <button type="button" className="btn sm" onClick={() => setVform({ id: open.id, d: vDraft(open) })}><Icon name="more" size={16} /> Edit vendor</button>}
        {ratesOf(state, open.id).length > 0 && <button type="button" className="btn sm" onClick={() => downloadRates(state, ratesOf(state, open.id))}>Export</button>}
        {edit && <button type="button" className="btn sm acc" onClick={() => setRform(rDraft(open.id))}><Icon name="plus" size={16}/>Add rate</button>}
      </div>
      <RateCard state={state} v={open} edit={edit} onEdit={r => setRform(rDraft(open.id, r))} onDup={r => setRform({ ...rDraft(open.id, r), id: null, spec: r.spec ? r.spec + ' (copy)' : '(copy)' })} onAdd={kind => setRform({ ...rDraft(open.id), kind, split: kind === 'Material + Labour' })} />
      {forms}
    </div>
  );

  const fbar = <div className="vr-fbar">
    <label className="vr-search"><Icon name="search" size={16} /><input value={f.q} onChange={e => setF({ ...f, q: e.target.value })} placeholder={tab === 'compare' ? 'Filter items or vendors' : 'Search vendors, items, phone'} aria-label="Search vendors and rates" /></label>
    <select className={'vr-fchip' + (f.trade ? ' on' : '')} value={f.trade} onChange={e => setF({ ...f, trade: e.target.value })} aria-label="Trade"><option value="">Trade: all</option>{trades.map(t => <option key={t}>{t}</option>)}</select>
    <select className={'vr-fchip' + (f.vtype ? ' on' : '')} value={f.vtype} onChange={e => setF({ ...f, vtype: e.target.value })} aria-label="Vendor type"><option value="">Type: all</option>{VTYPES.map(t => <option key={t}>{t}</option>)}</select>
    {cities.length > 0 && <select className={'vr-fchip' + (f.city ? ' on' : '')} value={f.city} onChange={e => setF({ ...f, city: e.target.value })} aria-label="Location"><option value="">Location: all</option>{cities.map(t => <option key={t}>{t}</option>)}</select>}
    <button type="button" className={'vr-fchip' + (f.pref ? ' on' : '')} aria-pressed={f.pref} onClick={() => setF({ ...f, pref: !f.pref })}><Star on size={13} /> Preferred</button>
    {(f.q || f.trade || f.vtype || f.city || f.pref) && <button type="button" className="btn g sm" onClick={() => setF({ q: '', trade: '', vtype: '', city: '', pref: false })}>Clear</button>}
  </div>;

  const rows = compareRows(state).map(row => ({ ...row, offers: row.offers.filter((r: any) => shownIds.has(r.vendorId)) })).filter(row => row.offers.length && (!qq || String(row.item).toLowerCase().includes(qq) || row.offers.some((r: any) => vendorHit(V(r.vendorId)))));
  const mxVendors = shown.filter(v => rows.some(row => row.offers.some((r: any) => r.vendorId === v.id)));
  const val = (r: any) => (landedView ? landed(r) : baseRate(r));

  return (
    <div className="wrap vr">
      <div className="ph">
        <div><h1 className="ttl">Vendors &amp; rates</h1><p className="pmut">Every supplier, contractor and labour team with their rates — compare who is cheapest for each item.</p></div>
        <span className="h-acts">
          {edit && <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Import CSV</button>}
          {rates.length > 0 && <button type="button" className="btn" onClick={() => downloadRates(state, rates.filter(rateHit))}>Export</button>}
          {edit && <button type="button" className="btn pri" onClick={() => setVform({ id: null, d: vDraft(null) })}><Icon name="plus" size={16}/>New vendor</button>}
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={e => { onImport(e.target.files?.[0]); e.target.value = ''; }} />
        </span>
      </div>
      <div className="vr-tabs" role="tablist">
        {([['vendors', 'Vendors', vendors.length], ['rates', 'All rates', rates.length], ['compare', 'Compare', null]] as [Tab, string, number | null][]).map(([id, label, c]) =>
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}{c !== null && <span className="mut"> {c}</span>}</button>)}
      </div>
      {fbar}

      {tab === 'vendors' && (shown.length ? <>
        <table className="vr-db hide-m"><thead><tr><th style={{ width: 30 }}><span className="sr">Preferred</span></th><th>Vendor</th><th>Type</th><th>Trades</th><th>Location</th><th>Contact</th><th className="r">Rates</th><th>Updated</th></tr></thead>
          <tbody>{shown.map(v => <tr key={v.id} className="hov" tabIndex={0} onClick={() => setOpenId(v.id)} onKeyDown={e => { if (e.key === 'Enter') setOpenId(v.id); }}>
            <td><Star on={Boolean(v.preferred)} /></td>
            <td><span className="vr-nm"><Av v={v} /><b>{v.name}</b></span></td>
            <td><span className="vr-tag t5">{vtypeOf(v)}</span></td>
            <td><Tags list={catsOf(v)} max={2} /></td>
            <td className="mut">{v.city || '—'}</td>
            <td><span className="vr-nm"><span className="num sm">{v.phone}</span><Contact v={v} /></span></td>
            <td className="r"><b className="num">{ratesOf(state, v.id).length}</b></td>
            <td className="sm mut">{day(lastUpd(v.id)) || '—'}</td>
          </tr>)}
          {edit && <tr className="vr-add" onClick={() => setVform({ id: null, d: vDraft(null) })}><td /><td colSpan={7}>+ New vendor</td></tr>}</tbody></table>
        <div className="vr-cards only-m">{shown.map(v => <button type="button" key={v.id} className="vr-mc" onClick={() => setOpenId(v.id)}>
          <span className="vr-nm"><Av v={v} size={36} /><span className="grow"><b>{v.name}</b> {v.preferred && <Star on size={13} />}<small className="mut">{[vtypeOf(v), v.city].filter(Boolean).join(' · ')}</small></span><b className="num">{ratesOf(state, v.id).length}</b></span>
          {catsOf(v).length > 0 && <span className="vr-tags"><Tags list={catsOf(v)} max={3} /></span>}
        </button>)}</div>
      </> : <Empty edit={edit} has={vendors.length > 0} add={() => setVform({ id: null, d: vDraft(null) })} />)}

      {tab === 'rates' && (rates.filter(rateHit).length ? <>
        <table className="vr-db hide-m"><thead><tr><th>Item / service</th><th>Vendor</th><th>Type</th><th>Spec / brand</th><th className="r">Rate</th><th>GST</th><th>Updated</th>{edit && <th />}</tr></thead>
          <tbody>{rates.filter(rateHit).sort((a, b) => String(a.item).localeCompare(String(b.item))).map(r => { const v = V(r.vendorId); return <tr key={r.id} className="hov">
            <td><b className="w5">{r.item}</b> {isLowest(state, r) && <span className="vr-badge ok">Lowest</span>}</td>
            <td><button type="button" className="linkbtn" onClick={() => setOpenId(v.id)}>{v.name}</button></td>
            <td className="sm">{r.kind}</td><td className="mut">{r.spec || '—'}</td>
            <td className="r"><Price r={r} /></td><td className="sm">{gstTxt(r)}</td>
            <td className="sm">{day(r.updatedAt)}<div><Hist r={r} /></div></td>
            {edit && <td className="acts"><button type="button" className="vr-ib" aria-label={'Edit ' + r.item} onClick={() => setRform(rDraft(r.vendorId, r))}>✎</button></td>}
          </tr>; })}</tbody></table>
        <div className="vr-cards only-m">{rates.filter(rateHit).map(r => <RateMc key={r.id} state={state} r={r} vendor={V(r.vendorId).name} edit={edit} onEdit={() => setRform(rDraft(r.vendorId, r))} />)}</div>
      </> : <p className="mut vr-empty">{rates.length ? 'No rates match.' : 'No rates yet. Open a vendor and press “+ Add rate”, or import a CSV.'}</p>)}

      {tab === 'compare' && (rows.length ? <>
        <div className="vr-cmpbar"><div className="vr-seg" role="group" aria-label="Compare by"><button type="button" className={landedView ? 'on' : ''} onClick={() => setLandedView(true)}>With GST</button><button type="button" className={!landedView ? 'on' : ''} onClick={() => setLandedView(false)}>Base rate</button></div>
          <span className="sm mut vr-legend"><span className="vr-badge ok">Green</span> = lowest · <Star on size={12} /> = preferred vendor</span></div>
        <div className="vr-mx hide-m"><table><thead><tr><th>Item / service</th>{mxVendors.map(v => <th key={v.id}><button type="button" className="linkbtn" onClick={() => setOpenId(v.id)}>{v.preferred && <Star on size={11} />} {v.name}</button></th>)}<th>Spread</th></tr></thead>
          <tbody>{rows.map(row => { const lo = row.offers.slice().sort((a: any, b: any) => val(a) - val(b)); const best = lo[0]; return <tr key={row.key} className="hov">
            <td><b className="w5">{row.item}</b><div className="sm mut">per {row.unit} · {row.offers.length} vendor{row.offers.length > 1 ? 's' : ''}</div></td>
            {mxVendors.map(v => { const r = row.offers.find((x: any) => x.vendorId === v.id); return r ? <td key={v.id} className={r === best && row.offers.length > 1 ? 'win' : ''}><span className="cell"><b className="num">{inr(val(r))}</b><span className="sm mut">{r.split ? 'M+L · ' : ''}{gstTxt(r)}</span></span></td> : <td key={v.id} className="nil">—</td>; })}
            <td className="sm mut num">{lo.length > 1 && val(best) > 0 ? '+' + Math.round((val(lo[lo.length - 1]) / val(best) - 1) * 100) + '%' : '—'}</td>
          </tr>; })}</tbody></table></div>
        <div className="vr-cards only-m">{rows.map(row => { const lo = row.offers.slice().sort((a: any, b: any) => val(a) - val(b)); return <div key={row.key} className="vr-mc static">
          <span className="vr-row"><b className="w5">{row.item}</b><span className="sm mut">/{row.unit}</span></span>
          {lo.map((r: any, i: number) => <span key={r.id} className={'vr-row vr-offer' + (i === 0 && lo.length > 1 ? ' win' : '')}><span>{V(r.vendorId).name} {V(r.vendorId).preferred && <Star on size={11} />}</span><b className="num">{inr(val(r))}</b></span>)}
        </div>; })}</div>
      </> : <p className="mut vr-empty">{rates.length ? 'No items match.' : 'Add rates from two or more vendors for the same item to compare them here.'}</p>)}
      {forms}
    </div>
  );
}

function Empty({ edit, has, add }: { edit: boolean; has: boolean; add: () => void }) {
  return <div className="vr-empty">{has ? <p className="mut">No vendors match these filters.</p> : <><p className="mut">No vendors yet.</p>{edit && <button type="button" className="btn pri" onClick={add}><Icon name="plus" size={16}/>New vendor</button>}</>}</div>;
}

function RateMc({ state, r, vendor, edit, onEdit }: { state: any; r: any; vendor?: string; edit: boolean; onEdit: () => void }) {
  return <div className="vr-mc static">
    <span className="vr-row"><b className="w5">{r.item}</b><span className="num"><Price r={r} /></span></span>
    <span className="vr-row sm mut"><span>{vendor || r.spec || r.kind}</span><span>{gstTxt(r)}</span></span>
    <span className="vr-row sm"><span>{isLowest(state, r) && <span className="vr-badge ok">Lowest</span>} <Hist r={r} />{!(r.history || []).length && <span className="mut">Updated {day(r.updatedAt)}</span>}</span>{edit && <button type="button" className="vr-ib" aria-label={'Edit ' + r.item} onClick={onEdit}>✎</button>}</span>
  </div>;
}

function RateCard({ state, v, edit, onEdit, onDup, onAdd }: { state: any; v: any; edit: boolean; onEdit: (r: any) => void; onDup: (r: any) => void; onAdd: (kind: string) => void }) {
  const list = ratesOf(state, v.id);
  if (!list.length) return <div className="vr-empty"><p className="mut">No rates for {v.name} yet.</p>{edit && <button type="button" className="btn acc" onClick={() => onAdd('Product')}><Icon name="plus" size={16}/>Add rate</button>}</div>;
  const kinds = [...RATE_KINDS, ...new Set(list.map(r => r.kind).filter(k => !RATE_KINDS.includes(k)))].filter(k => list.some(r => r.kind === k));
  return <>{kinds.map(k => { const g = list.filter(r => r.kind === k); return <div key={k}>
    <div className="vr-grp"><span className={'vr-tag ' + (k === 'Product' ? 't3' : k === 'Service' ? 't1' : 't2')}>{k}</span><span className="mut">{g.length}</span></div>
    <table className="vr-db hide-m"><thead><tr><th>Item / service</th><th>Spec / brand</th><th className="r">Rate</th><th>GST</th><th>MOQ / remarks</th><th>Updated</th>{edit && <th />}</tr></thead>
      <tbody>{g.map(r => <tr key={r.id} className="hov">
        <td><b className="w5">{r.item}</b> {isLowest(state, r) && <span className="vr-badge ok">Lowest</span>}</td>
        <td className="mut">{r.spec || '—'}</td><td className="r"><Price r={r} /></td><td className="sm">{gstTxt(r)}</td>
        <td className="sm mut">{[r.moq, r.remarks].filter(Boolean).join(' · ') || '—'}</td>
        <td className="sm">{day(r.updatedAt)}<div><Hist r={r} /></div></td>
        {edit && <td className="acts"><button type="button" className="vr-ib" aria-label={'Edit ' + r.item} title="Edit" onClick={() => onEdit(r)}>✎</button> <button type="button" className="vr-ib" aria-label={'Duplicate ' + r.item} title="Duplicate" onClick={() => onDup(r)}>⧉</button></td>}
      </tr>)}
      {edit && <tr className="vr-add" onClick={() => onAdd(k)}><td colSpan={7}>+ Add rate</td></tr>}</tbody></table>
    <div className="vr-cards only-m">{g.map(r => <RateMc key={r.id} state={state} r={r} edit={edit} onEdit={() => onEdit(r)} />)}{edit && <button type="button" className="btn vr-dash" onClick={() => onAdd(k)}><Icon name="plus" size={16}/>Add rate</button>}</div>
  </div>; })}</>;
}

function VendorForm({ state, staff, trades, id, start, close, onDeleted }: { state: any; staff: any; trades: string[]; id: string | null; start: VDraft; close: () => void; onDeleted: () => void }) {
  const [d, setD] = useState<VDraft>(start);
  const [tagIn, setTagIn] = useState('');
  const set = (k: keyof VDraft) => (e: any) => setD({ ...d, [k]: e.target.value });
  const addTag = (t: string) => { t = t.trim(); if (t && !d.categories.some(x => x.toLowerCase() === t.toLowerCase())) setD({ ...d, categories: [...d.categories, t] }); setTagIn(''); };
  const save = () => { const err = saveVendorFull(id, { ...d, categories: tagIn.trim() ? [...d.categories, tagIn.trim()] : d.categories }); if (err) { toast(err); return; } close(); };
  const rc = id ? ratesOf(state, id).length : 0;
  return (
    <Dialog title={id ? 'Edit vendor' : 'New vendor'} onClose={close} wide>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          <label className="fl"><small>Vendor name *</small><input className="inp full" value={d.name} onChange={set('name')} placeholder="e.g. Shree Balaji Plywood" autoFocus /></label>
          <div className="fl"><small>Type</small><div className="vr-seg full" role="group" aria-label="Vendor type">{VTYPES.map(t => <button type="button" key={t} className={d.vtype === t ? 'on' : ''} aria-pressed={d.vtype === t} onClick={() => setD({ ...d, vtype: t })}>{t === 'Service Vendor' ? 'Service' : t}</button>)}</div></div>
          <label className="fl wide"><small>Categories / trades</small>
            <span className="vr-tagin">{d.categories.map(t => <span key={t} className={'vr-tag t' + tone(t)}>{t}<button type="button" aria-label={'Remove ' + t} onClick={() => setD({ ...d, categories: d.categories.filter(x => x !== t) })}>×</button></span>)}
              <input list="vr-trades" value={tagIn} onChange={e => { const v = e.target.value; if (trades.includes(v)) addTag(v); else setTagIn(v); }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagIn); } else if (e.key === 'Backspace' && !tagIn && d.categories.length) setD({ ...d, categories: d.categories.slice(0, -1) }); }} placeholder="Add trade…" aria-label="Add trade" /></span>
            <datalist id="vr-trades">{trades.filter(t => !d.categories.includes(t)).map(t => <option key={t} value={t} />)}</datalist></label>
          <label className="fl"><small>Contact person</small><input className="inp full" value={d.contactPerson} onChange={set('contactPerson')} /></label>
          <label className="fl"><small>Phone / WhatsApp</small><input className="inp full" type="tel" inputMode="tel" value={d.phone} onChange={set('phone')} placeholder="98XXXXXXXX" /></label>
          <label className="fl"><small>Email</small><input className="inp full" type="email" value={d.email} onChange={set('email')} /></label>
          <label className="fl"><small>City / area</small><input className="inp full" value={d.city} onChange={set('city')} placeholder="e.g. Pune · Kothrud" /></label>
          <label className="fl"><small>GSTIN</small><input className="inp full" value={d.gstin} onChange={set('gstin')} maxLength={15} /></label>
          <label className="fl"><small>Payment terms</small><input className="inp full" value={d.paymentTerms} onChange={set('paymentTerms')} placeholder="e.g. 30 days credit" /></label>
          <label className="fl"><small>Lead time</small><input className="inp full" value={d.leadTime} onChange={set('leadTime')} placeholder="e.g. 2 days" /></label>
          <label className="fl vr-check"><input type="checkbox" checked={d.preferred} onChange={e => setD({ ...d, preferred: e.target.checked })} /> <Star on={d.preferred} /> Preferred vendor</label>
          <label className="fl wide"><small>Notes</small><textarea className="inp full ta" rows={2} value={d.notes} onChange={set('notes')} /></label>
        </div>
        {id && <p className="mut sm">Payments, bank details and trade for this vendor stay as they are.</p>}
        <div className="dlg-acts">
          {id && <button type="button" className="btn g danger" onClick={() => { if (!window.confirm(`Delete ${d.name}?${rc ? `\n\nTheir ${rc} rate${rc > 1 ? 's are' : ' is'} hidden with them and come back if you restore the vendor from Trash.` : ''}\nTheir payments keep the name.`)) return; deleteVendor(id, staff); close(); onDeleted(); }}>Delete</button>}
          <span className="sp" />
          <button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">{id ? 'Save vendor' : 'Add vendor'}</button>
        </div>
      </form>
    </Dialog>
  );
}

function RateForm({ state, staff, start, close }: { state: any; staff: any; start: RDraft; close: () => void }) {
  const [d, setD] = useState<RDraft>(start);
  const [acOpen, setAcOpen] = useState(false);
  const set = (k: keyof RDraft) => (e: any) => setD({ ...d, [k]: e.target.value });
  const sugg = useMemo(() => itemSuggestions(state), [state]);
  const q = d.item.trim().toLowerCase();
  const hits = q.length >= 1 ? sugg.filter(s => s.name.toLowerCase().includes(q) && s.name.toLowerCase() !== q).slice(0, 6) : [];
  const v = vendorsOf(state).find(x => x.id === d.vendorId);
  const num = (x: string) => Number(String(x).replace(/,/g, '')) || 0;
  const base = d.split ? num(d.mat) + num(d.lab) : num(d.rate), g = num(d.gstPct);
  const withGst = d.gstIncl ? base : base * (1 + g / 100);
  const prev = start.id ? ratesAll(state).find(r => r.id === start.id) : null;
  const save = (again: boolean) => { const err = saveRate(d); if (err) { toast(err); return; } if (again) setD({ ...rDraft(d.vendorId), kind: d.kind, split: d.split, unit: d.unit, gstPct: d.gstPct }); else close(); };
  return (
    <Dialog title={(start.id ? 'Edit rate' : 'Add rate') + (v ? ` · ${v.name}` : '')} onClose={close} wide>
      <form onSubmit={e => { e.preventDefault(); save(false); }}>
        <div className="fgrid">
          <label className="fl wide vr-acw"><small>Item / service *</small>
            <input className="inp full" value={d.item} autoFocus autoComplete="off" placeholder="Start typing — items from your catalog show up" aria-autocomplete="list"
              onChange={e => { setD({ ...d, item: e.target.value, catalogId: '' }); setAcOpen(true); }} onBlur={() => setTimeout(() => setAcOpen(false), 150)} onFocus={() => setAcOpen(true)} />
            {acOpen && hits.length > 0 && <span className="vr-ac" role="listbox">{hits.map(s => <button type="button" role="option" aria-selected="false" key={s.name} onMouseDown={e => e.preventDefault()} onClick={() => { setD({ ...d, item: s.name, catalogId: s.catalogId || '', unit: s.unit && RATE_UNITS.includes(s.unit) ? s.unit : d.unit }); setAcOpen(false); }}><span>{s.name}</span><small className="mut">{s.catalogId ? 'Catalog' : 'Used before'}{s.unit ? ' · ' + s.unit : ''}</small></button>)}</span>}
          </label>
          <div className="fl wide"><small>Type</small><div className="vr-seg" role="group" aria-label="Rate type">{RATE_KINDS.map(k => <button type="button" key={k} className={d.kind === k ? 'on' : ''} aria-pressed={d.kind === k} onClick={() => setD({ ...d, kind: k, split: k === 'Material + Labour' ? true : d.split && k !== 'Product' ? d.split : false })}>{k}</button>)}</div></div>
          <label className="fl"><small>Brand / grade / spec</small><input className="inp full" value={d.spec} onChange={set('spec')} placeholder="e.g. Century Club Prime" /></label>
          <label className="fl"><small>Unit</small><select className="inp full" value={d.unit} onChange={set('unit')}>{[...new Set([...RATE_UNITS, d.unit])].map(u => <option key={u}>{u}</option>)}</select></label>
          <div className="fl wide"><small>Rate</small><div className="vr-seg" role="group" aria-label="Rate entry"><button type="button" className={!d.split ? 'on' : ''} aria-pressed={!d.split} onClick={() => setD({ ...d, split: false })}>Single rate</button><button type="button" className={d.split ? 'on' : ''} aria-pressed={d.split} onClick={() => setD({ ...d, split: true })}>Material + labour</button></div></div>
          {d.split ? <>
            <label className="fl"><small>Material ₹</small><input className="inp full num" inputMode="decimal" value={d.mat} onChange={set('mat')} /></label>
            <label className="fl"><small>Labour ₹</small><input className="inp full num" inputMode="decimal" value={d.lab} onChange={set('lab')} /></label>
          </> : <label className="fl"><small>Rate ₹ per {d.unit}</small><input className="inp full num" inputMode="decimal" value={d.rate} onChange={set('rate')} /></label>}
          <label className="fl"><small>GST %</small><select className="inp full" value={d.gstPct} onChange={set('gstPct')}>{GST_RATES.map(x => <option key={x} value={x}>{x ? x + '%' : 'No GST'}</option>)}</select></label>
          {g > 0 && <label className="fl vr-check"><input type="checkbox" checked={d.gstIncl} onChange={e => setD({ ...d, gstIncl: e.target.checked })} /> GST included in the rate</label>}
          <div className="fl wide vr-tot"><small>Total per {d.unit}</small><b className="num">{inr(base)}{g > 0 && <span className="mut"> {d.gstIncl ? `incl. ${g}% GST` : `+ ${g}% GST = ${inr(withGst)}`}</span>}</b>
            {prev && <span className="sm mut">Now {inr(baseRate(prev))} since {day(prev.updatedAt)} — if you change it, the old rate is kept in history.</span>}</div>
          <label className="fl"><small>MOQ</small><input className="inp full" value={d.moq} onChange={set('moq')} placeholder="e.g. 10 sheets" /></label>
          <label className="fl"><small>Remarks</small><input className="inp full" value={d.remarks} onChange={set('remarks')} /></label>
        </div>
        {prev && (prev.history || []).length > 0 && <details className="vr-histd"><summary>Rate history ({prev.history.length})</summary><ul>{prev.history.slice().reverse().map((h: any, i: number) => <li key={i}><span>{day(h.at) || '—'}</span><b className="num">{inr(h.split ? (Number(h.mat) || 0) + (Number(h.lab) || 0) : Number(h.rate) || 0)}</b>{h.split && <span className="mut sm">M {inr(h.mat)} + L {inr(h.lab)}</span>}</li>)}</ul></details>}
        <div className="dlg-acts">
          {start.id && <button type="button" className="btn g danger" onClick={() => { deleteRate(start.id!, staff); close(); }}>Delete</button>}
          <span className="sp" />
          <button type="button" className="btn hide-m" onClick={close}>Cancel</button>
          {!start.id && <button type="button" className="btn" onClick={() => save(true)}>Save &amp; add another</button>}
          <button type="submit" className="btn pri">Save rate</button>
        </div>
      </form>
    </Dialog>
  );
}
