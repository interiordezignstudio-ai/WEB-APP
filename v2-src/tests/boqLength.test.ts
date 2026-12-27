import assert from 'node:assert/strict';
import {convertLength,type MetricUnit} from '../src/lib/boqLength';

function check(raw:string, unit:MetricUnit, inches:string, feet:string) {
  assert.deepEqual(convertLength({raw,unit}),{inches,feet},raw+' '+unit);
}
check('25.4','mm','1','0.083333');
check('304.8','mm','12','1');
check('600','mm','23.622','1.968504');
check('1','m','39.3701','3.28084');
check('2.4','m','94.4882','7.874016');
check('2,400','mm','94.4882','7.874016');
check(' .0254 ','m','1','0.083333');
check('0','m','0','0');
check('0.1','mm','0.0039','0.00032808399');
for(const size of [1,25.4,300,450,600,900,1200,2134,2500,3375,9000,25400]){
  assert.deepEqual(convertLength({raw:String(size),unit:'mm'}),convertLength({raw:String(size/1000),unit:'m'}));
}
for(const raw of ['', ' ','.'])assert.equal(convertLength({raw,unit:'mm'}),null);
for(const raw of ['-20','foo','12m','1,2,3','1.2.3','1e300','NaN','Infinity'])assert.ok(convertLength({raw,unit:'m'})?.error);
console.log('Length conversions, units, precision, grouped values and invalid input checks passed');

import {readPlanLabel,convertPlan} from '../src/lib/boqLength';
const plan=readPlanLabel('3.6 × 3 m','mm')!;
assert.deepEqual(plan,{raw:'3.6',width:'3',unit:'m'});
const result=convertPlan(plan);
assert.equal(result.inches,'141.7323 × 118.1102');
assert.equal(result.feet,'11.811024 × 9.84252');
assert.deepEqual(convertPlan(readPlanLabel('3600MM X 3000mm','m')!),result);
assert.deepEqual(convertPlan(readPlanLabel('3,600 x 3,000','mm')!),result);
assert.equal(convertPlan({raw:'0.0254',unit:'m'}).inches,'1');
assert.equal(convertPlan({raw:'',width:'25.4',unit:'mm'}).inches,'1');
assert.equal(convertPlan({raw:'0',width:'0',unit:'m'}).inches,'0 × 0');
assert.equal(convertPlan({raw:'1',width:'bad',unit:'m'}).inches,undefined);
assert.equal(convertPlan({raw:'1',width:'.',unit:'m'}).inches,undefined);
assert.equal(readPlanLabel('3 m × 100 mm','m'),null);
console.log('Floor plan pairs, single dimensions, unit suffixes and mixed-unit rejection passed');
