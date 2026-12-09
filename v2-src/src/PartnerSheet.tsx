import { useState } from 'react';
import { toast } from './lib/save';
import { relayOn } from './lib/cloud';
import { PS_SUM, PS_TAB, psCreate, psNeedsPush, psPush, psShare, psStop, psUrl } from './lib/partnersheet';

/** Partner Google Sheet card on the client's Payments tab (as the studio app's partnerSheetCard). */
export function PartnerSheetCard({ c, state, staff, perms }: { c: any; state: any; staff: any; perms: any }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(''); const [role, setRole] = useState<'reader' | 'writer'>('reader');
  if (!perms.canEditBilling) return null;
  const ps = c.partnerSheet; const google = !relayOn();
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (err: any) { toast(err && err.message ? err.message : 'Something went wrong — try again'); } setBusy(false); };
  const create = () => run(async () => { toast('Creating the Google Sheet…'); await psCreate(c.id, staff); setOpen(true); toast('Sheet ready — now share it with your partner'); });
  if (!ps || !ps.id) return (
    <section className="card mt ps-card"><h3>Partner Google Sheet</h3>
      <p className="mut sm">Working on this project with a partner? Keep a Google Sheet of this project's money received and paid that <b>updates by itself</b> whenever a payment is added, changed or deleted here — then share it with your partner.</p>
      {google ? <button type="button" className="btn pri sm" disabled={busy} onClick={create}>Create partner sheet</button> : <p className="mut sm">Set this up on the admin’s computer or phone that is signed in to Google.</p>}
    </section>
  );
  const pending = psNeedsPush(state, c);
  const when = ps.pushedAt ? new Date(ps.pushedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const status = ps.gone ? <span className="ps-st err">{ps.err || 'The sheet can no longer be reached'}</span>
    : ps.err && pending ? <span className="ps-st err">{ps.err}</span>
    : pending ? <span className="ps-st wait">Waiting to update{google ? '…' : ' — updates from the admin’s device signed in to Google'}</span>
    : <span className="ps-st ok">✓ Up to date{when ? ' · ' + when : ''}</span>;
  return (
    <section className="card mt ps-card"><h3>Partner Google Sheet {status}</h3>
      <div className="ps-file"><span className="ps-ico" aria-hidden="true">▦</span><div>
        <a href={psUrl(ps)} target="_blank" rel="noopener" className="ps-name">{ps.title || 'Project money sheet'} ↗</a>
        <p className="mut sm">Tabs: “{PS_TAB}” (every payment with a running balance) and “{PS_SUM}”</p></div></div>
      {(ps.shared || []).length > 0 && <p className="ps-shared">Shared with {ps.shared.map((x: any) => <span key={x.email} className="tag">{x.email} · {x.role === 'writer' ? 'can edit' : 'can view'}</span>)}</p>}
      {open && <div className="ps-share">
        <label className="fl"><small>Partner’s Gmail / Google email</small>
          <div className="h-acts"><input className="inp grow" type="email" placeholder="partner@gmail.com" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
            <select className="inp" aria-label="Access" value={role} onChange={e => setRole(e.target.value === 'writer' ? 'writer' : 'reader')}><option value="reader">Can view</option><option value="writer">Can edit</option></select>
            <button type="button" className="btn pri sm" disabled={busy} onClick={() => {
              const em = email.trim();
              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { toast('Type your partner’s email address'); return; }
              run(async () => { toast('Sharing…'); await psShare(c.id, em, role); setOpen(false); setEmail(''); toast(`Shared with ${em}`); });
            }}>Share</button></div></label>
        <p className="mut sm">Google emails them a link to the sheet. “Can view” is safest — they see every update but can’t change your figures.</p>
      </div>}
      <div className="h-acts">
        {google && !ps.gone && <><button type="button" className="btn sm" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Share with partner'}</button>
          <button type="button" className="btn sm" disabled={busy} onClick={() => run(async () => { await psPush(c.id, true); toast('Sheet updated'); })}>Update now</button></>}
        {google && ps.gone && <button type="button" className="btn pri sm" disabled={busy} onClick={create}>Create a new sheet</button>}
        <button type="button" className="btn sm danger" onClick={() => { if (!window.confirm('Stop updating the partner sheet?\n\nThe sheet stays in Google Drive with the figures it has now, and your partner can still open it. It just won\'t update any more.')) return; if (psStop(c.id)) toast('Partner sheet no longer updates'); }}>Stop updating</button>
      </div>
    </section>
  );
}
