/* eslint-disable @typescript-eslint/no-explicit-any */
// The document preview window: the same as the studio app's PDF preview (Download PDF, Print, HTML copy).
import { useEffect, useState } from 'react';
import Dialog from './ui/Dialog';
import { toast } from './lib/save';
import { deliverPdfFile } from './lib/pdf';
import { DOC_CSS, fullHtml, specHtml, specPdf, type Spec } from './lib/docspec';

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
  // Print the app's own page, showing only the document while printing — works on phones and home-screen apps,
  // and the print screen closes straight back to this preview (no new tab).
  const print = () => {
    if (!html) return;
    document.getElementById('ids-print-root')?.remove(); document.getElementById('ids-print-style')?.remove();
    const root = document.createElement('div'); root.id = 'ids-print-root'; root.innerHTML = html;
    const st = document.createElement('style'); st.id = 'ids-print-style';
    const scoped = DOC_CSS.replace(/(^|})\s*([^{}]+){/g, (_m, b, sel) => `${b}${sel.split(',').map((x: string) => '#ids-print-root ' + x.trim()).join(',')}{`);
    st.textContent = `#ids-print-root{display:none;}
@media print{@page{size:A4;margin:14mm;}
html,body{height:auto!important;overflow:visible!important;background:#fff!important;}
body>*:not(#ids-print-root){display:none!important;}
#ids-print-root{display:block!important;font-family:Arial,sans-serif;color:#1C1917;max-width:850px;margin:0 auto;}
${scoped}}`;
    document.head.appendChild(st); document.body.appendChild(root);
    const prevTitle = document.title; document.title = title;
    const done = () => { document.title = prevTitle; window.removeEventListener('afterprint', done); setTimeout(() => { root.remove(); st.remove(); }, 300); };
    window.addEventListener('afterprint', done);
    const imgs = Array.from(root.querySelectorAll('img'));
    Promise.all(imgs.map(im => (im.complete ? null : new Promise(r => { im.onload = im.onerror = () => r(null); setTimeout(() => r(null), 3000); })))).then(() => setTimeout(() => {
      try { window.print(); } catch { done(); toast('Printing is not available here — use Download PDF and print from there'); }
    }, 100));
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
