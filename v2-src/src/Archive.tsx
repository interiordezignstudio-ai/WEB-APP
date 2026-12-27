import { useEffect, useRef, useState } from 'react';
import Dialog from './ui/Dialog';
import { ARCHIVE_STEPS, buildProjectArchive, importProjectFile } from './lib/archive';

/** Progress window while the project archive is made (as the studio app's modal-archive). */
export function ArchiveDialog({ clientId, name, perms, close }: { clientId: string; name: string; perms: any; close: () => void }) {
  const [p, setP] = useState({ step: 0, note: 'Loading…', pct: 2 });
  const shut = useRef(close); shut.current = close;
  useEffect(() => {
    let alive = true;
    buildProjectArchive(clientId, perms, (step, note, pct) => { if (alive) setP({ step, note, pct }); })
      .then(ok => { if (ok) setTimeout(() => shut.current(), 900); else shut.current(); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog title={`Project archive · ${name}`} onClose={close}>
      <ul className="arc-steps">{ARCHIVE_STEPS.map((st, i) => <li key={st} className={i < p.step ? 'done' : i === p.step ? 'now' : ''}><span>{i < p.step ? '✓' : i + 1}</span>{st}</li>)}</ul>
      <div className="arc-bar"><i style={{ width: Math.round(p.pct || 0) + '%' }} /></div>
      <p className="mut sm" role="status">{p.note || 'Please keep this screen open…'}</p>
    </Dialog>
  );
}

/** "Import project" — bring a project back from its master file. */
export function ImportProject({ done }: { done: (clientId: string) => void }) {
  return (
    <label className="btn" title="Bring back a project from its master file (.idsproject.json)"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 16V3m-6 6 6-6 6 6M4 15v5h16v-5"/></svg> Import project
      <input type="file" accept=".json,application/json" hidden aria-label="Import project file" onChange={async e => {
        const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
        const id = await importProjectFile(f, q => window.confirm(q)); if (id) done(id);
      }} /></label>
  );
}
