/* eslint-disable @typescript-eslint/no-explicit-any */
import {useEffect,useRef,useState} from 'react';
import {Icon} from './icons';
import Dialog from './ui/Dialog';
import PhotoViewer from './ui/PhotoViewer';
import DocPreview from './DocPreview';
import type {Spec} from './lib/docspec';
import {compressImageFile,selRights} from './lib/selections';
import {toast} from './lib/save';
import {
  blankFurniture,blankLaminate,copyFurniture,filled,finishFor,furnitureFor,furnitureSources,furnitureSpec,
  groupFurniture,labelFor,partCount,sampleUrl,writeFurniture,type FurnitureItem,type FurnitureSource,type Laminate
} from './lib/furniture';
import './furniture.css';

const rooms=['Living room','Kitchen','Dining','Master bedroom','Bedroom','Guest bedroom','Kids bedroom','Study','Foyer','Pooja room','Bathroom','Balcony','Office'];
const surfaces=['Outer / shutters','Inner / carcass','Accent panel','Drawer fronts','Open shelves','Tabletop','Back panel','Edge band'];
const finishes=['Matte','High gloss','Suede','Wood grain','Textured','Fluted','Satin','Anti-fingerprint'];
const plural=(n:number,one:string)=>n+' '+one+(n===1?'':'s');

function CabinetSketch(){
  return <svg className="fur-sketch" width="158" height="116" viewBox="0 0 180 132" fill="none" aria-hidden="true">
    <path d="M3 112H177M20 11V120M157 10V120M7 22H172" stroke="currentColor" strokeWidth=".65" strokeDasharray="3 3" opacity=".38"/>
    <path d="M37 112H148L170 119H49Z" fill="#704734" opacity=".14"/>
    <g stroke="#705341" strokeWidth="1.1" strokeLinejoin="round">
      <path fill="#aa7451" d="M37 29H142V109H37Z"/><path fill="#805e49" d="M142 29L151 35V112L142 109Z"/>
      <path d="M42 109H139V112H42Z" fill="#755343"/>
      <path fill="#dab08a" d="M37 29H69V109H37Z"/><path fill="#e3bf99" d="M69 29H101V109H69Z"/>
      <path d="M43 32V105M49 32V105M56 32V105M76 32V105M84 32V105M92 32V105" opacity=".26"/>
      <path fill="#f1e4d4" d="M101 29H142V85H101Z"/><path d="M101 57H142M101 85H142M101 97H142M65 66V76M73 66V76"/>
      <path d="M111 57V42H115V57M116 57V39H121V57M127 57L124 43L128 42L132 57" fill="#ab7658"/>
      <path fill="#b98666" d="M121 85C113 78 114 74 118 71L117 67H126L125 71C130 76 130 80 125 85Z"/>
      <path d="M37 13H142M37 9V17M142 9V17M26 29V109M22 29H30M22 109H30" stroke="currentColor" strokeWidth=".8"/>
    </g>
  </svg>;
}

function ImagePicker({label,compact=false,disabled=false,caption,onPick}:{
  label:string;compact?:boolean;disabled?:boolean;caption:string;onPick:(file:File)=>void;
}){
  const input=useRef<HTMLInputElement>(null);
  return <>
    <button type="button" className={compact?'fur-attach':'btn'} aria-label={label} disabled={disabled}
      onClick={()=>input.current?.click()}><Icon name="camera" size={compact?21:17}/>{caption}</button>
    <input ref={input} type="file" hidden disabled={disabled} accept="image/*" aria-label={label+' file'}
      onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)onPick(file)}}/>
  </>;
}

type Editor={draft:FurnitureItem;original?:FurnitureItem;imageFile?:File};
export default function ClientFurniture({c,state,perms}:{c:any;state:any;perms:any}) {
  const editable=selRights(perms).editSel;
  const items=furnitureFor(c);
  const options=editable&&perms.tabs.includes('boq')?furnitureSources(state,c):[];
  const [room,setRoom]=useState('');
  const [editor,setEditor]=useState<Editor|null>(null);
  const [boq,setBoq]=useState(false);
  const [preview,setPreview]=useState<Spec|null>(null);
  const [photo,setPhoto]=useState('');
  const groups=groupFurniture(items);
  const filter=groups.has(room)?room:'';
  const view=groups.get(filter)||items;
  const availableRooms=[...new Set([...groups.keys(),...options.flatMap(o=>o.rows.map(x=>x.room)),...rooms])];
  const add=editable&&<div className="fur-buttons">
    <button className="btn pri" type="button" onClick={()=>setEditor({draft:blankFurniture(filter)})}><Icon name="plus" size={17}/>Add furniture</button>
    {!!options.length&&<button className="btn" type="button" onClick={()=>setBoq(true)}><Icon name="boq" size={17}/>From BOQ</button>}
  </div>;
  const edit=(row:FurnitureItem,imageFile?:File)=>setEditor({
    original:row,imageFile,draft:{...row,laminates:row.laminates.length?row.laminates:[blankLaminate()]}
  });
  const remove=(row:FurnitureItem)=>{
    if(!window.confirm('Remove '+row.name+' and its laminate details from '+row.room+'?'))return;
    const error=writeFurniture(c.id,null,row);
    toast(error||'Furniture removed');
  };
  return <div className="furnish">
    {!items.length?<section className="card fur-start">
      <CabinetSketch/>
      <h3>Furniture list</h3>
      <p>{editable?'Add a photo and laminate details for each piece, then share a room-by-room PDF without prices.':'No furniture recorded for this client yet.'}</p>
      {add}
    </section>:<>
      <section className="card fur-top">
        <div><h3>Furniture list</h3><p>{plural(partCount(view),'piece')} · {filter||plural(groups.size,'room')}</p></div>
        {add}
        <div className="fur-filters">
          <select className="inp" aria-label="Filter furniture by room" value={filter} onChange={e=>setRoom(e.target.value)}>
            <option value="">All rooms</option>{[...groups.keys()].map(r=><option key={r}>{r}</option>)}
          </select>
          <button type="button" className="btn" onClick={()=>setPreview(furnitureSpec(c,view))}><Icon name="exportfile" size={17}/>{filter?'Room PDF':'Preview PDF'}</button>
        </div>
      </section>
      {[...groupFurniture(view)].map(([r,rows])=><section key={r} className="card fur-room">
        <header><h3>{r}</h3><span>{plural(partCount(rows),'piece')}</span></header>
        {rows.map(row=><article key={row.id}>
          <div className="fur-overview">
            {sampleUrl(row.photo)?<button type="button" className="fur-picture" aria-label={'View image of '+row.name}
              onClick={()=>setPhoto(sampleUrl(row.photo))}><img src={row.photo} alt={row.name} loading="lazy"/></button>
              :editable&&<ImagePicker compact label={'Add image for '+row.name} caption="Add image" onPick={f=>edit(row,f)}/>}
            <div className="fur-description">
              <div className="fur-title"><h4>{row.name}</h4><span>Qty {row.qty}</span></div>
              {row.size&&<p className="fur-size"><Icon name="length" size={15}/>{row.size}</p>}
              {row.material&&<p>{row.material}</p>}
              {row.notes&&<p className="fur-notes">{row.notes}</p>}
            </div>
          </div>
          <div className="fur-surfaces">
            {row.laminates.length?row.laminates.map(l=><div className="fur-surface" key={l.id}>
              {sampleUrl(l.photo)&&<button type="button" className="fur-sample" aria-label={'Enlarge '+l.surface+' sample'} onClick={()=>setPhoto(l.photo)}><img src={l.photo} alt=""/></button>}
              <div><span>{l.surface}</span><b>{labelFor(l)||finishFor(l)||'Sample photo'}</b>
                {labelFor(l)&&finishFor(l)&&<small>{finishFor(l)}</small>}</div>
            </div>):<span className="fur-empty">Laminate not specified</span>}
          </div>
          {editable&&<div className="fur-actions">
            <button type="button" className="btn" onClick={()=>edit(row)}>Edit</button>
            <button type="button" className="btn" onClick={()=>setEditor({draft:copyFurniture(row)})}><Icon name="lengthCopy" size={15}/>Duplicate</button>
            <button type="button" className="btn danger" aria-label={'Remove '+row.name+' from '+r} onClick={()=>remove(row)}><Icon name="trash" size={17}/></button>
          </div>}
        </article>)}
      </section>)}
    </>}
    {editable&&boq&&options.length>0&&<BoqPicker options={options} close={()=>setBoq(false)} choose={draft=>{setBoq(false);setEditor({draft})}}/>}
    {editable&&editor&&<FurnitureEditor editor={editor} rooms={availableRooms} clientId={c.id} close={()=>setEditor(null)}
      done={r=>{if(filter&&r.toLowerCase()!==filter.toLowerCase())setRoom('');setEditor(null)}}/>}
    {preview&&<DocPreview state={state} spec={preview} close={()=>setPreview(null)}/>}
    {photo&&<PhotoViewer filename="furniture" list={[photo]} close={()=>setPhoto('')}/>}
  </div>;
}

function BoqPicker({options,choose,close}:{options:FurnitureSource[];choose:(d:FurnitureItem)=>void;close:()=>void}){
  const [key,setKey]=useState(options[0].key);
  const [q,setQ]=useState('');
  const source=options.find(o=>o.key===key)||options[0];
  const list=source.rows.filter(x=>(x.name+' '+x.room).toLowerCase().includes(q.trim().toLowerCase()));
  return <Dialog title="Choose a BOQ item" onClose={close}>
    <p className="pmut0">Review the size and piece count before saving. The estimate stays unchanged.</p>
    <select className="inp full" aria-label="Source estimate" value={source.key} onChange={e=>setKey(e.target.value)}>
      {options.map(o=><option value={o.key} key={o.key}>{o.title}</option>)}
    </select>
    <input className="inp full" type="search" aria-label="Find furniture in BOQ" placeholder="Find a room or item" value={q} onChange={e=>setQ(e.target.value)}/>
    <div className="fur-pick">{list.map((row,i)=>
      <button key={i} type="button" onClick={()=>choose({...blankFurniture(),...row})}><small>{row.room}</small><b>{row.name}</b>{row.size&&<span>{row.size}</span>}</button>)}
      {!list.length&&<p className="pmut0">No matching items in this option.</p>}</div>
  </Dialog>;
}

function FurnitureEditor({editor,rooms,clientId,done,close}:{editor:Editor;rooms:string[];clientId:string;done:(room:string)=>void;close:()=>void}){
  const [d,setD]=useState(editor.draft);
  const [file,setFile]=useState<File|undefined>(editor.imageFile);
  const [busy,setBusy]=useState('');
  const preparing=!!busy||!!file;
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!file)return;
    let active=true;
    setError('');
    compressImageFile(file,960,0.8).then(jpeg=>{
      if(active)setD(prev=>({...prev,photo:jpeg}));
    }).catch(()=>{
      if(active)setError('Could not read that image. Try a JPEG or PNG.');
    }).finally(()=>{if(active)setFile(undefined)});
    return ()=>{active=false};
  },[file]);
  const end=useRef<HTMLButtonElement>(null);
  const set=(patch:Partial<FurnitureItem>)=>{setError('');setD(prev=>({...prev,...patch}))};
  const update=(id:string,patch:Partial<Laminate>)=>setD(prev=>({...prev,laminates:prev.laminates.map(l=>l.id===id?{...l,...patch}:l)}));
  const photo=async(file:File,id:string)=>{
    setBusy(id);setError('');
    try{
      const jpeg=await compressImageFile(file,480,0.77);
      update(id,{photo:jpeg});
    }catch{setError('Could not read that photo. Try a JPEG or PNG.')}
    finally{setBusy('')}
  };
  const save=()=>{
    if(preparing)return;
    if(!d.laminates.every(l=>filled(l)||!l.surface.trim()||surfaces.includes(l.surface.trim()))){setError("Add a laminate detail or photo for the custom surface, or remove that surface.");return}
    const message=writeFurniture(clientId,d,editor.original);
    if(message){setError(message);return}
    done(d.room.trim());toast(editor.original?'Furniture updated':'Furniture added');
  };
  const addSurface=()=>{
    const surface=surfaces.find(n=>!d.laminates.some(l=>l.surface===n))||'';
    set({laminates:[...d.laminates,blankLaminate(surface)]});
    requestAnimationFrame(()=>end.current?.previousElementSibling?.scrollIntoView({block:'nearest'}));
  };
  const dismiss=()=>{
    if(JSON.stringify(d)===JSON.stringify(editor.draft)||window.confirm('Discard unsaved furniture changes?')){close();return}
    // The mobile sheet may already have finished its swipe-out animation.
    // Restore both layers when the designer chooses to keep editing.
    const sheet=end.current?.closest<HTMLElement>('.dlg');
    if(sheet){
      for(const layer of [sheet,sheet.previousElementSibling])layer?.getAnimations().forEach(animation=>animation.cancel());
      sheet.style.transform='';
    }
  };
  return <Dialog title={editor.original?'Edit furniture':'Add furniture'} onClose={dismiss} wide>
    <datalist id="fur-rooms">{rooms.map(n=><option key={n} value={n}/>)}</datalist>
    <datalist id="fur-surfaces">{surfaces.map(n=><option key={n} value={n}/>)}</datalist>
    <datalist id="fur-finishes">{finishes.map(n=><option key={n} value={n}/>)}</datalist>
    <div className="fur-media" aria-busy={!!file}>
      {sampleUrl(d.photo)?<img src={d.photo} alt="Furniture preview"/>:<div className="fur-camera"><Icon name="camera" size={25}/></div>}
      <div className="fur-media-text"><b>Furniture image</b><small>{file?'Preparing image…':sampleUrl(d.photo)?'Included in the client PDF':'Photo, sketch or 3D render'}</small></div>
      <div className="fur-media-buttons">
        <ImagePicker label={sampleUrl(d.photo)?'Replace image':'Add image'} caption={sampleUrl(d.photo)?'Replace image':'Add image'}
          disabled={preparing} onPick={setFile}/>
        {sampleUrl(d.photo)&&<button type="button" className="btn danger" aria-label="Remove furniture image" title="Remove image"
          disabled={preparing} onClick={()=>set({photo:''})}><Icon name="trash" size={17}/></button>}
      </div>
    </div>
    <div className="fur-grid">
      <label className="fl"><small>Room *</small><input className="inp full" list="fur-rooms" placeholder="Master bedroom" value={d.room} maxLength={70} onChange={e=>set({room:e.target.value})}/></label>
      <label className="fl"><small>Furniture name *</small><input className="inp full" placeholder="Sliding wardrobe" value={d.name} maxLength={100} onChange={e=>set({name:e.target.value})}/></label>
      <label className="fl"><small>Size with unit</small><input className="inp full" placeholder="72 × 24 × 84 in" value={d.size} maxLength={80} onChange={e=>set({size:e.target.value})}/></label>
      <label className="fl"><small>Quantity *</small><input className="inp full" type="number" inputMode="numeric" min={1} max={9999} step={1} value={d.qty||''} onChange={e=>set({qty:Number(e.target.value)})}/></label>
      <label className="fl wide"><small>Material &amp; construction</small><textarea className="inp full ta" rows={2} placeholder="18 mm BWP plywood, two shutters and three drawers" value={d.material} maxLength={600} onChange={e=>set({material:e.target.value})}/></label>
      <label className="fl wide"><small>Hardware &amp; notes for the client</small><input className="inp full" placeholder="Soft-close channels, brushed brass handles" value={d.notes} maxLength={250} onChange={e=>set({notes:e.target.value})}/></label>
    </div>
    <div className="fur-label"><h3>Laminate details</h3><p>Use a separate entry for each surface.</p></div>
    {d.laminates.map((l,i)=><section key={l.id} className="fur-panel" aria-label={'Laminate '+(i+1)}>
      <div className="fur-panel-head"><b>Surface {i+1}</b>
        <button className="btn" type="button" aria-label={'Remove surface '+(i+1)} disabled={preparing} onClick={()=>{
          if(!filled(l)||window.confirm('Remove the laminate details for '+(l.surface||'this surface')+'?'))set({laminates:d.laminates.filter(x=>x.id!==l.id)});
        }}>Remove</button>
      </div>
      <div className="fur-grid">
        <label className="fl"><small>Apply to</small><input className="inp full" list="fur-surfaces" placeholder="Shutters, inner lining…" value={l.surface} maxLength={56} onFocus={e=>e.target.select()} onChange={e=>update(l.id,{surface:e.target.value})}/></label>
        <label className="fl"><small>Laminate brand</small><input className="inp full" placeholder="Brand / collection" value={l.brand} maxLength={70} onChange={e=>update(l.id,{brand:e.target.value})}/></label>
        <label className="fl"><small>Catalogue code</small><input className="inp full" placeholder="e.g. 0421" value={l.code} maxLength={55} onChange={e=>update(l.id,{code:e.target.value})}/></label>
        <label className="fl"><small>Shade / colour</small><input className="inp full" placeholder="Natural oak" value={l.shade} maxLength={80} onChange={e=>update(l.id,{shade:e.target.value})}/></label>
        <label className="fl"><small>Finish / texture</small><input className="inp full" list="fur-finishes" placeholder="Matte" value={l.finish} maxLength={72} onChange={e=>update(l.id,{finish:e.target.value})}/></label>
        <label className="fl"><small>Thickness (mm)</small><input className="inp full" inputMode="decimal" type="number" step="any" min="0" placeholder="1" value={l.thickness} onChange={e=>update(l.id,{thickness:e.target.value})}/></label>
      </div>
      <div className="fur-upload">
        {sampleUrl(l.photo)&&<img width="48" height="48" src={l.photo} alt={l.surface+' sample'}/>}
        <button type="button" className="btn" disabled={preparing} onClick={e=>e.currentTarget.parentElement?.querySelector('input')?.click()}>
          <Icon name="camera" size={17}/>{busy===l.id?'Preparing…':l.photo?'Replace photo':'Add sample photo'}
        </button>
        <input hidden type="file" accept="image/*" aria-label={'Sample photo for '+l.surface} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void photo(f,l.id)}}/>
        {l.photo&&<button type="button" aria-label="Remove sample photo" className="btn" disabled={preparing} onClick={()=>update(l.id,{photo:''})}><Icon name="close" size={16}/></button>}
      </div>
    </section>)}
    <button ref={end} type="button" className="btn fur-add-surface" onClick={addSurface}><Icon name="plus" size={16}/>{d.laminates.length?'Add another surface':'Add laminate'}</button>
    <div className="fur-save">
      {error&&<span role="alert">{error}</span>}
      <div className="dlg-acts"><button className="btn" type="button" onClick={dismiss}>Cancel</button>
        <button className="btn pri" type="button" onClick={save} disabled={preparing}>Save furniture</button></div>
    </div>
  </Dialog>;
}
