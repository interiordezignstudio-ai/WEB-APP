/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import Dialog from './ui/Dialog';
import DocPreview from './DocPreview';
import PhotoViewer from './ui/PhotoViewer';
import type { Spec } from './lib/docspec';
import { formatINR } from './lib/home';
import { toast, uid } from './lib/save';
import { safeHttpUrl, whatsappLink } from './lib/clients';
import { fmtDay } from './lib/site';
import { type PayDraft, poDraft, vendorById } from './lib/payments';
import {
  GST_RATES, PO_STATUSES, SEL_STATUSES, SEL_UNITS, blankPoItem, compressImageFile, deletePO, deleteSelection, markPOSent, newPO, newSelection,
  poTotals, poWaText, savePO, saveSelection, selAmt, selCatNames, selRights, selToItem, setPOStatus, setSelectionStatus,
  nameFromFile, newSelBulk, poSpec, saveSelBulk, saveSelCats, selCatRows, selCatUsed, selbBlankRow, selectionSpec, setSelShowRates, starterSelCats,
} from './lib/selections';
import { PayForm } from './ClientPayments';
import { Icon } from './icons';


export default function ClientSelections({ c, state, staff, perms }: { c: any; state: any; staff: any; perms: any }) {
  const r = selRights(perms);
  const [sub, setSub] = useState<string>(() => (state.selSub === 'po' && r.money ? 'po' : 'sel'));
  const [poForm, setPoForm] = useState<{ id: string | null; d: any } | null>(null);
  const sels = (state.selections || []).filter((s: any) => s.clientId === c.id);
  const pos = (state.pos || []).filter((p: any) => p.clientId === c.id);
  return (
    <div className="selx">
      <div className="seg sub" role="tablist" aria-label="Selections and purchase orders">
        <button type="button" role="tab" aria-selected={sub === 'sel'} className={sub === 'sel' ? 'on' : ''} onClick={() => setSub('sel')}>Selections{sels.length ? <b>{sels.length}</b> : null}</button>
        {r.money && <button type="button" role="tab" aria-selected={sub === 'po'} className={sub === 'po' ? 'on' : ''} onClick={() => setSub('po')}>Purchase orders{pos.length ? <b>{pos.length}</b> : null}</button>}
      </div>
      {sub === 'po' && r.money ? <POList c={c} state={state} staff={staff} r={r} pos={pos} open={setPoForm} />
        : <SelList c={c} state={state} staff={staff} r={r} all={sels} makePO={(ids: string[]) => setPoForm({ id: null, d: newPO(state, c, ids) })} />}
      {poForm && <POForm c={c} state={state} staff={staff} id={poForm.id} start={poForm.d} close={(saved?: boolean) => { setPoForm(null); if (saved) setSub('po'); }} />}
    </div>
  );
}

function SelList({ c, state, staff, r, all, makePO }: { c: any; state: any; staff: any; r: any; all: any[]; makePO: (ids: string[]) => void }) {
  const [f, setF] = useState({ cat: '', status: '', q: '' });
  const rates = state.selShowRates !== false;
  const [picked, setPicked] = useState<string[]>([]);
  const [form, setForm] = useState<{ id: string | null; d: any } | null>(null);
  const [doc, setDoc] = useState<Spec | null>(null);
  const [bulk, setBulk] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const showRates = r.money && rates;
  const q = f.q.toLowerCase();
  const shown = all.filter(s => (!f.cat || s.category === f.cat) && (!f.status || s.status === f.status) && (!q || [s.name, s.brand, s.code, s.description, s.room, s.category].join(' ').toLowerCase().includes(q)));
  const names = selCatNames(state);
  const cats = [...names, ...[...new Set(all.map(s => s.category))].filter(x => !names.includes(x))];
  const groups = cats.map(cat => [cat, shown.filter(s => s.category === cat)] as [string, any[]]).filter(([, l]) => l.length);
  const pk = picked.filter(id => all.some(s => s.id === id));
  return (
    <section className="card"><h3>Selections
      <span className="h-acts">
        {all.length > 0 && <button type="button" className="btn sm" onClick={() => setDoc(selectionSpec(state, c, f, showRates))}>PDF{r.money ? (showRates ? ' (with rates)' : ' (no rates)') : ''}</button>}
        {r.editSel && <button type="button" className="btn sm" onClick={() => setCatsOpen(true)}>Categories</button>}
        {r.editSel && <button type="button" className="btn sm" onClick={() => setBulk(true)}>📷 Add many items</button>}
        {r.editSel && <button type="button" className="btn sm pri" onClick={() => setForm({ id: null, d: newSelection(state, c.id) })}><Icon name="plus" size={16}/>Add selection</button>}
      </span>
    </h3>
      {all.length ? <div className="filters">
        <select className="inp" aria-label="Category" value={f.cat} onChange={e => setF({ ...f, cat: e.target.value })}><option value="">All categories ({all.length})</option>{cats.filter(x => all.some(s => s.category === x)).map(x => <option key={x} value={x}>{x} ({all.filter(s => s.category === x).length})</option>)}</select>
        <select className="inp" aria-label="Status" value={f.status} onChange={e => setF({ ...f, status: e.target.value })}><option value="">Any status</option>{SEL_STATUSES.map(x => <option key={x}>{x}</option>)}</select>
        <input className="inp" type="search" aria-label="Search selections" placeholder="Search name, brand, room…" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
        {r.money && <label className="chk-row sm"><input type="checkbox" checked={rates} onChange={e => setSelShowRates(e.target.checked)} /> Show rates</label>}
      </div> : <p className="mut sm">Record what the client chooses: lights, tiles, fittings, laminates, fabrics… with a photo, product name, description and rate. Turn selections into purchase orders.</p>}
      {pk.length > 0 && r.po && <div className="pickbar"><span>{pk.length} selected</span><button type="button" className="btn sm pri" onClick={() => { makePO(pk); setPicked([]); }}>Create purchase order</button><button type="button" className="linkbtn" onClick={() => setPicked([])}>Clear</button></div>}
      {groups.map(([cat, list]) => (
        <div key={cat} className="sel-grp">
          <div className="sel-gh"><b>{cat}</b><span className="mut sm">{list.length} item{list.length === 1 ? '' : 's'}{showRates ? ' · ' + formatINR(list.reduce((a, s) => a + selAmt(s), 0)) : ''}</span></div>
          <div className="sel-grid">{list.map(s => { const v = vendorById(state, s.vendorId); const po = s.poId && (state.pos || []).find((p: any) => p.id === s.poId); const on = pk.includes(s.id); return (
            <div key={s.id} className={'sel-card' + (on ? ' picked' : '')}>
              {r.po && <label className="sel-pick"><input type="checkbox" checked={on} aria-label={`Select ${s.name} for a purchase order`} onChange={e => setPicked(p => e.target.checked ? [...p, s.id] : p.filter(x => x !== s.id))} /></label>}
              <button type="button" className={'sel-ph' + (s.photo ? '' : ' empty')} aria-label={`Open ${s.name}`} onClick={() => r.editSel ? setForm({ id: s.id, d: { nvName: '', nvPhone: '', ...JSON.parse(JSON.stringify(s)) } }) : s.photo && window.open(s.photo, '_blank', 'noopener')}>{s.photo ? <img src={s.photo} alt="" loading="lazy" /> : <span>No photo</span>}</button>
              <div className="sel-b">
                <b>{s.name}</b>
                {(s.brand || s.code) && <small>{[s.brand, s.code].filter(Boolean).join(' · ')}</small>}
                {s.description && <p>{s.description}</p>}
                <small>{[s.room, `${s.qty || 0} ${s.unit || 'nos'}`].filter(Boolean).join(' · ')}{v ? ' · ' + v.name : ''}</small>
                {showRates && <small className="rate">{s.qty || 0} × {formatINR(s.rate)} = <b>{formatINR(selAmt(s))}</b></small>}
                <div className="sel-f">
                  {r.editSel ? <select className={'inp st st' + SEL_STATUSES.indexOf(s.status)} aria-label={`Status of ${s.name}`} value={s.status || 'Proposed'} onChange={e => setSelectionStatus(s.id, e.target.value)}>{SEL_STATUSES.map(x => <option key={x}>{x}</option>)}</select>
                    : <span className={'tag st st' + SEL_STATUSES.indexOf(s.status)}>{s.status || 'Proposed'}</span>}
                  {po ? <span className="tag">{po.poNo}</span> : null}
                  {r.editSel && <button type="button" className="btn sm g" aria-label={`Delete selection ${s.name}`} title="Delete selection" onClick={() => deleteSelection(s.id, staff)}>✕</button>}
                </div>
              </div>
            </div>
          ); })}</div>
        </div>
      ))}
      {all.length > 0 && !groups.length && <p className="none">No selections match.</p>}
      {showRates && shown.length > 0 && <p className="sel-total">Total of {shown.length} item{shown.length === 1 ? '' : 's'}: <b>{formatINR(shown.reduce((a, s) => a + selAmt(s), 0))}</b></p>}
      {form && <SelForm c={c} state={state} staff={staff} r={r} id={form.id} start={form.d} close={() => setForm(null)} />}
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
      {bulk && <SelBulk c={c} state={state} staff={staff} r={r} start={newSelBulk(state, c.id, f.cat)} close={() => setBulk(false)} />}
      {catsOpen && <SelCats state={state} close={() => setCatsOpen(false)} />}
    </section>
  );
}

function SelForm({ c, state, staff, r, id, start, close }: { c: any; state: any; staff: any; r: any; id: string | null; start: any; close: () => void }) {
  const [d, setD] = useState<any>(start);
  const [url, setUrl] = useState(d.photo && !/^data:/.test(d.photo) ? d.photo : '');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setD((x: any) => ({ ...x, [k]: e.target.value }));
  const vendors = (state.vendors || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const photo = async (file?: File) => { if (!file) return; try { const p = await compressImageFile(file); setD((x: any) => ({ ...x, photo: p })); setUrl(''); } catch { toast('Could not read that photo'); } };
  const save = (again: boolean) => {
    const dd = { ...d }; if (url.trim() && !/^data:/.test(dd.photo || '')) { const ok = safeHttpUrl(url.trim()); if (ok) dd.photo = ok; }
    const err = saveSelection(id, dd, staff); if (err) { toast(err); return; }
    if (again) { setD({ ...dd, name: '', brand: '', code: '', description: '', qty: 1, rate: '', photo: '', note: '', status: 'Proposed', vendorId: dd.vendorId === '__new' ? '' : dd.vendorId, nvName: '', nvPhone: '' }); setUrl(''); } else close();
  };
  return (
    <Dialog title={id ? 'Edit selection' : 'Add selection'} onClose={close} wide>
      <form onSubmit={e => { e.preventDefault(); save(false); }}>
        <div className="sel-form">
          <div className="sel-ph-ed">
            <div className="sel-ph big">{d.photo ? <img src={d.photo} alt="" /> : <span>No photo yet</span>}</div>
            <label className="btn sm">{d.photo ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" hidden onChange={e => photo(e.target.files?.[0])} /></label>
            <input className="inp full" aria-label="Image link" placeholder="…or paste an image link" value={url} onChange={e => setUrl(e.target.value)} />
            {d.photo && <button type="button" className="linkbtn" onClick={() => { setD((x: any) => ({ ...x, photo: '' })); setUrl(''); }}>Remove photo</button>}
          </div>
          <div className="fgrid">
            <label className="fl"><small>Category</small><input className="inp full" list="dl-selcats2" value={d.category} onChange={set('category')} /></label>
            <label className="fl"><small>Room / area</small><input className="inp full" value={d.room || ''} onChange={set('room')} placeholder="e.g. Living room" /></label>
            <label className="fl wide"><small>Product name *</small><input className="inp full" autoFocus value={d.name} onChange={set('name')} placeholder="e.g. 12W COB spot light, warm white" /></label>
            <label className="fl"><small>Brand</small><input className="inp full" value={d.brand || ''} onChange={set('brand')} placeholder="e.g. Philips" /></label>
            <label className="fl"><small>Model / code</small><input className="inp full" value={d.code || ''} onChange={set('code')} placeholder="e.g. RS-12W-3000K" /></label>
            <label className="fl wide"><small>Description</small><textarea className="inp full ta" rows={2} value={d.description || ''} onChange={set('description')} placeholder="Colour, finish, size, where it goes…" /></label>
            <label className="fl"><small>Qty</small><input className="inp full" type="number" inputMode="decimal" min={0} step="0.01" value={d.qty} onChange={set('qty')} /></label>
            <label className="fl"><small>Unit</small><select className="inp full" value={d.unit} onChange={set('unit')}>{[...new Set([...SEL_UNITS, d.unit].filter(Boolean))].map(u => <option key={u}>{u}</option>)}</select></label>
            {r.money && <>
              <label className="fl"><small>Rate (₹ per unit)</small><input className="inp full" type="number" inputMode="decimal" min={0} value={d.rate} onChange={set('rate')} /></label>
              <div className="fl"><small>Amount</small><span className="inp full ro">{formatINR((Number(d.qty) || 0) * (Number(d.rate) || 0))}</span></div>
            </>}
            <label className="fl"><small>Vendor / shop</small><select className="inp full" value={d.vendorId} onChange={set('vendorId')}><option value="">— not decided —</option>{vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}<option value="__new">+ New vendor / shop name…</option></select></label>
            <label className="fl"><small>Status</small><select className="inp full" value={d.status} onChange={set('status')}>{SEL_STATUSES.map(x => <option key={x}>{x}</option>)}</select></label>
            {d.vendorId === '__new' && <>
              <label className="fl"><small>Vendor / shop name *</small><input className="inp full" value={d.nvName || ''} onChange={set('nvName')} /></label>
              <label className="fl"><small>Phone (optional)</small><input className="inp full" type="tel" inputMode="tel" value={d.nvPhone || ''} onChange={set('nvPhone')} /></label>
            </>}
            <label className="fl wide"><small>Note</small><input className="inp full" value={d.note || ''} onChange={set('note')} placeholder="optional" /></label>
          </div>
        </div>
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button>{!id && <button type="button" className="btn" onClick={() => save(true)}>Save & add another</button>}<button type="submit" className="btn pri">Save</button></div>
        <datalist id="dl-selcats2">{selCatNames(state).map(n => <option key={n} value={n} />)}</datalist>
      </form>
    </Dialog>
  );
}

function POList({ c, state, staff, r, pos, open }: { c: any; state: any; staff: any; r: any; pos: any[]; open: (x: { id: string | null; d: any }) => void }) {
  const [pay, setPay] = useState<PayDraft | null>(null);
  const [doc, setDoc] = useState<Spec | null>(null);
  const shown = pos.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const T = new Map(pos.map(p => [p.id, poTotals(state, p)]));
  const sum = (k: string) => shown.filter(p => p.status !== 'Cancelled').reduce((a, p) => a + (T.get(p.id) as any)[k], 0);
  const pill = (t: any) => t.payState === 'paid' ? <span className="tag ok">Paid</span> : t.payState === 'part' ? <span className="tag warn">Paid {formatINR(t.paid)}</span> : t.payState === 'cancelled' ? <span className="tag">Cancelled</span> : <span className="tag late">Not paid</span>;
  return (
    <section className="card"><h3>Purchase orders {r.po && <button type="button" className="btn sm pri" onClick={() => open({ id: null, d: newPO(state, c, []) })}><Icon name="plus" size={16}/>New PO</button>}</h3>
      {pos.length ? <div className="kpis">
        <div className="card kpi k1"><small>PO value</small><b>{formatINR(sum('total'))}</b></div>
        <div className="card kpi k2"><small>Paid</small><b>{formatINR(sum('paid'))}</b></div>
        <div className="card kpi k3"><small>To pay</small><b>{formatINR(sum('due'))}</b></div>
        <div className="card kpi k4"><small>Orders</small><b>{shown.length}</b></div>
      </div> : <p className="mut sm">Make purchase orders for vendors, from the client's selections or item by item. Each PO has a WhatsApp message and its own payment record.{r.po ? '' : ' Admin or Accounts can create them.'}</p>}
      {shown.map(p => { const t: any = T.get(p.id); const v = vendorById(state, p.vendorId); return (
        <div key={p.id} className="sb">
          <div className="po-h"><div className="sb-h"><b>{p.poNo} · {v ? v.name : 'No vendor'}</b><small>{[p.category, fmtDay(p.date), p.deliveryDate ? 'deliver by ' + fmtDay(p.deliveryDate) : '', `${(p.items || []).length} item${(p.items || []).length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</small></div>
            <div className="po-amt"><b>{formatINR(t.total)}</b>{pill(t)}</div></div>
          <div className="sb-acts">
            {r.po ? <select className="inp" aria-label={`Status of ${p.poNo}`} value={p.status} onChange={e => setPOStatus(p.id, e.target.value)}>{PO_STATUSES.map(x => <option key={x}>{x}</option>)}</select> : <span className="tag">{p.status}</span>}
            {v && v.phone && <a className="btn sm" href={whatsappLink(v.phone) + '?text=' + encodeURIComponent(poWaText(state, p, staff))} target="_blank" rel="noopener" onClick={() => { if (p.status === 'Draft') markPOSent(p.id); }}>WhatsApp</a>}
            {r.po && t.due > 0 && p.status !== 'Cancelled' && <button type="button" className="btn sm pri" onClick={() => setPay(poDraft(state, c, p, t.due))}>Pay {formatINR(t.due)}</button>}
            <button type="button" className="btn sm" onClick={() => setDoc(poSpec(state, p))}>PDF</button>
            {r.po && <button type="button" className="btn sm" onClick={() => open({ id: p.id, d: JSON.parse(JSON.stringify(p)) })}>Edit</button>}
            {r.po && <button type="button" className="btn sm g" aria-label={`Delete purchase order ${p.poNo}`} title="Delete PO" onClick={() => deletePO(p.id, staff)}>✕</button>}
          </div>
        </div>
      ); })}
      {pay && <PayForm state={state} staff={staff} c={c} id={null} start={pay} close={() => setPay(null)} />}
      {doc && <DocPreview state={state} spec={doc} close={() => setDoc(null)} />}
    </section>
  );
}

function POForm({ c, state, staff, id, start, close }: { c: any; state: any; staff: any; id: string | null; start: any; close: (saved?: boolean) => void }) {
  const [d, setD] = useState<any>(start);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setD((x: any) => ({ ...x, [k]: e.target.value }));
  const setItem = (iid: string, patch: any) => setD((x: any) => ({ ...x, items: x.items.map((it: any) => it.id === iid ? { ...it, ...patch } : it) }));
  const vendors = (state.vendors || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const t = poTotals(state, { ...d, id: id || '_new' });
  const avail = (state.selections || []).filter((s: any) => s.clientId === d.clientId && !d.items.some((it: any) => it.selId === s.id) && (!s.poId || s.poId === id));
  const [view, setView] = useState<{ list: string[]; i: number } | null>(null);
  const photo = async (iid: string, file?: File) => { if (!file) return; try { setItem(iid, { photo: await compressImageFile(file, 700, 0.72) }); } catch { toast('Could not read that photo'); } };
  const save = () => { const err = savePO(id, d, staff); if (err) { toast(err); return; } close(true); };
  return (
    <Dialog title={`${id ? 'Edit' : 'New'} purchase order · ${d.poNo}`} onClose={() => close()} wide>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          <label className="fl"><small>Vendor *</small><select className="inp full" value={d.vendorId} onChange={set('vendorId')}><option value="">— choose vendor —</option>{vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}</select></label>
          <label className="fl"><small>Category</small><input className="inp full" list="dl-selcats3" value={d.category} onChange={set('category')} /></label>
          <label className="fl"><small>PO date</small><input className="inp full" type="date" value={d.date} onChange={set('date')} /></label>
          <label className="fl"><small>Deliver by</small><input className="inp full" type="date" value={d.deliveryDate || ''} onChange={set('deliveryDate')} /></label>
          <label className="fl wide"><small>Deliver to</small><input className="inp full" value={d.address || ''} onChange={set('address')} /></label>
        </div>
        <div className="sb-lines">
          {d.items.map((it: any, i: number) => (
            <fieldset key={it.id} className="sb-line">
              <legend>Item {i + 1}</legend>
              <div className="po-line">
                {it.photo ? <span className="po-ph po-ph-on"><img src={it.photo} alt={`Item ${i + 1} photo`} title="View photo" onClick={() => { const l = d.items.filter((x: any) => x.photo); setView({ list: l.map((x: any) => x.photo), i: l.findIndex((x: any) => x.id === it.id) }); }} /><button type="button" aria-label="Remove photo" onClick={() => setItem(it.id, { photo: '' })}>✕</button></span>
                  : <label className="po-ph" title="Add photo"><span>+ Photo</span><input type="file" accept="image/*" hidden onChange={e => photo(it.id, e.target.files?.[0])} /></label>}
                <div className="sb-grid po">
                  <label className="fl w2"><small>Item</small><input className="inp full" value={it.name} onChange={e => setItem(it.id, { name: e.target.value })} placeholder="Item name" /></label>
                  <label className="fl w2"><small>Description</small><input className="inp full" value={it.desc || ''} onChange={e => setItem(it.id, { desc: e.target.value })} placeholder="Size, colour, code…" /></label>
                  <label className="fl"><small>Qty</small><input className="inp full" type="number" inputMode="decimal" min={0} step="0.01" value={it.qty} onChange={e => setItem(it.id, { qty: e.target.value })} /></label>
                  <label className="fl"><small>Unit</small><select className="inp full" value={it.unit} onChange={e => setItem(it.id, { unit: e.target.value })}>{[...new Set([...SEL_UNITS, it.unit].filter(Boolean))].map(u => <option key={u}>{u}</option>)}</select></label>
                  <label className="fl"><small>Rate ₹</small><input className="inp full" type="number" inputMode="decimal" min={0} value={it.rate} onChange={e => setItem(it.id, { rate: e.target.value })} /></label>
                </div>
              </div>
              <div className="sb-line-f">
                <span>Amount <b>{formatINR((Number(it.qty) || 0) * (Number(it.rate) || 0))}</b></span>
                <button type="button" className="btn sm g" disabled={d.items.length === 1} aria-label={`Remove item ${i + 1}`} onClick={() => setD((x: any) => ({ ...x, items: x.items.filter((y: any) => y.id !== it.id) }))}>✕ Remove</button>
              </div>
            </fieldset>
          ))}
        </div>
        <div className="irow">
          <button type="button" className="btn sm" onClick={() => setD((x: any) => ({ ...x, items: [...x.items, blankPoItem()] }))}><Icon name="plus" size={16}/>Add line</button>
          {avail.length > 0 && <select className="inp" aria-label="Add from selections" value="" onChange={e => { const s = avail.find((x: any) => x.id === e.target.value); if (s) setD((x: any) => ({ ...x, items: [...x.items.filter((it: any) => String(it.name || '').trim() || it.selId), selToItem(s)] })); }}><option value="">+ Add from selections…</option>{avail.map((s: any) => <option key={s.id} value={s.id}>{s.category} · {s.name}</option>)}</select>}
        </div>
        <div className="sb-sides tot">
          <div><small>GST</small><select className="inp" aria-label="GST rate" value={String(Number(d.gstRate) || 0)} onChange={set('gstRate')}>{GST_RATES.map(g => <option key={g} value={g}>{g ? g + '%' : 'None'}</option>)}</select></div>
          <div><small>Sub-total</small><b>{formatINR(t.sub)}</b>{t.gst ? <small>+ GST {formatINR(t.gst)}</small> : null}</div>
          <div><small>PO total</small><b>{formatINR(t.total)}</b></div>
        </div>
        <label className="fl"><small>Terms (printed on the PO)</small><textarea className="inp full ta" rows={3} value={d.terms || ''} onChange={set('terms')} /></label>
        <label className="fl mt"><small>Note</small><input className="inp full" value={d.note || ''} onChange={set('note')} placeholder="optional" /></label>
        <div className="dlg-acts"><button type="button" className="btn" onClick={() => close()}>Cancel</button><button type="submit" className="btn pri">{id ? 'Save changes' : 'Save purchase order'}</button></div>
        <datalist id="dl-selcats3">{selCatNames(state).map(n => <option key={n} value={n} />)}</datalist>
      </form>
      {view && <PhotoViewer list={view.list} start={view.i} close={() => setView(null)} />}
    </Dialog>
  );
}

/** Category list for selections and purchase orders — same as the studio app's category editor. */
function SelCats({ state, close }: { state: any; close: () => void }) {
  const [rows, setRows] = useState<{ id: string; name: string; orig: string }[]>(() => selCatRows(state));
  const [focusId, setFocusId] = useState('');
  const add = () => { const r = { id: uid('sc'), name: '', orig: '' }; setRows(x => [...x, r]); setFocusId(r.id); };
  return (
    <Dialog title="Selection categories" onClose={close}>
      <p className="mut sm">Used in Selections and Purchase orders. Renaming a category also renames it on the items and POs that use it. Deleting only removes it from this list — items keep their category.</p>
      <div className="trade-list">
        {rows.length ? rows.map(r => { const u = selCatUsed(state, r.orig); return (
          <div className="trade-row" key={r.id}>
            <input autoFocus={r.id === focusId} className="inp full" value={r.name} placeholder="e.g. Curtains & blinds" aria-label="Category"
              onChange={e => setRows(x => x.map(y => (y.id === r.id ? { ...y, name: e.target.value } : y)))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
            <span className="mut sm">{u ? `${u} in use` : ''}</span>
            <button type="button" className="btn sm g" aria-label={'Delete ' + r.name} onClick={() => setRows(x => x.filter(y => y.id !== r.id))}>✕</button>
          </div>
        ); }) : <p className="mut">No categories. Add one below.</p>}
      </div>
      <div className="h-acts trade-more">
        <button type="button" className="btn sm" onClick={add}><Icon name="plus" size={16}/>Add category</button>
        <button type="button" className="btn sm" onClick={() => { if (window.confirm('Restore the starter category list?\n\nYour own categories in the list are replaced. Items keep their category.')) setRows(starterSelCats()); }}>Restore starter list</button>
      </div>
      <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn pri" onClick={() => { if (saveSelCats(rows)) close(); }}>Save list</button></div>
    </Dialog>
  );
}

/** Add many selections at once — one item per photo (the studio app's "Add many items"). */
function SelBulk({ c, state, staff, r, start, close }: { c: any; state: any; staff: any; r: any; start: any; close: () => void }) {
  const [cm, setCm] = useState<any>(start);
  const [rows, setRows] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const vendors = (state.vendors || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const setC = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setCm((x: any) => ({ ...x, [k]: e.target.value }));
  const setRow = (id: string, patch: any) => setRows(x => x.map(y => (y.id === id ? { ...y, ...patch } : y)));
  const addFiles = async (list: File[]) => {
    const files = list.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|gif)$/i.test(f.name)); if (!files.length) return;
    setBusy(true); let bad = 0; const got: any[] = [];
    for (const f of files) { try { got.push(selbBlankRow(await compressImageFile(f), nameFromFile(f.name))); } catch { bad++; } }
    setRows(x => [...x, ...got]); setBusy(false);
    toast(`${files.length - bad} photo${files.length - bad === 1 ? '' : 's'} added${bad ? ` · ${bad} could not be read` : ''} — now type the names`);
  };
  const changePhoto = async (id: string, f?: File) => { if (!f) return; try { const ph = await compressImageFile(f); setRows(x => x.map(y => (y.id === id ? { ...y, photo: ph, name: y.name || nameFromFile(f.name) } : y))); } catch { toast('Could not read that photo'); } };
  const save = () => { const res = saveSelBulk(c.id, cm, rows, staff); if (res.err) { toast(res.err); if (res.focus) document.getElementById('selb-' + res.focus)?.focus(); return; } close(); };
  const n = rows.length;
  return (
    <Dialog title="Add many items" onClose={close} wide>
      <p className="mut sm">{c.name} · these details apply to every item below</p>
      <div className="fgrid">
        <label className="fl"><small>Category</small><input className="inp full" list="dl-selcats4" value={cm.category} onChange={setC('category')} /></label>
        <label className="fl"><small>Room / area</small><input className="inp full" value={cm.room} onChange={setC('room')} placeholder="e.g. Master bedroom" /></label>
        <label className="fl"><small>Vendor / shop</small><select className="inp full" value={cm.vendorId} onChange={setC('vendorId')}><option value="">— not decided —</option>{vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}<option value="__new">+ New vendor / shop name…</option></select></label>
        <label className="fl"><small>Status</small><select className="inp full" value={cm.status} onChange={setC('status')}>{SEL_STATUSES.map(x => <option key={x}>{x}</option>)}</select></label>
        {cm.vendorId === '__new' && <>
          <label className="fl"><small>Vendor / shop name *</small><input className="inp full" value={cm.nvName} onChange={setC('nvName')} /></label>
          <label className="fl"><small>Phone (optional)</small><input className="inp full" type="tel" inputMode="tel" value={cm.nvPhone} onChange={setC('nvPhone')} /></label>
        </>}
      </div>
      <div className="h-acts selb-add">
        <label className={'btn pri' + (busy ? ' dis' : '')}>📷 Choose photos (pick many)<input type="file" accept="image/*" multiple hidden disabled={busy} onChange={e => { addFiles([...(e.target.files || [])]); e.target.value = ''; }} /></label>
        <button type="button" className="btn" onClick={() => { const row = selbBlankRow(); setRows(x => [...x, row]); setTimeout(() => document.getElementById('selb-' + row.id)?.focus(), 30); }}><Icon name="plus" size={16}/>Item without photo</button>
        <span className="mut sm">Each photo becomes one item. Tap a photo to change it.</span>
      </div>
      <div className="selb-list">
        {rows.length ? rows.map((row, i) => (
          <div className="selb-row" key={row.id}>
            <label className="po-ph selb-ph" title="Change photo">{row.photo ? <img src={row.photo} alt="" /> : <span>📷 Add photo</span>}<input type="file" accept="image/*" hidden onChange={e => { changePhoto(row.id, e.target.files?.[0]); e.target.value = ''; }} /></label>
            <div className="selb-f">
              <input id={'selb-' + row.id} className="inp full" aria-label={`Item ${i + 1} name`} value={row.name} placeholder={`Item ${i + 1} name *`} onChange={e => setRow(row.id, { name: e.target.value })} />
              <input className="inp full" aria-label="Brand / code" value={row.brand} placeholder="Brand / code" onChange={e => setRow(row.id, { brand: e.target.value })} />
              <input className="inp full" type="number" inputMode="decimal" min={0} step="0.01" aria-label="Qty" value={row.qty} placeholder="Qty" onChange={e => setRow(row.id, { qty: e.target.value })} />
              <select className="inp full" aria-label="Unit" value={row.unit} onChange={e => setRow(row.id, { unit: e.target.value })}>{SEL_UNITS.map(u => <option key={u}>{u}</option>)}</select>
              {r.money ? <input className="inp full" type="number" inputMode="decimal" min={0} aria-label="Rate" value={row.rate} placeholder="Rate ₹" onChange={e => setRow(row.id, { rate: e.target.value })} /> : <span />}
              <input className="inp full selb-desc" aria-label="Description" value={row.description} placeholder="Description: colour, size, finish… (optional)" onChange={e => setRow(row.id, { description: e.target.value })} />
            </div>
            <button type="button" className="btn sm g" aria-label="Remove item" onClick={() => setRows(x => x.filter(y => y.id !== row.id))}>✕</button>
          </div>
        )) : <p className="none">No items yet. Choose photos above. You can select many photos at once from your phone or computer.</p>}
      </div>
      <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn pri" disabled={!n} onClick={save}>Save {n} item{n === 1 ? '' : 's'}</button></div>
      <datalist id="dl-selcats4">{selCatNames(state).map(x => <option key={x} value={x} />)}</datalist>
    </Dialog>
  );
}
