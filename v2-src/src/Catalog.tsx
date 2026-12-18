/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { takeHint } from './lib/hints';
import Dialog from './ui/Dialog';
import { staffPerms } from './lib/access';
import { formatINR } from './lib/home';
import { toast } from './lib/save';
import { CATALOG_CATEGORIES, CAT_UNITS, type CatDraft, type PartDim, SEG_LABEL, readRates, autofillBC, comboParts, comboTier, isCombo, catDraft, catInSeg, catSeg, catalog, deleteCatItem, dupCatItem, hasComRates, loadStarter, ratesFor, saveCatItem, tierPct, tierRate, tierSpecs } from './lib/catalog';

const TIER_VIEWS: [string, string][] = [['ALL', 'All tiers'], ['A', 'Opt A'], ['B', 'Opt B'], ['C', 'Opt C']];

export default function Catalog({ state, staff }: { state: any; staff: any }) {
  const perms = staffPerms(state, staff);
  const edit = Boolean(perms.canManageCatalog);
  const cost = Boolean(perms.canSeeBaseCost);
  const [seg, setSeg] = useState<string>(state.catalogSegment === 'commercial' ? 'commercial' : 'residential');
  const [cat, setCat] = useState<string>(CATALOG_CATEGORIES.includes(state.catalogCategoryFilter) ? state.catalogCategoryFilter : 'ALL');
  const [tv, setTv] = useState<string>(['A', 'B', 'C'].includes(state.catalogTierView) ? state.catalogTierView : 'ALL');
  const [q, setQ] = useState<string>(() => takeHint('catalogSearch') || '');
  const [form, setForm] = useState<CatDraft | null>(null);
  const all = catalog(state);
  const segItems = all.filter(it => catInSeg(it, seg));
  const s = q.trim().toLowerCase();
  const list = segItems.filter(it => (cat === 'ALL' || it.category === cat) && (!s || ['name', 'specs', 'specsB', 'specsC', 'category'].some(k => String(it[k] || '').toLowerCase().includes(s))));
  const pB = tierPct(state, 'B'), pC = tierPct(state, 'C');
  return (
    <div className="wrap catx">
      <div className="ph">
        <div><h1 className="ttl">Item catalog</h1><p className="pmut">Showing {SEG_LABEL[seg].toLowerCase()} rates — material &amp; labour rates and Option A, B &amp; C specifications</p></div>
        {edit && <div className="ph-acts"><button type="button" className="btn" title="Adds the Pune starter items you don't already have. Your own items and edits are kept." onClick={loadStarter}>Load Pune starter items</button><button type="button" className="btn pri" onClick={() => setForm(catDraft(null, seg))}>+ Add item</button></div>}
      </div>
      <section className="card cat-bar">
        <div className="cat-top">
          <input className="inp cat-q" type="search" aria-label="Search the catalog" placeholder="Search by item name, material or specification…" value={q} onChange={e => setQ(e.target.value)} />
          <span className="seg cat-seg" role="group" aria-label="Residential or commercial rates">{(['residential', 'commercial'] as const).map(x => <button type="button" key={x} className={seg === x ? 'on' : ''} aria-pressed={seg === x} onClick={() => setSeg(x)}>{x === 'residential' ? '🏠 Residential' : '🏢 Commercial'}</button>)}</span>
          <span className="seg cat-seg" role="group" aria-label="Specification preview">{TIER_VIEWS.map(([k, l]) => <button type="button" key={k} className={tv === k ? 'on' : ''} aria-pressed={tv === k} onClick={() => setTv(k)}>{l}</button>)}</span>
          <span className="tag cat-count">{list.length} of {segItems.length} {SEG_LABEL[seg]} item{segItems.length === 1 ? '' : 's'}</span>
        </div>
        <div className="chips" role="group" aria-label="Category">
          {['ALL', ...CATALOG_CATEGORIES].map(c => <button type="button" key={c} className={'chip' + (cat === c ? ' on' : '')} aria-pressed={cat === c} onClick={() => setCat(c)}>{c === 'ALL' ? 'All categories' : c} <b>{c === 'ALL' ? segItems.length : segItems.filter(it => it.category === c).length}</b></button>)}
        </div>
      </section>
      {list.length ? <div className="card cat-list">
        <div className={'cat-row cat-h' + (cost ? ' m' : '')}><span>Item &amp; tier specifications</span><span>Category</span><span>Base cost</span><span>Opt A (mat + lab)</span><span>Opt B (+{pB}%)</span><span>Opt C (+{pC}%)</span>{cost && <span>Margin</span>}<span /></div>
        {list.map(raw => { const it = catSeg(raw, seg); const a = tierRate(state, it, 'A'), b = tierRate(state, it, 'B'), c = tierRate(state, it, 'C'); const bc = Number(it.baseCost) || 0; const mg = a > 0 && bc > 0 ? Math.round(((a - bc) / a) * 100) : 0; const sA = tierSpecs(it, 'A'), sB = tierSpecs(it, 'B'), sC = tierSpecs(it, 'C'); return (
          <div className={'cat-row' + (cost ? ' m' : '')} key={raw.id} data-id={raw.id}>
            <div className="cat-it">
              <b>{it.name}{isCombo(raw) && <span className="tag info">Combo · {raw.parts.length} part{raw.parts.length === 1 ? '' : 's'}</span>}{raw.segment === 'residential' ? <span className="tag">Residential only</span> : raw.segment === 'commercial' ? <span className="tag">Commercial only</span> : null}</b>
              {tv === 'A' ? sA && <small className="sp a"><i>Opt A</i>{sA}</small> : tv === 'B' ? sB && <small className="sp b"><i>Opt B</i>{sB}</small> : tv === 'C' ? sC && <small className="sp c"><i>Opt C</i>{sC}</small> : <>{sA && <small className="sp a"><strong>Opt A:</strong> {sA}</small>}{it.specsB && <small className="sp b"><strong>Opt B:</strong> {it.specsB}</small>}{it.specsC && <small className="sp c"><strong>Opt C:</strong> {it.specsC}</small>}</>}
              <small className="cat-def">{it.labourOnly && <span className="tag">🔨 Labour only</span>}Default: {isCombo(it) && it.partDims ? comboParts(catalog(state), it.parts).map((p: any) => { const x = it.partDims[p.id] || {}; return `${p.name} ${x.len && x.ht && p.unit === 'sq ft' ? `${x.len} × ${x.ht}` : `${x.qty || 1} ${p.unit}`}`; }).join(' · ') : it.defaultLen && it.defaultHt && it.unit === 'sq ft' ? `${it.defaultLen} × ${it.defaultHt} ft (${it.defaultQty} sq ft)` : `${it.defaultQty} ${it.unit}`}</small>
            </div>
            <span className="cat-c"><span className="tag">{it.category}</span></span>
            <span className="cat-n" data-l="Base cost">{cost ? formatINR(bc) : '—'}</span>
            <span className="cat-n" data-l="Option A"><b>{formatINR(a)}</b><small>/{it.unit}</small>{seg === 'commercial' && !hasComRates(raw) && <small className="cat-sub">same as residential</small>}{isCombo(raw) ? <small className="cat-sub">{comboTier(state, comboParts(all, raw.parts), seg, 'A').each.map(e => `${e.name} ${formatINR(e.rate)}`).join(' + ')}</small> : (Number(it.materialRate) > 0 || Number(it.labourRate) > 0) && <small className="cat-sub">Mat: {formatINR(it.materialRate || 0)} · Lab: {formatINR(it.labourRate || 0)}</small>}</span>
            <span className="cat-n b" data-l="Option B">{formatINR(b)}</span>
            <span className="cat-n c" data-l="Option C">{formatINR(c)}</span>
            {cost && <span className="cat-n" data-l="Margin"><span className="tag ok">{mg}%</span></span>}
            <span className="cat-a">{edit && <><button type="button" className="btn sm" aria-label={`Edit ${it.name}`} title="Edit item" onClick={() => setForm(catDraft(raw, seg))}>✎</button><button type="button" className="btn sm" aria-label={`Duplicate ${it.name}`} title="Duplicate item" onClick={() => dupCatItem(raw.id)}>⧉</button><button type="button" className="btn sm danger" aria-label={`Delete ${it.name}`} title="Delete item" onClick={() => deleteCatItem(raw.id, staff)}>✕</button></>}</span>
          </div>
        ); })}
      </div> : <section className="card none"><b>{all.length ? 'No matching items found' : 'Your catalog is empty'}</b><p className="mut">{all.length ? 'Try clearing your search or choosing “All categories”.' : 'Add your standard furniture, modular kitchen, false ceiling & civil items once — they stay saved for every estimate.'}</p>{edit && !all.length && <button type="button" className="btn pri sm" onClick={() => setForm(catDraft(null, seg))}>+ Add first catalog item</button>}</section>}
      {form && <CatForm state={state} d0={form} cost={cost} close={() => setForm(null)} />}
    </div>
  );
}

// a fresh set of own rates when a combo gets its own rate for the first time (its saved rates are the parts' sums)
const writeRatesBlank = () => Object.fromEntries(Object.entries(readRates({} as any)).map(([k]) => [k, /B$|C$/.test(k) ? '' : '0'])) as any;
const TIERS: [string, string, string][] = [['A', 'Option A · Essential (base)', ''], ['B', 'Option B · Premium', 'B'], ['C', 'Option C · Luxury', 'C']];

function CatForm({ state, d0, cost, close }: { state: any; d0: CatDraft; cost: boolean; close: () => void }) {
  const [d, setD] = useState<CatDraft>(d0);
  const [tab, setTab] = useState('ALL');
  const [combo, setCombo] = useState(d0.parts.length > 0);
  const set = (k: keyof CatDraft, v: any) => setD(x => ({ ...x, [k]: v }));
  const r = ratesFor(d, d.active);
  // typing a material or labour rate fills that option's total rate with material + labour (the total can still be typed over)
  const setR = (k: string, v: string) => setD(x => { const cur: any = { ...ratesFor(x, x.active), [k]: v };
    const m = k.match(/^(materialRate|labourRate)(B|C)?$/);
    if (m) { const sfx = m[2] || ''; const mat = cur['materialRate' + sfx], lab = cur['labourRate' + sfx]; const has = (n: any) => String(n ?? '').trim() !== '';
      if (has(mat) || has(lab)) cur[sfx ? 'rate' + sfx : 'sellingRate'] = String((Number(mat) || 0) + (Number(lab) || 0)); } return { ...x, rates: x.active === 'commercial' ? { ...x.rates, commercial: cur } : { ...x.rates, residential: cur } }; });
  const switchSeg = (seg: string) => setD(x => ({ ...x, active: seg, rates: seg === 'commercial' && !x.rates.commercial ? x.rates : x.rates }));
  const pB = tierPct(state, 'B'), pC = tierPct(state, 'C');
  const save = () => { if (combo && !d.parts.length) { toast('Add at least one part, or choose “Own rates”'); return; } const err = saveCatItem(combo ? d : { ...d, parts: [] }); if (err) { toast(err); return; } close(); };
  const sqft = d.unit === 'sq ft';
  const rin = (k: string, label: string, ph?: string) => <label className="fl"><small>{label}</small><input className="inp full num" type="number" inputMode="decimal" value={r[k]} placeholder={ph} onChange={e => setR(k, e.target.value)} /></label>;
  return (
    <Dialog title={d.id ? 'Edit catalog item' : 'Add item to catalog'} onClose={close} wide>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="fgrid">
          <label className="fl"><small>Used for</small><select className="inp full" value={d.segment} onChange={e => set('segment', e.target.value)}><option value="both">Residential &amp; Commercial</option><option value="residential">Residential only</option><option value="commercial">Commercial only</option></select></label>
          <label className="fl"><small>Category *</small><select className="inp full" value={d.category} onChange={e => set('category', e.target.value)}>{CATALOG_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
          <label className="fl wide"><small>Scope item title *</small><input className="inp full" required value={d.name} placeholder="e.g., Queen Size Hydraulic Storage Bed (5 x 6.5 ft)" onChange={e => set('name', e.target.value)} /></label>
        </div>
        <div className="cat-made"><small>Made of</small><span className="seg cat-seg" role="group" aria-label="Made of">
          <button type="button" className={!combo ? 'on' : ''} aria-pressed={!combo} onClick={() => setCombo(false)}>Own rates</button>
          <button type="button" className={combo ? 'on' : ''} aria-pressed={combo} onClick={() => setCombo(true)}>Parts from catalog</button></span></div>
        {combo && <label className="fl wide cat-lo"><input type="checkbox" checked={d.ownToo} onChange={e => { const on = e.target.checked; setD(x => ({ ...x, ownToo: on, ...(on && !d0.ownToo && x.parts.length ? { specs: '', specsB: '', specsC: '', rates: { residential: writeRatesBlank(), commercial: null } } : {}) })); }} /><span><b>This item has its own rate and size too</b> — e.g. the bed box, with the headboard added as a part</span></label>}
        {(!combo || d.ownToo) && <div className="cat-rates">
          {combo && <div className="cat-th"><b>Own rate — {d.name.trim() || 'this item'} itself</b><small>The parts below are added on top</small></div>}
          <div className="cat-rh">
            <span className="cat-rl"><small>Rates for</small><span className="seg cat-seg" role="group" aria-label="Rates for">{(['residential', 'commercial'] as const).map(x => <button type="button" key={x} className={d.active === x ? 'on' : ''} aria-pressed={d.active === x} onClick={() => switchSeg(x)}>{x === 'residential' ? '🏠 Residential' : '🏢 Commercial'}</button>)}</span></span>
            <span className="cat-rl"><button type="button" className="btn sm" title={`Calculate Opt B (+${pB}%) & Opt C (+${pC}%) from Opt A`} onClick={() => { setD(x => { const cur = autofillBC(state, ratesFor(x, x.active)); return { ...x, rates: x.active === 'commercial' ? { ...x.rates, commercial: cur } : { ...x.rates, residential: cur } }; }); toast(`Calculated Option B (+${pB}%) & Option C (+${pC}%) from Option A — feel free to customize!`); }}>Auto-fill B &amp; C from Opt A</button>
              <span className="seg cat-seg" role="group" aria-label="Show option">{[['ALL', 'All 3'], ['A', 'Opt A'], ['B', 'Opt B'], ['C', 'Opt C']].map(([k, l]) => <button type="button" key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</span></span>
          </div>
          <p className="cat-hint">{d.active === 'commercial' ? (d.rates.commercial ? 'Editing commercial rates.' : 'No separate commercial rates yet — these start as a copy of the residential rates. Change them to set commercial rates.') : 'Editing residential rates.'}</p>
          {TIERS.filter(([k]) => tab === 'ALL' || tab === k).map(([k, title, sfx]) => { const auto = k === 'B' ? `Custom or auto +${pB}%` : k === 'C' ? `Custom or auto +${pC}%` : undefined; return (
            <div className={'cat-tier t' + k} key={k}>
              <div className="cat-th"><b>{title}</b><small>{k === 'A' ? 'Material + Labour = Total rate' : `Enter custom rates or leave blank for auto +${k === 'B' ? pB : pC}%`}</small></div>
              <div className="cat-3">{rin('materialRate' + sfx, `Opt ${k} material (₹)`, auto)}{rin('labourRate' + sfx, `Opt ${k} labour (₹)`, auto)}{rin(k === 'A' ? 'sellingRate' : 'rate' + k, `Opt ${k} total rate (₹)${k === 'A' ? ' *' : ''}`, auto)}</div>
              <label className="fl"><small>Option {k} specifications</small><textarea className="inp full" rows={2} value={(d as any)['specs' + sfx]} onChange={e => set(('specs' + sfx) as keyof CatDraft, e.target.value)} /></label>
            </div>
          ); })}
        </div>}
        {combo && <ComboParts state={state} d={d} setParts={parts => set('parts', parts)} setDims={dims => set('partDims', dims)} />}
        <div className="fgrid">
          <label className="fl"><small>Unit *</small><select className="inp full" value={d.unit} onChange={e => set('unit', e.target.value)}>{CAT_UNITS.map(u => <option key={u}>{u}</option>)}</select></label>
          {combo && !d.ownToo ? null : sqft ? <><label className="fl"><small>Default length (ft)</small><input className="inp full num" type="number" step="0.1" value={d.len} onChange={e => set('len', e.target.value)} /></label><label className="fl"><small>Default height / width (ft)</small><input className="inp full num" type="number" step="0.1" value={d.ht} onChange={e => set('ht', e.target.value)} /></label></>
            : <label className="fl"><small>Default qty *</small><input className="inp full num" type="number" step="0.01" value={d.qty} onChange={e => set('qty', e.target.value)} /></label>}
          {cost && !combo && <label className="fl"><small>Internal base cost (₹)</small><input className="inp full num" type="number" value={r.baseCost} onChange={e => setR('baseCost', e.target.value)} /></label>}
          <label className="fl wide cat-lo"><input type="checkbox" checked={d.labourOnly} onChange={e => set('labourOnly', e.target.checked)} /><span><b>Labour only</b> — the client supplies the material (e.g. civil work, painting labour)</span></label>
        </div>
        <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri">Save catalog item</button></div>
      </form>
    </Dialog>
  );
}

/** A combo item's parts: each part is priced in the catalog; the combo adds them up for Options A, B & C. */
function ComboParts({ state, d, setParts, setDims }: { state: any; d: CatDraft; setParts: (p: string[]) => void; setDims: (x: Record<string, PartDim>) => void }) {
  const list = catalog(state);
  const parts = comboParts(list, d.parts);
  const missing = d.parts.filter(id => !list.some((x: any) => x.id === id)).length;
  const seg = d.active === 'commercial' ? 'commercial' : 'residential';
  const tiers = (['A', 'B', 'C'] as const).map(k => comboTier(state, parts, seg, k));
  // the item's own rate and size, when it has one (added to the total)
  const ownR = d.ownToo ? readRates(ratesFor(d, seg)) : null; const ol = Number(d.len) || 0, oh = Number(d.ht) || 0;
  const ownQ = ownR ? (d.unit === 'sq ft' && ol > 0 && oh > 0 ? ol * oh : Number(d.qty) || 0) : 0;
  const ownAmt = (k: string) => (ownR ? ownQ * tierRate(state, ownR, k) : 0);
  const pick = list.filter((x: any) => !isCombo(x) && x.id !== d.id && !d.parts.includes(x.id)).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const dim = (p: any): PartDim => d.partDims[p.id] || { len: String(p.defaultLen || 0), ht: String(p.defaultHt || 0), qty: String(p.defaultQty || 1) };
  const setDim = (p: any, f: keyof PartDim, v: string) => setDims({ ...d.partDims, [p.id]: { ...dim(p), [f]: v } });
  const pq = (p: any) => { const x = dim(p), l = Number(x.len) || 0, h = Number(x.ht) || 0; return (p.unit || 'sq ft') === 'sq ft' && l > 0 && h > 0 ? Number((l * h).toFixed(2)) : Number(x.qty) || 0; };
  const add = (id: string) => { const p = list.find((x: any) => x.id === id); setDims({ ...d.partDims, [id]: { len: String((p && p.defaultLen) || 0), ht: String((p && p.defaultHt) || 0), qty: String((p && p.defaultQty) || 1) } }); setParts([...d.parts, id]); };
  return (
    <div className="cat-rates">
      <p className="cat-hint">Price each part separately in the catalog. The estimate shows one line with the total rate and amount, and under it a row for each part with its own rate, amount and specifications. Give each part its own default size — the estimate starts each part at that size. When you change a part’s rates, this item follows.</p>
      <div className="cat-tier tA">
        <div className="cat-th"><b>Parts</b><small>{seg === 'commercial' ? 'Commercial rates' : 'Residential rates'}</small></div>
        {parts.length ? <table className="cat-parts">
          <thead><tr><th>Part</th><th>Default size</th><th>Opt A</th><th>Opt B</th><th>Opt C</th><th /></tr></thead>
          <tbody>
            {parts.map((p: any, i: number) => <tr key={p.id}>
              <td><b>{p.name}</b>{(Number(p.materialRate) > 0 || Number(p.labourRate) > 0) && <small>Mat {formatINR(p.materialRate || 0)} + Lab {formatINR(p.labourRate || 0)}</small>}</td>
              <td className="cat-psz">{(p.unit || 'sq ft') === 'sq ft' ? <><input className="inp num" type="number" step="0.1" aria-label={`${p.name} length`} value={dim(p).len} onChange={e => setDim(p, 'len', e.target.value)} /><span>×</span><input className="inp num" type="number" step="0.1" aria-label={`${p.name} height / width`} value={dim(p).ht} onChange={e => setDim(p, 'ht', e.target.value)} /><small>{pq(p)} sq ft</small></>
                : <><input className="inp num" type="number" step="0.01" aria-label={`${p.name} qty`} value={dim(p).qty} onChange={e => setDim(p, 'qty', e.target.value)} /><small>{p.unit}</small></>}</td>
              {tiers.map((t, k) => <td key={k}>{formatINR(t.each[i].rate)}</td>)}
              <td><button type="button" className="btn sm danger" aria-label={`Remove ${p.name}`} onClick={() => setParts(d.parts.filter(x => x !== p.id))}>✕</button></td>
            </tr>)}
            <tr className="tot"><td>Total at these sizes{ownR ? <small>incl. own rate</small> : null}</td><td />{tiers.map((t, k) => <td key={k}>{formatINR(Math.round(ownAmt('ABC'[k]) + parts.reduce((s: number, p: any, i: number) => s + pq(p) * t.each[i].rate, 0)))}</td>)}<td /></tr>
          </tbody>
        </table> : <p className="mut sm">No parts yet — add the items this is made of (for example the wardrobe carcass and the shutters).</p>}
        {missing > 0 && <p className="late sm">{missing} part{missing === 1 ? ' was' : 's were'} deleted from the catalog and no longer counts.</p>}
        <select className="inp full" aria-label="Add a part" value="" onChange={e => { if (e.target.value) add(e.target.value); }}>
          <option value="">+ Add a part from the catalog…</option>
          {pick.map((x: any) => <option key={x.id} value={x.id}>{x.name} — {formatINR(tierRate(state, x, 'A'))}/{x.unit}</option>)}
        </select>
      </div>
    </div>
  );
}
