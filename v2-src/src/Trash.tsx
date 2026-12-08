/* eslint-disable @typescript-eslint/no-explicit-any */
// Trash: everything deleted is kept 30 days and can be restored — same list, rules and buttons as the studio app.
import { useEffect } from 'react';
import { fmtDay } from './lib/site';
import { firstNameOf } from './lib/clients';
import { TRASH_DAYS, amTrashAdmin, emptyTrash, purgeExpired, purgeTrashEntry, restoreTrash, trashDaysLeft, visibleTrash } from './lib/trash';

export default function Trash({ state, staff }: { state: any; staff: any }) {
  useEffect(() => { purgeExpired(); }, []);
  const list = visibleTrash(state, staff);
  const admin = amTrashAdmin(state, staff);
  const who = (email: string) => { const s = (state.staff || []).find((x: any) => x.email === email); return s ? firstNameOf(s.name) : email; };
  return (
    <div className="wrap">
      <div className="ph"><div><h1 className="ttl">Trash</h1><p className="pmut">Deleted items stay here for {TRASH_DAYS} days, then they are removed for good. Restoring puts them back on every device after sync.{admin ? '' : ' You see the items you deleted.'}</p></div>
        {admin && list.length > 0 && <button type="button" className="btn" onClick={() => { if (window.confirm(`Empty the trash?\n\n${list.length} item${list.length === 1 ? '' : 's'} will be deleted forever.`)) emptyTrash(); }}>Empty trash</button>}
      </div>
      {list.length ? <div className="card trash-list">{list.map((e: any) => {
        const left = trashDaysLeft(e);
        return (
          <div key={e.id} className="trash-row">
            <span className="trash-ico" aria-hidden="true">{e.icon || '🗂️'}</span>
            <div className="rt"><strong>{e.label}{e.extra > 0 && <span className="mut"> + {e.extra} linked item{e.extra === 1 ? '' : 's'}</span>}</strong>
              <small>{e.where ? e.where + ' · ' : ''}Deleted {fmtDay(e.at.slice(0, 10))} {new Date(e.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}{e.by ? ' by ' + who(e.by) : ''} · <span className={'trash-left' + (left <= 3 ? ' soon' : '')}>{left} day{left === 1 ? '' : 's'} left</span></small></div>
            <div className="h-acts">
              <button type="button" className="btn sm pri" onClick={() => restoreTrash(e.id)}>Restore</button>
              {admin && <button type="button" className="btn sm" onClick={() => { if (window.confirm(`Delete “${e.label}” forever?\n\nIt cannot be restored after this.`)) purgeTrashEntry(e.id); }}>Delete forever</button>}
            </div>
          </div>
        );
      })}</div> : <div className="card empty"><p>Trash is empty.</p></div>}
    </div>
  );
}
