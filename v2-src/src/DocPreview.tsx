/* eslint-disable @typescript-eslint/no-explicit-any */
// The document preview window: the same as the studio app's PDF preview (Download PDF, Print, HTML copy).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Dialog from './ui/Dialog';
import { toast } from './lib/save';
import { deliverPdfFile } from './lib/pdf';
import { fullHtml, specHtml, specPdf, type Spec } from './lib/docspec';

export default function DocPreview({ state, spec, close }: { state: any; spec: Spec; close: () => void }) {
  const [html, setHtml] = useState('');
  const [reading,setReading]=useState(false);
  const preview=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=preview.current;
    if(!el)return;
    const measure=()=>el.style.setProperty('--preview-scale',String(Math.min(1,Math.max(.25,el.clientWidth/760))));
    measure();
    if(typeof ResizeObserver==='undefined')return;
    const obs=new ResizeObserver(measure);
    obs.observe(el);
    return ()=>obs.disconnect();
  },[]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; specHtml(state, spec).then(h => { if (live) setHtml(h); }); return () => { live = false; }; }, [state, spec]);
  const title = spec.docTitle || spec.title;
  const base = (spec.filename || 'Document.html').replace(/\.html$/i, '');
  // Share: the device's own share menu (WhatsApp, Mail…) with the PDF attached. Hidden where the browser can't share files.
  const [canShare] = useState(() => { try { return Boolean(navigator.canShare && navigator.canShare({ files: [new File(['%PDF'], 'x.pdf', { type: 'application/pdf' })] })); } catch { return false; } });
  const made = useRef<Blob | null>(null);
  useEffect(() => { made.current = null; }, [html]);
  const share = async () => {
    if (busy) return;
    let b = made.current;
    if (!b) {
      setBusy(true); try { b = await specPdf(state, spec); } finally { setBusy(false); }
      if (!b) { toast('Could not load the PDF maker — check the internet and try again'); return; }
      made.current = b;
    }
    try { await navigator.share({ files: [new File([b], base + '.pdf', { type: 'application/pdf' })], title }); }
    catch (err: any) {
      if (err && err.name === 'AbortError') return;
      // making the PDF took too long for the browser to treat Share as the same tap: it is ready now
      toast(err && err.name === 'NotAllowedError' ? 'PDF is ready. Tap Share again.' : 'Could not open sharing. Use Download PDF.');
    }
  };
  const pdf = async () => {
    if (busy) return; setBusy(true);
    try { const b = await specPdf(state, spec); if (b) deliverPdfFile(b, base + '.pdf'); else toast('Could not load the PDF maker — check the internet and try again'); }
    finally { setBusy(false); }
  };
  // Print: the plain document opens in its own tab (as before) with a "← Back to app" bar that never prints.
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) { toast('Allow pop-ups to print'); return; }
    const back = JSON.stringify(location.href);
    const bar = `<style>.ids-bar{position:sticky;top:0;z-index:9;display:flex;gap:10px;align-items:center;margin:-24px -24px 18px;padding:12px 16px;background:#1f1f22;}
.ids-bar button{font:600 15px/1 Arial,sans-serif;border:0;border-radius:99px;padding:12px 18px;cursor:pointer;}
.ids-bar .b1{background:#fff;color:#1f1f22;}.ids-bar .b2{background:#3a3a40;color:#fff;margin-left:auto;}
@media print{.ids-bar{display:none!important;}}</style>
<div class="ids-bar"><button type="button" class="b1" onclick="try{window.close()}catch(e){}setTimeout(function(){if(history.length>1)history.back();else location.href=${back.replace(/"/g, '&quot;')};},250)">&larr; Back to app</button><button type="button" class="b2" onclick="window.print()">Print</button></div>`;
    w.document.write(fullHtml(title, bar + html)); w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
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
        {canShare && <button type="button" className="btn sm" onClick={share} disabled={busy}>Share</button>}
        <button type="button" className="btn sm" onClick={print} disabled={!html}>Print</button>
        <button type="button" className="btn sm" onClick={htmlCopy} disabled={!html}>HTML copy</button>
      </div>
      <div className="phone-document" ref={preview} data-reading={reading}>
        <div className="doc-mode"><span>Document preview</span><button className="btn sm" type="button" onClick={()=>setReading(!reading)}>{reading?'Fit to width':'Enlarge'}</button></div>
        <div className="doc-sheet" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </Dialog>
  );
}
