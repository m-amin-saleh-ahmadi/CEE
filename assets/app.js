const $ = id => document.getElementById(id);
const letters = ["الف","ب","ج","د"];
const disciplineName = "عمران";
const qualificationNames = {calculation:"محاسبات",supervision:"نظارت",execution:"اجرا"};
const ATTEMPT_KEY = "neb_civil_exam_attempts_v3";
let bank=[],session=null,timerId=null,deadline=0,finished=false,startedAt=0,questionStartedAt=0;

function readAttempts(){try{return JSON.parse(localStorage.getItem(ATTEMPT_KEY)||"{}");}catch{return {};}}
function writeAttempts(data){localStorage.setItem(ATTEMPT_KEY,JSON.stringify(data));}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function populateTopics(){
 const qs=bank.filter(q=>q.qualifications?.includes($("qualification").value));
 const topics=[...new Set(qs.map(q=>q.topic))];
 $("topic").innerHTML='<option value="all">همه مباحث این صلاحیت</option>'+topics.map(t=>'<option value="'+escapeHtml(t)+'">'+escapeHtml(t)+'</option>').join("");
}
function renderTopicCards(){
 const groups={};
 const byQualification={calculation:0,supervision:0,execution:0};
 bank.forEach(q=>(q.qualifications||[]).forEach(k=>{if(Object.prototype.hasOwnProperty.call(byQualification,k))byQualification[k]++;}));
 $("bank-total").textContent=bank.length;
 $("bank-calculation").textContent=byQualification.calculation;
 $("bank-supervision").textContent=byQualification.supervision;
 $("bank-execution").textContent=byQualification.execution;
 $("bank-note").textContent="هر پرسش یکتا ممکن است در بیش از یک صلاحیت قابل استفاده باشد؛ بنابراین مجموع آمار صلاحیت‌ها لزوماً برابر تعداد پرسش‌های یکتا نیست.";

 bank.forEach(q=>(q.qualifications||[]).forEach(k=>{const key=k+"|"+q.topic;groups[key]=(groups[key]||0)+1;}));
 $("topic-cards").innerHTML=Object.entries(groups).map(([key,count])=>{
 const [k,t]=key.split("|");
 return '<button class="topic-card" data-qualification="'+k+'" data-topic="'+escapeHtml(t)+'"><b>'+escapeHtml(t)+'</b><small>عمران · '+qualificationNames[k]+'</small><span>'+count+' پرسش در بانک ←</span></button>';
 }).join("");
 $("topic-cards").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{
 $("qualification").value=b.dataset.qualification;populateTopics();$("topic").value=b.dataset.topic;
 $("start").scrollIntoView({behavior:"smooth"});$("setup-error").textContent="";
 }));
}
async function loadBank(){
 try{
 const r=await fetch("data/questions.json");if(!r.ok)throw Error("HTTP "+r.status);
 bank=(await r.json()).filter(q=>q.discipline==="civil");
 populateTopics();renderTopicCards();
 }catch(e){$("setup-error").textContent="بارگذاری بانک سؤال ناموفق بود؛ صفحه را تازه‌سازی کنید.";console.error(e);}
}
function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function startExam(){
 const qualification=$("qualification").value,topic=$("topic").value;
 let pool=bank.filter(q=>(q.qualifications||[]).includes(qualification)&&(topic==="all"||q.topic===topic));
 if(!pool.length){$("setup-error").textContent="برای این صلاحیت/مبحث هنوز پرسشی در بانک ثبت نشده است.";return;}
 const count=$("question-count").value==="all"?pool.length:Number($("question-count").value);
 if(count>pool.length){$("setup-error").textContent="تعداد انتخابی از بانک این مبحث بیشتر است؛ «تمام پرسش‌های موجود» را انتخاب کنید.";return;}
 const duration=Math.max(1,Math.min(300,Number($("duration").value)||25));
 session={questions:shuffle(pool).slice(0,count),answers:{},flagged:{},questionTimes:{},index:0,qualification,topic,duration,penalty:Number($("penalty").value)};
 finished=false;startedAt=performance.now();deadline=startedAt+duration*60000;
 $("exam-title").textContent="آزمون عمران — "+qualificationNames[qualification];
 $("results").classList.add("hidden");$("exam").classList.remove("hidden");$("practice").classList.add("hidden");
 renderQuestion();updateTimer();clearInterval(timerId);timerId=setInterval(updateTimer,200);
 $("exam").scrollIntoView({behavior:"smooth"});
}
function updateTimer(){
 if(finished||!session)return;
 const remain=Math.max(0,Math.ceil((deadline-performance.now())/1000));
 const m=Math.floor(remain/60),s=remain%60;
 $("timer").textContent=String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
 $("timer").parentElement.classList.toggle("warning",remain<=300);
 if(remain===0)finishExam(true);
}
function trackQuestionTime(){if(!session||finished||!questionStartedAt)return;const q=session.questions[session.index];session.questionTimes[q.id]=(session.questionTimes[q.id]||0)+Math.max(0,(performance.now()-questionStartedAt)/1000);questionStartedAt=performance.now();}


function sourceLinksMarkup(q){
 const items=q.sources||[];
 if(!items.length)return '<p>'+escapeHtml((q.deepSolution||{}).source||q.reference||"منبع اختصاصی ثبت نشده است.")+'</p>';
 return '<ul class="question-source-list">'+items.map(s=>'<li><a href="'+escapeHtml(s.url)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(s.title)+'</a><p>'+escapeHtml(s.relevance||"منبع مرتبط با روش حل سؤال.")+'</p></li>').join("")+'</ul>';
}
function calculatorMarkup(q,suffix="live"){
 const c=q.examCalculator;if(!c)return '<p class="technical-caution">برای این سؤال هنوز ماشین‌حساب اختصاصی تعریف نشده است.</p>';
 const d=q.deepSolution||{};
 const fields=c.inputs.map(([key,label,value])=>'<label class="exam-calc-field">'+escapeHtml(label)+'<input type="number" step="any" id="calc-'+suffix+'-'+key+'" data-calc-key="'+key+'" value="'+value+'"></label>').join("");
 const flow=c.flow.map((x,i)=>'<div class="exam-flow-node"><span>'+(i+1)+'</span>'+escapeHtml(x)+'</div>').join('<div class="exam-flow-arrow">↓</div>');
 const stages=(d.steps||[]).map((x,i)=>'<div class="exam-method-stage"><span>'+(i+1)+'</span><b>'+escapeHtml(x.title)+'</b></div>').join("");
 return '<section class="exam-calculator" id="exam-calc-'+suffix+'" aria-label="ابزار محاسباتی اختصاصی سؤال"><div class="exam-calc-head"><span class="eyebrow">QUESTION-SPECIFIC ENGINEERING TOOL</span><h4>'+escapeHtml(c.name)+'</h4><p>'+escapeHtml(c.method)+'</p></div><div class="exam-calc-grid">'+fields+'</div><p class="exam-calc-formula" dir="ltr">'+escapeHtml(c.formula)+'</p><p class="exam-calc-units">'+escapeHtml(c.units)+'</p><button type="button" class="btn primary" data-calc-run="'+suffix+'">محاسبه و کنترل</button><div id="calc-output-'+suffix+'" class="exam-calc-output" aria-live="polite">ورودی‌ها را بررسی کنید و محاسبه را اجرا کنید.</div><div class="exam-calc-method"><h5>مراحل و روش حل مسئله</h5><div class="exam-method-stages">'+stages+'</div><h5>فلوچارت محاسباتی</h5><div class="exam-flow">'+flow+'</div><h5>شماتیک مفهومی</h5><pre class="exam-calc-diagram">'+escapeHtml(c.diagram)+'</pre></div><div class="exam-calc-sources"><h5>منابع تخصصی همین سؤال</h5>'+sourceLinksMarkup(q)+'</div><p class="technical-caution">ابزار آموزشی است؛ نتیجه جایگزین کنترل شرایط مرزی، آیین‌نامه حاکم، ضرایب ایمنی و کنترل مهندس طراح نیست. مقدار پیش‌فرض صرفاً نمونه آموزشی است.</p></section>';
}
function runQuestionCalculator(q,suffix="live"){
 const c=q.examCalculator;if(!c)return;
 const root=$("exam-calc-"+suffix);if(!root)return;
 const val=k=>{const el=root.querySelector('[data-calc-key="'+k+'"]');return el?Number(el.value):NaN;};
 const positive=keys=>keys.every(k=>Number.isFinite(val(k))&&val(k)>0);
 let lines=[];
 try{
  if(c.type==="axial"){if(!positive(["P","L","A","E"]))throw Error("همه ورودی‌ها باید عددی و مثبت باشند.");const P=val("P")*1000,L=val("L"),A=val("A"),E=val("E")*1000;lines=[["تنش محوری σ",(P/A).toFixed(4)+" MPa"],["کرنش ε",(P/A/E).toExponential(6)],["تغییر طول ΔL",(P*L/(A*E)).toFixed(6)+" mm"]];}
  if(c.type==="beam"){if(!positive(["q","L"]))throw Error("q و L باید مثبت باشند.");const qv=val("q"),L=val("L");lines=[["بار کل W",(qv*L).toFixed(4)+" kN"],["واکنش RA = RB",(qv*L/2).toFixed(4)+" kN"],["محل لنگر بیشینه",(L/2).toFixed(4)+" m از تکیه‌گاه"],["لنگر بیشینه",(qv*L*L/8).toFixed(4)+" kN·m"]];}
  if(c.type==="consolidation"){if(!positive(["Tv","Hdr","Cv"]))throw Error("Tv، Hdr و Cv باید مثبت باشند.");const t=val("Tv")*val("Hdr")**2/val("Cv");lines=[["زمان تحکیم t",(t/86400).toFixed(4)+" روز"],["زمان بر حسب ثانیه",t.toExponential(6)+" s"]];}
  if(c.type==="wc"){if(!positive(["water","cement"]))throw Error("جرم آب و سیمان باید مثبت باشد.");lines=[["نسبت آب به سیمان w/c",(val("water")/val("cement")).toFixed(4)],["درصد جرمی آب نسبت به سیمان",(100*val("water")/val("cement")).toFixed(2)+"٪"]];}
  if(c.type==="euler"){if(!positive(["E","I","L","K","A"]))throw Error("تمام ورودی‌ها باید مثبت باشند.");const E=val("E")*1000,I=val("I"),L=val("L"),K=val("K"),A=val("A"),P=Math.PI**2*E*I/(K*L)**2,r=Math.sqrt(I/A),lambda=K*L/r;lines=[["بار بحرانی ایده‌آل Pcr",(P/1000).toFixed(4)+" kN"],["شعاع ژیراسیون r",r.toFixed(4)+" mm"],["نسبت لاغری λ",lambda.toFixed(4)]];}
  if(c.type==="circle"){if(!positive(["d"]))throw Error("قطر باید مثبت باشد.");const d=val("d"),A=Math.PI*d*d/4,I=Math.PI*d**4/64,Z=I/(d/2),r=Math.sqrt(I/A);lines=[["مساحت A",A.toFixed(4)+" mm²"],["ممان دوم سطح I",I.toFixed(4)+" mm⁴"],["مدول مقطع Z",Z.toFixed(4)+" mm³"],["شعاع ژیراسیون r",r.toFixed(4)+" mm"]];}
  $("calc-output-"+suffix).innerHTML='<b>نتایج محاسبه</b>'+lines.map(x=>'<div class="exam-calc-result-row"><span>'+escapeHtml(x[0])+'</span><strong dir="ltr">'+escapeHtml(x[1])+'</strong></div>').join("");
 }catch(e){$("calc-output-"+suffix).textContent=e.message;}
}
function renderQuestion(){
 const q=session.questions[session.index],n=session.index;questionStartedAt=performance.now();
 $("question-topic").textContent=q.topic+" · "+q.code;
 $("question-index").textContent="سؤال "+(n+1)+" از "+session.questions.length;
 $("progress-fill").style.width=((n+1)/session.questions.length*100)+"%";
 $("question-text").textContent=q.question;
 const figure=$("question-figure");
 if(q.figureImage){figure.innerHTML='<div class="figure-caption">شماتیک سؤال</div><img src="'+escapeHtml(q.figureImage)+'" alt="'+escapeHtml(q.figureAlt||"شماتیک مهندسی")+'" loading="lazy">';figure.classList.remove("hidden");}
 else if(q.figure){figure.innerHTML='<div class="figure-caption">شماتیک سؤال</div><pre>'+escapeHtml(q.figure)+'</pre>';figure.classList.remove("hidden");}
 else{figure.classList.add("hidden");figure.textContent="";}
 const calcBox=$("question-support");calcBox.innerHTML=calculatorMarkup(q,"live");calcBox.classList.remove("hidden");const calcButton=calcBox.querySelector('[data-calc-run="live"]');if(calcButton)calcButton.addEventListener("click",()=>runQuestionCalculator(q,"live"));
 $("options").innerHTML=q.options.map((o,i)=>'<label class="option '+(session.answers[q.id]===i?"selected":"")+'"><input type="radio" name="answer" value="'+i+'" '+(session.answers[q.id]===i?"checked":"")+'><span class="opt-letter">'+letters[i]+'</span><span>'+escapeHtml(o.text)+'</span></label>').join("");
 $("options").querySelectorAll("input").forEach(input=>input.addEventListener("change",()=>{
 trackQuestionTime();session.answers[q.id]=Number(input.value);renderQuestion();
 }));

 $("flag-question").textContent=session.flagged[q.id]?"★ علامت‌گذاری شده — لغو":"☆ علامت‌گذاری برای مرور";
 $("answer-progress").textContent="پاسخ‌داده‌شده: "+Object.keys(session.answers).length+" از "+session.questions.length+" · نشان‌دار: "+Object.values(session.flagged).filter(Boolean).length;
 $("question-map").innerHTML=session.questions.map((item,i)=>{const answered=session.answers[item.id]!==undefined,flagged=!!session.flagged[item.id];return '<button type="button" class="question-map-item '+(i===n?'current ':'')+(answered?'answered ':'')+(flagged?'flagged':'')+'" data-index="'+i+'">'+(i+1)+(flagged?' ★':'')+'</button>';}).join('');
 $("question-map").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{trackQuestionTime();session.index=Number(b.dataset.index);renderQuestion();window.scrollTo({top:$("exam").offsetTop-80,behavior:"smooth"});}));
 $("prev-question").disabled=n===0;
 $("next-question").textContent=n===session.questions.length-1?"ثبت و پایان آزمون":"سؤال بعدی ←";
 $("next-question").classList.toggle("submit-btn",n===session.questions.length-1);
}
function moveNext(){
 if(session.index<session.questions.length-1){trackQuestionTime();session.index++;renderQuestion();window.scrollTo({top:$("exam").offsetTop-80,behavior:"smooth"});}
 else $("confirm-dialog").classList.remove("hidden");
}
function finishExam(auto=false){
 if(finished)return;
 trackQuestionTime();$("confirm-dialog").classList.add("hidden");finished=true;clearInterval(timerId);
 const elapsed=Math.min(session.duration*60,Math.floor((performance.now()-startedAt)/1000));
 const attempts=readAttempts();attempts[session.qualification]=(attempts[session.qualification]||0)+1;
 writeAttempts(attempts);
 session.attemptNumber=attempts[session.qualification];session.elapsed=elapsed;session.auto=auto;
 $("exam").classList.add("hidden");$("results").classList.remove("hidden");$("practice").classList.remove("hidden");
 let correct=0,wrong=0,blank=0;
 session.questions.forEach(q=>{const a=session.answers[q.id];if(a===undefined)blank++;else if(a===q.answer)correct++;else wrong++;});
 const raw=correct-wrong*session.penalty,percent=Math.max(0,raw/session.questions.length*100);
 $("score-percent").textContent=percent.toFixed(1).replace(".",",")+"٪";
 $("correct-count").textContent=correct;$("wrong-count").textContent=wrong;$("blank-count").textContent=blank;
 $("score-label").textContent=percent>=50?"عملکرد قابل قبول":"نیازمند مرور و تمرین بیشتر";
 $("result-summary").textContent=(auto?"زمان آزمون به پایان رسید. ":"")+"صلاحیت: "+qualificationNames[session.qualification]+" · نوبت آزمون شما: "+session.attemptNumber+" از ۱۰ · زمان مصرف‌شده: "+formatTime(elapsed);
 renderReview();renderAnalytics();$("results").scrollIntoView({behavior:"smooth"});
}
function formatTime(total){return Math.floor(total/60)+" دقیقه و "+(total%60)+" ثانیه";}
function renderAnalytics(){
 const groups={};
 session.questions.forEach(q=>{const g=groups[q.topic]||(groups[q.topic]={total:0,correct:0,wrong:0,blank:0,time:0});g.total++;g.time+=session.questionTimes[q.id]||0;const a=session.answers[q.id];if(a===undefined)g.blank++;else if(a===q.answer)g.correct++;else g.wrong++;});
 const rows=Object.entries(groups).map(([topic,g])=>'<tr><td>'+escapeHtml(topic)+'</td><td>'+g.total+'</td><td>'+g.correct+'</td><td>'+g.wrong+'</td><td>'+g.blank+'</td><td>'+formatTime(g.time)+'</td><td>'+((g.correct-g.wrong*session.penalty)/g.total*100).toFixed(1)+'٪</td></tr>').join('');
 const flagged=session.questions.map((q,i)=>session.flagged[q.id]?'سؤال '+(i+1)+' — '+escapeHtml(q.topic):'').filter(Boolean);
 const avg=session.elapsed/Math.max(1,session.questions.length);
 $("report-analytics").innerHTML='<section class="analytics-card"><h3>تحلیل موضوعی کارنامه</h3><div class="solution-table-wrap"><table class="solution-table"><thead><tr><th>مبحث</th><th>تعداد</th><th>صحیح</th><th>غلط</th><th>سفید</th><th>زمان</th><th>درصد با نمره منفی</th></tr></thead><tbody>'+rows+'</tbody></table></div><p>میانگین زمان کل به‌ازای هر سؤال: '+formatTime(avg)+'</p><h4>سؤال‌های نشان‌دار</h4><ul>'+(flagged.length?flagged.map(x=>'<li>'+x+'</li>').join(''):'<li>موردی ثبت نشده است.</li>')+'</ul><p class="technical-caution">این تحلیل فقط عملکرد همین جلسه و طبقه‌بندی فعلی بانک را نشان می‌دهد؛ با نمونه کوچک، شاخص‌ها برآورد قطعی تسلط نیستند.</p></section>';
}

function renderReview(){
 const attempt=session.attemptNumber;
 const fullUnlocked=attempt>=3;
 const guidanceLevel=attempt===1?3:attempt===2?7:9;
 $("attempt-guidance").innerHTML='<div class="guidance-head"><span class="eyebrow">PROGRESSIVE LEARNING</span><h3>'+(fullUnlocked?'حل تشریحی جامع فعال شد':'راهنمای آموزشی مرحله '+attempt+' از ۳')+'</h3><p>'+(fullUnlocked?'از این نوبت، پاسخ تشریحی کامل همه سؤال‌ها شامل تحلیل گزینه‌ها، محاسبات و منابع در دسترس است.':'در این مرحله ابتدا با راهنمایی‌های تدریجی، فرمول‌ها و مثال مشابه مسئله را حل کنید. پاسخ نهایی و تشریح کامل پس از تکمیل سومین آزمون این صلاحیت باز می‌شود.')+'</p><div class="attempt-track"><span style="width:'+Math.min(100,attempt/3*100)+'%"></span></div><div class="unlock-milestones"><span class="'+(attempt>=1?'active':'')+'">آزمون اول: تشخیص و سرنخ‌ها</span><span class="'+(attempt>=2?'active':'')+'">آزمون دوم: فرمول و مثال</span><span class="'+(fullUnlocked?'active':'')+'">آزمون سوم: حل جامع</span></div></div>';
 $("review-list").innerHTML=session.questions.map((q,i)=>{
  const chosen=session.answers[q.id],status=chosen===undefined?"بی‌پاسخ":chosen===q.answer?"صحیح":"غلط";
  const cls=chosen===undefined?"status-blank":chosen===q.answer?"status-correct":"status-wrong";
  const guide=(q.hints||[]).slice(0,guidanceLevel).map((h,j)=>'<div class="hint-step"><b>مرحله راهنمایی '+(j+1)+'</b><p>'+escapeHtml(h)+'</p></div>').join("");
  const full=fullUnlocked?renderFullSolution(q):renderGuidedSupport(q,attempt,guidanceLevel,guide);
  return '<article class="review-item"><div class="review-title"><h3>سؤال '+(i+1)+' · '+escapeHtml(q.topic)+'</h3><span class="review-status '+cls+'">'+status+'</span></div><p class="review-question">'+escapeHtml(q.question)+'</p><div class="your-answer"><b>پاسخ ثبت‌شده شما:</b> '+(chosen===undefined?"بدون پاسخ":letters[chosen]+" — "+escapeHtml(q.options[chosen].text))+'</div><p class="question-time-report">زمان صرف‌شده: '+formatTime(session.questionTimes[q.id]||0)+(session.flagged[q.id]?" · نشان‌دار برای مرور":"")+'</p><section class="guidance-steps"><h4>راهنمایی مرحله‌ای این سؤال</h4>'+guide+'</section>'+full+calculatorMarkup(q,"review-"+i)+'</article>';
 }).join("");
 session.questions.forEach((q,i)=>{const suffix="review-"+i;const btn=$("review-list").querySelector('[data-calc-run="'+suffix+'"]');if(btn)btn.addEventListener("click",()=>runQuestionCalculator(q,suffix));});
}
function renderGuidedSupport(q,attempt,guidanceLevel,guide){
 const d=q.deepSolution||{};
 const formulas=(d.formulas||[]).slice(0,attempt===1?1:(d.formulas||[]).length).map(x=>'<div class="formula-row"><b>'+escapeHtml(x.label)+'</b><code>'+escapeHtml(x.value)+'</code><p>'+escapeHtml(x.note||"")+'</p></div>').join("");
 const stages=(d.steps||[]).slice(0,attempt===1?2:Math.min(4,(d.steps||[]).length)).map((x,i)=>'<li><b>'+escapeHtml(x.title)+'</b><p>'+escapeHtml(x.detail)+'</p></li>').join("");
 const example=attempt>=2&&d.guidedExample?'<h4>مثال آموزشی مشابه با داده‌های متفاوت</h4><p>'+escapeHtml(d.guidedExample)+'</p>':'';
 const ref=sourceLinksMarkup(q);
 return '<section class="guided-support"><span class="unlock-label">راهنمایی مرحله‌ای · بدون افشای پاسخ نهایی</span><h4>۱. تشخیص روش حل و روابط کلیدی</h4>'+formulas+'<h4>۲. مسیر پیشنهادی حل</h4><ol class="solution-steps">'+stages+'</ol>'+example+'<h4>منابع و محل مطالعه</h4>'+ref+'<p class="technical-caution">'+(attempt===1?'در آزمون دوم، راهنمایی‌های بیشتری، مجموعه روابط و یک مثال عددی مشابه نمایش داده می‌شود.':'در آزمون سوم، حل کامل همین سؤال، جایگذاری داده‌های اصلی، پاسخ صحیح و تحلیل همه گزینه‌ها فعال می‌شود.')+'</p></section>';
}
function renderFullSolution(q){
 const d=q.deepSolution||{};
 const formulas=(d.formulas||[]).map(x=>'<div class="formula-row"><b>'+escapeHtml(x.label)+'</b><code>'+escapeHtml(x.value)+'</code><p>'+escapeHtml(x.note||"")+'</p></div>').join("");
 const steps=(d.steps||[]).map((x,i)=>'<li><b>گام '+(i+1)+': '+escapeHtml(x.title)+'</b><p>'+escapeHtml(x.detail)+'</p></li>').join("");
 const flow=(d.steps||[]).map((x,i)=>'<div class="flow-node"><span>'+(i+1)+'</span><b>'+escapeHtml(x.title)+'</b></div>').join('<div class="flow-arrow">↓</div>');
 const rows=(d.table||[]).map(row=>'<tr>'+row.map(cell=>'<td>'+escapeHtml(cell)+'</td>').join("")+'</tr>').join("");
 const options=q.options.map((o,j)=>'<div class="review-option '+(j===q.answer?"correct":"")+'"><b>'+letters[j]+') '+escapeHtml(o.text)+(j===q.answer?" — پاسخ صحیح":" — پاسخ نادرست")+'</b><p>'+escapeHtml(o.explanation)+'</p></div>').join("");
 const why=d.why?'<h4>۲. چرا این رابطه و این روش؟</h4><p>'+escapeHtml(d.why)+'</p>':'';
 const assumptions=d.assumptions?'<h4>۳. فرضیات و دامنه اعتبار</h4><p>'+escapeHtml(d.assumptions)+'</p>':'';
 const worked=d.workedExample?'<h4>۴. مثال عددی مستقل و کنترل‌شده</h4><p>'+escapeHtml(d.workedExample)+'</p>':'';
 const decision=(d.decisionFlow||[]).map((x,i)=>'<div class="flow-node"><span>'+(i+1)+'</span><b>'+escapeHtml(x)+'</b></div>').join('<div class="flow-arrow">↓</div>');
 const errors=(d.commonErrors||[]).map(x=>'<li>'+escapeHtml(x)+'</li>').join('');
 return '<section class="full-solution"><span class="unlock-label">حل جامع فعال شد</span><h4>۱. مبانی و تشخیص مسئله</h4><p>'+escapeHtml(d.concept||q.solution)+'</p>'+why+assumptions+worked+'<h4>۵. روابط و فرمول‌های موردنیاز</h4>'+formulas+'<h4>۶. مراحل حل و جایگذاری</h4><ol class="solution-steps">'+steps+'</ol><h4>۷. جدول داده‌ها و کنترل واحدها</h4><div class="solution-table-wrap"><table class="solution-table">'+rows+'</table></div><h4>۸. فلوچارت مراحل حل</h4><div class="visual-flow">'+(decision||flow)+'</div><h4>۹. شماتیک مهندسی</h4>'+(d.diagramImage?'<img class="solution-image" src="'+escapeHtml(d.diagramImage)+'" alt="'+escapeHtml(d.diagramAlt||"نمودار فنی")+'" loading="lazy">':"")+'<pre class="solution-diagram">'+escapeHtml(d.diagram||"تعریف داده‌ها → انتخاب رابطه → جایگذاری → کنترل واحدها → نتیجه")+'</pre><h4>۱۰. نتیجه و کنترل مهندسی</h4><p>'+escapeHtml(d.check||q.solution)+'</p>'+(errors?'<h4>۱۱. خطاهای رایج و دام‌های گزینه‌ای</h4><ul class="error-list">'+errors+'</ul>':"")+'<h4>۱۲. تحلیل چهار گزینه</h4>'+options+'<h4>۱۳. منابع و ملاحظات</h4>'+sourceLinksMarkup(q)+'<p class="technical-caution">'+escapeHtml(d.caution||"این حل آموزشی است؛ در پروژه واقعی، فرضیات، شرایط مرزی و ویرایش استاندارد حاکم باید کنترل شوند.")+'</p></section>'
}
$("qualification").addEventListener("change",populateTopics);
$("start-exam").addEventListener("click",startExam);
$("prev-question").addEventListener("click",()=>{if(session&&session.index>0){trackQuestionTime();session.index--;renderQuestion();window.scrollTo({top:$("exam").offsetTop-80,behavior:"smooth"});}});
$("next-question").addEventListener("click",moveNext);
$("flag-question").addEventListener("click",()=>{if(!session||finished)return;trackQuestionTime();const id=session.questions[session.index].id;session.flagged[id]=!session.flagged[id];renderQuestion();});
$("print-report").addEventListener("click",()=>window.print());
$("cancel-finish").addEventListener("click",()=>$("confirm-dialog").classList.add("hidden"));
$("confirm-finish").addEventListener("click",()=>finishExam(false));
$("review-all").addEventListener("click",()=>$("review-list").scrollIntoView({behavior:"smooth"}));
$("new-exam").addEventListener("click",()=>{$("results").classList.add("hidden");$("practice").classList.remove("hidden");$("start").scrollIntoView({behavior:"smooth"});});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&session&&!finished)updateTimer();});
loadBank();