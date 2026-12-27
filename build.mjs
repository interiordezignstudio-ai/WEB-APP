// Run from this directory after npm ci in v2-src.
import {build} from './v2-src/node_modules/esbuild/lib/main.js';
import {readFileSync as read,writeFileSync as write,mkdirSync,readdirSync,unlinkSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const str=file=>read(file,'utf8');
const b64=file=>read(file).toString('base64');
const bundle=async(path,options={})=>(await build({entryPoints:[path],bundle:true,write:false,format:'iife',target:'es2019',charset:'utf8',legalComments:'none',...options})).outputFiles[0].text;
mkdirSync('apps-script',{recursive:true});mkdirSync('example',{recursive:true});
write('apps-script/Code.gs',await bundle('v2-src/src/lib/proposalCore.ts',{globalName:'Pricing_'})+'\n'+str('client/service.gs'));
const css=str('client/style.css').replace('INTER_DATA',b64('v2-src/src/fonts/inter-latin-wght-normal.woff2')).replace('SERIF_DATA',b64('v2-src/src/fonts/newsreader-latin-wght-normal.woff2'));
const {fixture}=await import('data:text/javascript;base64,'+Buffer.from(await bundle('client/example.js',{format:'esm'})).toString('base64'));
const sample={data:fixture('data:image/jpeg;base64,'+b64('v2-src/public/brand-banner.jpg')),plan:'data:image/svg+xml;base64,'+b64('client/example-plan.svg')};
for(const [mode,output] of [['live','apps-script/Client.html'],['example','example/Studio_Proposal_Demo.html'],['preview','v2-src/public/proposal-preview.html']]){
  const js=await bundle('client/app.js',{minify:true,define:{__MODE__:JSON.stringify(mode),__EXAMPLE__:mode==='example'?JSON.stringify(sample):'null'}});
  const html=str('client/index.html').replace('/* STYLE */',()=>css).replace('/* SCRIPT */',()=>js.replace(/<\/script/gi,'<\\/script'));
  if(mode!=='example'&&html.includes('Baner Residence'))throw Error('Test records in production');
  write(output,html);
}
const setupNames=['Code.gs','Client.html','appsscript.json'];
write('v2-src/public/proposal-setup.json',JSON.stringify(Object.fromEntries(setupNames.map(n=>[n,str('apps-script/'+n)]))));
write('v2-src/public/sample-proposal.html',str('example/Studio_Proposal_Demo.html'));
const mapSource='v2-src/public/planreader/cmaps/';
const mapFiles=readdirSync(mapSource).filter(name=>name.endsWith('.bcmap')).sort();
if(!mapFiles.length)throw Error('Missing PDF character maps');
write(mapSource+'pack.json',JSON.stringify(Object.fromEntries(mapFiles.map(name=>[name,b64(mapSource+name)]))));
execFileSync('npm',['run','build'],{cwd:'v2-src',stdio:'inherit'});
const setupFiles=Object.fromEntries(setupNames.map(name=>[name,b64('apps-script/'+name)]));
write('START_HERE.html',str('client/setup.template.html').replace('/*BUNDLED_FILES*/',JSON.stringify(setupFiles)).replace('/*SAMPLE_DEMO*/',JSON.stringify(b64('example/Studio_Proposal_Demo.html'))));

// Keep the original PDF.js distribution in the editable source. The upload
// includes its licences and a lossless archive of the CMaps.
const cmapDir='v2/planreader/cmaps/';
const tables=readdirSync(cmapDir).filter(name=>name.endsWith('.bcmap')).sort();
if(!tables.length)throw Error('Missing PDF character maps');
if(str(cmapDir+'pack.json')!==str(mapSource+'pack.json'))throw Error('Cannot verify packaged CMaps.');
for(const name of tables)unlinkSync(cmapDir+name);
