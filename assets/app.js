const $ = (id) => document.getElementById(id);
const letters = ["الف","ب","ج","د"];
const disciplines = {civil:"عمران",architecture:"معماری",mechanical:"تأسیسات مکانیکی",electrical:"تأسیسات برقی",urban:"شهرسازی",survey:"نقشه‌برداری",traffic:"ترافیک"};
let bank = [], session = null, timerId = null, secondsLeft = 0, finished = false;

async function loadBank(){
  try{
    const response = await fetch("data/questions.json");
    if(!response.ok) throw new Error("HTTP "+response.status);
    bank = await response.json();
    populateTopics();
    renderTopicCards();
  }catch(error){
    $("setup-error").textContent = "بارگذاری بانک پرسش‌ها انجام نشد. صفحه را دوباره بارگذاری کنید.";
    console.error(error);
  }
}
function populateTopics(){
  const discipline = $("discipline").value;
  const topics = [...new Set(bank.filter(q=>q.discipline===discipline).map(q=>q.topic))];
  $("topic").innerHTML = '<option value="all">همه مباحث موجود</option>'+topics.map(t=>'<option value="'+escapeHtml(t)+'">'+escapeHtml(t)+'</option>').join("");
}
function renderTopicCards(){
  const groups = {};
  bank.forEach(q=>{const key=q.discipline+"|"+q.topic;groups[key]=(groups[key]||0)+1;});
  $("topic-cards").innerHTML = Object.entries(groups).map(([key,count])=>{
    const [d,t]=key.split("|");
    return '<button class="topic-card" data-discipline="'+d+'" data-topic="'+escapeHtml(t)+'"><b>'+escapeHtml(t)+'</b><small>'+escapeHtml(disciplines[d]||d)+'</small><span>'+count+' پرسش نمونه ←</span></button>';
  }).join("");
  $("topic-cards").querySelectorAll("button").forEach(btn=>btn.addEventListener("click",()=>{
    $("discipline").value=btn.dataset.discipline;populateTopics();$("topic").value=btn.dataset.topic;
    $("start").scrollIntoView({behavior:"smooth"});$("setup-error").textContent="";
  }));
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function startExam(){
  const d=$("discipline").value, topic=$("topic").value, qualification=$("qualification").value;
  let pool=bank.filter(q=>q.discipline===d && (topic==="all"||q.topic===topic));
  if(!pool.length){$("setup-error").textContent="برای این انتخاب هنوز پرسشی در بانک ثبت نشده است. رشته یا مبحث دیگری انتخاب کنید.";return;}
  const count=$("question-count").value==="all"?pool.length:Number($("question-count").value);
  if(pool.length<count && $("question-count").value!=="all"){$("setup-error").textContent="تعداد پرسش‌های موجود در این فیلتر کمتر از تعداد انتخابی است؛ تعداد کمتر یا «تمام پرسش‌ها» را انتخاب کنید.";return;}
  const duration=Math.max(1,Math.min(300,Number($("duration").value)||25));
  session={questions:shuffle(pool).slice(0,count),answers:{},marked:new Set(),index:0,discipline:d,qualification,penalty:Number($("penalty").value),duration};
  finished=false;secondsLeft=duration*60;
  $("exam-title").textContent="آزمون "+disciplines[d]+" — "+$("qualification").selectedOptions[0].textContent;
  $("results").classList.add("hidden");$("exam").classList.remove("hidden");$("practice").classList.add("hidden");
  renderQuestion();renderGrid();updateTimer();clearInterval(timerId);timerId=setInterval(tick,1000);
  $("exam").scrollIntoView({behavior:"smooth"});
}
function tick(){if(finished)return;secondsLeft--;updateTimer();if(secondsLeft<=0)finishExam(true);}
function updateTimer(){
  const m=Math.floor(secondsLeft/60),s=secondsLeft%60;
  $("timer").textContent=String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
  $("timer").parentElement.classList.toggle("warning",secondsLeft<=300);
}
function renderQuestion(){
  const q=session.questions[session.index],n=session.index;
  $("question-topic").textContent=q.topic+" · "+q.code;
  $("question-index").textContent="پرسش "+(n+1)+" از "+session.questions.length;
  $("question-text").textContent=q.question;
  const figure=$("question-figure");
  if(q.figure){figure.textContent=q.figure;figure.classList.remove("hidden");}else{figure.classList.add("hidden");figure.textContent="";}
  $("options").innerHTML=q.options.map((o,i)=>'<label class="option '+(session.answers[q.id]===i?"selected":"")+'"><input type="radio" name="answer" value="'+i+'" '+(session.answers[q.id]===i?"checked":"")+'><span class="opt-letter">'+letters[i]+'</span><span>'+escapeHtml(o.text)+'</span></label>').join("");
  $("options").querySelectorAll("input").forEach(input=>input.addEventListener("change",()=>{session.answers[q.id]=Number(input.value);renderQuestion();renderGrid();}));
  $("prev-question").disabled=n===0;$("next-question").textContent=n===session.questions.length-1?"رفتن به پاسخ‌برگ":"بعدی ←";
  $("mark-question").textContent=session.marked.has(q.id)?"★ نشان‌دار شد":"☆ علامت‌گذاری";
}
function renderGrid(){
  $("question-grid").innerHTML=session.questions.map((q,i)=>'<button class="qnum '+(session.answers[q.id]!==undefined?"answered ":"")+(session.marked.has(q.id)?"marked ":"")+(i===session.index?"current":"")+'" data-index="'+i+'">'+(i+1)+'</button>').join("");
  $("question-grid").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{session.index=Number(b.dataset.index);renderQuestion();renderGrid();}));
  $("answered-count").textContent=Object.keys(session.answers).length+" پاسخ از "+session.questions.length;
}
function finishExam(auto=false){
  if(finished)return;
  $("confirm-dialog").classList.add("hidden");
  finished=true;clearInterval(timerId);$("exam").classList.add("hidden");$("results").classList.remove("hidden");$("practice").classList.remove("hidden");
  const qs=session.questions;let correct=0,wrong=0,blank=0;
  qs.forEach(q=>{const a=session.answers[q.id];if(a===undefined)blank++;else if(a===q.answer)correct++;else wrong++;});
  const raw=correct-wrong*session.penalty,percent=Math.max(0,raw/qs.length*100);
  $("score-percent").textContent=percent.toFixed(1).replace(".",",")+"٪";
  $("correct-count").textContent=correct;$("wrong-count").textContent=wrong;$("blank-count").textContent=blank;
  $("score-label").textContent=percent>=50?"عملکرد قابل قبول":"نیازمند مرور و تمرین بیشتر";
  $("result-summary").textContent=(auto?"زمان آزمون به پایان رسید. ":"")+"نمره خام: "+raw.toFixed(2)+" از "+qs.length+" · زمان مصرف‌شده: "+formatTime(session.duration*60-secondsLeft);
  renderReview();$("results").scrollIntoView({behavior:"smooth"});
}
function formatTime(total){const m=Math.floor(total/60),s=total%60;return m+" دقیقه و "+s+" ثانیه";}
function renderReview(){
  $("review-list").innerHTML=session.questions.map((q,i)=>{
    const chosen=session.answers[q.id],status=chosen===undefined?"بی‌پاسخ":chosen===q.answer?"صحیح":"غلط";
    const cls=chosen===undefined?"status-blank":chosen===q.answer?"status-correct":"status-wrong";
    const opts=q.options.map((o,j)=>'<div class="review-option '+(j===q.answer?"correct ":"")+(j===chosen&&chosen!==q.answer?"chosen-wrong":"")+'"><b>'+letters[j]+') </b>'+escapeHtml(o.text)+(j===q.answer?" — پاسخ صحیح":j===chosen?" — پاسخ انتخاب‌شده":"")+'<div class="why-wrong">'+escapeHtml(o.explanation||"برای این گزینه توضیح تکمیلی ثبت نشده است.")+'</div></div>').join("");
    return '<article class="review-item"><h3>پرسش '+(i+1)+' · '+escapeHtml(q.topic)+' <span class="review-status '+cls+'">'+status+'</span></h3><p>'+escapeHtml(q.question)+'</p>'+opts+'<div class="explain"><b>حل تشریحی:</b> '+escapeHtml(q.solution)+'<br><b>نکته آموزشی:</b> '+escapeHtml(q.reference||"برای تطبیق با آخرین ویرایش منبع رسمی بررسی شود.")+'</div></article>';
  }).join("");
}
$("discipline").addEventListener("change",populateTopics);
$("start-exam").addEventListener("click",startExam);
$("prev-question").addEventListener("click",()=>{if(session.index>0){session.index--;renderQuestion();renderGrid();}});
$("next-question").addEventListener("click",()=>{if(session.index<session.questions.length-1){session.index++;renderQuestion();renderGrid();}else{$("question-grid").scrollIntoView({behavior:"smooth",block:"center"});}});
$("mark-question").addEventListener("click",()=>{const id=session.questions[session.index].id;session.marked.has(id)?session.marked.delete(id):session.marked.add(id);renderQuestion();renderGrid();});
$("finish-exam").addEventListener("click",()=>{if(!finished)$("confirm-dialog").classList.remove("hidden");});
$("cancel-finish").addEventListener("click",()=>$("confirm-dialog").classList.add("hidden"));
$("confirm-finish").addEventListener("click",()=>finishExam(true));
$("review-all").addEventListener("click",()=>$("review-list").scrollIntoView({behavior:"smooth"}));
$("new-exam").addEventListener("click",()=>{$("results").classList.add("hidden");$("practice").classList.remove("hidden");$("start").scrollIntoView({behavior:"smooth"});});
loadBank();