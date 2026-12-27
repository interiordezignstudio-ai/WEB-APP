import {randomId} from './proposal';

const canvas=(w:number,h:number)=>{
  const c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
  const ctx=c.getContext('2d',{alpha:false});
  if(!ctx)throw Error('This device could not prepare the image.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  return {c,ctx};
};
function compress(input:HTMLCanvasElement){
  let c=input;
  for(let step=0;step<8;step++){
    for(const quality of [.91,.82,.72]){
      const data=c.toDataURL('image/jpeg',quality);
      if(data.startsWith('data:image/jpeg;base64,')&&data.length<930000){c.width=c.height=1;return data}
    }
    const next=canvas(c.width*.82,c.height*.82);
    next.ctx.drawImage(c,0,0,next.c.width,next.c.height);
    c.width=c.height=1;c=next.c;
  }
  throw Error('This page is too large. Export a smaller drawing.');
}
export async function imagePage(url:string,limit=2800){
  const img=new Image();
  await new Promise<void>((ok,bad)=>{img.onload=()=>ok();img.onerror=()=>bad(Error('Cannot open this image. Choose a JPG or PNG.'));img.src=url});
  const scale=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight));
  const {c,ctx}=canvas(img.naturalWidth*scale,img.naturalHeight*scale);
  ctx.drawImage(img,0,0,c.width,c.height);
  return compress(c);
}
// PDF.js requests character maps only for documents that actually use them.
// Bundle the small maps into one file for a single GitHub Pages upload.
export function planBinaries(root:string){
  let maps: Promise<Record<string,string>>|undefined;
  return class PlanBinaries{
    async fetch({kind,filename}:{kind:string;filename:string}){
      if(!/^[a-zA-Z0-9_.+-]+$/.test(filename)||filename.startsWith('.'))throw Error('Invalid drawing resource.');
      if(kind==='cMapUrl'){
        if(!maps)maps=fetch(root+'cmaps/pack.json').then(r=>{
          if(!r.ok)throw Error('Missing character maps.');
          return r.json();
        });
        const item=(await maps)[filename];
        if(typeof item!=='string')throw Error('Unknown character map.');
        return Uint8Array.from(atob(item),ch=>ch.charCodeAt(0));
      }
      const folder=kind==='standardFontDataUrl'?'standard_fonts/':kind==='wasmUrl'?'wasm/':'';
      if(!folder)throw Error('Unsupported drawing resource.');
      const response=await fetch(root+folder+filename);
      if(!response.ok)throw Error('Missing drawing resource.');
      return new Uint8Array(await response.arrayBuffer());
    }
  };
}
export async function preparePlan(file:File,status:(s:string)=>void){
  if(file.size>40*1024*1024)throw Error('Choose a floor plan under 40 MB.');
  const magic=new Uint8Array(await file.slice(0,5).arrayBuffer());
  if(magic[0]===255&&magic[1]===216||magic[0]===137&&magic[1]===80&&magic[2]===78&&magic[3]===71){
    const url=URL.createObjectURL(file);
    try{return [await imagePage(url)]}finally{URL.revokeObjectURL(url)}
  }
  if(String.fromCharCode(...magic)!=='%PDF-')throw Error('Choose a JPEG, PNG or PDF floor plan.');
  const root=new URL('./planreader/',document.baseURI).href;
  const pdf=await import(/* @vite-ignore */root+'pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc=root+'pdf.worker.min.mjs';
  const loading=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,stopAtErrors:true,
    useWorkerFetch:false,BinaryDataFactory:planBinaries(root),
    wasmUrl:root+'wasm/',standardFontDataUrl:root+'standard_fonts/',cMapUrl:root+'cmaps/',cMapPacked:true});
  const pages:string[]=[];
  try{
    const doc=await loading.promise;
    if(doc.numPages>15)throw Error('Choose up to 15 approved PDF pages.');
    for(let n=1;n<=doc.numPages;n++){
      status('Preparing page '+n+' of '+doc.numPages+'…');
      const page=await doc.getPage(n),v=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:2800/Math.max(v.width,v.height)});
      const {c,ctx}=canvas(viewport.width,viewport.height);
      await page.render({canvasContext:ctx,canvas:c,viewport,background:'white'}).promise;
      pages.push(compress(c));page.cleanup();
    }
    return pages;
  }catch(e){
    if((e as Error)?.name==='PasswordException')throw Error('Use an unlocked PDF of the approved floor plan.');
    throw e;
  }finally{await loading.destroy()}
}
// Draft images stay out of the studio's localStorage quota and sync database.
async function db(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('idsreview-proposal-drawings-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('drawings');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
}
export async function drawings(key:string,data?:string[]):Promise<string[]>{
  if(!key)return [];
  const d=await db();
  try{
    return await new Promise<string[]>((res,rej)=>{
      const tx=d.transaction('drawings',data?'readwrite':'readonly'),store=tx.objectStore('drawings');
      const req=data?store.put(data,key):store.get(key);
      tx.oncomplete=()=>res(data||req.result||[]);
      tx.onabort=()=>rej(tx.error||Error('Could not store this drawing on this device.'));
    });
  }finally{d.close()}
}
export async function saveDrawings(data:string[]){
  const id=randomId();await drawings(id,data);return id;
}

