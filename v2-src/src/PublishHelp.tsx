import {useState} from 'react';
type Action=Record<string,string>;
export default function PublishHelp({folder}:{folder:string}){
  const [files,fill]=useState<Action>({}),[status,note]=useState(''),[raw,show]=useState('');
  async function load(){
    try{
      const result=await fetch('./proposal-setup.json',{cache:'no-store'});
      if(!result.ok)throw Error();
      const obj=await result.json();
      if(!obj['Code.gs']||!obj['Client.html']||!obj['appsscript.json'])throw Error();
      fill(obj);note('Choose a file to copy its contents.');
    }catch{note('Could not load the script files. Refresh the app and try again.')}
  }
  async function copy(text:string,label:string){
    show('');
    try{await navigator.clipboard.writeText(text);note(label+' copied.')}
    catch{show(text);note('Select the text below and choose Copy.')}
  }
  return <details className="qp-help">
    <summary>Connect Google and set up client links</summary>
    <ol>
      <li>Use your existing studio Drive connection. If you are setting it up for the first time, enable the Drive API and authorise this site address in your web OAuth client.</li>
    </ol>
    <button type="button" className="btn" onClick={()=>copy(location.origin,'Site address')}>Copy site address</button>
    <p>{location.origin}</p>
    <ol start={2}>
      <li>Use Create or find private folder below. Choose the studio account. Keep this folder private and separate from backups.</li>
      <li>Open <a href="https://script.google.com/home" target="_blank" rel="noopener noreferrer">Google Apps Script</a> with the same Google account. Create a separate project. Paste the contents of Code.gs, then create an HTML file named Client and paste Client.html.</li>
      <li>In Project Settings, enable the manifest in the editor. Replace appsscript.json, then add the script property <b>PROPOSAL_FOLDER_ID</b> with your folder ID.</li>
    </ol>
    <div className="qp-row">
      {folder&&<button type="button" className="btn" onClick={()=>copy(folder,'Folder ID')}>Copy folder ID</button>}
      {!files['Code.gs']?<button type="button" className="btn" onClick={load}>Load setup files</button>:
       Object.entries(files).map(([name,body])=><button type="button" key={name} className="btn" onClick={()=>copy(body,name)}>Copy {name}</button>)}
    </div>
    {status&&<p role="status">{status}</p>}
    {raw&&<textarea className="inp full" rows={4} readOnly aria-label="Copy text" onFocus={e=>e.target.select()} value={raw}/>}
    <ol start={5}>
      <li>Save and run <b>verifyStudio_</b> in the editor. Check for “Proposal folder and viewer ready” in the execution log.</li>
      <li>Deploy a new Web app, execute as Me and allow Anyone, including signed-out visitors. Review and approve the script's read permission. The supplied script limits lookups to your proposal folder.</li>
      <li>Save the deployed URL ending in /exec below. Publish a test estimate and open the full generated link in a private browser. Anyone with this link can view this revision until it expires or you revoke it.</li>
    </ol>
  </details>
}
