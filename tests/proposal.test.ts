// All Drive/Apps Script tests use in-memory test doubles. No private data or network.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {planBinaries} from '../v2-src/src/lib/proposalPlan';
import {summary,syncAll} from '../v2-src/src/lib/boq';
import {snapshot,randomId,draftOf,phone} from '../v2-src/src/lib/proposal';
import {quote,publicView} from '../v2-src/src/lib/proposalCore';
import {driveSnapshot,publish,findPublished,setupFolder,revoke,scriptURL,validAlias} from '../v2-src/src/lib/proposalDrive';

const state={catalog:[],clients:[{name:'NEVER_EXPOSE'}],studioProfile:{bank:'NEVER_EXPOSE',gstin:'NEVER_EXPOSE',name:'Studio'}};
const versions:any={};
for(const [k,scale] of [['A',1],['B',1.2],['C',1.45]] as const){
  versions[k]={scopeOfWork:'Veneer '+k,rooms:[
    {name:'Study',items:[
      {id:'1'+k,desc:'Core',unit:'nos',qty:2,rate:2200*scale,coreScope:true,notes:'NEVER_EXPOSE'},
      {id:'2'+k,desc:'Cabinet',unit:'sq ft',len:6,ht:7,qty:42,rate:2000*scale,materialRate:1430*scale,labourRate:570*scale},
      {id:'3'+k,kidOf:'2'+k,desc:'Shutter',qty:9.75,rate:1500*scale,unit:'sq ft'}]},
    {name:'Study',items:[{id:'4'+k,desc:'Cabinet',qty:1.3,rate:372.15*scale,labourOnly:true,unit:'nos'}]}]};
}
const b:any={clientName:'Example house',clientContact:'NEVER_EXPOSE',activeVersion:'B',estimateNo:'EST01',estimateDate:'2026-12-26',versions};
const draft=draftOf(b,'owner');draft.until='2099-03-20';
assert.equal(phone('+91 80939 35151'),'918093935151');
assert.equal(phone('bad'),'');
assert.notEqual(draftOf({...b,proposalDraft:draft},'other').key,draft.key);
let cases=0;
for(const designFeeType of ['pct','fixed'])for(const execFeeType of ['pct','fixed'])
for(const discountType of ['pct','fixed'])for(const discountOn of ['work','total'])
for(const discountShow of [true,false])for(const mode of ['none','full','material'])
for(const split of [true,false])for(const itemised of [true,false]){
  for(const v of Object.values(versions))Object.assign(v,{designFeeType,execFeeType,designFeeVal:8.5,execFeeVal:5.5,
    discountType,discountOn,discountVal:discountType==='fixed'?10293.25:13.5,discountShow,includeGst:mode!=='none',gstBasis:mode});
  const before=JSON.stringify(b);
  const record=snapshot(state,b,{...draft,split,itemised},'V2','',0);
  const view=publicView(record);
  const stored=JSON.parse(JSON.stringify(driveSnapshot(record,'')));
  assert.deepEqual(publicView(stored),view);
  if(!(split&&itemised)){
    assert(!JSON.stringify(stored).includes('"lab":'));
    if(mode!=='material')assert(!JSON.stringify(stored).includes('"mat":'));
  }
  assert(!JSON.stringify(view).includes('NEVER_EXPOSE'));
  if(!split||!itemised)assert(!/"(?:lab|mat|labourRate|materialRate)":/.test(JSON.stringify(view)));
  if(!itemised)assert(!/"(?:rate|lines|amount|terms)":/.test(JSON.stringify(view)));
  if(!discountShow)assert(!JSON.stringify(view).includes('discountType'));
  for(const excluded of [[],[2],[3],[1,2],[1,2,3]]){
    const result=quote(record,excluded);
    assert.deepEqual(quote(stored,excluded),result);
    if(view.local)assert.deepEqual(quote(view as any,excluded),result);
    for(const [i,k] of ['A','B','C'].entries()){
      const copy=structuredClone(versions[k]);let index=0;
      for(const r of copy.rooms)r.items=r.items.filter(()=>!excluded.includes(index++));
      const original=summary(copy),p=result[i];
      assert.equal(p.total,original.grandTotal);
      if(p.gst!==null)assert.equal(p.gst,original.gst);
      assert(Math.abs(p.rooms.reduce((a,r)=>a+r.total,0)+p.design+p.execution-p.discount+original.gst-p.total)<1e-6);
      cases++;
    }
  }
  assert.equal(JSON.stringify(b),before);
}
console.log(cases+' price comparisons matched BOQ summary including discount caps, GST and all three options.');
const record=snapshot(state,b,draft,'V1','',1);
for(const ids of [[0],[1],[10],[-1],[1.2],['1'],[null]])assert.throws(()=>quote(record,ids as any));
const bad=structuredClone(b);bad.versions.C.rooms[0].items[1].desc='Mismatch';
assert.throws(()=>snapshot(state,bad,draft,'V1','',0));
const deps=structuredClone(b);
for(const v of Object.values(deps.versions) as any[])v.rooms[0].items[2].coreScope=true;
const locked=snapshot(state,deps,draft,'V1','',0);
assert(locked.tiers[0].rooms[0].items[1].locked);
const final=snapshot(state,{...b,isFinal:true},draft,'V1','',0);
assert.equal(final.tiers.length,1);
Object.assign(globalThis,{window:{}});
const synced=structuredClone(b);syncAll(state,synced,'B');
for(const v of Object.values(synced.versions) as any[])assert(v.rooms[0].items[0].coreScope);

const storage=new Map([['google-session',JSON.stringify({token:'test',exp:Date.now()+3600000,scopes:'https://www.googleapis.com/auth/drive.file'})]]);
Object.assign(globalThis,{window:{IDSEngine:{CLOUD_TOKEN_KEY:'google-session',CLOUD_CFG_KEY:'google-settings'}},
  localStorage:{getItem:(k:string)=>storage.get(k)||null},location:{origin:'https://example.org'}});
assert(scriptURL('https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz123456/exec'));
assert(!scriptURL('https://notgoogle.com/macros/s/abc/exec'));
assert(!validAlias('https://example.org/admin/'));
assert(validAlias('https://proposals.example.org/'));
const list:any[]=[];
function add(meta:any,body?:any){
  const f={id:'demoFileIdentifier'+list.length,version:'1',ownedByMe:true,shared:false,trashed:false,mimeType:'application/json',...meta,body};
  list.push(f);return f;
}
const response=(value:any)=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
globalThis.fetch=async(url:any,init:any)=>{
  const u=new URL(url);
  assert.equal(u.hostname,'www.googleapis.com');assert.equal(init.headers.Authorization,'Bearer test');
  const id=u.pathname.split('/').at(-1),found=list.find(x=>x.id===id);
  if(u.pathname.includes('/upload/')){
    const boundary=init.headers['Content-Type'].split('boundary=')[1];
    const parts=(await init.body.text()).split('--'+boundary);
    assert.equal(parts.length,4);
    const parse=(n:number)=>JSON.parse(parts[n].split('\r\n\r\n')[1]);
    assert.equal(parse(1).mimeType,'application/json');
    return response(found?Object.assign(found,parse(1),{version:String(+found.version+1),body:parse(2)}):add(parse(1),parse(2)));
  }
  if(init.method==='POST')return response(add(JSON.parse(init.body)));
  if(init.method==='PATCH')return response(Object.assign(found,JSON.parse(init.body)));
  if(found)return response(u.searchParams.get('alt')==='media'?found.body:found);
  const q=u.searchParams.get('q')||'';
  const match=q.match(/key='([^']+)' and value='([^']+)'/)!;
  return response({files:list.filter(x=>x.appProperties?.[match[1]]===match[2]&&!x.trashed)});
};
let htmlName='',checkLog='';
const display=readFileSync('apps-script/Client.html','utf8');
const gas:any={
  console:{log:(msg:string)=>{checkLog=msg}},
  HtmlService:{createHtmlOutputFromFile:(name:string)=>{
    htmlName=name;
    return {getContent:()=>display,setTitle(){return this},addMetaTag(key:string){assert.equal(key,'viewport');return this}};
  }},
  Utilities:{DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(alg:string,v:string)=>[...createHash(alg).update(v).digest()]},
  PropertiesService:{getScriptProperties:()=>({getProperty:()=>list[0].id})},
  DriveApp:{Access:{PRIVATE:'PRIVATE'},getFolderById:(id:string)=>({
    getName:()=>list[0].name,getSharingAccess:()=>list[0].shared?'ANYONE_WITH_LINK':'PRIVATE',
    isTrashed:()=>list[0].trashed,getFilesByName:(name:string)=>{
    const matches=list.filter(x=>x.name===name&&x.parents?.includes(id));
    return {hasNext:()=>!!matches.length,next:()=>{
      const f=matches.shift();
      return {getSharingAccess:()=>f.shared?'ANYONE_WITH_LINK':'PRIVATE',getSize:()=>JSON.stringify(f.body).length,isTrashed:()=>f.trashed,getMimeType:()=>f.mimeType,
        getBlob:()=>({getDataAsString:()=>JSON.stringify(f.body)})};
    }};
  }})}
};
runInNewContext(readFileSync('apps-script/Code.gs','utf8'),gas);
async function test(){
  const folder=await setupFolder();
  assert.equal(await setupFolder(),folder);
  assert.equal(gas.doGet().getContent(),display);
  assert.equal(htmlName,'Client');
  gas.verifyStudio_();assert.equal(checkLog,'Proposal folder and viewer ready');
  const name=list[0].name;
  list[0].name='Interior Dezign Studio OS';
  assert.throws(()=>gas.verifyStudio_());
  list[0].name=name;
  assert.equal(await findPublished(folder,draft.key,'V1'),null);
  const plan='data:image/jpeg;base64,Aw==';
  const reports:number[][]=[];
  const first=await publish(folder,draft.key,record,[plan],null,false,(i,n)=>reports.push([i,n]));
  assert.deepEqual(reports,[[1,1]]);
  assert.equal(first.access.length,32);
  assert.equal(gas.readProposal(first.access).meta.client,b.clientName);
  assert(!JSON.stringify(gas.readProposal(first.access)).includes('NEVER_EXPOSE'));
  assert(gas.readProposal('bad').error&&gas.readProposal(randomId()).error);
  assert.equal(gas.planPage(first.access,record.stamp,0).image,plan);
  assert(gas.planPage(first.access,record.stamp,1).error&&gas.planPage(first.access,'old',0).error);
  assert(gas.priceProposal(first.access,record.stamp,[0]).error);
  for(const f of [list[0],list.find(x=>x.id===first.id)]){
    f.shared=true;
    assert(gas.readProposal(first.access).error);
    assert(gas.priceProposal(first.access,record.stamp,[]).error);
    assert(gas.planPage(first.access,record.stamp,0).error);
    f.shared=false;
  }
  const asset=list.find(x=>x.name.startsWith('a_'));
  asset.shared=true;
  assert(gas.planPage(first.access,record.stamp,0).error);
  asset.shared=false;
  const firstDoc=list.find(x=>x.id===first.id).body;
  firstDoc.split='false';
  assert(gas.readProposal(first.access).error);
  firstDoc.split=false;
  console.log('Owner setup check, blocked public folder, public document and public plan, invalid split flags and reduced private snapshot data passed.');
  assert.equal(gas.priceProposal(first.access,record.stamp,[1,2])[1].total,quote(record,[1,2])[1].total);
  const newer={...record,stamp:randomId(),pages:0};
  const second=await publish(folder,draft.key,newer,[],first);
  assert.equal(second.access,first.access);
  assert(gas.priceProposal(first.access,record.stamp,[]).error);
  assert(gas.planPage(second.access,newer.stamp,0).error);
  await assert.rejects(()=>publish(folder,draft.key,record,[plan],first));
  const rotated=await publish(folder,draft.key,{...newer,stamp:randomId()},[],second,true);
  assert.notEqual(rotated.access,second.access);assert(gas.readProposal(first.access).error);
  const v2=await publish(folder,draft.key,{...newer,meta:{...newer.meta,revision:'V2'}},[],null);
  assert.notEqual(rotated.access,v2.access);
  await revoke(folder,draft.key,rotated);assert(gas.readProposal(rotated.access).error);
  assert(!gas.readProposal(v2.access).error);
  list.find(x=>x.id===v2.id).body.expires=1;
  assert(gas.readProposal(v2.access).error);
  list[0].shared=true;await assert.rejects(()=>findPublished(folder,draft.key,'V2'));list[0].shared=false;
  for(const f of ['apps-script/Client.html','v2/proposal-preview.html','example/Studio_Proposal_Demo.html']){
    const html=readFileSync(f,'utf8');
    assert(!/localStorage|indexedDB|IDSEngine|googleapis\.com|innerHTML\s*=\s*location|interior_dezign_studio_os/.test(html));
    assert.equal(html.split('</script>').length,2);
  }
  const clientBob={...b,clientName:'Bob Sample',clientContact:'NEVER_EXPOSE'};
  const bobDraft=draftOf(clientBob,'owner-B');bobDraft.until='2099-09-30';bobDraft.itemised=false;
  const bobDoc=snapshot(state,clientBob,bobDraft,'V1','',1);
  const bob=await publish(folder,bobDraft.key,bobDoc,['data:image/jpeg;base64,Ag=='],null);
  const response=gas.readProposal(bob.access);
  assert.equal(response.meta.client,'Bob Sample');
  assert(!JSON.stringify(response).includes('Example house'));
  assert(!JSON.stringify(response).includes('NEVER_EXPOSE'));
  assert(!/"(?:mat|lab|rate|lines|amount|terms)":/.test(JSON.stringify(response)));
  assert.equal(gas.planPage(bob.access,bobDoc.stamp,0).image,'data:image/jpeg;base64,Ag==');
  assert(gas.planPage(bob.access,record.stamp,0).error);
  assert(gas.priceProposal(bob.access,record.stamp,[]).error);
  assert.equal(gas.priceProposal(bob.access,bobDoc.stamp,[1,2])[1].total,quote(bobDoc,[1,2])[1].total);
  assert(!/"(?:mat|lab|rate|lines|amount|terms)":/.test(JSON.stringify(gas.priceProposal(bob.access,bobDoc.stamp,[1,2]))));
  console.log('Two unrelated clients, mixed revision stamps and protected room-only totals passed.');
  const previousFetch=globalThis.fetch;
  let downloads=0;
  globalThis.fetch=async (u:any)=>{
    assert(u.startsWith('v2/planreader/'));
    if(u.endsWith('/pack.json'))downloads++;
    return new Response(readFileSync(u));
  };
  const sourceDir='v2-src/public/planreader/cmaps/';
  const maps=readdirSync(sourceDir).filter(x=>x.endsWith('.bcmap'));
  const Source=planBinaries('v2/planreader/');
  const reader=new Source();
  for(const filename of maps)assert.deepEqual(Buffer.from(await reader.fetch({kind:'cMapUrl',filename})),readFileSync(sourceDir+filename));
  assert.equal(downloads,1);
  for(const [kind,filename,file] of [['standardFontDataUrl','FoxitFixed.pfb','standard_fonts/FoxitFixed.pfb'],['wasmUrl','openjpeg.wasm','wasm/openjpeg.wasm']]){
    assert.deepEqual(Buffer.from(await reader.fetch({kind,filename})),readFileSync('v2/planreader/'+file));
  }
  globalThis.fetch=previousFetch;
  console.log('Verified '+maps.length+' PDF character maps in the upload, delayed loading, a standard font and the JPEG 2000 decoder.');
  const inApp=JSON.parse(readFileSync('v2/proposal-setup.json','utf8'));
  assert.equal(readFileSync('v2/sample-proposal.html','utf8'),readFileSync('example/Studio_Proposal_Demo.html','utf8'));
  const guide=readFileSync('START_HERE.html','utf8');
  const embeddedDemo=JSON.parse(guide.match(/const example=(.*);\n/)![1]);
  assert.equal(Buffer.from(embeddedDemo,'base64').toString('utf8'),readFileSync('example/Studio_Proposal_Demo.html','utf8'));
  const embedded=JSON.parse(guide.match(/const files=(.*);\n/)![1]);
  for(const name of ['Code.gs','Client.html','appsscript.json']){
    assert.equal(inApp[name],readFileSync('apps-script/'+name,'utf8'));
    assert.equal(Buffer.from(embedded[name],'base64').toString('utf8'),readFileSync('apps-script/'+name,'utf8'));
  }
  console.log('The installation guide contains the same sample viewer and identical copies of all three Apps Script files.');
  console.log('Private Drive publishing and Apps Script reader passed mock create, read, update, stale version, locking, page isolation, rotate, revoke, expiry and privacy checks.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
