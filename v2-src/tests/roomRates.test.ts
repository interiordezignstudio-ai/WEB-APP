// Bundle for Node with esbuild from source/v2-src. Only the in-memory sample is written.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {KEYS, addInline, blankInline, roomShowsSplit, roomPrintsSplit, roomRateTotals, summary, setRoomRateView, selectOption,
        renameRoom, moveRoom, duplicateRoom, saveRevision, addRoom, toggleRateMode, setItemNum} from '../src/lib/boq';
import {estimateSpec, comparisonSpec} from '../src/lib/estdoc';
import {specHtml,specPdf} from '../src/lib/docspec';

const fake:any={atob,btoa,dispatchEvent:()=>true};
Object.assign(globalThis,{window:fake});
require(process.cwd()+'/../engine/ids-engine.js');
fake.jspdf=require(process.cwd()+'/../offline/jspdf.umd.min.js');
const mem=new Map<string,string>(), key=fake.IDSEngine.STORAGE_KEY;
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>mem.set(k,v)}});
const versions:any={};
for (const [n,k] of KEYS.entries()) {
  const m=1+n/2;
  const cabinet={id:'unit',desc:'Wall cabinets',specs:'BWP plywood with matte laminate finish',len:6,ht:3,unit:'sq ft',qty:18,rate:1800*m,materialRate:1200*m,labourRate:600*m};
  const fitting={id:'fit',kidOf:'unit',desc:'Installation',labourOnly:true,qty:1,unit:'nos',rate:800*m,labourRate:800*m,materialRate:0};
  versions[k]={title:'Option '+k,groups:[],includeGst:true,gstBasis:'material',designFeeVal:7,
    rooms:[{name:'Kitchen',group:'',items:[cabinet,fitting]},{name:'Living Room',group:'',items:[{...cabinet,id:'other',desc:'TV console'}]}]};
}
const original={boqSeparateRates:false,studioProfile:{bannerHidden:true,footerHidden:true,name:'Studio'},boqs:{
  test:{clientName:'Example',estimateNo:'EST-01',estimateDate:'2026-12-25',showTerms:false,showSpecs:false,showProcess:false,versions,activeVersion:'A',ratesSeparate:true}
}};
const reset=()=>mem.set(key,JSON.stringify(original));
const data=()=>JSON.parse(mem.get(key)!);
const current=()=>data().boqs.test;
const all=()=>KEYS.map(k=>summary(current().versions[k]));
const tables=(spec:any)=>spec.blocks.filter((b:any)=>b.type==='table');
const columns=(b:any,allow=true)=>tables(estimateSpec(data(),'test',b,allow)).map((t:any)=>t.cols.length);
async function run(){
  reset();
  const numbers=all();
  assert.deepEqual(columns(current()),[7,7]);
  assert.equal(roomShowsSplit({},false),false);
  assert.equal(roomShowsSplit({},true),true);
  assert.equal(setRoomRateView('test',0,'split'),true);
  for(const k of KEYS){
    const [kitchen,living]=current().versions[k].rooms;
    assert(roomShowsSplit(kitchen,false));
    assert(!roomPrintsSplit(kitchen));
    assert.deepEqual(living,versions[k].rooms[1]);
    assert.deepEqual(kitchen.items,versions[k].rooms[0].items);
  }
  assert.deepEqual(all(),numbers);
  assert.deepEqual(columns(current()),[7,7]);
  selectOption('test','B');
  setRoomRateView('test',0,'split-pdf');
  selectOption('test','A');
  assert.deepEqual(all(),numbers);
  assert.deepEqual(columns(current()),[9,7]);
  assert.deepEqual(columns(current(),false),[7,7]);
  const opts=estimateSpec(data(),'test',current()), comparison=comparisonSpec(data(),'test',current());
  const [kitchen,living]=tables(opts);
  assert.deepEqual(kitchen.rows[0].cells.slice(-4),['₹1,200','₹600','₹1,800','₹32,400']);
  assert.equal(kitchen.rows[1].cells[5],'₹0');
  assert.equal(kitchen.rows[1].cells[6],'₹800');
  for(const t of [kitchen,living]){
    assert.equal(t.cols.reduce((s:number,c:any)=>s+c.w,0),186);
    assert(t.rows.every((r:any)=>r.cells.length===t.cols.length));
  }
  const compRows=tables(comparison)[0].rows;
  assert(compRows[2].cells[1].sub.includes('Material ₹21,600'));
  assert(compRows[2].cells[1].sub.includes('Labour ₹11,600'));
  assert(!compRows[3].cells[1].sub.includes('Labour'));
  const html=await specHtml(data(),opts);
  assert.equal((html.match(/>Labour<\/th>/g)||[]).length,1);
  for(const [name,spec] of [['estimate',opts],['comparison',comparison]] as const){
    const blob=await specPdf(data(),spec);
    assert(blob&&blob.size>1000);
    if(process.argv[2])writeFileSync(process.argv[2]+'/'+name+'-rate-sample.pdf',Buffer.from(await blob.arrayBuffer()));
  }
  // Older rows with only a combined rate must be clearly labelled, never silently repriced.
  const legacy=current();
  const old=legacy.versions.A.rooms[0].items[0];
  delete old.materialRate;delete old.labourRate;
  const legacyLine=tables(estimateSpec(data(),'test',legacy))[0].rows[0].cells;
  assert.deepEqual(legacyLine.slice(-4),['₹1,224','₹576','₹1,800','₹32,400']);
  assert(legacyLine[1].sub.includes('Estimated split'));
  assert(!('materialRate' in old));
  old.materialRate=1200;old.labourRate=200;
  const mismatch=tables(estimateSpec(data(),'test',legacy))[0].rows[0].cells;
  assert.deepEqual(mismatch.slice(-4),['—','—','₹1,800','₹32,400']);
  assert(mismatch[1].sub.includes('Combined rate only'));
  assert(!tables(comparisonSpec(data(),'test',legacy))[0].rows[2].cells[1].sub.includes('Labour'));
  const hidden=current();
  Object.assign(hidden.versions.A,{discountShow:false,discountType:'pct',discountVal:10});
  const discounted=tables(estimateSpec(data(),'test',hidden))[0].rows[0].cells;
  assert.deepEqual(discounted.slice(-4),['₹1,080','₹540','₹1,620','₹29,160']);
  assert.deepEqual(all(),numbers);
  console.log('Passed isolated room pricing, unchanged totals, permissions, discounts, labour-only, HTML, A4 and tier comparison tests');
  saveRevision('test','V2','Scope',{name:'Tester',email:'demo@example.com'});
  renameRoom('test',0,'Pantry');
  moveRoom('test',0,1);
  for(const k of KEYS){
    const [living,pantry]=current().versions[k].rooms;
    assert.equal(pantry.name,'Pantry');assert(roomPrintsSplit(pantry));assert(!roomShowsSplit(living,false));
  }
  duplicateRoom('test',1);
  addRoom('test');
  for(const k of KEYS){
    const rooms=current().versions[k].rooms;
    assert(roomPrintsSplit(rooms[1]));assert(!roomPrintsSplit(rooms[2]));assert(!roomShowsSplit(rooms[3],false));
  }
  setRoomRateView('test',1,'default');
  toggleRateMode(data());
  setRoomRateView('test',0,'combined');
  for(const k of KEYS){
    const [living,pantry]=current().versions[k].rooms;
    assert(!roomShowsSplit(living,true));assert(roomShowsSplit(pantry,true));
    assert(!roomPrintsSplit(pantry));
  }
  reset();const repeat=data();
  for(const k of KEYS)repeat.boqs.test.versions[k].rooms[1].name='Kitchen';
  mem.set(key,JSON.stringify(repeat));setRoomRateView('test',1,'split-pdf');
  assert.deepEqual(columns(current()),[7,9]);
  const repeated=tables(comparisonSpec(data(),'test',current()))[0].rows;
  assert(!repeated[2].cells[1].sub.includes('Labour'));assert(repeated[3].cells[1].sub.includes('Labour'));
  assert.equal(setRoomRateView('test',9,'split'),false);
  reset();setRoomRateView('test',0,'split');setItemNum('test',0,0,'labourRate','650');
  const a=current().versions.A.rooms[0];
  assert.equal(a.items[0].rate,1850);
  assert.equal(roomRateTotals(a).labour,12500);
  assert.equal(current().versions.B.rooms[0].items[0].rate,2700);
  assert.equal(current().versions.C.rooms[0].items[0].rate,3600);
  assert.deepEqual(current().versions.A.rooms[1].items,versions.A.rooms[1].items);
  reset();
  setRoomRateView('test',0,'split');
  const draft={...blankInline(),desc:'Trim',rate:'250',mat:'150',lab:'100',customSplit:true};
  setRoomRateView('test',0,'default');
  addInline('test',0,draft,false);
  const trim=current().versions.A.rooms[0].items.at(-1);
  assert.deepEqual([trim.materialRate,trim.labourRate,trim.rate],[150,100,250]);
  assert(!('customSplit' in trim));
  console.log('Passed estimated, inconsistent and custom draft splits');
  console.log('Passed reorder, duplicate, rename, new room, reset, global default, repeated names and independent tier rate tests');
}
run().catch(err=>{console.error(err);process.exitCode=1});
