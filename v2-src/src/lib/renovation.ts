// "Civil Work" is also a stored first-meeting service. Keep that spelling for old forms.
export const CIVIL_WORK = [
  'Civil Work', 'Tile replacement', 'Wall demolition',
  'New walls / partitions', 'Plastering', 'Floor levelling',
  'Waterproofing', 'Plumbing', 'Electrical work',
  'Kitchen platform', 'Bathroom renovation', 'Debris removal',
];
const norm = (name:string)=>name.trim().toLowerCase();
export const includesWork=(values:string[],name:string)=>values.some(item=>norm(item)===norm(name));
export const workIn=(values:string[])=>CIVIL_WORK.filter(item=>includesWork(values,item));
export const toggleWork=(values:string[],name:string)=>includesWork(values,name)
  ?values.filter(item=>norm(item)!==norm(name)):[...values,name];

// A meeting may change the areas or the renovation services without replacing
// unrelated lead requirements. Keep a later lead edit if the form didn't change it.
type Answers={areas?:string[]; services?:string[]};
export function meetingScope(saved:string[],before:Answers,after:Answers) {
  const choices=(a:Answers)=>[...(a.areas||[]), ...workIn(a.services||[])];
  const old=choices(before), next=choices(after);
  const result=saved.filter(v=>!includesWork(old,v)||includesWork(next,v));
  for(const value of next) {
    if(!includesWork(old,value)&&!includesWork(result,value))result.push(value);
  }
  return result;
}
