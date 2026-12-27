/* eslint-disable @typescript-eslint/no-explicit-any */
import {useEffect,useRef,useState} from 'react';
import Dialog from './ui/Dialog';
import {Icon} from './icons';
import {saveStudio,toast} from './lib/save';
import {patchCfg,tokenFresh,relayOn,httpOk} from './lib/cloud';
import PublishHelp from './PublishHelp';
import {boqChange} from './lib/boq';
import {brandBannerUrl} from './lib/pdf';
import {snapshot,draftOf,studioNumber,phone,type Draft} from './lib/proposal';
import {quote,publicView,type Snapshot} from './lib/proposalCore';
import {preparePlan,imagePage,saveDrawings,drawings} from './lib/proposalPlan';
import {proposalConfig,setupFolder,authorise,scriptURL,validAlias,findPublished,publish,revoke,type Published} from './lib/proposalDrive';
import './proposal.css';

const msg=(e:any)=>e?.message||'Please try again.';
const date=(n:number)=>new Date(n).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'});
function LinkIcon(){
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M9 15l6-6m-7 2-3 3a4.3 4.3 0 0 0 6 6l3-3M10 7l3-3a4.3 4.3 0 0 1 6 6l-3 3"/></svg>
}
export function ProposalButton({open}:{open:()=>void}){
  return <button type="button" className="btn sm proposal-open" aria-haspopup="dialog" onClick={open}><LinkIcon/>Share proposal</button>;
}
export function ScopeLock({id,r,i,it}:{id:string;r:number;i:number;it:any}){
  return <button type="button" className={'lo-chip qp-lock'+(it.coreScope?' on':'')} aria-pressed={!!it.coreScope}
    aria-label={'Core scope for '+it.desc} title="Core scope is required in a client proposal"
    onClick={()=>{
      const ok=boqChange(id,({boq,v})=>{
        const line=v.rooms?.[r]?.items?.[i];
        if(!line||line.id!==it.id||!!line.coreScope!==!!it.coreScope)return false;
        for(const k of boq.isFinal?['A']:['A','B','C']){
          const t=boq.versions[k]?.rooms?.[r]?.items?.[i];if(!t||t.desc!==line.desc)return false;
          if(it.coreScope)delete t.coreScope;else t.coreScope=true;
        }
      },false);
      if(!ok)toast('Check the option scopes before changing this lock.');
    }}><Icon name="lock" size={14}/>{it.coreScope?'Core scope · Locked':'Lock scope'}</button>
}
function shortFile(url:string){
  if(!scriptURL(url))return;
  const page='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Studio proposal</title><p>Opening your proposal…</p><script>const key=location.hash.slice(1);if(/^[a-zA-Z0-9_-]{32}$/.test(key))location.replace('+JSON.stringify(url)+'+"#"+key);else document.querySelector("p").textContent="Please request the full link from the studio.";<\/script></html>';
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([page],{type:'text/html'}));a.download='index.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
export function ProposalSettings({state,done}:{state:any;done?:()=>void}){
  const [number,setNumber]=useState<string>(studioNumber(state));
  const [cfg,set]=useState(proposalConfig);
  const [busy,setBusy]=useState(false),[notice,note]=useState('');
  const create=async()=>{
    setBusy(true);note('');
    try{
      const folder=await setupFolder();
      if(cfg.folder&&cfg.folder!==folder&&!confirm('This account has a different proposal folder. Switching accounts will require a matching Apps Script deployment. Continue?'))return;
      const changed=!!(cfg.folder&&cfg.folder!==folder);
      set({...cfg,folder,...(changed?{url:'',alias:''}:{})});patchCfg({proposalFolder:folder,...(changed?{proposalURL:'',proposalAlias:''}:{})});
      note('Private folder ready. Add its ID to the Apps Script project.');
    }catch(e){note(msg(e))}finally{setBusy(false)}
  };
  const save=()=>{
    const n=phone(number);
    if(!n)return note('Check the WhatsApp number and country code.');
    if(cfg.url&&!scriptURL(cfg.url))return note('Paste the deployed Google Apps Script URL ending in /exec.');
    if(!validAlias(cfg.alias))return note('Use an HTTPS address on your own separate domain, ending with /.');
    if(cfg.alias&&cfg.alias!==proposalConfig().alias&&!confirm('Confirm that you control '+cfg.alias+' and have installed the proposal redirect there. This address will receive the private links.'))return;
    if(!saveStudio(d=>{d.studioProfile=d.studioProfile||{};d.studioProfile.proposalWhatsApp=n}))return note('Could not save the number.');
    patchCfg({proposalURL:cfg.url,proposalAlias:cfg.alias,proposalFolder:cfg.folder});
    if(done&&JSON.stringify(proposalConfig())===JSON.stringify(cfg)){toast('Proposal settings saved');done();return}
    setNumber(n);note(JSON.stringify(proposalConfig())===JSON.stringify(cfg)?'Settings saved. Republish existing links to change their WhatsApp number.':'Check device storage. Connection settings could not be saved.');
  };
  return <section className="card bk-card qp" id="proposal-settings">
    <h3>Interactive proposals</h3>
    <p className="mut">Connect once on each publishing device. Your WhatsApp number is saved in the studio profile.</p>
    <label className="fl"><small>Studio WhatsApp · country code and number</small>
      <input type="tel" className="inp" value={number} maxLength={24} onChange={e=>setNumber(e.target.value)}/></label>
    <PublishHelp folder={cfg.folder}/>
    <div className="qp-row"><button className="btn" type="button" disabled={busy||relayOn()||!httpOk()} onClick={create}>{busy?'Connecting…':cfg.folder?'Find private folder':'Create or find private folder'}</button>
      {cfg.folder&&<input aria-label="Private folder ID" className="inp" readOnly onClick={e=>e.currentTarget.select()} value={cfg.folder}/>}</div>
    {relayOn()&&<p className="qp-info">Publish from the studio administrator’s own Google connection. Staff relay devices can preview only.</p>}
    <label className="fl"><small>Apps Script web app URL</small><input className="inp" value={cfg.url} placeholder="https://script.google.com/macros/s/…/exec" onChange={e=>set({...cfg,url:e.target.value.trim()})}/></label>
    <details><summary>Optional branded short link</summary><p>Host this small index file on a separate domain you control. Use no visitor analytics or third-party scripts on that page.</p>
      <button type="button" className="btn" disabled={!scriptURL(cfg.url)} onClick={()=>shortFile(cfg.url)}>Download redirect page</button>
      <label className="fl"><small>Verified short address</small><input className="inp" type="url" value={cfg.alias} onChange={e=>set({...cfg,alias:e.target.value.trim()})}/></label>
    </details>
    <div><button type="button" className="btn pri" disabled={busy} onClick={save}>Save proposal settings</button></div>
    {notice&&<div role="status">{notice}</div>}
  </section>
}

function ClientPreview({data,images,back}:{data:Snapshot;images:string[];back:()=>void}){
  const ref=useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    const onMessage=(e:MessageEvent)=>{
      if(e.source!==ref.current?.contentWindow||e.origin!=='null'||e.data?.app!=='ids-client-v1')return;
      const {op,args,seq}=e.data;
      if(!Number.isInteger(seq)||!Array.isArray(args))return;
      let result:any;
      try{
        if(op==='readProposal')result=publicView(data);
        else if(op==='priceProposal'&&args[0]===data.stamp)result=quote(data,args[1]);
        else if(op==='planPage'&&args[0]===data.stamp&&Number.isInteger(args[1]))result={image:images[args[1]]};
        else return;
      }catch{result={error:'Cannot display this draft.'}}
      ref.current.contentWindow?.postMessage({app:'ids-preview-v1',seq,result},'*');
    };
    window.addEventListener('message',onMessage);
    return ()=>window.removeEventListener('message',onMessage);
  },[data,images]);
  return <div className="qp-client"><button type="button" className="btn" onClick={back}>Back to proposal</button>
    <iframe ref={ref} sandbox="allow-scripts allow-downloads" title="Client preview" src="./proposal-preview.html" referrerPolicy="no-referrer"/></div>
}

export function ShareProposal({state,boq,id,admin,close}:{state:any;boq:any;id:string;admin:boolean;close:()=>void}){
  const [d,write]=useState<Draft>(()=>draftOf(boq,id));
  const [rev,select]=useState(''),[images,show]=useState<string[]>([]),[at,page]=useState(0);
  const [busy,working]=useState(''),[error,warn]=useState(''),[preview,view]=useState<Snapshot|null>(null);
  const [remote,found]=useState<Published|null>(null),[checked,check]=useState(false);
  const input=useRef<HTMLInputElement>(null),linkbox=useRef<HTMLInputElement>(null);
  const [cfg,config]=useState(proposalConfig);
  const [setting,settings]=useState(false),[sample,example]=useState(false);
  const ready=!!(httpOk()&&!relayOn()&&admin&&cfg.folder&&scriptURL(cfg.url)&&validAlias(cfg.alias));
  const history:any[]=(boq.revisions||[]).filter((x:any)=>x.snapshot?.versions);
  const prior=history.find((x:any)=>x.id===rev);
  const currentLabel=String(boq.currentRevision||'V1').trim()||'V1';
  const previous=(d.issued||[]).filter(name=>name!==currentLabel&&!history.some(x=>String(x.label).trim()===name));
  const archived=rev.startsWith('archived:');
  const label=archived?rev.slice(9):String(prior?.label||currentLabel).trim();
  const source=prior?{...boq,versions:prior.snapshot.versions,estimateNo:prior.snapshot.estimateNo}:boq;
  const current=source.versions.A.rooms.flatMap((r:any)=>r.items);
  const link=remote&&checked&&ready&&!busy&&remote.revision===label&&remote.until>Date.now()?(cfg.alias||cfg.url)+'#'+remote.access:'';
  const contact=phone(boq.clientContact);
  const greeting=remote?'Hello '+remote.client+', here is your interactive proposal for '+remote.project+' ('+remote.revision+'). Review the scope and send us your preferred selection when convenient.\n\n'+link+'\n\nInterior Dezign Studio':'';
  const missing=!!d.plan&&!images.length;
  const persist=(next:Draft)=>{
    const ok=boqChange(id,({boq:b})=>{
      if(b.proposalDraft?.owner===id&&b.proposalDraft.key!==next.key)return false;
      const issued=b.proposalDraft?.owner===id?b.proposalDraft.issued||[]:[];
      if(!admin)next={...next,split:!!(next.itemised&&b.proposalDraft?.owner===id&&b.proposalDraft?.split)};
      next={...next,issued:Array.from(new Set<string>([...issued,...(next.issued||[])]))};
      b.proposalDraft=next;
    },false);
    if(!ok)throw Error('Draft changed or could not be saved. Reopen the proposal and check storage.');
    write(next);
  };
  function patch(changes:Partial<Draft>){write({...d,...changes});warn('')}
  useEffect(()=>{
    let active=true;
    if(d.plan)drawings(d.plan).then(files=>{if(active)show(files)}).catch(()=>{if(active)warn('Reattach the floor plan on this device.')});
    return ()=>{active=false};
  },[d.plan]);
  useEffect(()=>{
    let active=true;
    found(null);check(false);
    if(ready&&!setting&&tokenFresh()){
      working('Checking link…');
      findPublished(cfg.folder,d.key,label).then(x=>{if(active){found(x);check(true)}})
        .catch(e=>{if(active)warn(msg(e))}).finally(()=>{if(active)working('')});
    }
    return ()=>{active=false};
  },[label,ready,d.key,cfg.folder,cfg.url,setting]);
  const run=async(text:string,fn:()=>Promise<void>)=>{
    if(busy)return;
    working(text);warn('');
    try{await fn()}catch(e){warn(msg(e))}finally{working('')}
  };
  const upload=(file:File)=>run('Preparing approved plan…',async()=>{
    const pages=await preparePlan(file,working);
    const plan=await saveDrawings(pages);persist({...d,plan});show(pages);page(0);
  });
  const build=async()=>{
    if(missing)throw Error('Reattach your plan on this device, or explicitly remove it.');
    const banner=await brandBannerUrl(state);
    const logo=banner?await imagePage(banner,2000):'';
    const record=snapshot(state,source,admin?d:{...d,split:false},label,logo,images.length);
    persist(d);return record;
  };
  const previewCurrent=()=>run('Preparing preview…',async()=>view(await build()));
  const refresh=()=>run('Checking Drive…',async()=>{
    found(null);check(false);
    await authorise();found(await findPublished(cfg.folder,d.key,label));check(true);
  });
  const release=(rotate:boolean)=>run('Publishing to Drive…',async()=>{
    if(archived||!ready||!checked)throw Error('Connect and check the published version first.');
    const data=await build();
    if(remote&&(remote.client!==data.meta.client||remote.project!==data.meta.project)&&!rotate)throw Error('The client or project title changed. Regenerate the link to protect the new project.');
    if(remote?.pages&&!images.length&&!confirm('Remove the floor plan from this published revision?'))return;
    const caution=[rotate?'This replaces the previous link.':remote?'Anyone with the existing link will see your changes.':'Anyone with the link can view this revision.',
      data.meta.client+' · '+data.meta.project+' · '+label,
      (data.itemised?'Itemised prices':'Room totals only')+' · '+images.length+' plan page(s) · through '+date(data.expires),
      'Selections will go to +'+data.meta.whatsapp+'.',
      data.split?'You are sharing material and labour rates, including estimated splits.':'Material and labour breakdowns stay private.',
      (!d.itemised||data.tiers.some(t=>t.terms.materialGST))?'Changes in totals may reveal individual prices or material values. Lock sensitive lines if needed.':'',
      'Publish this snapshot?'].filter(Boolean).join('\n\n');
    if(!confirm(caution))return;
    // Keep the label even when a first V1 link predates the first saved BOQ revision.
    if(!d.issued?.includes(label))persist({...d,issued:[...(d.issued||[]),label]});
    found(null);check(false);
    const record=await publish(cfg.folder,d.key,data,images,remote,rotate,(i,n)=>working('Uploading drawing '+i+' of '+n+'…'));
    found(record);check(true);toast('Proposal published');
  });
  const remove=()=>run('Revoking link…',async()=>{
    if(!admin||!remote||!confirm('Revoke access to this revision? Already downloaded copies will remain.'))return;
    found(null);check(false);
    await revoke(cfg.folder,d.key,remote);check(true);toast('Link revoked');
  });
  const dismiss=()=>{if(!busy){if(preview)view(null);else if(sample)example(false);else if(setting){config(proposalConfig());settings(false)}else close()}};
  return <Dialog wide title={sample?'Sample proposal':setting?'Proposal settings':preview?'Preview as client':'Share interactive proposal'} onClose={dismiss}>
    {setting?<div className="qp"><button type="button" className="btn" onClick={()=>{config(proposalConfig());settings(false)}}>Back to proposal</button><ProposalSettings state={state} done={()=>{config(proposalConfig());settings(false)}}/></div>:
    sample?<div className="qp-client"><button type="button" className="btn" onClick={()=>example(false)}>Back to proposal</button>
      <iframe sandbox="allow-scripts allow-downloads" title="Sample proposal" src="./sample-proposal.html" referrerPolicy="no-referrer"/></div>:
    preview?<ClientPreview data={preview} images={images} back={()=>view(null)}/>:<div className="qp">
      <div className="qp-hero"><div><small>{source.estimateNo} · {label}</small><h3>{boq.clientName||'Add a client name first'}</h3>
      <p>{archived?'Earlier published revision':<>{current.length} items · {current.filter((x:any)=>x.coreScope).length} locked · {boq.isFinal?'Single estimate':'3 options'}</>}</p></div><LinkIcon/></div>
      <fieldset disabled={!!busy}>
        <div className="qp-row qp-quick">
          {current.length>0&&!archived&&<button type="button" className="btn pri" onClick={previewCurrent}>Preview as client</button>}
          <button type="button" className="btn" onClick={()=>example(true)}>Try sample proposal</button>
          {admin&&<button type="button" className="btn" onClick={()=>settings(true)}>Proposal settings</button>}
        </div>
        {!current.length&&!archived&&<p className="qp-info">Add a room and at least one item in BOQ builder to preview your own estimate. The sample opens without changing your BOQ.</p>}
        {ready&&!archived&&<p className="qp-connected">Drive publishing configured · Review before sharing</p>}
        <div className="qp-grid">
          <label className="fl wide" hidden={archived} style={archived?{display:"none"}:undefined}><small>Project title shown to the client</small><input className="inp full" value={d.title} maxLength={120} onChange={e=>patch({title:e.target.value})}/></label>
          <label className="fl"><small>Estimate revision</small><select className="inp full" value={rev} onChange={e=>{select(e.target.value);warn('')}}>
            <option value="">Current · {boq.currentRevision||'V1'}</option>
            {history.map((x:any)=><option key={x.id} value={x.id}>{x.label} · {x.savedAt}</option>)}
            {previous.map(name=><option key={'archived:'+name} value={'archived:'+name}>Manage link · {name}</option>)}
          </select></label>
          {!archived&&<label className="fl"><small>Valid through · IST</small><input type="date" className="inp full" value={d.until} onChange={e=>patch({until:e.target.value})}/></label>}
        </div>
        {archived?<p>Use Open published to review this earlier link. Its original BOQ snapshot is unavailable, so it can only be shared or revoked.</p>:<>
        <p>{prior?'Saved scope and locks with the current project details and plan. ':'Save a new BOQ version to issue a separate revision. '}Each revision label has one link.</p>
        <div className="qp-plan">
          <div><b>Approved floor plan</b><p>JPG, PNG or PDF · up to 15 pages. Check labels and drawing details before publishing.</p></div>
          <input ref={input} hidden type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" aria-label="Approved floor plan file"
            onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)}}/>
          {images[at]&&<img src={images[at]} alt={'Approved plan page '+(at+1)}/>}
          {images.length>1&&<div className="qp-row"><button type="button" className="btn" disabled={!at} onClick={()=>page(at-1)}>Previous</button>
            <span>{at+1} / {images.length}</span><button type="button" className="btn" disabled={at===images.length-1} onClick={()=>page(at+1)}>Next</button></div>}
          {missing&&<strong>Drawing unavailable locally. Reattach it to continue.</strong>}
          <div className="qp-row"><button type="button" className="btn" onClick={()=>input.current?.click()}><Icon name="plus" size={16}/>{d.plan?'Replace plan':'Upload plan'}</button>
          {d.plan&&<button type="button" className="btn danger" onClick={()=>{if(confirm('Remove the drawing from this draft?'))void run('Saving…',async()=>{persist({...d,plan:''});show([]);page(0)})}}>Remove</button>}</div>
        </div>
        <div className="qp-grid">{[true,false].map(v=><button key={String(v)} className="btn qp-choice" type="button" aria-pressed={v===d.itemised}
          onClick={()=>patch({itemised:v,split:v&&d.split})}>{v?'Itemised prices':'Room totals only'}</button>)}</div>
        {d.itemised&&admin&&<label className="qp-check"><input type="checkbox" checked={d.split} onChange={e=>patch({split:e.target.checked})}/>Share material &amp; labour rates</label>}
        <p>Use Lock scope on a BOQ line to make it required. Locking a component also requires its parent. A change in totals can reveal the price of a dropped item.</p>
        <p>Selections go to <b>+{studioNumber(state)}</b> · Edit in Sync, backup &amp; branding.</p>
        <div className="qp-row"><button type="button" className="btn" onClick={()=>run('Saving…',async()=>{persist(d);toast('Draft saved')})}>Save draft</button>
          {current.length>0&&<button type="button" className="btn" onClick={previewCurrent}>Preview changes</button>}</div></>}
        {!ready?<p className="qp-info">{relayOn()?'Connect through the administrator’s studio account to publish. This relay supports previews only.':admin?'Open Proposal settings to connect a private folder and your Apps Script URL. You can preview without Google.':'A studio administrator with Drive access can publish this draft.'}</p>:
          <div className="qp-live">
            <h3>Client link</h3>
            <div className="qp-row"><b>{remote?(remote.until>Date.now()?'Published':'Expired')+' · '+label:checked?'Unpublished · '+label:'Connect to verify this revision'}</b>
              <button type="button" className="btn" onClick={refresh}>{checked?'Refresh status':'Connect & check link'}</button></div>
            {remote&&<p>{remote.client} · {remote.project} · Expires {date(remote.until)}. Anyone with this link can open the last published copy. Draft edits stay private until you update it.</p>}
            {link&&<><input ref={linkbox} className="inp full" readOnly value={link} aria-label="Published link" onFocus={e=>e.target.select()}/>
              <div className="qp-row"><button type="button" className="btn" onClick={async()=>{try{await navigator.clipboard.writeText(link);toast('Link copied')}catch{linkbox.current?.select();warn('Link selected. Choose Copy on your device.')}}}>Copy link</button>
                <a className="btn" href={link} rel="noopener noreferrer" target="_blank">Open published</a>
                <a className="btn wa" href={'https://wa.me/'+(remote?.client===boq.clientName?contact:'')+'?text='+encodeURIComponent(greeting)} target="_blank" rel="noopener noreferrer">Send via WhatsApp</a></div></>}
            {checked&&<div className="qp-row">{!archived&&<button type="button" className="btn pri" onClick={()=>release(false)}><LinkIcon/>{remote?'Update link':'Generate client link'}</button>}
            {remote&&<>{!archived&&<button type="button" className="btn" onClick={()=>release(true)}>Regenerate</button>}<button className="btn danger" type="button" onClick={remove}>Revoke link</button></>}</div>}
          </div>}
      </fieldset>
      {busy&&<div role="status" className="qp-state">{busy}</div>}
      {error&&<div role="alert" className="qp-state">{error}</div>}
    </div>}
  </Dialog>
}
