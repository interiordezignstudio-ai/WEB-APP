import {useEffect, useRef, useState, type MutableRefObject} from 'react';
import {Icon} from './icons';
import {convertPlan, readPlanLabel, type LengthDraft} from './lib/boqLength';
import Dialog from './ui/Dialog';
import {LiveValue} from './ui/StudioMotion';
import './boqConvert.css';

type Props = {draft:MutableRefObject<LengthDraft>; close:()=>void; standalone?:boolean};
const units = {mm:'Millimetres', m:'Metres'};
const mobile = '(max-width:767px)';

export default function BoqConvert({draft,close,standalone}:Props) {
  const [inline,setInline] = useState(()=>!standalone && matchMedia(mobile).matches);
  const [value,setValue] = useState(draft.current);
  const [notice,setNotice] = useState('');
  const lengthField = useRef<HTMLInputElement>(null);
  const widthField = useRef<HTMLInputElement>(null);
  const active = useRef<'raw'|'width'>('raw');
  const attempt = useRef(0);
  const {unit} = value;
  const result = convertPlan(value);
  const label = units[unit];
  useEffect(()=>{
    if (standalone) return;
    const query=matchMedia(mobile);
    const adapt=()=>setInline(query.matches);
    query.addEventListener('change',adapt);
    return ()=>query.removeEventListener('change',adapt);
  },[standalone]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(''),2400);
    return ()=>clearTimeout(timer);
  },[notice]);
  function change(patch:Partial<LengthDraft>) {
    attempt.current++;
    setNotice('');
    draft.current={...draft.current,...patch};
    setValue(draft.current);
  }
  const entry=(key:'raw'|'width')=>{
    const length=key==='raw', name=length?'Length':'Width', field=length?lengthField:widthField;
    return <div className="bc-dimension">
      <label htmlFor={'bc-'+key}>{name}{!length&&<span> (optional)</span>}</label>
      <div className="bc-entry">
        <input id={'bc-'+key} ref={field} aria-label={name+' in '+label.toLowerCase()} inputMode="decimal" autoComplete="off" spellCheck={false}
          placeholder={length?(unit==='m'?'3.6':'3600'):(unit==='m'?'3.0':'3000')} value={value[key]||''}
          aria-invalid={length?result.lengthError:result.widthError}
          onChange={e=>{const text=e.target.value; change(readPlanLabel(text,unit)??{[key]:text})}}
          onFocus={e=>{active.current=key;e.currentTarget.select()}}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(length)widthField.current?.focus();else e.currentTarget.blur()}}}/>
        {value[key]?<button type="button" aria-label={'Clear '+name.toLowerCase()} onClick={()=>{change({[key]:''});field.current?.focus()}}><Icon name="close" size={17}/></button>:<span>{unit}</span>}
      </div>
    </div>;
  };
  async function copy(number:string, name:string, node:HTMLElement|null) {
    const current=++attempt.current;
    try {
      await navigator.clipboard.writeText(number);
      if(current===attempt.current)setNotice(name+' copied');
    } catch {
      if(current!==attempt.current)return;
      if(node){
        const range=document.createRange();
        range.selectNodeContents(node);
        const selection=window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setNotice('Select the number and choose Copy.');
    }
  }
  const row=(name:string,number:string|undefined,symbol:string)=>{
    const done=notice===name+' copied';
    return <div className="bc-number">
      <div><span>{name}</span>
        <div className="bc-value"><b><LiveValue value={number??'—'}/></b> <span>{symbol}</span></div>
      </div>
      <button type="button" className="btn" aria-label={'Copy '+name.toLowerCase()} disabled={!number}
        onClick={e=>number&&copy(number,name,e.currentTarget.parentElement?.querySelector('b')??null)}>
        <Icon name={done?'checkmark':'lengthCopy'} size={16}/>{done?'Copied':'Copy'}
      </button>
    </div>;
  };
  const content=<section className={'boq-convert'+(inline?' card':'')} aria-label="Length converter">
    {inline&&<h2><Icon name="length" size={21}/>Floor plan converter</h2>}
    <div className="bc-unit" role="group" aria-label="Input unit" data-unit={unit}>
      {(['m','mm'] as const).map(u=><button type="button" key={u} aria-pressed={unit===u} onClick={()=>change({unit:u})}>{units[u]}</button>)}
    </div>
    <div className="bc-pair">{entry('raw')}{entry('width')}</div>
    {result?.error&&<div className="bc-error" role="alert">{result.error}</div>}
    <div className="bc-presets" role="group" aria-label="Common sizes">
      {(unit==='mm'?['450','600','900','1200']:['2.4','3','3.6','4.2']).map(n=><button type="button" key={n} onClick={()=>change({[active.current]:n})}>{n} {unit}</button>)}
    </div>
    <div className="bc-results" data-pair={result.pair} aria-live="polite" aria-atomic="true">
      {row('Inches',result?.inches,'in')}
      {row('Decimal feet',result?.feet,'ft')}
    </div>
    <p role="status">{notice||(result.pair?'Length × width. Use decimal feet in BOQ fields marked ft.':'Enter one length or paste a pair like 3.6 × 3 m. Use decimal feet in BOQ fields marked ft.')}</p>
  </section>;
  return inline?content:<Dialog title="Floor plan converter" onClose={close}>{content}</Dialog>;
}
