import {useState} from 'react';
import {CIVIL_WORK,includesWork,toggleWork} from './lib/renovation';
import './workPicker.css';

type Props = {
  options:string[];
  selected:string[];
  label:string;
  change?:(items:string[])=>void;
  onItem?:(item:string)=>void;
};
export default function WorkPicker({options,selected,label,change,onItem}:Props) {
  const [expanded,setExpanded]=useState(false);
  const basic=options.filter(name=>!includesWork(CIVIL_WORK,name));
  const available=CIVIL_WORK.filter((name,i)=>expanded||i<3||includesWork(selected,name));
  const pick=(name:string)=>{
    const on=includesWork(selected,name);
    return <button type="button" className={'chip'+(on?' on':'')} key={name} aria-pressed={on}
      onClick={()=>onItem?onItem(name):change?.(toggleWork(selected,name))}>
      {on&&<span aria-hidden="true">✓ </span>}{name}
    </button>;
  };
  return <div className="work-picker">
    <div className="chips" role="group" aria-label={label}>{basic.map(pick)}</div>
    <div className="work-civil">
      <div className="work-heading"><b>Civil &amp; renovation</b>
        {(expanded||available.length<CIVIL_WORK.length)&&<button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
          {expanded?'Show less':'More work +'}
        </button>}
      </div>
      <div className="chips" role="group" aria-label="Civil and renovation work">{available.map(pick)}</div>
    </div>
  </div>;
}
