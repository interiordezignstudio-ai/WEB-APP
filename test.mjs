import {build} from './v2-src/node_modules/esbuild/lib/main.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const work=mkdtempSync(join(tmpdir(),'ids-'));
try{
  for(const name of ['proposal','furniture','boqLength','calendar','requirements','roomRates','deletedEstimates']){
    const cwd=name==='proposal'?process.cwd():join(process.cwd(),'v2-src');
    const outfile=join(work,name+'.cjs');
    await build({entryPoints:[join(cwd,'tests',name+'.test.ts')],outfile,bundle:true,platform:'node',format:'cjs'});
    execFileSync(process.execPath,[outfile],{cwd,stdio:'inherit'});
  }
}finally{rmSync(work,{recursive:true,force:true})}
