/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import Dialog from './ui/Dialog';
import DocPreview from './DocPreview';
import WaSend from './WaSend';
import type { Spec } from './lib/docspec';
import { compressImageFile } from './lib/selections';
import { formatINR } from './lib/home';
import { toast, uid } from './lib/save';
import { siteBillDraft, type PayDraft, vendorById } from './lib/payments';
import { saveSiteRates, SB_UNITS, billsOf, blankItem, deleteSiteBill, newBill, saveSiteBill, sbAutoQty, sbQty, sbTotals, siteBillSpec, siteBillWaText, siteRates } from './lib/sitebills';
import { PayForm } from './ClientPayments';
import { Icon } from './icons';

const day = (d: string) => { const x = d ? new Date(d + 'T00:00:00') : null; return x && !isNaN(+x) ? x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
const first = (n: string) => String(n || '').trim().split(/\s+/)[0] || '';

export default function ClientSiteBills({ c, state, staff, perms }: { c: any; state: any; staff: any; perms: any }) {
  const edit = Boolean(perms.canEditBilling);
  const bills = billsOf(state, c.id);
  const T = bills.map((b: any) => sbTotals(state, b));
  const sum = (k: string) => T.reduce((s: number, t: any) => s + t[k], 0);
  const [form, setForm] = useState<{ id: string | null; d: any } | null>(null);
  const [pay, setPay] = useState<PayDraft | null>(null);
  const [ratesOpen, setRatesOpen] = useState(false);
  const [doc, setDoc] = useState<Spec | null>(null);
  const [wa, setWa] = useState<any>(null);
  const pill = (done: number, total: number, part: string) => total <= 0 ? null : done >= total - 1 ? <span className="tag ok">Paid</span> : done > 0 ? <span className="tag warn">{part} {formatINR(done)}</span> : <span className="tag late">Due</span>;
  return (
    <div className="pays">
      <section className="card"><h3>Site bills & measurement sheets
        {edit && <span className="h-acts"><button type="button" className="btn sm" onClick={() => setRatesOpen(true)}>Rate list</button><button type="button" className="btn sm pri" onClick={() => setForm({ id: null, d: newBill(state, c.id) })}><Icon name="plus" size={16}/>New site bill</button></span>}
      </h3>
        <p className="mut sm sb-intro">Measure work on site once (e.g. tiling 450 sq ft). The same sheet gives a <b>client bill</b> at client rates and a <b>labour / vendor bill</b> at labour rates.</p>
        {bills.length > 0 && <div className="kpis">
          <div className="card kpi k1"><small>Client bills</small><b>{formatINR(sum('clientTotal'))}</b></div>
          <div className="card kpi k2"><small>Received on them</small><b>{formatINR(sum('recv'))}</b></div>
          <div className="card kpi k3"><small>Labour / vendor bills</small><b>{formatINR(sum('labour'))}</b></div>
          <div className="card kpi k4"><small>Still to pay labour</small><b>{formatINR(sum('labourBal'))}</b></div>
        </div>}
        {bills.length ? bills.map((b: any, i: number) => {
          const t = T[i]; const v = vendorById(state, b.vendorId);
          const photos = (b.items || []).reduce((a: number, it: any) => a + (it.photos || []).length, 0);
          return (
            <div key={b.id} className="sb">
              <div className="sb-h"><b>{b.billNo} · {b.title || 'Site bill'}</b>
                <small>{[day(b.date), v ? v.name + (v.trade ? ` (${v.trade})` : '') : '', `${(b.items || []).length} line${(b.items || []).length === 1 ? '' : 's'}`, photos ? `${photos} photo${photos === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}</small></div>
              <div className="sb-sides">
                <div><small>Client bill{b.gst ? ' (incl. GST)' : ''}</small><b>{formatINR(t.clientTotal)}</b>{pill(t.recv, t.clientTotal, 'Received')}</div>
                <div><small>Labour / vendor bill</small><b>{formatINR(t.labour)}</b>{pill(t.paid, t.labour, 'Paid')}</div>
                <div><small>Margin</small><b className={'amt ' + (t.margin >= 0 ? 'in' : 'out')}>{formatINR(t.margin)}</b></div>
              </div>
              <div className="sb-acts">
                {edit && t.clientBal > 0 && <button type="button" className="btn sm" onClick={() => setPay(siteBillDraft(state, 'in', c, b, t.clientBal))}><Icon name="plus" size={16}/>Client paid</button>}
                {edit && t.labourBal > 0 && b.vendorId && <button type="button" className="btn sm pri" onClick={() => setPay(siteBillDraft(state, 'out', c, b, t.labourBal))}>Pay {v ? first(v.name) : 'labour'} {formatINR(t.labourBal)}</button>}
                {edit && <button type="button" className="btn sm" onClick={() => setForm({ id: b.id, d: { nvName: '', nvPhone: '', ...JSON.parse(JSON.stringify(b)) } })}>Edit</button>}
                <button type="button" className="btn sm" onClick={() => setDoc(siteBillSpec(state, b, 'client'))}>Client bill PDF</button>
                <button type="button" className="btn sm" onClick={() => setDoc(siteBillSpec(state, b, 'labour'))}>Labour bill PDF</button>
                {v && v.phone && <button type="button" className="btn sm wa" onClick={() => setWa({ id: v.id, text: siteBillWaText(state, b, staff) })}>WhatsApp {first(v.name)}</button>}
                {edit && <button type="button" className="btn sm g" aria-label={`Delete site bill ${b.billNo}`} title="Delete site bill" onClick={() => deleteSiteBill(b.id, staff)}>✕</button>}
              </div>
            </div>
          );
        }) : <p className="none">No site bills yet.</p>}
      </section>
      {form && <BillForm state={state} staff={staff} c={c} id={form.id} start={form.d} close={() => setForm(null)} />}
      {pay && <PayForm state={state} staff={staff} c={c} id={null} start={pay} close={() => setPay(null)} />}
      {ratesOpen && <RateList state={state} close={() => setRatesOpen(false)} />}
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
      {wa && <WaSend state={state} staff={staff} ctx={{ kind: 'vendor', id: wa.id }} text={wa.text} close={() => setWa(null)} />}
    </div>
  );
}

function BillForm({ state, staff, c, id, start, close }: { state: any; staff: any; c: any; id: string | null; start: any; close: () => void }) {
  const [d, setD] = useState<any>(start);
  const rates = siteRates(state);
  const vendors = (state.vendors || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const t = sbTotals(state, d);
  const setItem = (iid: string, patch: any) => setD((x: any) => ({ ...x, items: x.items.map((it: any) => it.id === iid ? { ...it, ...patch } : it) }));
  const pickRate = (it: any) => {
    const r = rates.find((x: any) => String(x.desc).toLowerCase() === String(it.desc).trim().toLowerCase()); if (!r) return;
    setItem(it.id, { unit: r.unit, clientRate: Number(it.clientRate) ? it.clientRate : r.clientRate, labourRate: Number(it.labourRate) ? it.labourRate : r.labourRate });
  };
  const addPhotos = async (iid: string, files: File[]) => {
    let bad = 0; const got: string[] = [];
    for (const f of files) { try { got.push(await compressImageFile(f, 900, 0.7)); } catch { bad++; } }
    setD((x: any) => ({ ...x, items: x.items.map((it: any) => it.id === iid ? { ...it, photos: [...(Array.isArray(it.photos) ? it.photos : []), ...got] } : it) }));
    if (bad) toast(`${bad} photo${bad === 1 ? '' : 's'} could not be read`);
  };
  const viewPhoto = (src: string) => { const w = window.open(''); if (w) { w.document.write('<title>Photo</title><body style="margin:0;background:#111;display:grid;place-items:center;min-height:100vh;"><img style="max-width:100%;max-height:100vh;" /></body>'); w.document.close(); const im = w.document.querySelector('img'); if (im) im.src = src; } };
  const save = () => { const err = saveSiteBill(id, d, staff); if (err) { toast(err); return; } close(); };
  const num = (it: any, k: string, label: string, dis = false) => <label className="fl"><small>{label}</small><input className="inp full" type="number" inputMode="decimal" min={0} step="0.01" value={it[k] ?? ''} disabled={dis} onChange={e => setItem(it.id, { [k]: e.target.value })} /></label>;
  return (
    <Dialog title={id ? `Edit ${d.billNo}` : `New site bill · ${d.billNo}`} onClose={close} wide>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <p className="mut sm">{c.name}{c.address ? ' · ' + c.address : ''}</p>
        <div className="fgrid">
          <label className="fl wide"><small>Bill title *</small><input className="inp full" value={d.title} onChange={e => setD((x: any) => ({ ...x, title: e.target.value }))} placeholder="e.g. Flooring — running bill 1" autoFocus /></label>
          <label className="fl"><small>Date</small><input className="inp full" type="date" value={d.date} onChange={e => setD((x: any) => ({ ...x, date: e.target.value }))} /></label>
          <label className="fl"><small>Labour / vendor</small><select className="inp full" value={d.vendorId} onChange={e => setD((x: any) => ({ ...x, vendorId: e.target.value }))}>
            <option value="">— not decided —</option>{vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}<option value="__new">+ New vendor / shop name…</option>
          </select></label>
          {d.vendorId === '__new' && <>
            <label className="fl"><small>Vendor / shop name *</small><input className="inp full" value={d.nvName || ''} onChange={e => setD((x: any) => ({ ...x, nvName: e.target.value }))} /></label>
            <label className="fl"><small>Phone (optional)</small><input className="inp full" type="tel" inputMode="tel" value={d.nvPhone || ''} onChange={e => setD((x: any) => ({ ...x, nvPhone: e.target.value }))} /></label>
          </>}
        </div>
        <div className="sb-lines">
          {d.items.map((it: any, i: number) => {
            const q = sbQty(it); const auto = sbAutoQty(it); const dims = it.unit !== 'nos' && it.unit !== 'lump sum';
            return (
              <fieldset key={it.id} className="sb-line">
                <legend>Line {i + 1}</legend>
                <div className="sb-grid">
                  <label className="fl w2"><small>Work / description</small><input className="inp full" list="dl-siterates2" value={it.desc} placeholder="e.g. Floor tile laying" onChange={e => setItem(it.id, { desc: e.target.value })} onBlur={() => pickRate(it)} /></label>
                  <label className="fl"><small>Room</small><input className="inp full" value={it.room || ''} placeholder="Living" onChange={e => setItem(it.id, { room: e.target.value })} /></label>
                  <label className="fl"><small>Unit</small><select className="inp full" value={it.unit} onChange={e => setItem(it.id, { unit: e.target.value })}>{SB_UNITS.map(u => <option key={u}>{u}</option>)}</select></label>
                  {num(it, 'nos', 'Nos', it.unit === 'lump sum')}
                  {num(it, 'l', 'L (ft)', !dims)}
                  {num(it, 'w', 'W / H (ft)', !dims || it.unit === 'rft')}
                  <label className="fl"><small>Qty</small><input className="inp full" type="number" inputMode="decimal" min={0} step="0.01" value={auto ? q : it.qty} readOnly={auto} title={auto ? 'Worked out from the measurements' : 'Enter the total quantity'} onChange={e => setItem(it.id, { qty: e.target.value })} /></label>
                  {num(it, 'clientRate', 'Client rate ₹')}
                  {num(it, 'labourRate', 'Labour rate ₹')}
                </div>
                <div className="sb-photos">
                  {(it.photos || []).map((ph: string, pi: number) => <span key={pi} className="sb-thumb"><img src={ph} alt={`Photo ${pi + 1}`} onClick={() => viewPhoto(ph)} /><button type="button" aria-label="Remove photo" onClick={() => setItem(it.id, { photos: it.photos.filter((_: any, k: number) => k !== pi) })}>✕</button></span>)}
                  <label className="btn sm sb-photo-btn">📷 {(it.photos || []).length ? 'Add' : 'Add photo'}<input type="file" accept="image/*" multiple hidden onChange={e => { addPhotos(it.id, [...(e.target.files || [])]); e.target.value = ''; }} /></label>
                </div>
                <div className="sb-line-f">
                  <span>Client <b>{formatINR(q * (Number(it.clientRate) || 0))}</b></span>
                  <span>Labour <b className="amt out">{formatINR(q * (Number(it.labourRate) || 0))}</b></span>
                  <button type="button" className="btn sm g" disabled={d.items.length === 1} aria-label={`Remove line ${i + 1}`} onClick={() => setD((x: any) => ({ ...x, items: x.items.filter((y: any) => y.id !== it.id) }))}>✕ Remove</button>
                </div>
              </fieldset>
            );
          })}
        </div>
        <button type="button" className="btn sm" onClick={() => setD((x: any) => ({ ...x, items: [...x.items, blankItem()] }))}><Icon name="plus" size={16}/>Add line</button>
        <label className="chk-row"><input type="checkbox" checked={Boolean(d.gst)} onChange={e => setD((x: any) => ({ ...x, gst: e.target.checked }))} /> Add 18% GST to the client bill</label>
        <div className="sb-sides tot">
          <div><small>Client bill</small><b>{formatINR(t.client)}</b>{t.gst ? <small>+ GST {formatINR(t.gst)} = <b>{formatINR(t.clientTotal)}</b></small> : null}</div>
          <div><small>Labour / vendor bill</small><b className="amt out">{formatINR(t.labour)}</b></div>
          <div><small>Margin</small><b className={'amt ' + (t.margin >= 0 ? 'in' : 'out')}>{formatINR(t.margin)}</b></div>
        </div>
        <label className="fl"><small>Note (printed on both bills)</small><input className="inp full" value={d.note || ''} onChange={e => setD((x: any) => ({ ...x, note: e.target.value }))} placeholder="e.g. Measured jointly with client on site" /></label>
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">{id ? 'Save changes' : 'Save site bill'}</button></div>
        <datalist id="dl-siterates2">{rates.map((r: any) => <option key={r.id || r.desc} value={r.desc} />)}</datalist>
      </form>
    </Dialog>
  );
}

/** Standard rates: fill in automatically when you pick the work in a site bill (same as the studio app's rate list). */
function RateList({ state, close }: { state: any; close: () => void }) {
  const [rows, setRows] = useState<any[]>(() => JSON.parse(JSON.stringify(siteRates(state))));
  const set = (i: number, k: string, v: any) => setRows(x => x.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <Dialog title="Site work rate list" onClose={close} wide>
      <p className="mut sm">Standard rates fill in automatically when you pick the work in a site bill. You can still change the client or labour rate on any bill.</p>
      <div className="sr-list">
        <div className="sr-row sr-head"><span>Work</span><span>Unit</span><span>Client rate ₹</span><span>Labour rate ₹</span><span /></div>
        {rows.map((r, i) => (
          <div className="sr-row" key={r.id || i}>
            <input className="inp" aria-label="Work" value={r.desc} placeholder="Work" onChange={e => set(i, 'desc', e.target.value)} />
            <select className="inp" aria-label="Unit" value={r.unit} onChange={e => set(i, 'unit', e.target.value)}>{SB_UNITS.map(u => <option key={u}>{u}</option>)}</select>
            <input className="inp" type="number" inputMode="decimal" aria-label="Client rate" value={r.clientRate} onChange={e => set(i, 'clientRate', Number(e.target.value) || 0)} />
            <input className="inp" type="number" inputMode="decimal" aria-label="Labour rate" value={r.labourRate} onChange={e => set(i, 'labourRate', Number(e.target.value) || 0)} />
            <button type="button" className="btn sm g" aria-label="Delete rate" onClick={() => setRows(x => x.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
      </div>
      <button type="button" className="btn sm" onClick={() => setRows(x => [...x, { id: uid('sr'), desc: '', unit: 'sq ft', clientRate: 0, labourRate: 0 }])}><Icon name="plus" size={16}/>Add work</button>
      <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn pri" onClick={() => { saveSiteRates(rows); close(); }}>Save rate list</button></div>
    </Dialog>
  );
}
