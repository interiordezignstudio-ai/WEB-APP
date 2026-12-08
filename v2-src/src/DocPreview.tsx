/* eslint-disable @typescript-eslint/no-explicit-any */
// The document preview window: the same as the studio app's PDF preview (Download PDF, Print, HTML copy).
import { useEffect, useState } from 'react';
import Dialog from './ui/Dialog';
import { toast } from './lib/save';
import { deliverPdfFile } from './lib/pdf';
import { fullHtml, specHtml, specPdf, type Spec } from './lib/docspec';

export default function DocPreview({ state, spec, close }: { state: any; spec: Spec; close: () => void }) {
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; specHtml(state, spec).then(h => { if (live) setHtml(h); }); return () => { live = false; }; }, [state, spec]);
  const title = spec.docTitle || spec.title;
  const base = (spec.filename || 'Document.html').replace(/\.html$/i, '');
  const pdf = async () => {
    if (busy) return; setBusy(true);
    try { const b = await specPdf(state, spec); if (b) deliverPdfFile(b, base + '.pdf'); else toast('Could not load the PDF maker — check the internet and try again'); }
    finally { setBusy(false); }
  };
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) { toast('Allow pop-ups to print'); return; }
    w.document.write(fullHtml(title, html)); w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
  };
  const htmlCopy = () => {
    const url = URL.createObjectURL(new Blob([fullHtml(title, html)], { type: 'text/html' }));
    const a = document.createElement('a'); a.href = url; a.download = base + '.html'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  return (
    <Dialog title={title} onClose={close} wide>
      <div className="doc-acts">
        <button type="button" className="btn sm pri" onClick={pdf} aria-busy={busy}>{busy ? 'Making PDF…' : 'Download PDF'}</button>
        <button type="button" className="btn sm" onClick={print} disabled={!html}>Print</button>
        <button type="button" className="btn sm" onClick={htmlCopy} disabled={!html}>HTML copy</button>
      </div>
      <div className="doc-sheet" dangerouslySetInnerHTML={{ __html: html }} />
    </Dialog>
  );
}
