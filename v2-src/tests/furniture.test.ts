// Run from source/v2-src with Node and esbuild. Fixture records never touch browser storage.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {blankFurniture,blankLaminate,copyFurniture,furnitureFor,furnitureSources,writeFurniture,partCount,
  groupFurniture,furnitureSpec,furnitureSheet,sampleUrl} from '../src/lib/furniture';
import {specHtml,specPdf} from '../src/lib/docspec';
import {arcRecords} from '../src/lib/archive';
import {selRights} from '../src/lib/selections';
const fake:any={atob,btoa,dispatchEvent:()=>true};
Object.assign(globalThis,{window:fake});
require(process.cwd()+'/../engine/ids-engine.js');
fake.jspdf=require(process.cwd()+'/../offline/jspdf.umd.min.js');
const mem=new Map<string,string>(), key=fake.IDSEngine.STORAGE_KEY;
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>mem.set(k,v)}});
const clients=[{id:'1',name:'Example residence',notes:[{text:'Preserve'}],address:'Baner, Pune'},{id:'2',name:'Other site'}];
const boq={activeVersion:'A',approvedVersion:'B',versions:{
  A:{rooms:[{name:'Living room',items:[{desc:'Console',qty:3,unit:'nos'}]}]},
  B:{rooms:[{name:'Bedroom',items:[{desc:'Wardrobe',len:6,ht:7,qty:42,unit:'sq ft',rate:2200,labourRate:600,specs:'BWP plywood'},{desc:'Installer',labourOnly:true}]}]}}};
const studioProfile={name:'Studio',bannerHidden:true,footerHidden:true};
mem.set(key,JSON.stringify({studioProfile,clients,boqs:{'1':boq}}));
const state=()=>JSON.parse(mem.get(key)!);
const client=()=>state().clients[0];
const items=()=>furnitureFor(client());
async function run(){
  assert(!selRights({canSeeMoney:true}).editSel);
  assert(selRights({canEditBoq:true}).editSel);
  assert.deepEqual(items(),[]);
  assert.equal(furnitureSources(state(),clients[1]).length,0);
  const [approved,other]=furnitureSources(state(),client());
  assert.equal(approved.key,'B');assert.equal(approved.rows.length,1);
  assert.equal(approved.rows[0].qty,1);assert.equal(other.rows[0].qty,3);
  assert(!('rate' in approved.rows[0]));
  const draft={...blankFurniture(),...approved.rows[0],notes:'Soft-close shutters, brass pulls'};
  assert(writeFurniture('1',blankFurniture()));
  assert(writeFurniture('1',{...draft,qty:0}));
  assert(writeFurniture('1',{...draft,laminates:[{...blankLaminate(),thickness:'-1'}]}));
  draft.laminates=[{...blankLaminate(),brand:'Sample collection',code:'0047',shade:'Natural oak',thickness:'1',finish:'Wood grain'},
    {...blankLaminate('Inner lining'),brand:'Sample collection',code:'0035',shade:'Ivory',thickness:'0.8',finish:'Matte'}];
  assert.equal(writeFurniture('1',draft),'');
  const original=items()[0];
  assert.equal(original.laminates[0].code,'0047');
  assert.equal(writeFurniture('1',{...original,name:'Sliding wardrobe'},original),'');
  assert(writeFurniture('1',null,original));
  const copy=copyFurniture(items()[0]);copy.name='Bedside table';copy.qty=2;copy.room=' bedroom ';
  copy.size='18 × 15 × 20 in';copy.laminates[0].code='0049';copy.notes='';
  assert.notEqual(original.laminates[0].id,copy.laminates[0].id);
  assert.equal(writeFurniture('1',copy),'');
  assert.equal(items()[0].laminates[0].code,'0047');
  assert.equal(items()[1].room,'Bedroom');assert.equal(partCount(items()),3);
  assert.equal(writeFurniture('1',{...blankFurniture(),...other.rows[0]}),'');
  assert.equal(groupFurniture(items()).size,2);
  assert.deepEqual(state().boqs['1'],boq);assert.deepEqual(state().clients[1],clients[1]);
  assert.deepEqual(client().notes,clients[0].notes);
  assert.equal(furnitureSheet(client()).length,5);
  assert.deepEqual(arcRecords(state(),client()).client.furnitureList,items());
  assert(!sampleUrl('https://example.org/image.png'));
  const spec=furnitureSpec(client());
  const html=await specHtml(state(),spec);
  for (const label of ['Inner lining','0035','0047','Bedroom','Matte','Not specified','Living room']) assert(html.includes(label),label);
  assert(!html.includes('₹')&&!html.includes('Other site'));
  const partial=furnitureSpec(client(),items().slice(0,1));
  assert(!JSON.stringify(partial).includes('Living room'));
  const withPhoto=copyFurniture(items()[0]);
  withPhoto.laminates[0].photo='data:image/jpeg;base64,AA==';
  for(const t of [...spec.blocks,...furnitureSpec(client(),[withPhoto]).blocks])if(t.type==='table'){
    assert.equal(t.cols.reduce((acc,col)=>acc+col.w,0),186);
    assert(t.rows.every(row=>row.cells.length===t.cols.length));
  }
  const pdf=await specPdf(state(),spec);
  assert(pdf&&pdf.size>1200);
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(await pdf.arrayBuffer()));
  // Existing client records have no piece image. Keep the surface photos
  // independent when adding, copying, replacing or removing a furniture image.
  const old=state();
  delete old.clients[0].furnitureList[0].photo;
  mem.set(key,JSON.stringify(old));
  assert.equal(items()[0].photo,undefined);
  assert.deepEqual(furnitureSpec(client()).blocks,spec.blocks);
  const png=(size:number)=>'data:image/png;base64,'+readFileSync(process.cwd()+'/../icon-'+size+'.png').toString('base64');
  const piece=png(192),sample=png(512);
  const first=items()[0];
  assert.equal(writeFurniture('1',{...first,photo:piece},first),'');
  assert.equal(items()[0].photo,piece);
  const justPiece=furnitureSpec(client());
  const clone=copyFurniture(items()[0]);
  assert.equal(clone.photo,piece);clone.photo='';assert.equal(items()[0].photo,piece);
  const both=items()[0];
  both.laminates[0].photo=sample;
  assert.equal(writeFurniture('1',both,items()[0]),'');
  const combined=furnitureSpec(client());
  const rendered=await specHtml(state(),combined);
  assert.equal(rendered.split(piece).length,2);
  assert.equal(rendered.split(sample).length,2);
  assert(!JSON.stringify(furnitureSheet(client())).includes('base64'));
  assert.equal(arcRecords(state(),client()).client.furnitureList[0].photo,piece);
  assert(!furnitureFor(state().clients[1]).length);
  for(const schedule of [combined,justPiece]){
    const tables=schedule.blocks.filter(t=>t.type==='table');
    assert.equal(tables.length,2);
    assert.equal(tables[0].cols[0].label,'Photo');
    assert.equal(tables[0].rows[0].cells[0],piece);
    assert.equal(tables[0].rows[1].cells[0],'');
    assert.equal(tables[1].cols[0].label,'Furniture');
    for(const t of tables){
      assert.equal(t.cols.reduce((sum,c)=>sum+c.w,0),186);
      assert(t.rows.every(r=>r.cells.length===t.cols.length));
    }
  }
  class LocalImage {
    nodeType=1;nodeName='IMG';naturalWidth=192;naturalHeight=192;url='';onload?:()=>void;
    set src(v:string){this.url=v;this.onload?.()}
    get src(){return this.url}
    hasAttribute(k:string){return k==='src'}
    getAttribute(k:string){return k==='src'?this.url:null}
  }
  Object.assign(globalThis,{Image:LocalImage});
  const photoPdf=await specPdf(state(),combined);
  assert(photoPdf);
  const bytes=Buffer.from(await photoPdf.arrayBuffer());
  assert((bytes.toString('latin1').match(/\/Subtype\s*\/Image/g)||[]).length>=2,'Expected embedded photos in PDF');
  if(process.argv[2])writeFileSync(process.argv[2]+'.images.pdf',bytes);
  for(const value of [sample,'','https://example.com/a.jpg']){
    const current=items()[0];
    assert.equal(writeFurniture('1',{...current,photo:value},current),'');
    assert.equal(items()[0].photo,value===sample?sample:'');
    assert.equal(items()[0].laminates[0].photo,sample);
    assert.deepEqual(state().boqs['1'],boq);
  }
  console.log('Furniture image tests passed for legacy records, copies, two independent images, PDF embedding, replacement and removal.');
  assert.equal(writeFurniture('1',null,items()[1]),'');assert.equal(items().length,2);
  assert(!writeFurniture('1',{...items()[0],laminates:[]},items()[0]));
  assert.equal(items()[0].laminates.length,0);
  console.log('Furniture tests passed: project isolation, BOQ copies, laminate codes, quantity, edit conflicts, archive, HTML and A4 PDF.');
}
run().catch(e=>{console.error(e);process.exitCode=1});
