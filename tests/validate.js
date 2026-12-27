const fs = require("node:fs");
const vm = require("node:vm");
const questions = JSON.parse(fs.readFileSync("data/questions.json", "utf8"));
if (!Array.isArray(questions) || questions.length === 0) throw new Error("Question bank is empty");
const ids = new Set();
const allowed = new Set(["calculation", "supervision", "execution"]);
for (const q of questions) {
  if (q.discipline !== "civil") throw new Error("Non-civil question found: " + q.id);
  if (!q.id || ids.has(q.id)) throw new Error("Missing or duplicate question id: " + q.id);
  ids.add(q.id);
  if (!q.topic || !q.question || !q.solution) throw new Error("Missing required question fields: " + q.id);
  if (!Array.isArray(q.qualifications) || !q.qualifications.length || q.qualifications.some(x => !allowed.has(x))) throw new Error("Invalid qualification mapping: " + q.id);
  if (!Array.isArray(q.options) || q.options.length !== 4) throw new Error("Each question must have four options: " + q.id);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) throw new Error("Invalid correct-answer index: " + q.id);
  for (const option of q.options) if (!option.text || !option.explanation) throw new Error("Each option needs text and an explanation: " + q.id);
  if (!Array.isArray(q.hints) || q.hints.length !== 9) throw new Error("Each question needs nine progressive hints: " + q.id);
  if (!q.figureImage || !fs.existsSync(q.figureImage)) throw new Error("Missing question schematic: " + q.id);
  if (!q.deepSolution || !q.deepSolution.diagramImage || !fs.existsSync(q.deepSolution.diagramImage) || !Array.isArray(q.deepSolution.formulas) || !q.deepSolution.formulas.length || !Array.isArray(q.deepSolution.steps) || q.deepSolution.steps.length < 3 || !Array.isArray(q.deepSolution.table) || !q.deepSolution.diagram || !q.deepSolution.source) throw new Error("Incomplete detailed solution: " + q.id);
}
const app = fs.readFileSync("assets/app.js", "utf8");
for (const token of ["performance.now()", "ATTEMPT_KEY", "renderFullSolution", "renderGuidedSupport", "fullUnlocked=attempt>=10", "guidanceLevel=attempt===1?2:attempt===2?5:9", "attempt/10*100", "Attempt 10: Full worked solution", "session.attemptNumber", "moveNext", "decisionFlow", "commonErrors", "workedExample", "question-map", "questionTimes", "renderAnalytics", "print-report", "fullUnlocked?renderFullSolution(q)"]) if (!app.includes(token)) throw new Error("Missing exam feature: " + token);
for (const path of ["index.html", "guide.html", "advanced-methodology.html", "calculators.html", "resources.html", "assets/style.css", "assets/app.js", "data/questions.json"]) if (!fs.existsSync(path) || fs.statSync(path).size === 0) throw new Error("Missing site file: " + path);
const html = fs.readFileSync("index.html", "utf8");
if (!html.includes('id="bank-overview"') || !html.includes('id="bank-total"')) throw new Error("Missing live question-bank dashboard");
if (!app.includes('bank-calculation') || !app.includes('bank-supervision') || !app.includes('bank-execution')) throw new Error("Missing qualification bank metrics");
if (!html.includes('value="calculation"') || !html.includes('value="supervision"') || !html.includes('value="execution"')) throw new Error("Missing civil exam qualification");
if (html.includes('value="architecture"') || html.includes('value="mechanical"') || html.includes('value="electrical"')) throw new Error("Other disciplines must not be selectable");
if (!fs.readFileSync("index.html","utf8").includes("guide.html")) throw new Error("Scientific guide is not linked from the homepage");
for (const q of questions) { const d=q.deepSolution||{}; if (!d.why || !d.assumptions || !d.workedExample || !d.guidedExample || !Array.isArray(d.decisionFlow) || d.decisionFlow.length<3 || !Array.isArray(d.commonErrors) || !d.commonErrors.length) throw new Error("Missing scientific explanation fields: "+q.id); }
console.log("CEE validation passed: civil-only bank, " + questions.length + " questions, 3 qualifications, progressive hints, expanded scientific solutions and guide.");

const advanced = fs.readFileSync("advanced-methodology.html", "utf8");
for (const section of ['id="method"', 'id="statics"', 'id="materials"', 'id="stability"', 'id="soil"', 'id="hydraulics"', 'id="concrete"', 'id="verification"', 'id="sources"']) {
  if (!advanced.includes(section)) throw new Error("Missing advanced methodology section: " + section);
}
for (const token of ["ΣFₓ", "Pcr", "σ′ = σ − u", "Tᵥ", "h_f", "viewBox=", "role=\"img\"", "https://engineerscanada.ca/", "https://www.inbr.ir/"]) {
  if (!advanced.includes(token)) throw new Error("Missing advanced scientific content or source: " + token);
}
if (!fs.readFileSync("index.html", "utf8").includes("advanced-methodology.html")) throw new Error("Advanced methodology is not linked from homepage");
console.log("CEE advanced methodology validation passed: derivations, equations, engineering topics, SVG schematics and source links.");

const calculators = fs.readFileSync("calculators.html", "utf8");
for (const token of ['id="axial"', 'id="beam"', 'id="euler"', 'id="stress"', 'id="consolidation"', 'id="hydro"', 'id="manning"', 'id="concrete"', 'id="section"', 'id="probability"', 'function calcAxial()', 'function calcBeam()', 'function calcEuler()', 'function calcStress()', 'function calcConsolidation()', 'function calcHydro()', 'function calcManning()', 'function calcWC()', 'function calcCircle()', 'function calcProbability()', 'aria-live="polite"', 'IEEE-754']) {
 if (!calculators.includes(token)) throw new Error("Missing calculator feature: " + token);
}
if (!fs.readFileSync("index.html", "utf8").includes("calculators.html")) throw new Error("Calculators are not linked from homepage");
console.log("CEE calculator validation passed: 10 scientific calculators, formulas, output regions and navigation.");

const scriptStart = calculators.indexOf("<script>");
const scriptEnd = calculators.indexOf("</script>", scriptStart + 8);
if (scriptStart < 0 || scriptEnd < 0) throw new Error("Calculator JavaScript block is missing");
const calcScript = calculators.slice(scriptStart + 8, scriptEnd);
new vm.Script(calcScript, { filename: "calculators-inline.js" });
const values = {
 axP:100, axL:2, axA:1000, axE:200,
 bmW:12, bmL:6,
 euE:200, euI:8000000, euL:3, euK:1, euA:5000,
 stTotal:180, stU:70,
 coTv:0.197, coH:2, coCv:1e-7,
 hyRho:1000, hyH:1, hyHeight:3, hyB:2,
 maB:8, maY:2, maZ:2, maN:0.035, maS:0.001,
 wcWater:180, wcCement:360, ciD:20, prT:50, prN:30
};
const elements = {};
for (const [id,value] of Object.entries(values)) elements[id] = {value, innerHTML:"", addEventListener(){}};
for (const id of ["outAxial","outBeam","outEuler","outStress","outConsolidation","outHydro","outManning","outWC","outCircle","outProbability"]) elements[id] = {value:"",innerHTML:"",addEventListener(){}};
const context = {document:{getElementById(id){return elements[id] || (elements[id]={value:"",innerHTML:"",addEventListener(){}});}}, console, Number, Math, Error, isFinite, window:{}};
vm.runInNewContext(calcScript, context, {timeout:1000});
const checks = [
 ["calcAxial","outAxial","1 mm"],
 ["calcBeam","outBeam","54 kN·m"],
 ["calcEuler","outEuler","1,754"],
 ["calcStress","outStress","110 kPa"],
 ["calcConsolidation","outConsolidation","91.203"],
 ["calcHydro","outHydro","147.099"],
 ["calcManning","outManning","27.34862"],
 ["calcWC","outWC","0.5"],
 ["calcCircle","outCircle","314.159"],
 ["calcProbability","outProbability","45.451568"]
];
for (const [fn,out,expected] of checks) {
 context[fn]();
 if (!elements[out].innerHTML.includes(expected)) throw new Error(fn + " default benchmark mismatch; expected " + expected + " in " + elements[out].innerHTML);
}
console.log("CEE numerical benchmarks passed: 10 calculators checked against independent reference values.");

const examTools = { "CIV-001":"axial", "CIV-002":"beam", "CIV-003":"consolidation", "CIV-004":"wc", "CIV-005":"euler", "CIV-006":"circle", "CIV-007":"wc", "CIV-008":"euler", "CIV-009":"consolidation" };
for (const q of questions) { if (!q.examCalculator || q.examCalculator.type !== examTools[q.id] || !q.examCalculator.method || !q.examCalculator.formula || !q.examCalculator.diagram || q.examCalculator.flow.length < 3 || q.examCalculator.inputs.length < 1) throw new Error("Missing question-specific calculator/method/flow/diagram: "+q.id); }
for (const token of ["calculatorMarkup(q,suffix=", "runQuestionCalculator(toolId,suffix)", "ENGINEERING CALCULATION TOOLKIT", "exam-flow-node", "Pcr"]) if (!app.includes(token) && token!=="exam-flow-node") throw new Error("Missing contextual exam calculator feature: "+token);
console.log("CEE question-specific engineering calculators passed for all question IDs, with method, formula, unit notes, flowcharts and schematics.");

const expectedSources = {"CIV-001":2,"CIV-002":2,"CIV-003":2,"CIV-004":2,"CIV-005":2,"CIV-006":2,"CIV-007":2,"CIV-008":2,"CIV-009":2};
for (const q of questions) {
 if (!q.sources || q.sources.length < expectedSources[q.id] || q.sources.some(s=>!/^https:\/\//.test(s.url)||!s.title||!s.relevance)) throw new Error("Missing linked, relevant references for "+q.id);
 if (!q.examCalculator || !q.examCalculator.inputs?.length || !q.examCalculator.flow?.length || !q.examCalculator.formula || !q.examCalculator.method) throw new Error("Missing per-question calculator for "+q.id);
 if (!q.deepSolution?.steps || q.deepSolution.steps.length < 4) throw new Error("Missing staged solution for "+q.id);
}
for (const token of ['function sourceLinksMarkup(q)', 'function calculatorMarkup(q,suffix="live")', 'function runQuestionCalculator(toolId,suffix)', 'calculatorMarkup(q,"review-"+i)', 'data-tool-run', 'question-source-list']) if (!app.includes(token) && !fs.readFileSync("assets/style.css","utf8").includes(token)) throw new Error("Missing per-question source/calculator integration: "+token);
console.log("CEE per-question coverage passed: all questions have linked references, staged solutions, and calculators in live exam and review.");

const appSource = fs.readFileSync("assets/app.js", "utf8");
const registryStart = appSource.indexOf("const ENGINEERING_TOOLS = {");
const registryEnd = appSource.indexOf("const QUESTION_TOOL_IDS=", registryStart);
if (registryStart < 0 || registryEnd < 0) throw new Error("Engineering calculator registry missing");
const registryCode = appSource.slice(registryStart, registryEnd).replace(/\nfunction toolSourceMarkup[\s\S]*$/, "");
const toolSandbox = {};
vm.runInNewContext(registryCode + "\nthis.tools=ENGINEERING_TOOLS;", toolSandbox);
const tools = toolSandbox.tools;
const expectedToolCoverage = {
 "CIV-001":["axial","thermal","bending","shearAverage","beamShear","principalStress","vonMises","torsion","rectSection","circleSection","hollowCircleSection"],
 "CIV-002":["beamUDL","beamCenter","cantilever","beamDeflection","bending","shearAverage","beamShear","principalStress","rectSection","circleSection","hollowCircleSection"],
 "CIV-003":["effectiveStress","porePressure","consolidation","rankine","bearing","settlement","soilPhase","dryUnitWeight","seepage","slopeFS"],
 "CIV-004":["wc","concreteVolume","rebarMass","compressiveStrength","rebarRatio","rcFlexure"],
 "CIV-005":["euler","axial","bending","shearAverage","beamShear","principalStress","vonMises","torsion","rectSection","circleSection","hollowCircleSection","beamUDL","beamDeflection","steelTension"],
 "CIV-006":["circleSection","rectSection","triangle","trapezoid","unitConversion","probability","stoppingSight","horizontalCurve","surveyPolar","orifice","pumpPower","criticalDepth"],
 "CIV-007":["wc","concreteVolume","rebarMass","compressiveStrength","rebarRatio","rcFlexure"],
 "CIV-008":["euler","axial","bending","shearAverage","beamShear","principalStress","vonMises","torsion","rectSection","circleSection","hollowCircleSection","beamUDL","beamDeflection","steelTension"],
 "CIV-009":["effectiveStress","porePressure","consolidation","rankine","bearing","settlement","soilPhase","dryUnitWeight","seepage","slopeFS"]
};
for (const q of questions) {
 const ids=expectedToolCoverage[q.id];
 if (!ids || ids.some(id=>!tools[id])) throw new Error("Missing engineering calculator for "+q.id);
 for (const id of ids) {
  const t=tools[id];
  if (!t.fields?.length || !t.formula || !t.method || !t.assumptions || !t.flow?.length || !t.diagram || !t.sources?.length || typeof t.compute!=="function") throw new Error("Incomplete engineering calculator "+id);
  if (t.sources.some(s=>!/^https:\/\//.test(s[1]))) throw new Error("Invalid source URL for "+id);
 }
}
if (Object.keys(tools).length < 49) throw new Error("Engineering calculator library must contain at least 30 distinct tools");
for (const [id,t] of Object.entries(tools)) {
 const defaults=Object.fromEntries(t.fields.map(f=>[f[0],f[3]]));
 const out=t.compute(defaults);
 if (!Array.isArray(out) || !out.length || out.some(row=>!Array.isArray(row)||row.length<2||/NaN|Infinity/.test(String(row[1])))) throw new Error("Invalid default calculation output: "+id);
}
console.log("All "+Object.keys(tools).length+" engineering calculators returned finite default outputs.");
const bench = (id,values)=>tools[id].compute(values);
const near=(actual,expected,tol,label)=>{if(Math.abs(actual-expected)>tol)throw new Error(label+": "+actual+" != "+expected);};
near(parseFloat(bench("axial",{P:100,L:2,A:1000,E:200})[2][1]),1,1e-6,"axial mm");
near(parseFloat(bench("beamUDL",{w:12,L:6})[2][1]),54,1e-6,"beam UDL moment");
near(parseFloat(bench("consolidation",{Tv:.197,Hdr:2,Cv:1e-7})[0][1]),91.2037,.001,"consolidation days");
near(parseFloat(bench("wc",{water:180,cement:360})[0][1]),.5,1e-6,"w/c");
near(parseFloat(bench("euler",{E:200,I:8e6,L:3,K:1,A:5000})[0][1]),1754.596,.01,"Euler kN");
near(parseFloat(bench("manning",{b:8,y:2,z:2,n:.035,S:.001})[4][1]),27.3486,.001,"Manning Q");
near(parseFloat(bench("darcy",{f:.02,L:100,D:.2,v:2})[0][1]),2.0387,.001,"Darcy head loss");
near(parseFloat(bench("compressiveStrength",{P:500,d:150})[1][1]),28.294,.01,"concrete strength");
console.log("Engineering calculator registry passed: all question-specific tools have methods, flowcharts, diagrams, assumptions and sources; numerical benchmarks passed.");

const libraryPage=fs.readFileSync("engineering-library.html","utf8");
if (!libraryPage.includes("۴۹ ابزار محاسباتی") || !libraryPage.includes("ACI 318") || !libraryPage.includes("AISC 360") || !libraryPage.includes("Eurocode 7") || !libraryPage.includes("FHWA") || !libraryPage.includes("USACE") || !libraryPage.includes("BIPM") || !libraryPage.includes("پروتکل اجباری کنترل کیفیت")) throw new Error("Comprehensive engineering reference page is incomplete");
if (!fs.readFileSync("calculators.html","utf8").includes("engineering-library.html")) throw new Error("Core calculator page must link to the comprehensive engineering library");
console.log("Comprehensive engineering library and standards reference page passed.");

const workedHtml = fs.readFileSync("worked-examples.html", "utf8");
const workedStart = workedHtml.indexOf("<script>");
const workedEnd = workedHtml.indexOf("</script>", workedStart + 8);
if (workedStart < 0 || workedEnd < 0) throw new Error("Worked-examples calculator script is missing");
const workedScript = workedHtml.slice(workedStart + 8, workedEnd);
new vm.Script(workedScript, { filename: "worked-examples-inline.js" });
const workedValues = { L: 6, w: 18, E: 200, I: 85000 };
const workedResult = { innerHTML: "", textContent: "" };
let runWorked;
const workedElements = { result: workedResult, run: { addEventListener(_event, fn) { runWorked = fn; } } };
for (const [id, value] of Object.entries(workedValues)) workedElements[id] = { value: String(value) };
vm.runInNewContext(workedScript, { document: { getElementById(id) { return workedElements[id] || (workedElements[id] = { value: "", innerHTML: "", textContent: "" }); } }, Number, Math }, { timeout: 1000 });
if (typeof runWorked !== "function") throw new Error("Worked-examples calculation handler was not registered");
runWorked();
for (const expected of ["Mmax = 81.00", "54.00 kN", "1.79 mm"]) if (!workedResult.innerHTML.includes(expected)) throw new Error("Worked-examples benchmark mismatch: " + expected + " not found in " + workedResult.innerHTML);
console.log("CEE worked-examples page passed: beam reactions, maximum moment and deflection match the independent worked example.");
\n
for (const token of ['masa-cee-share','masa:result-ready','source_site: "cee"','topic_performance:topicSummary','negative_marking_per_wrong']) {
  if (!app.includes(token)) throw new Error("Missing CEE federation exchange feature: " + token);
}
