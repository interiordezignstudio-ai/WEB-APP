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
