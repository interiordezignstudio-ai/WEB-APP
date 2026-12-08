/* eslint-disable @typescript-eslint/no-explicit-any */
// "Floor plans & files" on a lead — add (pick or drop), open, remove — as the studio app.
import { useState } from 'react';
import PhotoViewer from './ui/PhotoViewer';
import { fmtDay } from './lib/site';
import { cloudEnabled } from './lib/cloud';
import { addLeadFiles, fileSize, openLeadDoc, removeLeadFile } from './lib/leadfiles';

export default function LeadFiles({ l, staff, canEdit }: { l: any; staff: any; canEdit: boolean }) {
  const files: any[] = l.files || [];
  const [view, setView] = useState<{ list: string[]; i: number } | null>(null);
  const [over, setOver] = useState(false);
  const open = (f: any) => {
    if (!f.link && f.data && /^data:image\//.test(f.data)) { const imgs = files.filter(x => x.data && /^data:image\//.test(x.data)); setView({ list: imgs.map(x => x.data), i: imgs.indexOf(f) }); return; }
    openLeadDoc(f);
  };
  return (
    <div className="ld-sec lf-sec">
      <div className="ld-sec-h"><h3>Floor plans &amp; files{files.length ? <span className="mut"> · {files.length}</span> : null}</h3>
        {canEdit && <label className="btn sm">+ Add file<input type="file" accept="image/*,application/pdf,.pdf,.dwg,.dxf" multiple hidden onChange={e => { addLeadFiles(l, staff, e.target.files || []); e.target.value = ''; }} /></label>}</div>
      {files.length > 0 && <div className="lf-grid">{files.map(f => (
        <div className="lf-tile" key={f.id}>
          <button type="button" className="lf-open" title={f.name} onClick={() => open(f)}>
            <span className="lf-thumb">{f.thumb ? <img src={f.thumb} alt="" /> : (/pdf/i.test(f.mime || f.name) ? '📄' : '📐')}</span>
            <span className="lf-name">{f.name}</span>
            <span className="lf-meta">{fmtDay(String(f.at || '').slice(0, 10))}{f.driveId ? ' · Drive' : ''}{f.size ? ' · ' + fileSize(f.size) : ''}</span>
          </button>
          {canEdit && <button type="button" className="lf-del" aria-label={`Remove ${f.name}`} onClick={() => removeLeadFile(l, staff, f)}>✕</button>}
        </div>
      ))}</div>}
      {canEdit && <div className={'lf-drop' + (over ? ' over' : '')} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) addLeadFiles(l, staff, e.dataTransfer.files); }}>
        {files.length ? 'Drop more files here' : <>Floor plans, site photos or PDFs the client sent — tap <b>+ Add file</b> or drop them here</>}{cloudEnabled() ? ' · saved to the studio Google Drive' : ''}</div>}
      {view && <PhotoViewer list={view.list} start={view.i} close={() => setView(null)} />}
    </div>
  );
}
