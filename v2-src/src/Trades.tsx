/* eslint-disable @typescript-eslint/no-explicit-any */
// "Edit list" next to Trade: the studio's trade list (suggestions when typing a trade) — same as the studio app's trades editor.
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { uid } from './lib/save';
import { saveTrades, starterTrades, tradeRows } from './lib/paymain';
import { Icon } from './icons';

export function EditTradesLink({ state }: { state: any }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="linkbtn trade-edit" onClick={e => { e.preventDefault(); setOpen(true); }}>Edit list</button>
    {open && <TradesEditor state={state} close={() => setOpen(false)} />}
  </>;
}

function TradesEditor({ state, close }: { state: any; close: () => void }) {
  const [rows, setRows] = useState<{ id: string; name: string; orig: string }[]>(() => tradeRows(state));
  const used = (n: string) => (state.vendors || []).filter((v: any) => String(v.trade || '').toLowerCase() === String(n || '').toLowerCase()).length;
  const [focusId, setFocusId] = useState('');
  const add = () => { const r = { id: uid('tr'), name: '', orig: '' }; setRows(x => [...x, r]); setFocusId(r.id); };
  return (
    <Dialog title="Trades" onClose={close}>
      <p className="mut sm">These show as suggestions when you type a trade (Payment made, vendors, site vendors). Renaming a trade also updates the vendors that have it.</p>
      <div className="trade-list">
        {rows.length ? rows.map(r => { const u = used(r.orig); return (
          <div className="trade-row" key={r.id}>
            <input autoFocus={r.id === focusId} className="inp full" value={r.name} placeholder="e.g. Carpenter" aria-label="Trade"
              onChange={e => setRows(x => x.map(y => (y.id === r.id ? { ...y, name: e.target.value } : y)))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
            <span className="mut sm">{u ? `${u} vendor${u === 1 ? '' : 's'}` : ''}</span>
            <button type="button" className="btn sm g" aria-label={'Delete ' + r.name} onClick={() => setRows(x => x.filter(y => y.id !== r.id))}>✕</button>
          </div>
        ); }) : <p className="mut">No trades. Add one below.</p>}
      </div>
      <div className="h-acts trade-more">
        <button type="button" className="btn sm" onClick={add}><Icon name="plus" size={16}/>Add trade</button>
        <button type="button" className="btn sm" onClick={() => { if (window.confirm('Restore the starter trade list?\n\nYour own trades in the list are replaced. Vendors keep their trade.')) setRows(starterTrades().map(t => ({ ...t, orig: (rows.find(x => x.id === t.id) || { orig: '' }).orig || '' }))); }}>Restore starter list</button>
      </div>
      <div className="dlg-acts"><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn pri" onClick={() => { saveTrades(rows); close(); }}>Save list</button></div>
    </Dialog>
  );
}
