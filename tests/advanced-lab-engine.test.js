const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../assets/js/advanced-lab-engine.js');
test('AAL and Poisson calculations',()=>{
 assert.equal(E.calculate('aal',{annualProbability:0.02,loss:100000}).value,2000);
 assert.ok(Math.abs(E.calculate('poisson',{rate:0.1,years:10}).value-(1-Math.exp(-1)))<1e-12);
});
test('coating volume and WFT use volume-solids fraction',()=>{
 const p=E.calculate('paint',{area:1250,dft:400,vs:65,te:70});
 assert.ok(Math.abs(p.theoretical-769.230769)<1e-5);
 assert.ok(Math.abs(p.value-1098.901099)<1e-5);
 assert.equal(E.calculate('wft',{dft:400,vs:65}).value,400/0.65);
});
test('Manning and beam formulae',()=>{
 assert.equal(E.calculate('beam',{w:10,L:6}).value,45);
 assert.ok(E.calculate('manning',{n:0.03,area:2,radius:0.5,slope:0.001}).value>0);
});
test('TOPSIS ranks an alternative with superior benefit and lower cost',()=>{
 const r=E.topsis([[9,2],[5,7],[7,4]],[0.5,0.5],['benefit','cost']);
 assert.equal(r[0].alternative,1);
});
test('CSV parser maps lat/lon to GeoJSON',()=>{
 const g=E.parseCsv('name,latitude,longitude\nA,52.5,13.4');
 assert.equal(g.features.length,1); assert.deepEqual(g.features[0].geometry.coordinates,[13.4,52.5]);
});
test('invalid inputs fail closed',()=>{
 assert.throws(()=>E.calculate('wft',{dft:100,vs:120}));
 assert.throws(()=>E.topsis([[1,2],[3,4]],[0,0],['benefit','cost']));
});
test('AHP reciprocal matrix returns weights and consistency ratio',()=>{
 const r=E.ahpWeights([[1,2],[0.5,1]]);
 assert.ok(Math.abs(r.weights[0]-2/3)<1e-8);
 assert.equal(r.consistencyRatio,0);
 assert.equal(r.consistent,true);
});
test('Entropy weights are normalized',()=>{
 const w=E.entropyWeights([[1,3],[2,2],[3,1]],['benefit','benefit']);
 assert.ok(Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-10);
 assert.ok(w.every(x=>x>=0));
});
test('Pareto front excludes dominated alternatives',()=>{
 assert.deepEqual(E.paretoFront([[9,4],[8,5],[6,7]],['benefit','cost']),[1]);
});
test('VIKOR returns a complete ordered ranking',()=>{
 const r=E.vikor([[9,2],[6,5],[7,4]],[.5,.5],['benefit','cost']);
 assert.equal(r.length,3);
 assert.ok(r[0].Q<=r[1].Q&&r[1].Q<=r[2].Q);
});

test('VIKOR outputs non-negative normalized regrets',()=>{const r=E.vikor([[9,2],[6,5],[7,4]],[.5,.5],['benefit','cost']);assert.ok(r.every(x=>x.S>=0&&x.R>=0&&x.Q>=0&&x.Q<=1));});
