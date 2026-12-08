/* eslint-disable @typescript-eslint/no-explicit-any */
// Specifications & terms, the "How we work" page and signature boxes printed on the estimate (studio app: boq-appendix-card).
import { useState } from 'react';
import Dialog from './ui/Dialog';
import { Area } from './Boq';
import { toast } from './lib/save';
import { processFromText, processSteps, processSvg, processToText, resetAppendix, resetProcess, saveAppendixDefault, saveProcess, setAppendixFlag, setAppendixText, tierAppendixText } from './lib/estdoc';

export default function EstAppendix({ state, id, boq, canEdit }: { state: any; id: string; boq: any; canEdit: boolean }) {
  const tier = boq.activeVersion || 'A';
  const title = (boq.versions[tier] && boq.versions[tier].title) || `Option ${tier}`;
  const ownSteps = Boolean(state.studioProfile && Array.isArray(state.studioProfile.process));
  const [proc, setProc] = useState<string | null>(null);
  const [look, setLook] = useState('');
  const procText = proc ?? processToText(processSteps(state));
  const chk = (key: 'showSpecs' | 'showTerms' | 'showSign' | 'showProcess', label: string) => <label className="chk appx-t"><input type="checkbox" checked={boq[key] !== false} disabled={!canEdit} onChange={e => setAppendixFlag(id, key, e.target.checked)} /> {label}</label>;
  const block = (kind: 'specs' | 'terms', label: string) => {
    const t = tierAppendixText(state, boq, kind, tier);
    return <div className="appx-b">
      <div className="appx-h">{chk(kind === 'specs' ? 'showSpecs' : 'showTerms', label)}<span className={'tag' + (t.custom ? ' warn' : '')}>{t.custom ? `Custom for Option ${tier}` : `Option ${tier} default`}</span></div>
      <details><summary>Edit text</summary>
        <Area key={id + tier + kind} className="inp full appx-text" rows={12} spellCheck aria-label={label} readOnly={!canEdit} value={t.text} onValue={x => setAppendixText(id, kind, x)} />
        {canEdit && <div className="bq-acts"><button type="button" className="btn sm" onClick={() => saveAppendixDefault(id, kind, tierAppendixText(state, boq, kind, tier).text)}>Save as studio default for Option {tier}</button><button type="button" className="btn sm" onClick={() => resetAppendix(state, id, boq, kind)}>Reset to Option {tier} default</button></div>}
      </details>
    </div>;
  };
  return (
    <section className="card appx">
      <h3>Specifications &amp; Terms <span className="tag warn">{title}</span></h3>
      <p className="mut sm">Each option (A, B, C) has its own text — it changes automatically when you switch options. The 3-option comparison shows all three side by side.</p>
      {block('specs', 'Material Specifications & Craftsmanship Benchmark')}
      {block('terms', 'Notes & Terms of Agreement')}
      <div className="appx-b">
        <div className="appx-h">{chk('showProcess', 'Our process — how we work (a page with your steps, from first meeting to handover)')}<span className={'tag' + (ownSteps ? ' warn' : '')}>{ownSteps ? 'Your steps' : 'Standard steps'}</span></div>
        <details><summary>Edit steps</summary>
          <p className="mut sm">One step per block: the first line is the step name, then each point on its own line starting with <code>-</code>. Leave an empty line between steps. 3 to 8 steps. The same steps are used on every estimate.</p>
          <textarea className="inp full appx-text" rows={14} spellCheck aria-label="Process steps" readOnly={!canEdit} value={procText} onChange={e => setProc(e.target.value)} />
          <div className="bq-acts">
            {canEdit && <button type="button" className="btn sm" onClick={() => { if (saveProcess(procText)) setProc(null); }}>Save steps</button>}
            <button type="button" className="btn sm" onClick={() => { const st = processFromText(procText); if (st.length < 3) { toast('Add at least 3 steps first'); return; } setLook(processSvg(st)); }}>Preview the page</button>
            {canEdit && <button type="button" className="btn sm" onClick={() => { if (resetProcess()) setProc(null); }}>Use the standard steps</button>}
          </div>
        </details>
      </div>
      {chk('showSign', 'Add signature boxes for studio & client')}
      <p className="mut sm">How to write: start a line with <code>##</code> for a sub-heading, and write each point as <code>Label: details</code>. Changes apply to this option of this estimate only, until you press <b>Save as studio default</b>.</p>
      {look && <Dialog title="Our process page" onClose={() => setLook('')} wide>
        <div className="appx-look" dangerouslySetInnerHTML={{ __html: look.replace(/width="[\d.]+mm" height="[\d.]+mm"/, 'width="100%" style="display:block; height:auto;"') }} />
        <p className="mut sm">This is how the page looks on the estimate. Press <b>Save steps</b> to use it.</p>
      </Dialog>}
    </section>
  );
}
