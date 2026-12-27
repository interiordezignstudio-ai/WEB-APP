/* Publishing uses the studio's signed-in Drive client. No Apps Script endpoint
   can write files or accept an arbitrary Drive file ID. */
import {gApi,cloudToken,cloudCfg,relayOn} from './cloud';
import {randomId} from './proposal';
import type {Snapshot} from './proposalCore';

// Skip HTTP caches for revision checks and the read following a publish or revoke.
const readDrive=async(url:string)=>{
  const result=await gApi(url,{cache:'no-store'});
  return typeof result==='string'?JSON.parse(result):result;
};
const files='https://www.googleapis.com/drive/v3/files';
const uploads='https://www.googleapis.com/upload/drive/v3/files';
const fields='id,name,version,appProperties,ownedByMe,shared,trashed,parents,mimeType';
const folderMime='application/vnd.google-apps.folder';
const ID=/^[a-zA-Z0-9_-]{10,160}$/;
export const scriptURL=(url:string)=>/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]{16,256}\/exec$/.test(url);
export function validAlias(value:string){
  if(!value)return true;
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&url.origin!==location.origin&&!url.username&&!url.password&&!url.port&&!url.search&&!url.hash&&
      url.href===value&&url.pathname.endsWith('/')&&/^\/[A-Za-z0-9_/-]*$/.test(url.pathname);
  }catch{return false}
}
export function proposalConfig(){const c=cloudCfg();return {folder:String(c.proposalFolder||''),url:String(c.proposalURL||''),alias:String(c.proposalAlias||'')}}
export async function authorise(interactive=true){
  if(relayOn())throw Error('Use the studio Google account on the publishing device. Staff relay access cannot publish.');
  if(!await cloudToken(interactive))throw Error('Reconnect the studio Google account.');
}
export const digest=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,'0')).join('');
const json=(v:unknown)=>new Blob([JSON.stringify(v)],{type:'application/json'});
function privateOnly(f:any){
  if(!f||!f.ownedByMe||f.trashed||f.shared)throw Error('Use a private, unshared proposal folder owned by your studio account.');
  return f;
}
export async function folderCheck(id:string){
  if(!ID.test(id))throw Error('Set up a private proposal folder under Sync, backup & branding.');
  const f=privateOnly(await readDrive(files+'/'+id+'?fields='+fields));
  if(f.mimeType!==folderMime||f.appProperties?.idsKind!=='preview-proposals-v1')throw Error('Select the folder created by Proposal settings.');
  return f;
}
async function search(q:string){
  const r=await readDrive(files+'?spaces=drive&pageSize=100&fields='+encodeURIComponent('nextPageToken,files('+fields+')')+'&q='+encodeURIComponent('trashed=false and '+q));
  if(r.nextPageToken||r.files?.length>1)throw Error('Multiple proposal records found. Check the studio Drive before continuing.');
  return r.files?.[0]||null;
}
export async function setupFolder(){
  await authorise();
  const f=await search("mimeType='"+folderMime+"' and appProperties has { key='idsKind' and value='preview-proposals-v1' }");
  if(f)return privateOnly(f).id;
  const created=await gApi(files+'?fields='+fields,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'IDS · Preview proposals',mimeType:folderMime,appProperties:{idsKind:'preview-proposals-v1'}})});
  return privateOnly(created).id;
}
const slotFor=(key:string,label:string)=>digest('ids-proposal-v1/'+key+'/'+label);
export type Published={id:string;version:string;access:string;slot:string;name:string;until:number;project:string;client:string;pages:number;revision:string;asset:string};
export async function findPublished(folder:string,key:string,label:string):Promise<Published|null>{
  await folderCheck(folder);
  const slot=await slotFor(key,label);
  const f=await search("'"+folder+"' in parents and appProperties has { key='idsSlot' and value='"+slot+"' }");
  if(!f)return null;
  privateOnly(f);
  const access=f.appProperties.idsAccess;
  if(typeof access!=='string'||!/^[\w-]{32}$/.test(access)||f.name!=='p_'+await digest(access)+'.json'||f.mimeType!=='application/json')throw Error('The published file has been changed outside the app.');
  const doc=await readDrive(files+'/'+f.id+'?alt=media');
  if(doc.schema!==1||doc.meta.revision!==label)throw Error('This revision could not be verified.');
  return {id:f.id,version:f.version,access,slot,name:f.name,until:doc.expires,project:doc.meta.project,client:doc.meta.client,pages:doc.pages,revision:label,asset:doc.asset};
}
async function multipart(id:string,meta:object,data:unknown){
  const file=json(data);
  if(file.size>4500000)throw Error('The snapshot is too large. Reduce the banner or divide this estimate.');
  const boundary='ids'+randomId();
  const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify({...meta,mimeType:'application/json'}),
    '\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',file,'\r\n--'+boundary+'--\r\n'],
    {type:'multipart/related; boundary='+boundary});
  return privateOnly(await gApi(uploads+(id?'/'+id:'')+'?uploadType=multipart&fields='+fields,{method:id?'PATCH':'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body}));
}
async function same(folder:string,key:string,label:string,old:Published|null){
  const remote=await findPublished(folder,key,label);
  if(remote?.id!==old?.id||remote?.version!==old?.version||remote?.access!==old?.access)
    throw Error('This link changed on another device. Refresh its status before continuing.');
}
// The private Drive file also omits unused internal splits. Material-only GST
// requires the material basis on the server, even when it is hidden from guests.
export function driveSnapshot(s:Snapshot,asset:string){
  const split=s.itemised===true&&s.split===true;
  return {...s,split,asset,tiers:s.tiers.map(t=>({...t,rooms:t.rooms.map(r=>({...r,
    items:r.items.map(({mat,lab,...visible})=>({
      ...visible,...(split||t.terms.materialGST?{mat}:{}),...(split?{lab}:{})
    }))
  }))}))};
}
export async function publish(folder:string,key:string,s:Snapshot,images:string[],old:Published|null,rotate=false,onPage?:(current:number,count:number)=>void){
  if(s.expires<=Date.now())throw Error('Select a future expiry date.');
  if(images.length>15||s.pages!==images.length)throw Error('Reattach the approved plan before publishing.');
  const label=s.meta.revision;
  await authorise();
  await same(folder,key,label,old);
  const access=old&&!rotate?old.access:randomId(),slot=await slotFor(key,label);
  const asset=images.length?randomId():'';
  for(let i=0;i<images.length;i++){
    if(!/^data:image\/jpeg;base64,/.test(images[i])||images[i].length>960000)throw Error('Invalid plan page.');
    onPage?.(i+1,images.length);
    await multipart('',{name:'a_'+asset+'_'+i+'.json',parents:[folder]}, {image:images[i]});
  }
  if(images.length)await same(folder,key,label,old);
  const meta={name:'p_'+await digest(access)+'.json',appProperties:{idsSlot:slot,idsAccess:access},...(old?{}:{parents:[folder]})};
  const f=await multipart(old?.id||'',meta,driveSnapshot(s,asset));
  const result=await findPublished(folder,key,label);
  if(!result||result.id!==f.id||result.access!==access)throw Error('Refresh status and check this revision before sharing.');
  return result;
}
export async function revoke(folder:string,key:string,old:Published){
  await authorise();
  await same(folder,key,old.revision,old);
  const f=await gApi(files+'/'+old.id+'?fields=id,name',{method:'PATCH',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'revoked_'+randomId()+'.json',appProperties:{idsSlot:null,idsAccess:null}})});
  if(!f.name?.startsWith('revoked_'))throw Error('Check the link status in Drive.');
}

