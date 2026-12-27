"use strict";
var Pricing_ = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // v2-src/src/lib/proposalCore.ts
  var proposalCore_exports = {};
  __export(proposalCore_exports, {
    publicView: () => publicView,
    quote: () => quote,
    validateDrops: () => validateDrops
  });
  function validateDrops(s, dropped) {
    const rows = s.tiers[0].rooms.flatMap((r) => r.items);
    if (!Array.isArray(dropped) || dropped.length > rows.length) throw Error("Invalid scope");
    const excluded = new Set(dropped);
    for (const i of excluded) if (!Number.isSafeInteger(i) || i < 0 || !rows[i] || rows[i].locked) throw Error("Invalid scope");
    rows.forEach((it, i) => {
      if (it.parent >= 0 && excluded.has(it.parent) && !excluded.has(i)) throw Error("Linked line required");
    });
    return excluded;
  }
  function quote(s, dropped) {
    const excluded = validateDrops(s, dropped);
    return s.tiers.map((t) => {
      const f = t.terms;
      let subtotal = 0, materials = 0, index = 0;
      const amounts = t.rooms.map((r) => r.items.map((it) => {
        if (excluded.has(index++)) return 0;
        const amount = it.qty * it.rate;
        subtotal += amount;
        if (f.materialGST) materials += it.qty * it.mat;
        return amount;
      }));
      let design = f.designFixed ? f.design : subtotal * f.design / 100;
      let execution = f.execFixed ? f.execution : subtotal * f.execution / 100;
      const gross = subtotal + design + execution, base = f.work ? subtotal : gross;
      const discount = Math.min(base, f.fixed ? f.discount : base * f.discount / 100);
      const net = gross - discount;
      const factor = f.work ? subtotal > 0 ? (subtotal - discount) / subtotal : 1 : gross > 0 ? net / gross : 1;
      const gst = f.gst ? (f.materialGST ? materials * factor : net) * 0.18 : 0;
      const hidden = f.hidden && discount > 0;
      const scale = hidden ? factor : 1;
      if (hidden && !f.work) {
        design *= scale;
        execution *= scale;
      }
      let cursor = 0;
      const rooms = amounts.map((lines, ri) => {
        const total2 = lines.reduce((a, b) => a + b, 0) * scale;
        if (!s.itemised) return { total: total2 };
        return { total: total2, lines: lines.map((amt, i) => {
          if (excluded.has(cursor++)) return null;
          const it = t.rooms[ri].items[i];
          return { amount: amt * scale, rate: it.rate * scale, ...s.split ? { mat: it.mat * scale, lab: it.lab * scale } : {} };
        }) };
      });
      const total = net + gst;
      if (!Number.isFinite(total)) throw Error("Invalid total");
      return {
        rooms,
        design,
        execution,
        combined: f.combined,
        discount: hidden ? 0 : discount,
        gst: f.materialGST && !s.split ? null : gst,
        tax: f.gst,
        total
      };
    });
  }
  function publicView(s) {
    const local = s.itemised && s.tiers.every((t) => !t.terms.hidden && (!t.terms.materialGST || s.split));
    const tiers = s.tiers.map((t) => ({
      title: t.title,
      description: t.description,
      ...local ? { terms: {
        design: t.terms.design,
        designFixed: t.terms.designFixed,
        execution: t.terms.execution,
        execFixed: t.terms.execFixed,
        combined: t.terms.combined,
        discount: t.terms.discount,
        fixed: t.terms.fixed,
        work: t.terms.work,
        hidden: false,
        gst: t.terms.gst,
        materialGST: t.terms.materialGST
      } } : {},
      rooms: t.rooms.map((r) => ({ name: r.name, items: r.items.map((it) => ({
        name: it.name,
        spec: it.spec,
        dim: it.dim,
        qty: it.qty,
        unit: it.unit,
        locked: it.locked,
        parent: it.parent,
        ...local ? { rate: it.rate, ...s.split ? { mat: it.mat, lab: it.lab } : {} } : {}
      })) }))
    }));
    const m = s.meta;
    return {
      meta: { studio: m.studio, project: m.project, client: m.client, date: m.date, revision: m.revision, reference: m.reference, whatsapp: m.whatsapp },
      stamp: s.stamp,
      expires: s.expires,
      itemised: s.itemised,
      split: s.split && s.itemised,
      local,
      tiers,
      start: s.start,
      banner: s.banner,
      pages: s.pages,
      original: quote(s, [])
    };
  }
  return __toCommonJS(proposalCore_exports);
})();

// Public web app. Only these four entry points are callable by a browser.
// The publisher writes directly through authenticated Drive, never through this app.
function doGet(){
  return HtmlService.createHtmlOutputFromFile('Client')
    .setTitle('Interior Dezign Studio · Design proposal')
    .addMetaTag('viewport','width=device-width, initial-scale=1, viewport-fit=cover');
}
// These helpers are private to the Apps Script project. Run verifyStudio_ from
// the editor during setup. It never returns a folder ID, filename or client name.
function requirePrivate_(entry){
  if(entry.isTrashed() || entry.getSharingAccess()!==DriveApp.Access.PRIVATE)throw Error('Unavailable');
  return entry;
}
function folder_(){
  const id=PropertiesService.getScriptProperties().getProperty('PROPOSAL_FOLDER_ID');
  if(!id || !/^[a-zA-Z0-9_-]{10,160}$/.test(id))throw Error('Check PROPOSAL_FOLDER_ID in Project Settings.');
  return requirePrivate_(DriveApp.getFolderById(id));
}
function verifyStudio_(){
  const folder=folder_();
  if(folder.getName()!=='IDS · Preview proposals') throw Error('Select the private folder created by the studio app. Check its name and sharing settings.');
  const html=HtmlService.createHtmlOutputFromFile('Client').getContent();
  if(!html.includes('id="tiers"') || !html.includes('readProposal') || !html.includes('priceProposal'))throw Error('Check the complete Client.html file.');
  console.log('Proposal folder and viewer ready');
}
function denied_(){ return {error:'This proposal is unavailable or has expired. Please request a current link from the studio.'}; }
function hash_(value){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8)
    .map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2)}).join('');
}
function readOne_(folder,name,limit){
  const files=folder.getFilesByName(name);
  if(!files.hasNext())throw Error('Unavailable');
  const file=requirePrivate_(files.next());
  if(files.hasNext()||file.getMimeType()!=='application/json'||file.getSize()>limit)throw Error('Unavailable');
  return JSON.parse(file.getBlob().getDataAsString('UTF-8'));
}
function getSnapshot_(token,stamp){
  if(typeof token!=='string'||!/^[a-zA-Z0-9_-]{32}$/.test(token))throw Error('Unavailable');
  const folder=folder_();
  const s=readOne_(folder,'p_'+hash_(token)+'.json',4500000);
  if(s.schema!==1||typeof s.itemised!=='boolean'||typeof s.split!=='boolean'||(s.split&&!s.itemised)||
     typeof s.stamp!=='string'||!/^[a-zA-Z0-9_-]{32}$/.test(s.stamp)||!Number.isFinite(s.expires)||s.expires<=Date.now()||
     !Array.isArray(s.tiers)||![1,3].includes(s.tiers.length)||!Number.isInteger(s.pages)||s.pages<0||s.pages>15||
     (stamp!==null&&s.stamp!==stamp))throw Error('Unavailable');
  return {folder:folder,s:s};
}
function readProposal(token){
  try{return Pricing_.publicView(getSnapshot_(token,null).s)}catch(e){return denied_()}
}
function priceProposal(token,stamp,excluded){
  try{
    if(typeof stamp!=='string'||!Array.isArray(excluded))return denied_();
    return Pricing_.quote(getSnapshot_(token,stamp).s,excluded);
  }catch(e){return denied_()}
}
function planPage(token,stamp,index){
  try{
    if(typeof stamp!=='string'||!Number.isSafeInteger(index)||index<0)return denied_();
    const entry=getSnapshot_(token,stamp);
    if(index>=entry.s.pages||!/^[\w-]{32}$/.test(entry.s.asset))return denied_();
    const img=readOne_(entry.folder,'a_'+entry.s.asset+'_'+index+'.json',960000).image;
    if(typeof img!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img))return denied_();
    return {image:img};
  }catch(e){return denied_()}
}
