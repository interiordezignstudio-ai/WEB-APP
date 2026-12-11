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
  // print from a hidden frame inside the app — no new window, so on a phone the print screen closes straight back here
  const print = () => {
    document.getElementById('ids-print-frame')?.remove();
    const f = document.createElement('iframe');
    f.id = 'ids-print-frame'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
    document.body.appendChild(f);
    const w = f.contentWindow; const d = w && w.document;
    if (!w || !d) { f.remove(); toast('Printing is not available here — use Download PDF'); return; }
    d.open(); d.write(fullHtml(title, html)); d.close();
    const go = () => { try { w.focus(); w.print(); } catch { toast('Printing is not available here — use Download PDF'); } };
    // wait for the logo / photos in the document before printing
    const imgs = Array.from(d.images || []);
    Promise.all(imgs.map(im => (im.complete ? Promise.resolve() : new Promise(r => { im.onload = im.onerror = () => r(null); setTimeout(() => r(null), 3000); })))).then(() => setTimeout(go, 150));
    w.addEventListener('afterprint', () => setTimeout(() => f.remove(), 500));
  };
  const htmlCopy = () => {
    const url = URL.createObjectURL(new Blob([fullHtml(title, html)], { type: 'text/html' }));
    const a = document.createElement('a'); a.href = url; a.download = base + '.html'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  return (
    <Dialog title={title} onClose={close} wide>
      <div className="doc-acts">
        <button type="button" className="btn sm doc-back" onClick={close} aria-label="Back">← Back</button>
        <button type="button" className="btn sm pri" onClick={pdf} aria-busy={busy}>{busy ? 'Making PDF…' : 'Download PDF'}</button>
        <button type="button" className="btn sm" onClick={print} disabled={!html}>Print</button>
        <button type="button" className="btn sm" onClick={htmlCopy} disabled={!html}>HTML copy</button>
      </div>
      <div className="doc-sheet" dangerouslySetInnerHTML={{ __html: html }} />
    </Dialog>
  );
}
