/* M.A.S.A. Advanced Lab Engine — deterministic, client-side screening calculations. */
(function(root){
  "use strict";
  const finite = (v,n)=>{const x=Number(v); if(!Number.isFinite(x)) throw new Error(n+" must be a finite number"); return x;};
  const positive = (v,n,allowZero=false)=>{const x=finite(v,n); if(allowZero?x<0:x<=0) throw new Error(n+(allowZero?" must be >= 0":" must be > 0")); return x;};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const erf=x=>{const s=x<0?-1:1; x=Math.abs(x); const t=1/(1+0.3275911*x); const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x); return s*y;};
  const phi=z=>0.5*(1+erf(z/Math.SQRT2));
  function calculate(id,v){
    switch(id){
      case "aal": {const p=positive(v.annualProbability,"Annual probability",true), loss=positive(v.loss,"Loss",true); if(p>1) throw new Error("Annual probability must be between 0 and 1"); return {value:p*loss,unit:v.currency||"currency/year",formula:"AAL = p × L",notes:"Single-event screening approximation. For multiple mutually exclusive or dependent events, sum event-specific annualized losses consistently."};}
      case "poisson": {const lam=positive(v.rate,"Annual event rate",true), t=positive(v.years,"Time horizon"); return {value:1-Math.exp(-lam*t),unit:"probability",formula:"P(N≥1 in T) = 1 − exp(−λT)",notes:"Homogeneous Poisson process assumption; event rate is stationary and events are independent."};}
      case "riskindex": {const h=clamp(positive(v.hazard,"Hazard score",true),0,1),e=clamp(positive(v.exposure,"Exposure score",true),0,1),u=clamp(positive(v.vulnerability,"Vulnerability score",true),0,1),c=clamp(positive(v.capacity,"Capacity score",true),0,1); return {value:h*e*u*(1-c),unit:"normalized index (0–1)",formula:"R* = H × E × V × (1 − C)",notes:"Illustrative normalized index; the four inputs require defensible scales and calibration before operational use."};}
      case "rational": {const C=clamp(positive(v.runoff,"Runoff coefficient",true),0,1), I=positive(v.intensity,"Rainfall intensity"), A=positive(v.area,"Catchment area"); return {value:0.00278*C*I*A,unit:"m³/s",formula:"Q = 0.00278 C I A  (I: mm/h, A: ha)",notes:"Rational method peak-flow screening; suitable area, duration, return period and local method requirements must be checked."};}
      case "ci": {const mean=finite(v.mean,"Sample mean"),sd=positive(v.sd,"Sample standard deviation",true),n=positive(v.n,"Sample size"); if(!Number.isInteger(n)||n<2) throw new Error("Sample size must be an integer ≥ 2"); const m=1.96*sd/Math.sqrt(n); return {value:mean,unit:"mean; 95% normal-approximation CI",lower:mean-m,upper:mean+m,formula:"x̄ ± 1.96 s / √n",notes:"Normal approximation; use a t critical value for small samples and verify independence / sampling design."};}
      case "samplesize": {const z=positive(v.z,"Z critical value"),sd=positive(v.sd,"Expected standard deviation"),e=positive(v.error,"Target margin of error"); return {value:Math.ceil((z*sd/e)**2),unit:"minimum observations",formula:"n = (Zσ / E)², rounded up",notes:"Simple random sample for a mean with known/planning SD; finite population, design effect and nonresponse may change n."};}
      case "cv": {const mean=finite(v.mean,"Mean"),sd=positive(v.sd,"Standard deviation",true); if(mean===0) throw new Error("Mean cannot be zero"); return {value:100*sd/Math.abs(mean),unit:"%",formula:"CV = 100 s / |x̄|",notes:"Meaningful for ratio-scale variables with nonzero mean; interpret carefully for signed or near-zero means."};}
      case "fragility": {const im=positive(v.im,"Intensity measure"),median=positive(v.median,"Median capacity"),beta=positive(v.beta,"Lognormal dispersion"); const z=Math.log(im/median)/beta; return {value:phi(z),unit:"probability of exceedance",formula:"P(DS ≥ ds | IM) = Φ[ ln(IM/θ) / β ]",notes:"Lognormal fragility model; median capacity θ and dispersion β must be empirically or structurally justified."};}
      case "cascade": {const p=clamp(positive(v.p,"Initiating event probability",true),0,1),q=clamp(positive(v.q,"Conditional propagation probability",true),0,1),n=positive(v.steps,"Propagation steps"); if(!Number.isInteger(n)) throw new Error("Propagation steps must be an integer"); return {value:p*Math.pow(q,n),unit:"path probability",formula:"P(path) = P(A₀) × ∏ P(Aᵢ|Aᵢ₋₁); homogeneous case p qⁿ",notes:"Single-path conditional chain only; a real dependency network needs branching, shared causes and dependence modelling."};}
      case "paint": {const area=positive(v.area,"Area"),dft=positive(v.dft,"Target DFT"),vs=positive(v.vs,"Volume solids (%)")/100,te=positive(v.te,"Transfer efficiency (%)")/100; if(vs>1||te>1) throw new Error("VS and transfer efficiency must be ≤ 100%"); const theoretical=area*dft/(1000*vs),practical=theoretical/te; return {value:practical,unit:"litres (practical)",theoretical,coverage:1000*vs/dft,formula:"Vₜ = A·DFT/(1000·VS); Vₚ = Vₜ/TE",notes:"Assumes uniform dry-film thickness and volume-solids fraction; practical loss model uses transfer efficiency only. Add stripe coat, roughness and packaging allowances separately."};}
      case "wft": {const dft=positive(v.dft,"Target DFT"),vs=positive(v.vs,"Volume solids (%)")/100; if(vs>1) throw new Error("Volume solids must be ≤ 100%"); return {value:dft/vs,unit:"µm WFT",formula:"WFT = DFT / VSfraction",notes:"Ideal wet-film estimate before thinner addition and substrate/roughness effects."};}
      case "dewpoint": {const t=finite(v.temp,"Air temperature"),rh=positive(v.rh,"Relative humidity"); if(rh>100) throw new Error("Relative humidity must be ≤ 100%"); const a=17.62,b=243.12,g=Math.log(rh/100)+a*t/(b+t),dp=b*g/(a-g); return {value:dp,unit:"°C dew point",formula:"γ = ln(RH/100) + aT/(b+T); Td = bγ/(a−γ)",notes:"Magnus approximation over typical atmospheric temperature ranges; confirm instrument calibration and project specification."};}
      case "salt": {const c=positive(v.conc,"Extract concentration",true),vol=positive(v.volume,"Extraction volume"),area=positive(v.area,"Test area"); return {value:c*vol/area,unit:"mg/m²",formula:"Salt loading = C(mg/L) × V(L) / A(m²)",notes:"Assumes reported concentration is mg/L and extraction recovery is representative; blank correction and method requirements apply."};}
      case "abrasive": {const area=positive(v.area,"Blast area"),rate=positive(v.rate,"Abrasive consumption rate"); return {value:area*rate,unit:"kg abrasive",formula:"M = A × r",notes:"Rate is project-specific and depends on abrasive, profile, steel condition, recovery, nozzle, pressure and containment."};}
      case "beam": {const w=positive(v.w,"Uniform load (kN/m)",true),L=positive(v.L,"Span (m)"); return {value:w*L*L/8,unit:"kN·m",formula:"Mmax = wL²/8",notes:"Simply supported beam with full-span uniform load; excludes self-weight unless included in w and is not a code design check."};}
      case "deflection": {const w=positive(v.w,"Uniform load (kN/m)",true),L=positive(v.L,"Span (m)"),E=positive(v.E,"Elastic modulus (kN/m²)"),I=positive(v.I,"Second moment of area (m⁴)"); return {value:5*w*Math.pow(L,4)/(384*E*I)*1000,unit:"mm",formula:"δmax = 5wL⁴/(384EI)",notes:"Linear elastic Euler–Bernoulli beam, simply supported, full-span UDL; check units, shear deformation and serviceability criteria."};}
      case "concrete": {const L=positive(v.L,"Length"),b=positive(v.b,"Width"),h=positive(v.h,"Depth"); return {value:L*b*h,unit:"m³",formula:"V = L × b × h",notes:"Geometric net volume; add waste, overbreak, openings and placement allowances separately."};}
      case "rebar": {const d=positive(v.d,"Bar diameter"); return {value:d*d/162,unit:"kg/m (approx.)",formula:"Mass per metre ≈ d²/162",notes:"Nominal steel density approximation for diameter in mm; use certified bar mass and applicable standard for procurement."};}
      case "manning": {const n=positive(v.n,"Manning n"),A=positive(v.area,"Flow area"),R=positive(v.radius,"Hydraulic radius"),S=positive(v.slope,"Energy slope"); return {value:(1/n)*A*Math.pow(R,2/3)*Math.sqrt(S),unit:"m³/s",formula:"Q = (1/n) A R^(2/3) S^(1/2)",notes:"Steady uniform open-channel flow assumption; verify units, roughness, flow regime, freeboard and hydraulic controls."};}
      case "resilience": {const r=["robustness","redundancy","resourcefulness","rapidity"].map(k=>clamp(positive(v[k],k,true),0,5)); return {value:r.reduce((a,b)=>a+b,0)/20,unit:"normalized 0–1 index",formula:"RI = (R₁ + R₂ + R₃ + R₄) / 20",notes:"Equal-weight illustrative 0–5 scoring. Define observable indicators, evidence, stakeholder weights and uncertainty before comparing systems."};}
      case "npv": {const cost=positive(v.cost,"Initial cost",true),benefit=positive(v.benefit,"Annual benefit",true),r=positive(v.rate,"Discount rate",true)/100,n=positive(v.years,"Analysis period"); if(n>100||!Number.isInteger(n)) throw new Error("Analysis period must be an integer from 1 to 100"); let pv=0; for(let t=1;t<=n;t++) pv+=benefit/Math.pow(1+r,t); return {value:pv-cost,unit:v.currency||"currency (NPV)",benefitCostRatio:cost===0?null:pv/cost,formula:"NPV = −C₀ + Σ Bₜ/(1+r)ᵗ",notes:"Constant annual benefit, end-of-year cash flows, no residual value or O&M unless included; perform sensitivity and distributional analysis."};}
      case "loop": {const gains=[v.a,v.b,v.c].map((x,i)=>finite(x,"Link gain "+(i+1))),g=gains.reduce((a,b)=>a*b,1); return {value:g,unit:"signed loop gain",formula:"Gloop = ∏ gᵢ",notes:"A reinforcing/balancing polarity indicator for a signed loop; magnitude alone does not establish system stability."};}
      case "stockflow": {const s=finite(v.stock,"Initial stock"),inflow=finite(v.inflow,"Inflow per time"),outflow=finite(v.outflow,"Outflow per time"),t=positive(v.time,"Time interval",true); return {value:s+(inflow-outflow)*t,unit:"stock at end of interval",formula:"S(t+Δt) = S(t) + (inflow − outflow)Δt",notes:"Forward Euler one-step approximation with constant rates; use smaller time steps or numerical integration for dynamic rates."};}
      default: throw new Error("Unknown calculator: "+id);
    }
  }
  function topsis(matrix,weights,directions){
    if(!Array.isArray(matrix)||matrix.length<2||!Array.isArray(matrix[0])||matrix[0].length<2) throw new Error("TOPSIS needs at least two alternatives and two criteria");
    const m=matrix.length,n=matrix[0].length;
    if(matrix.some(r=>!Array.isArray(r)||r.length!==n||r.some(x=>!Number.isFinite(Number(x))))) throw new Error("Decision matrix must be rectangular and numeric");
    if(weights.length!==n||directions.length!==n) throw new Error("Weights and directions must match criteria count");
    const w=weights.map(Number); if(w.some(x=>!Number.isFinite(x)||x<0)||w.reduce((a,b)=>a+b,0)<=0) throw new Error("Weights must be non-negative and sum to > 0");
    const sw=w.reduce((a,b)=>a+b,0); for(let j=0;j<n;j++) w[j]/=sw;
    const den=Array.from({length:n},(_,j)=>Math.sqrt(matrix.reduce((s,r)=>s+Number(r[j])**2,0)));
    if(den.some(x=>x===0)) throw new Error("A criterion column cannot be all zero");
    const v=matrix.map(r=>r.map((x,j)=>Number(x)/den[j]*w[j]));
    const best=Array.from({length:n},(_,j)=>directions[j]==="cost"?Math.min(...v.map(r=>r[j])):Math.max(...v.map(r=>r[j])));
    const worst=Array.from({length:n},(_,j)=>directions[j]==="cost"?Math.max(...v.map(r=>r[j])):Math.min(...v.map(r=>r[j])));
    return v.map((r,i)=>{const dp=Math.sqrt(r.reduce((s,x,j)=>s+(x-best[j])**2,0)),dm=Math.sqrt(r.reduce((s,x,j)=>s+(x-worst[j])**2,0));return {alternative:i+1,distanceBest:dp,distanceWorst:dm,score:dp+dm===0?0.5:dm/(dp+dm)};}).sort((a,b)=>b.score-a.score);
  }
  function parseCsv(text){
    const lines=String(text).trim().split(/\r?\n/); if(lines.length<2) throw new Error("CSV needs a header and at least one row");
    const headers=lines[0].split(",").map(x=>x.trim().toLowerCase().replace(/^["']|["']$/g,""));
    const lat=headers.findIndex(x=>["lat","latitude","y"].includes(x)),lon=headers.findIndex(x=>["lon","lng","longitude","x"].includes(x));
    if(lat<0||lon<0) throw new Error("CSV must include latitude and longitude/lon columns");
    const features=[];
    for(const line of lines.slice(1)){if(!line.trim())continue;const cells=line.split(",").map(x=>x.trim().replace(/^["']|["']$/g,""));const y=Number(cells[lat]),x=Number(cells[lon]);if(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(y)<=90&&Math.abs(x)<=180){const p={};headers.forEach((h,i)=>p[h]=cells[i]??"");features.push({type:"Feature",geometry:{type:"Point",coordinates:[x,y]},properties:p});}}
    return {type:"FeatureCollection",features};
  }
  function ahpWeights(a){
    if(!Array.isArray(a)||a.length<2||a.some(r=>!Array.isArray(r)||r.length!==a.length))throw new Error("AHP matrix must be square with at least two criteria");
    const n=a.length;
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=Number(a[i][j]);if(!Number.isFinite(x)||x<=0)throw new Error("AHP comparisons must be positive");if(Math.abs(x*Number(a[j][i])-1)>0.03)throw new Error("AHP matrix must be reciprocal (aᵢⱼ ≈ 1/aⱼᵢ)");}
    const gm=a.map(r=>Math.pow(r.reduce((p,x)=>p*Number(x),1),1/n)),sum=gm.reduce((x,y)=>x+y,0),w=gm.map(x=>x/sum);
    const aw=a.map(r=>r.reduce((s,x,j)=>s+Number(x)*w[j],0)),lambda=aw.reduce((s,x,i)=>s+x/w[i],0)/n,ci=n>1?(lambda-n)/(n-1):0,ri={1:0,2:0,3:.58,4:.90,5:1.12,6:1.24,7:1.32,8:1.41,9:1.45,10:1.49}[n]??1.49,cr=ri?ci/ri:0;
    return {weights:w,lambdaMax:lambda,consistencyIndex:ci,consistencyRatio:cr,consistent:cr<=.1};
  }
  function entropyWeights(matrix,directions){
    if(!Array.isArray(matrix)||matrix.length<2||!Array.isArray(matrix[0]))throw new Error("Entropy weighting needs a rectangular matrix");
    const n=matrix[0].length,m=matrix.length;if(n<2||matrix.some(r=>r.length!==n||r.some(x=>!Number.isFinite(Number(x)))))throw new Error("Matrix must be rectangular and numeric");
    if(directions.length!==n)throw new Error("Directions must match criteria");
    const k=1/Math.log(m),d=[];
    for(let j=0;j<n;j++){const col=matrix.map(r=>Number(r[j])),lo=Math.min(...col),hi=Math.max(...col),range=hi-lo;const norm=col.map(x=>range===0?0:(directions[j]==="cost"?(hi-x)/range:(x-lo)/range));const total=norm.reduce((a,b)=>a+b,0);const probs=total===0?norm.map(()=>1/m):norm.map(x=>x/total);const ent=-k*probs.reduce((s,p)=>s+(p>0?p*Math.log(p):0),0);d.push(Math.max(0,1-ent));}
    const total=d.reduce((a,b)=>a+b,0);return total===0?d.map(()=>1/n):d.map(x=>x/total);
  }
  function paretoFront(matrix,directions){
    if(!Array.isArray(matrix)||matrix.length<2||!Array.isArray(matrix[0]))throw new Error("Pareto analysis needs a matrix");
    const n=matrix[0].length;if(directions.length!==n||matrix.some(r=>r.length!==n||r.some(x=>!Number.isFinite(Number(x)))))throw new Error("Matrix/directions mismatch");
    const dominates=(a,b)=>{let strict=false;for(let j=0;j<n;j++){const x=Number(a[j]),y=Number(b[j]);if(directions[j]==="cost"?x>y:x<y)return false;if(x!==y)strict=true;}return strict;};
    return matrix.map((_,i)=>i+1).filter(i=>!matrix.some((r,j)=>j!==i-1&&dominates(r,matrix[i-1])));
  }
  function vikor(matrix,weights,directions,v=.5){
    if(!Array.isArray(matrix)||matrix.length<2||!Array.isArray(matrix[0]))throw new Error("VIKOR needs a decision matrix");
    const m=matrix.length,n=matrix[0].length;
    if(weights.length!==n||directions.length!==n||matrix.some(r=>r.length!==n||r.some(x=>!Number.isFinite(Number(x)))))throw new Error("Matrix, weights and directions must match");
    let w=weights.map(Number);if(w.some(x=>!Number.isFinite(x)||x<0)||w.reduce((a,b)=>a+b,0)<=0)throw new Error("Invalid weights");
    const ws=w.reduce((a,b)=>a+b,0);w=w.map(x=>x/ws);v=Math.max(0,Math.min(1,Number(v)));
    const best=[],worst=[];for(let j=0;j<n;j++){const c=matrix.map(r=>Number(r[j]));best[j]=directions[j]==="cost"?Math.min(...c):Math.max(...c);worst[j]=directions[j]==="cost"?Math.max(...c):Math.min(...c);}
    const rows=matrix.map((r,i)=>{const gaps=r.map((x,j)=>{const range=Math.abs(best[j]-worst[j]);return range===0?0:w[j]*(directions[j]==="cost"?Number(x)-best[j]:best[j]-Number(x))/range;});return{alternative:i+1,S:gaps.reduce((a,b)=>a+b,0),R:Math.max(...gaps)};});
    const smin=Math.min(...rows.map(x=>x.S)),smax=Math.max(...rows.map(x=>x.S)),rmin=Math.min(...rows.map(x=>x.R)),rmax=Math.max(...rows.map(x=>x.R));
    return rows.map(x=>({...x,Q:v*(smax===smin?0:(x.S-smin)/(smax-smin))+(1-v)*(rmax===rmin?0:(x.R-rmin)/(rmax-rmin))})).sort((a,b)=>a.Q-b.Q);
  }
  const api={calculate,topsis,parseCsv,phi,ahpWeights,entropyWeights,paretoFront,vikor}; if(typeof module!=="undefined"&&module.exports) module.exports=api; root.MASALabEngine=api;
})(typeof globalThis!=="undefined"?globalThis:this);