/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Icon } from './icons';
import { toast } from './lib/save';
import { addLink, bundleText, deleteBundle, deleteLink, safeHttpUrl, saveBundle, setField, whatsappLink } from './lib/clients';

const FOLDERS = ['01_Measurements_Site_Photos', '02_2D_3D_Drawings', '03_BOQ_Revisions', '04_Bills_Receipts', '05_MOM_Approvals'];
const waText = (phone: any, text: string) => whatsappLink(phone) + '?text=' + encodeURIComponent(text);

export default function ClientFiles({ c, state, staff, perms }: { c: any; state: any; staff: any; perms: any }) {
  const ro = !perms.canEditClients;
  const drive = safeHttpUrl(c.driveUrl);
  const [dv, setDv] = useState(c.driveUrl || '');
  const [lk, setLk] = useState({ label: '', url: '' });
  const [ed, setEd] = useState<{ id: string | null; name: string; message: string; linkIds: string[] } | null>(null);
  const [nl, setNl] = useState({ label: '', url: '' });
  const vendors = (state.vendors || []).filter((v: any) => v.phone).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast('Links copied — paste anywhere'); } catch { toast('Could not copy'); } };
  const add = (e: React.FormEvent) => { e.preventDefault(); if (addLink(c.id, lk.label, lk.url)) { setLk({ label: '', url: '' }); toast('Link saved'); } };
  return (
    <div className="files">
      <div className="two">
        <section className="card"><h3>Google Drive folder</h3>
          <div className="irow">
            <input className="inp full" type="text" inputMode="url" autoCapitalize="off" spellCheck={false} aria-label="Google Drive folder link" placeholder="Paste https://drive.google.com/drive/folders/..." value={dv} disabled={ro}
              onChange={e => setDv(e.target.value)} onBlur={() => { if (dv.trim() !== String(c.driveUrl || '')) setField(c.id, 'driveUrl', dv); }} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
            {drive && <a className="btn pri" href={drive} target="_blank" rel="noopener">Open <Icon name="out" size={14} /></a>}
          </div>
          <p className="mut sm">Suggested sub-folders inside this client's folder:</p>
          <div className="folders">{FOLDERS.map(f => <span key={f} className="folder">{f}</span>)}</div>
        </section>
        <section className="card"><h3>Saved links <span className="count">{c.links.length}</span></h3>
          <p className="mut sm">3D renders, approved drawings, vendor quotes, site photo albums…</p>
          {!ro && <form className="irow" onSubmit={add}>
            <input className="inp full" aria-label="Link name" placeholder="Name (e.g., Kitchen 3D render)" value={lk.label} onChange={e => setLk(x => ({ ...x, label: e.target.value }))} />
            <input className="inp full" aria-label="Link" inputMode="url" autoCapitalize="off" spellCheck={false} placeholder="Paste link (https://...)" required value={lk.url} onChange={e => setLk(x => ({ ...x, url: e.target.value }))} />
            <button type="submit" className="btn pri">Add</button>
          </form>}
          <div className="links">
            {c.links.length ? c.links.map((l: any) => { const href = safeHttpUrl(l.url); return (
              <div key={l.id} className={'link' + (href ? '' : ' nolink')}>
                {href && <Icon name="out" size={15} />}
                {href ? <a href={href} target="_blank" rel="noopener">{l.label}</a> : <span>{l.label}</span>}
                {!ro && <button type="button" className="btn sm g" aria-label={`Remove link ${l.label}`} title="Remove link" onClick={() => deleteLink(c.id, l.id, staff)}>✕</button>}
              </div>
            ); }) : <p className="none">No links saved yet.</p>}
          </div>
        </section>
      </div>

      <section className="card mt"><h3>Link bundles {!ed && !ro && <button type="button" className="btn sm pri" onClick={() => setEd({ id: null, name: '', message: '', linkIds: [] })}><Icon name="plus" size={16}/>New bundle</button>}</h3>
        <p className="mut sm">Group many links together and send them in one WhatsApp message to the client or a vendor.</p>
        {ed && <form className="ls-ed" onSubmit={e => { e.preventDefault(); if (saveBundle(c.id, ed.id, ed)) setEd(null); }}>
          <label className="fl"><small>Bundle name *</small><input className="inp full" autoFocus value={ed.name} onChange={e => setEd({ ...ed, name: e.target.value })} placeholder="e.g. Kitchen final drawings, For carpenter" /></label>
          <fieldset className="fl ls-pick"><legend>Pick the links to include</legend>
            {c.links.length ? c.links.map((l: any) => <label key={l.id} className="chk-row"><input type="checkbox" checked={ed.linkIds.includes(l.id)} onChange={e => setEd({ ...ed, linkIds: e.target.checked ? [...ed.linkIds, l.id] : ed.linkIds.filter(x => x !== l.id) })} /> {l.label}</label>) : <span className="mut sm">No saved links yet. Add one just below.</span>}
          </fieldset>
          <div className="fl"><small>Add a new link to this bundle</small>
            <div className="irow">
              <input className="inp full" aria-label="New link name" placeholder="Name (e.g. Kitchen 3D)" value={nl.label} onChange={e => setNl(x => ({ ...x, label: e.target.value }))} />
              <input className="inp full" aria-label="New link" inputMode="url" autoCapitalize="off" spellCheck={false} placeholder="https://..." value={nl.url} onChange={e => setNl(x => ({ ...x, url: e.target.value }))} />
              <button type="button" className="btn" onClick={() => { const id = addLink(c.id, nl.label, nl.url); if (id) { setEd({ ...ed, linkIds: [...ed.linkIds, id] }); setNl({ label: '', url: '' }); toast('Link added'); } }}>Add link</button>
            </div>
          </div>
          <label className="fl"><small>Message (optional)</small><input className="inp full" value={ed.message} onChange={e => setEd({ ...ed, message: e.target.value })} placeholder={`Sharing the links for ${c.name}:`} /></label>
          <div className="dlg-acts"><button type="button" className="btn" onClick={() => setEd(null)}>Cancel</button><button type="submit" className="btn pri">Save bundle</button></div>
        </form>}
        {(c.linkSets || []).map((ls: any) => {
          const links = (ls.linkIds || []).map((id: string) => c.links.find((l: any) => l.id === id)).filter(Boolean);
          return (
            <div key={ls.id} className="ls">
              <div className="ls-h"><b>{ls.name}</b><span className="mut sm">{links.length} link{links.length === 1 ? '' : 's'}</span></div>
              <ol>{links.length ? links.map((l: any) => <li key={l.id}>{l.label}</li>) : <li>No links (they may have been removed)</li>}</ol>
              <div className="sb-acts">
                {c.phone && <a className="btn sm" href={waText(c.phone, bundleText(state, c, ls, c.name, staff))} target="_blank" rel="noopener">WhatsApp client</a>}
                {vendors.length > 0 && <select className="inp" aria-label="Send to vendor" value="" onChange={e => { const v = vendors.find((x: any) => x.id === e.target.value); if (v) window.open(waText(v.phone, bundleText(state, c, ls, v.name, staff)), '_blank', 'noopener'); }}>
                  <option value="">Send to vendor…</option>{vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ' · ' + v.trade : ''}</option>)}
                </select>}
                <button type="button" className="btn sm" onClick={() => copy(bundleText(state, c, ls, '', staff))}>Copy</button>
                {!ro && <button type="button" className="btn sm" onClick={() => setEd({ id: ls.id, name: ls.name || '', message: ls.message || '', linkIds: (ls.linkIds || []).slice() })}>Edit</button>}
                {!ro && <button type="button" className="btn sm g" aria-label={`Delete bundle ${ls.name}`} title="Delete bundle" onClick={() => deleteBundle(c.id, ls.id, staff)}>✕</button>}
              </div>
            </div>
          );
        })}
        {!(c.linkSets || []).length && !ed && <p className="none">No bundles yet.</p>}
      </section>
    </div>
  );
}
