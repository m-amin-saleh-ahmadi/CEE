'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('calculators.html','utf8');
const match=html.match(/<script>\\s*([\\s\\S]*?)<\\/script>/i);
assert.ok(match,'Inline calculator script must exist');
const elements=new Map();
const document={getElementById(id){if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',addEventListener(){}});return elements.get(id);}};
const sandbox={document,console,Math,Number,String,Error};
sandbox.window=sandbox;
vm.createContext(sandbox);
vm.runInContext(match[1],sandbox,{filename:'CEE/calculators.html:inline-script'});
const set=(id,value)=>{document.getElementById(id).value=String(value);};
const htmlOut=id=>document.getElementById(id).innerHTML;
const numeric=(id,pattern)=>{const s=htmlOut(id);const m=s.match(pattern||/<strong>(?:[^0-9+\\-]*)([+\\-]?[0-9,]+(?:\\.[0-9]+)?)/);assert.ok(m,'Missing numeric output for '+id+': '+s);return Number(m[1].replaceAll(',',''));};
function inputs(values){for(const [k,v] of Object.entries(values))set(k,v);}
function near(a,b,t=1e-8,label='value'){assert.ok(Math.abs(a-b)<=t, label+': '+a+' != '+b);}
function axial(P=100,L=2,A=1000,E=200){inputs({axP:P,axL:L,axA:A,axE:E});sandbox.calcAxial();return numeric('outAxial');}
function beam(w=10,L=6){inputs({bmW:w,bmL:L});sandbox.calcBeam();return numeric('outBeam',/Mmax = ([0-9,]+(?:\\.[0-9]+)?)/);}
function euler(E=200,I=8000000,L=3,K=1,A=5000){inputs({euE:E,euI:I,euL:L,euK:K,euA:A});sandbox.calcEuler();return numeric('outEuler',/Pcr = ([0-9,]+(?:\\.[0-9]+)?)/);}
function stress(s=200,u=80){inputs({stTotal:s,stU:u});sandbox.calcStress();return numeric('outStress',/σ′ = ([+\\-]?[0-9,]+(?:\\.[0-9]+)?)/);}
function consolidation(Tv=.197,H=2,Cv=1e-6){inputs({coTv:Tv,coH:H,coCv:Cv});sandbox.calcConsolidation();return numeric('outConsolidation');}
function hydro(rho=1000,h=0,H=3,b=2){inputs({hyRho:rho,hyH:h,hyHeight:H,hyB:b});sandbox.calcHydro();return numeric('outHydro',/F = ([0-9,]+(?:\\.[0-9]+)?)/);}
function manning(b=8,y=2,z=2,n=.035,S=.001){inputs({maB:b,maY:y,maZ:z,maN:n,maS:S});sandbox.calcManning();return numeric('outManning',/Q = ([0-9,]+(?:\\.[0-9]+)?)/);}
function wc(w=180,c=360){inputs({wcWater:w,wcCement:c});sandbox.calcWC();return numeric('outWC',/w\\/c = ([0-9,]+(?:\\.[0-9]+)?)/);}
function circle(d=100){set('ciD',d);sandbox.calcCircle();return numeric('outCircle',/A = ([0-9,]+(?:\\.[0-9]+)?)/);}
function probability(T=50,n=30){inputs({prT:T,prN:n});sandbox.calcProbability();return numeric('outProbability',/<strong>([0-9,]+(?:\\.[0-9]+)?) %/);}
near(axial(),1,1e-9,'axial extension in mm');
near(axial(-100),-1,1e-9,'axial compression sign');
near(axial(200),2,1e-9,'axial force linearity');
near(axial(100,2,2000),.5,1e-9,'axial area inverse proportionality');
near(axial(100,4),2,1e-9,'axial length proportionality');
near(beam(),45,1e-9,'simply-supported UDL maximum moment');
near(beam(20),90,1e-9,'beam moment load scaling');
near(beam(10,12),180,1e-9,'beam moment span-square scaling');
const pcr=euler();near(pcr,Math.PI**2*200000*8000000/(3000**2)/1000,1e-8,'Euler buckling reference');
near(euler(400),2*pcr,1e-8,'Euler modulus scaling');
near(euler(200,8000000,6),pcr/4,1e-8,'Euler effective-length square scaling');
near(stress(),120,1e-9,'Terzaghi effective stress');
near(stress(200,100),100,1e-9,'effective stress pore-pressure sensitivity');
near(consolidation(),.197*4/1e-6/86400,1e-8,'Terzaghi time factor');
near(consolidation(.394),2*consolidation(),1e-8,'consolidation Tv scaling');
near(consolidation(.197,4),4*consolidation(),1e-8,'consolidation drainage-path square scaling');
near(consolidation(.197,2,2e-6),consolidation()/2,1e-8,'consolidation Cv inverse scaling');
near(hydro(),1000*9.80665*3*3/2/1000,1e-8,'hydrostatic resultant on vertical rectangle');
near(hydro(1000,1,3,2),1000*9.80665*2.5*6/1000,1e-8,'hydrostatic force at submerged depth');
near(manning(),(1/.035)*((8+2*2)*2)*((((8+2*2)*2)/(8+2*2*Math.sqrt(5)))**(2/3))*Math.sqrt(.001),1e-8,'trapezoidal Manning discharge');
near(manning(8,2,2,.035,.004),2*manning(),1e-8,'Manning square-root slope scaling');
near(wc(),.5,1e-12,'water-cement mass ratio');
near(circle(),Math.PI*10000/4,1e-8,'solid circular section area');
near(circle(200),4*circle(),1e-8,'circular area diameter-square scaling');
near(probability(),100*(1-Math.pow(1-1/50,30)),1e-8,'return-period horizon probability');
near(probability(1,30),100,1e-8,'annual certainty limit');
set('axA',0);sandbox.calcAxial();assert.match(htmlOut('outAxial'),/باید عددی مثبت/);
set('bmL',0);sandbox.calcBeam();assert.match(htmlOut('outBeam'),/باید عددی مثبت/);
set('euK',0);sandbox.calcEuler();assert.match(htmlOut('outEuler'),/باید عددی مثبت/);
set('coCv',0);sandbox.calcConsolidation();assert.match(htmlOut('outConsolidation'),/باید عددی مثبت/);
set('hyH',-1);sandbox.calcHydro();assert.match(htmlOut('outHydro'),/عمق لبه بالایی/);
set('maN',0);sandbox.calcManning();assert.match(htmlOut('outManning'),/باید عددی مثبت/);
set('wcCement',0);sandbox.calcWC();assert.match(htmlOut('outWC'),/باید عددی مثبت/);
set('ciD',0);sandbox.calcCircle();assert.match(htmlOut('outCircle'),/باید عددی مثبت/);
set('prN',1.5);sandbox.calcProbability();assert.match(htmlOut('outProbability'),/تعداد صحیح/);
for(const id of ['outAxial','outBeam','outEuler','outStress','outConsolidation','outHydro','outManning','outWC','outCircle','outProbability'])assert.doesNotMatch(htmlOut(id),/NaN|Infinity/,'No non-finite user-visible output in '+id);
console.log('CEE scientific assurance passed: 10 calculators, analytical reference vectors, dimensional scaling properties, boundary checks and finite-output guards.');
