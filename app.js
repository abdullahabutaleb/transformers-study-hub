"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const main = $("#content");
const byId = Object.fromEntries(questions.map(q => [q.id,q]));
const topicMap = Object.fromEntries(modules.flatMap(m=>m.topics.map(t=>[`${m.id}/${t[0]}`,t[1]])));
const topicTitle = q => topicMap[`${q.module}/${q.topic}`];
const escapeText = value => String(value).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const selected = condition => condition ? " selected" : "";
const checked = condition => condition ? " checked" : "";
const disabled = condition => condition ? " disabled" : "";
const activeRoute = () => location.hash.slice(1).split("/");
const dateString = timestamp => new Date(timestamp).toLocaleString("en", {dateStyle:"medium",timeStyle:"short"});
const msg = text => { $("#announcement").textContent = text; };
const stateKey = "transformers-study-hub-v1";
const freshState = () => ({ topics:{}, answers:{}, bookmarks:{}, history:[], active:null, theme:"",
  review:{done:{},order:reviewPlan.map((_,i)=>i),deadline:0,remaining:7200} });
let state;
let storageFailure = false;
try {
  const stored = JSON.parse(localStorage.getItem(stateKey));
  state = {...freshState(), ...stored};
} catch {
  state = freshState();
}
function save() {
  try { localStorage.setItem(stateKey,JSON.stringify(state)); }
  catch {
    storageFailure = true;
    msg("Browser storage is unavailable. Progress is available only while this page stays open.");
    if (!$("#storage-warning")) main.insertAdjacentHTML("afterbegin",'<p id="storage-warning" class="note">Browser storage is unavailable. Keep this tab open to retain your current work.</p>');
  }
}
const initialFilter = () => ({modules:modules.map(m=>m.id),topics:[],level:"",type:"",source:"",query:""});
let bank = {...initialFilter(),limit:20,revealed:{},all:false};
let builder = {...initialFilter(),count:"30",customCount:12,time:"0",customTime:30,mode:"exam"};
let resultFilter = "all";
const labels = ["A","B","C","D"];

function header(section,title,description) {
  return `<header class="page-head"><p class="eyebrow">${section}</p><h1>${title}</h1><p>${description}</p></header>`;
}
const button = (label, action, rest = "") => `<button type="button" data-action="${action}" ${rest}>${label}</button>`;
const link = (label, route, cls = "") => `<a class="button ${cls}" href="${route}">${label}</a>`;
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
function applyTheme() {
  const dark = state.theme === "dark" || (!state.theme && systemTheme.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("#theme").textContent = dark ? "Light theme" : "Dark theme";
}
applyTheme();
systemTheme.addEventListener("change", applyTheme);

$("#rail-modules").innerHTML = `<h2>Modules</h2>${modules.map(m=>`<a href="#m${m.id}"><span>0${m.id}</span>${m.short}</a>`).join("")}`;
const completeModule = m => m.topics.every(t=>state.topics[`${m.id}/${t[0]}`]);
function moduleIndex() {
  return `<div class="chapter-index">${modules.map(m=>`<a href="#m${m.id}">
    <span class="chapter-number">0${m.id}</span><span><strong>${m.title}</strong><small>${m.summary}</small></span>
    <span class="chapter-meta">${completeModule(m) ? "Complete" : `${m.topics.length} topics`}</span></a>`).join("")}</div>`;
}
function showHome() {
  return `<section class="hero">
    <div class="hero-copy"><p class="eyebrow">Midterm study hub · Modules 1–5</p>
    <h1>Transformers<br>&amp; LLMs</h1><p>Study all five modules, work through attention by hand, and prepare with a randomized 30-question mock exam.</p>
    <div class="actions">${link("Start revision","#modules","primary")}${button("Start 30-question mock","mock")}</div>
    ${state.active ? `<p class="resume-home"><a href="#exam">Resume your unfinished ${state.active.title.toLowerCase()}</a></p>` : ""}</div>
    <figure class="hero-figure">
      <div class="figure-top"><span>Self-attention</span><a href="#m4/process">How it works</a></div>
      <div class="hero-map"><table aria-label="Attention weights for three queries and three keys">
        <thead><tr><td></td><th scope="col">Key 1</th><th scope="col">Key 2</th><th scope="col">Key 3</th></tr></thead>
        <tbody>${attention(examples[0]).weights.map((row,i)=>`<tr><th scope="row">Query ${i+1}</th>${row.map(w=>`<td class="${w>.48?"heat3":w>.38?"heat2":"heat1"}">${w.toFixed(2)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>
      <figcaption>Each row is a query’s distribution over keys. The strongest match in query 3 is key 3. <span>Module 5 · Slides 13–14</span></figcaption>
    </figure>
  </section>
  <div class="study-facts"><span><strong>5</strong> modules</span><span><strong>${questions.length}</strong> practice questions</span><span><strong>120 min</strong> final review</span></div>
  <section class="home-index"><div class="heading-row"><h2>Module index</h2><a href="#sprint">Open the two-hour review</a></div>${moduleIndex()}</section>`;
}
function showModule(m) {
  return `${header(`Module ${m.id}`,m.title,m.summary)}
    <div class="contents">${m.topics.map(t=>`<a href="#m${m.id}/${t[0]}">${t[1]}</a>`).join("")}</div>
    ${m.topics.map(([id,title,slides,body])=>{
      const key = `${m.id}/${id}`;
      return `<article class="lesson" id="${id}"><h2>${title}</h2><p class="source">Module ${m.id} · Slide${slides.length>2?"s":""} ${slides}</p>${body}
        <div class="actions lesson-actions">${button(state.topics[key]?"Completed · undo":"Mark topic complete","topic",`data-key="${key}" aria-pressed="${!!state.topics[key]}"`)}
        ${button("Practice this topic","topic-bank",`data-key="${key}"`)}</div></article>`;
    }).join("")}`;
}

function filterQuestions(f) {
  const query = (f.query || "").trim().toLowerCase();
  return questions.filter(q=>{
    const answer = state.answers[q.id];
    const searchable = `${q.id} ${topicTitle(q)} ${q.prompt} ${q.options.join(" ")} ${q.explanation}`.toLowerCase();
    return f.modules.includes(q.module) && (!f.topics.length || f.topics.includes(`${q.module}/${q.topic}`))
      && (!f.level || q.level === f.level) && (!f.type || q.type === f.type) && (!query || searchable.includes(query))
      && ({incorrect:answer?.last === false, saved:!!state.bookmarks[q.id], unanswered:!answer, answered:!!answer}[f.source] ?? true);
  });
}
function choiceList(name, values, current = []) {
  return values.map(([value,label])=>`<label class="choice"><input type="checkbox" name="${name}" value="${value}"${checked(current.includes(value))}><span>${label}</span></label>`).join("");
}
function selectField(title,name,values,current) {
  return `<label class="field"><span id="label-${name}">${title}</span><select name="${name}" aria-labelledby="label-${name}">${values.map(([v,l])=>`<option value="${v}"${selected(String(v)===String(current))}>${l}</option>`).join("")}</select></label>`;
}
function filterFields(f, isBank) {
  return `<fieldset><legend>Modules</legend><div class="choices">${choiceList("modules",modules.map(m=>[m.id,`${m.id} · ${m.short}`]),f.modules)}</div><div class="actions">${button("Select all modules","select-modules")}${button("Clear modules","clear-modules")}</div></fieldset>
  <details class="topic-options"${f.topics.length ? " open":""}><summary>Topics <span>${f.topics.length ? `${f.topics.length} selected` : "All selected modules"}</span></summary>
   <div class="choices">${choiceList("topics",Object.entries(topicMap).filter(([key])=>f.modules.includes(Number(key[0]))).map(([key,title])=>[key,`${key[0]} · ${title}`]),f.topics) || "<p>Select at least one module to see its topics.</p>"}</div></details>
  <div class="fields">
    ${selectField("Difficulty","level",[["","Mixed difficulty"],...Object.entries(difficultyLabels)],f.level)}
    ${selectField("Question type","type",[["","Theory and mathematics"],["Theory","Theory only"],["Mathematics","Mathematics only"]],f.type)}
    ${selectField("Question source","source",[["","All matching"],["incorrect","Previously incorrect"],["saved","Bookmarked"],["unanswered","Unanswered"],...(isBank ? [["answered","Previously answered"]] : [])],f.source)}
  </div>`;
}
const optionDisplay = (value, q) => Array.isArray(value) ? matrix(value, q.check?.[0] === "instructorRow" ? q.check.at(-1) : undefined,"Answer matrix")
  : escapeText(value);
const qMeta = q => `${q.id} · ${topicTitle(q)} · ${difficultyLabels[q.level]} · ${q.type}`;
function controlsFor(q, order, choice, reveal, context) {
  return `<fieldset class="answers"><legend class="sr-only">Answer options</legend>${order.map((value,index)=>{
    const isCorrect = reveal && value === 0;
    const isWrong = reveal && value === choice && value !== 0;
    return `<label class="answer${isCorrect?" right":""}${isWrong?" wrong":""}"><input type="radio" name="${q.id}" value="${value}" data-answer="${context}"${checked(choice===value)}${disabled(context==="review" || (context==="exam" && reveal))}>
      <span class="answer-letter">${labels[index]}</span><span class="answer-value">${optionDisplay(q.options[value],q)}</span>
      ${isCorrect?'<span class="answer-label">Correct</span>':isWrong?'<span class="answer-label">Your answer</span>':""}</label>`;
  }).join("")}</fieldset>`;
}
function givens(q) {
  const [text,...matrices] = questionGivens[q.id] ?? [];
  if (!text) return "";
  return `<div class="question-givens"><p>${escapeText(text)}</p>${matrices.length ?
    `<div class="equation" tabindex="0">${matrices.map(([name,value])=>named(name,value)).join("")}</div>` : ""}</div>`;
}
function explanation(q) { return `<p class="explanation"><strong>Explanation.</strong> ${escapeText(q.explanation)}</p>`; }
function recordAnswer(id,value) {
  const item = state.answers[id] ?? {attempts:0,correct:0};
  item.attempts += 1;
  item.correct += Number(value === 0);
  item.last = value === 0;
  item.value = value;
  state.answers[id] = item;
}
function bankCard(q) {
  const reveal = bank.revealed[q.id] ?? bank.all;
  const order = [0,1,2,3].map((value,i)=> (value + Number(q.id.slice(3))) % 4);
  return `<article class="question" id="${q.id}"><p class="source">${qMeta(q)}</p><h2>${escapeText(q.prompt)}</h2>
    ${givens(q)}${controlsFor(q,order,state.answers[q.id]?.value,reveal,"bank")}
    ${reveal?explanation(q):""}
    <p class="source">Module ${q.module} · Slide${q.slides.length>2?"s":""} ${q.slides}</p>
    <div class="actions">
    ${button(reveal ? "Hide answer" : "Reveal answer","reveal",`data-id="${q.id}" aria-expanded="${reveal}"`)}
    ${button(state.bookmarks[q.id]?"Bookmarked":"Bookmark","bookmark",`data-id="${q.id}" aria-pressed="${!!state.bookmarks[q.id]}"`)}
    </div></article>`;
}
function updateBank() {
  const matches = filterQuestions(bank);
  $("#bank-count").textContent = `${matches.length} matching · ${Math.min(matches.length,bank.limit)} shown`;
  $("#bank-results").innerHTML = matches.slice(0,bank.limit).map(bankCard).join("") || '<div class="empty"><h2>No matching questions</h2><p>Change a filter or select more modules.</p></div>';
  $("#more").hidden = matches.length <= bank.limit;
}
function showBank() {
  return `${header("Practice","Question bank","Generated practice questions based on the instructor slides. Use the filters to target your next session.")}
   <form id="bank-form" class="filter-panel">
    <label class="field full"><span>Search questions</span><input type="search" id="bank-query" value="${escapeText(bank.query)}" placeholder="Search questions or concepts"></label>
    ${filterFields(bank,true)}
   </form>
   <div class="toolbar"><strong id="bank-count" role="status"></strong><div class="actions">
    ${button("Reveal all answers","reveal-all")}${button("Hide all answers","hide-all")}${button("Reset filters","bank-reset")}</div></div>
   <div id="bank-results"></div>${button("Show 20 more questions","more",'id="more"')}`;
}
function showBuilder() {
  return `${header("Assessment","Build an exam","Choose your scope, pace, and feedback mode.")}
  ${state.active ? `<aside class="note">There is an unfinished ${state.active.title.toLowerCase()}. ${link("Resume session","#exam")}</aside>` : ""}
  <section class="mock-panel"><div><h2>Midterm simulation</h2><p>30 generated questions across all five modules. Includes theory and mathematics.</p></div>
    <div class="actions">${button("Start mock exam","mock",'class="primary"')}${button("Start with 30-minute timer","timed-mock")}</div></section>
  <form id="builder-form" class="filter-panel">
    ${filterFields(builder,false)}
    <div class="fields">
      ${selectField("Question count","count",[[5,"5"],[10,"10"],[15,"15"],[20,"20"],[30,"30"],[50,"50"],["all","All matching"],["custom","Custom"]],builder.count)}
      <label class="field" id="custom-count-label"${builder.count==="custom"?"":" hidden"}><span>Custom question count</span><input name="customCount" type="number" min="1" max="${questions.length}" step="1" value="${escapeText(builder.customCount)}"></label>
      ${selectField("Time limit","time",[[0,"Untimed"],[10,"10 minutes"],[20,"20 minutes"],[30,"30 minutes"],[45,"45 minutes"],[60,"60 minutes"],["custom","Custom minutes"]],builder.time)}
      <label class="field" id="custom-time-label"${builder.time==="custom"?"":" hidden"}><span>Custom duration (minutes)</span><input name="customTime" type="number" min="1" max="1440" step="1" value="${escapeText(builder.customTime)}"></label>
      ${selectField("Feedback mode","mode",[["exam","Exam · feedback after submission"],["practice","Practice · immediate feedback"]],builder.mode)}
    </div>
    <div class="toolbar"><p id="builder-status" role="status"></p><button class="primary" id="start-exam">Start session</button></div>
  </form>`;
}
function builderSettings() {
  const pool = filterQuestions(builder);
  const count = builder.count === "all" ? pool.length : Number(builder.count === "custom" ? builder.customCount : builder.count);
  const minutes = Number(builder.time === "custom" ? builder.customTime : builder.time);
  let error = "";
  if (!builder.modules.length) error = "Select at least one module.";
  else if (!pool.length) error = "No questions match. Change your filters.";
  else if (!Number.isInteger(count) || count < 1) error = "Enter a whole question count of at least 1.";
  else if (count > pool.length) error = `You requested ${count}. Select ${pool.length} or fewer questions, or change your filters.`;
  else if (!Number.isInteger(minutes) || minutes < (builder.time === "custom" ? 1 : 0) || minutes > 1440) error = "Enter a whole duration from 1 to 1440 minutes.";
  return {pool,count,minutes,error};
}
function updateBuilder() {
  const {pool,error} = builderSettings();
  $("#builder-status").textContent = `${pool.length} matching questions.${error ? ` ${error}` : ""}`;
  $("#start-exam").disabled = Boolean(error);
  $("#custom-count-label").hidden = builder.count !== "custom";
  $("#custom-time-label").hidden = builder.time !== "custom";
}
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}
function confirmAction(title, detail, label, yes) {
  const modal = $("#confirm-modal");
  $("#confirm-title").textContent = title;
  $("#confirm-detail").textContent = detail;
  $("#confirm-yes").textContent = label;
  modal.returnValue = "";
  modal.addEventListener("close",()=>{ if (modal.returnValue === "yes") yes(); },{once:true});
  modal.showModal();
}
function begin(pool,count,minutes,mode,title,kind = "custom",settings = null) {
  const start = () => {
    const now = Date.now();
    state.active = {title,kind,settings,mode,minutes,started:now,deadline:minutes ? now+minutes*60000 : 0,
      entries:shuffle(pool).slice(0,count).map(q=>({id:q.id,order:shuffle([0,1,2,3])})), answers:{}, flags:{}, index:0};
    save();
    go("exam",true);
  };
  if (state.active) confirmAction("Replace the unfinished session?","Its current selections and flags will be discarded.","Replace session",start);
  else start();
}
function mock(minutes) {
  const mix = [5,6,6,6,7].flatMap((count,i)=>{
    const pool = questions.filter(q=>q.module===i+1);
    const mathCount = [0,0,0,2,4][i];
    return [...shuffle(pool.filter(q=>q.type==="Theory")).slice(0,count-mathCount),
      ...shuffle(pool.filter(q=>q.type==="Mathematics")).slice(0,mathCount)];
  });
  begin(mix,30,minutes,"exam","Midterm simulation","mock");
}
function clock(seconds) {
  const mins = Math.floor(seconds/60);
  return `${String(mins).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
}
const remaining = deadline => Math.max(0,Math.ceil((deadline-Date.now())/1000));
function showExam() {
  const exam = state.active;
  if (!exam) return `${header("Assessment","No unfinished session","Start a new session in the exam builder.")}${link("Open exam builder","#builder","primary")}`;
  const entry = exam.entries[exam.index];
  const q = byId[entry.id];
  const choice = exam.answers[q.id];
  const reveal = exam.mode === "practice" && choice !== undefined;
  const count = Object.keys(exam.answers).length;
  return `${header(exam.mode==="practice"?"Practice mode":"Exam mode",exam.title,"")}
  <div class="exam-layout">
    <section class="question exam-question">
      <div class="heading-row"><div class="exam-meta"><p class="source">Question ${exam.index+1} of ${exam.entries.length}</p>${exam.deadline?`<span class="clock" id="exam-time" role="timer" aria-label="Time remaining">${clock(remaining(exam.deadline))}</span>`:"<span class='small'>Untimed</span>"}</div>${button(exam.flags[q.id]?"Flagged · undo":"Flag for review","flag",`aria-pressed="${!!exam.flags[q.id]}"`)}</div>
      <h2 id="exam-prompt" tabindex="-1">${escapeText(q.prompt)}</h2>${givens(q)}${controlsFor(q,entry.order,choice,reveal,"exam")}
      ${reveal ? explanation(q) : ""}
      <div class="actions">
        ${button("Previous","exam-index",`data-index="${exam.index-1}"${disabled(exam.index===0)}`)}
        ${button("Next","exam-index",`data-index="${exam.index+1}"${disabled(exam.index+1===exam.entries.length)}`)}
        ${button("Clear answer","clear-answer",disabled(reveal || choice === undefined))}
      </div>
    </section>
    <aside class="exam-side" aria-label="Exam navigation">
      <h2>Navigator</h2>
      <p>${count} answered · ${exam.entries.length-count} unanswered · ${Object.values(exam.flags).filter(Boolean).length} flagged</p>
      <div class="navigator">${exam.entries.map(({id},i)=>{
        const s = exam.answers[id] !== undefined ? "answered" : "unanswered";
        return button(`${i+1}${exam.flags[id] ? "⚑" : ""}`,"exam-index",`class="${s}" data-index="${i}" aria-label="Question ${i+1}, ${s}${exam.flags[id]?", flagged":""}" ${exam.index===i?'aria-current="step"':""}`);
      }).join("")}</div>
      <div class="actions">${button("Submit session","submit",'class="primary"')}${link("Save and leave","#home")}</div>
      ${exam.deadline?"<p class='small'>The timer continues while you are away.</p>":""}
    </aside>
  </div>`;
}
function finish(timedOut = false) {
  const exam = state.active;
  if (!exam) return;
  const correct = exam.entries.filter(({id})=>exam.answers[id]===0).length;
  const result = {...exam, ended:Date.now(),correct,timedOut};
  Object.entries(exam.answers).forEach(([id,value])=>recordAnswer(id,value));
  state.history.unshift(result);
  state.active = null;
  resultFilter = "all";
  save();
  if ($("#confirm-modal").open) $("#confirm-modal").close();
  if ($("#search-modal").open) $("#search-modal").close();
  go(`result/${result.started}`,true);
}
function percentage(correct,total) { return Math.round((correct/total)*100); }
function groupScores(entries, answers, key) {
  const groups = {};
  for (const {id} of entries) {
    const label = key(byId[id]);
    const group = groups[label] ?? {correct:0,total:0};
    group.total += 1;
    group.correct += Number(answers[id]===0);
    groups[label] = group;
  }
  return Object.entries(groups).map(([name,g])=>[name,`${g.correct} / ${g.total}`,`${percentage(g.correct,g.total)}%`]);
}
function showResult(exam) {
  if (!exam) return `${header("Assessment","Result unavailable","Open your exam history to find saved scores.")}${link("Open progress","#progress")}`;
  const wrong = exam.entries.filter(({id})=>exam.answers[id]!==undefined && exam.answers[id]!==0);
  const missed = exam.entries.filter(({id})=>exam.answers[id]!==0);
  const score = percentage(exam.correct,exam.entries.length);
  return `${header("Results",exam.title,exam.timedOut?"Time expired and the session was submitted automatically.":"Session submitted. Review the breakdown and answer explanations.")}
  <section class="score-summary"><span class="eyebrow">Practice grade</span><strong>${score}%</strong><span>${exam.correct} / ${exam.entries.length} correct · ${Object.keys(exam.answers).length} answered</span></section>
  <div class="actions result-actions">
    ${button("Retry missed questions","retry",`data-id="${exam.started}"${disabled(!missed.length)}`)}
    ${button("New randomized session","restart",`data-id="${exam.started}" class="primary"`)}
    ${link("Exam history","#progress")}</div>
  <div class="breakdown">
    <section><h2>By module</h2>${table(["Module","Correct","Score"],groupScores(exam.entries,exam.answers,q=>`Module ${q.module}`))}</section>
    <section><h2>By topic</h2>${table(["Topic","Correct","Score"],groupScores(exam.entries,exam.answers,topicTitle))}</section>
  </div>
  <div class="toolbar"><h2>Answer review</h2><div class="actions">${button("All answers","result-filter",'data-key="all" aria-pressed="'+(resultFilter==="all")+'"')}${button(`Incorrect (${wrong.length})`,"result-filter",'data-key="wrong" aria-pressed="'+(resultFilter==="wrong")+'"')}${button(`Unanswered (${exam.entries.length-Object.keys(exam.answers).length})`,"result-filter",'data-key="unanswered" aria-pressed="'+(resultFilter==="unanswered")+'"')}</div></div>
  <div id="result-answers">${exam.entries.map(({id,order},i)=>{
    const q = byId[id];
    const choice = exam.answers[id];
    if (resultFilter==="wrong" && (choice===undefined || choice===0)) return "";
    if (resultFilter==="unanswered" && choice!==undefined) return "";
    return `<article class="question"><p class="source">Question ${i+1} · ${qMeta(q)} · ${choice===undefined?"Unanswered":choice===0?"Correct":"Incorrect"}</p><h3>${escapeText(q.prompt)}</h3>
     ${givens(q)}${controlsFor(q,order,choice,true,"review")}${explanation(q)}<p class="source">Module ${q.module} · Slides ${q.slides}</p>
     ${button(state.bookmarks[id]?"Bookmarked":"Bookmark","bookmark",`data-id="${id}" aria-pressed="${!!state.bookmarks[id]}"`)}
     </article>`;
  }).join("") || '<p class="empty">There are no answers in this category.</p>'}</div>`;
}
function showSprint() {
  const r = state.review;
  return `${header("Final review","The last two hours","Follow the full 120-minute plan or reorder the checklist to suit your remaining time.")}
  <div class="review-clock"><div><p class="eyebrow">Optional countdown</p><strong class="clock" id="review-time" role="timer">${clock(r.deadline ? remaining(r.deadline) : r.remaining)}</strong></div>
  <div class="actions">${button(r.deadline?"Pause countdown":"Start countdown","review-clock",'class="primary"'+disabled(!r.deadline && !r.remaining))}${button("Reset countdown","review-reset")}</div></div>
  <div class="review-plan">${r.order.map((i,pos)=>{
    const stage = reviewPlan[i];
    return `<section class="review-step">
      <label class="choice review-check"><input type="checkbox" data-review="${i}"${checked(r.done[i])}><span class="sr-only">Complete ${stage.title}</span></label>
      <div><p class="source">${stage.mins} minutes</p><h2>${stage.title}</h2><p>${stage.focus}</p>
      <div class="actions">${i===5 ? button("Start timed mock","timed-mock") : i===6 ? button("Review incorrect questions","wrong-bank") : link("Open study section",stage.target)}
      ${stage.links.map(([label,url])=>link(label,url)).join("")}</div></div>
      <div class="order-actions">${button("Move up","review-order",`data-index="${pos}" data-delta="-1" aria-label="Move ${stage.title} up"${disabled(!pos)}`)}
      ${button("Move down","review-order",`data-index="${pos}" data-delta="1" aria-label="Move ${stage.title} down"${disabled(pos===r.order.length-1)}`)}</div>
    </section>`;
  }).join("")}</div>
  <section class="lesson"><h2>Formula reference</h2>${formulaSheet}<p>Inner dimensions match in a matrix product. For n input tokens, QKᵀ has shape n × n and Z has shape n × dᵥ.</p>
  <h3>Important distinctions</h3>${list("Parallel position processing and sequential autoregressive generation can coexist.","LSTM gates preserve information. Its time steps remain sequential.","Self-attention reads the same sequence. The decoder’s cross-attention reads encoded input.","Scores are raw similarities, weights are normalized per query, and values carry the information mixed into the output.")}</section>`;
}
function showProgress() {
  const progress = modules.map(m=>{
    const qs = questions.filter(q=>q.module===m.id);
    const answered = qs.filter(q=>state.answers[q.id]);
    const correct = answered.filter(q=>state.answers[q.id].last).length;
    const completed = m.topics.filter(t=>state.topics[`${m.id}/${t[0]}`]).length;
    return [`<a href="#m${m.id}">Module ${m.id} · ${m.short}</a>`,`${completed} / ${m.topics.length}`,`${answered.length} / ${qs.length}`,answered.length?`${percentage(correct,answered.length)}%`:"—"];
  });
  const wrong = questions.filter(q=>state.answers[q.id]?.last===false);
  const weak = Object.entries(wrong.reduce((counts,q)=>{ const title = topicTitle(q); counts[title] = (counts[title]||0)+1; return counts; },{}))
    .sort((a,b)=>b[1]-a[1]);
  const answered = Object.keys(state.answers).length;
  return `${header("Your study record","Progress","Progress is saved in this browser. A different browser or device has its own record.")}
  <div class="study-facts"><span><strong>${modules.filter(completeModule).length}/5</strong> modules complete</span><span><strong>${answered}</strong> questions answered</span><span><strong>${Object.values(state.bookmarks).filter(Boolean).length}</strong> bookmarks</span></div>
  ${state.active? `<aside class="note">Unfinished session: ${state.active.title}. ${link("Resume session","#exam","primary")}</aside>` : ""}
  <section class="lesson"><h2>By module</h2>${table(["Module","Topics complete","Answered","Latest accuracy"],progress)}</section>
  <section class="lesson"><h2>Weak topics</h2><p>Ranked by the number of questions currently marked incorrect.</p>${weak.length?table(["Topic","Current misses"],weak):"<p>No incorrect answers recorded yet.</p>"}${button("Review incorrect questions","wrong-bank")}</section>
  <section class="lesson"><h2>Exam history</h2>${state.history.length?table(["Date and session","Correct","Score"],
    state.history.map(e=>[`<a href="#result/${e.started}">${dateString(e.ended)} · ${e.title}</a>`,`${e.correct} / ${e.entries.length}`,`${percentage(e.correct,e.entries.length)}%`])):"<p>No submitted sessions yet.</p>"}</section>
  ${button("Reset all study progress","reset",'class="danger"')}`;
}

function render(keepFocus = false) {
  const [page, target] = activeRoute();
  const current = document.activeElement;
  const savedFocus = keepFocus && main.contains(current) ? {
    id:current.id, name:current.name, value:current.value, action:current.dataset.action, key:current.dataset.key,
    index:current.dataset.index, delta:current.dataset.delta, qid:current.dataset.id
  } : null;
  const module = modules.find(m=>page === `m${m.id}`);
  const pages = {
    modules:()=>header("Full revision","Modules 1–5","Read each topic, check the distinctions, and practice with the cited source slides.")+moduleIndex()+courseContext,
    math:()=>header("Worked mathematics","Attention by hand","Follow matrix dimensions and intermediate results from the first dot product to the final weighted output.")+mathContent(),
    bank:showBank,builder:showBuilder,exam:showExam,sprint:showSprint,progress:showProgress,
    result:()=>showResult(state.history.find(e=>e.started===Number(target)))
  };
  main.innerHTML = (storageFailure ? '<p id="storage-warning" class="note">Browser storage is unavailable. Keep this tab open to retain your current work.</p>' : "") +
    (module ? showModule(module) : (pages[page] || showHome)());
  document.title = `${$("h1",main).innerText.replace(/\s+/g," ")} | Midterm Study Hub`;
  if (page==="bank") {
    if (target) {
      const index = filterQuestions(bank).findIndex(q=>q.id===target);
      if (index >= 0) bank.limit = Math.max(bank.limit,index+1);
    }
    updateBank();
  }
  if (page==="builder") updateBuilder();
  for (const a of $$(".rail a")) {
    const active = a.hash === `#${page || "home"}` || (["exam","result"].includes(page) && a.hash==="#builder");
    if (active) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  }
  if (savedFocus) {
    const candidate = savedFocus.id ? document.getElementById(savedFocus.id) : $$("button,input,select",main).find(el=>
      (savedFocus.action && el.dataset.action===savedFocus.action && el.dataset.key===savedFocus.key && el.dataset.index===savedFocus.index && el.dataset.delta===savedFocus.delta && el.dataset.id===savedFocus.qid)
      || (savedFocus.name && el.name===savedFocus.name && (el.type!=="radio" && el.type!=="checkbox" || el.value===savedFocus.value)));
    if (candidate && !candidate.disabled) candidate.focus({preventScroll:true});
  }
}
function focusRoute() {
  const [page,target] = activeRoute();
  const anchor = page !== "result" && target && document.getElementById(target);
  if (anchor && main.contains(anchor)) {
    anchor.tabIndex = -1;
    anchor.focus({preventScroll:true});
    anchor.scrollIntoView();
  } else {
    window.scrollTo(0,0);
    main.focus({preventScroll:true});
  }
}
function go(route, refresh = false) {
  if (location.hash === `#${route}`) {
    if (refresh) render();
    focusRoute();
  } else location.hash = route;
}
window.addEventListener("hashchange",()=>{
  if (location.hash === "#content") {
    main.focus();
    return;
  }
  render();
  focusRoute();
});

const parser = document.createElement("div");
const plain = html => {
  parser.innerHTML = html;
  return parser.textContent;
};
const searchIndex = [
  ...modules.flatMap(m=>m.topics.map(t=>({title:t[1],text:`${m.title} ${plain(t[3])}`,meta:`Module ${m.id} · Slides ${t[2]}`,path:`#m${m.id}/${t[0]}`}))),
  {title:"Matrix skills and attention walkthroughs",text:"matrix multiplication compatibility dot product transpose scaling softmax worked example proofs row sums formulas projections dimensions exponent",meta:"Mathematics",path:"#math"},
  {title:"Two-hour review and formula reference",text:"last two hours countdown revision formula mock final timer checklist schedule",meta:"Final review",path:"#sprint"}
];
function updateSearch() {
  const query = $("#query").value.trim().toLowerCase();
  if (!query) {
    $("#search-results").innerHTML = "<p>Search by keyword, formula name, or question ID.</p>";
    return;
  }
  const matches = (title,text) => `${title} ${text}`.toLowerCase().includes(query);
  const lessons = searchIndex.filter(e=>matches(e.title,e.text));
  const qs = questions.filter(q=>matches(q.prompt,`${q.id} ${q.explanation} ${topicTitle(q)}`));
  const results = [...lessons.map(e=>`<a href="${e.path}"><strong>${e.title}</strong><small>${e.meta}</small></a>`),
    ...qs.map(q=>`<a href="#bank/${q.id}" data-search-q><strong>${escapeText(q.prompt)}</strong><small>${q.id} · ${topicTitle(q)}</small></a>`)];
  $("#search-results").innerHTML = `<p role="status">${results.length} matches${results.length>36 ? " · first 36 shown":""}</p>` +
    (results.slice(0,36).join("") || "<p>Try a different keyword.</p>");
}
$("#query").addEventListener("input",updateSearch);
function openSearch() {
  $("#search-modal").showModal();
  $("#query").focus();
  updateSearch();
}
document.addEventListener("keydown",ev=>{
  if (ev.key === "/" && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.target.closest("input,select,textarea,[contenteditable]") && !$("dialog[open]")) {
    ev.preventDefault();
    openSearch();
  }
});

document.addEventListener("input",ev=>{
  const field = ev.target;
  if (field.id==="bank-query") {
    bank.query = field.value;
    bank.limit = 20;
    updateBank();
  }
  if (field.closest("#builder-form") && field.type==="number") {
    builder[field.name] = field.value;
    updateBuilder();
  }
});
function examIndex(index) {
  if (!state.active || !state.active.entries[index]) return;
  state.active.index = index;
  save();
  render();
  $("#exam-prompt").focus();
  if (innerWidth < 800) $("#exam-prompt").scrollIntoView({block:"center"});
}
document.addEventListener("change",ev=>{
  const field = ev.target;
  const form = field.closest("form");
  if (field.dataset.answer==="bank") {
    recordAnswer(field.name,Number(field.value));
    save();
    msg("Practice attempt saved.");
    if (bank.source) render(true);
    return;
  }
  if (field.dataset.answer==="exam" && state.active) {
    state.active.answers[field.name] = Number(field.value);
    save();
    const practice = state.active.mode === "practice";
    render(!practice);
    if (practice) {
      const feedback = $(".exam-question .explanation");
      feedback.tabIndex = -1;
      feedback.focus({preventScroll:true});
      msg(`${Number(field.value)===0?"Correct.":"Incorrect."} ${byId[field.name].explanation}`);
    }
    return;
  }
  if (field.dataset.review !== undefined) {
    state.review.done[field.dataset.review] = field.checked;
    save();
  }
  if (!(form?.id==="bank-form" || form?.id==="builder-form") || !field.name) return;
  const f = form.id==="bank-form" ? bank : builder;
  if (field.name==="modules" || field.name==="topics") {
    f[field.name] = $$(`input[name="${field.name}"]:checked`,form).map(el=>field.name==="modules"?Number(el.value):el.value);
    if (field.name==="modules") f.topics = f.topics.filter(k=>f.modules.includes(Number(k[0])));
    if (f===bank) bank.limit=20;
    if (field.name==="modules") render(true);
    else {
      $(".topic-options summary span",form).textContent = f.topics.length ? `${f.topics.length} selected` : "All selected modules";
      if (f===bank) updateBank(); else updateBuilder();
    }
  } else {
    f[field.name] = field.value;
    if (f===bank) { bank.limit=20; updateBank(); }
    else updateBuilder();
  }
});
document.addEventListener("submit",ev=>{
  if (ev.target.id==="bank-form") ev.preventDefault();
  if (ev.target.id!=="builder-form") return;
  ev.preventDefault();
  const {pool,count,minutes,error} = builderSettings();
  if (!error) begin(pool,count,minutes,builder.mode,builder.mode==="practice"?"Custom practice":"Custom exam","custom",structuredClone(builder));
});
document.addEventListener("click",ev=>{
  const searchLink = ev.target.closest("#search-results a");
  if (searchLink) {
    $("#search-modal").close();
    if (searchLink.hasAttribute("data-search-q")) bank = {...initialFilter(),limit:20,revealed:{},all:false};
    if (searchLink.hash === location.hash) {
      render();
      focusRoute();
    }
    return;
  }
  const el = ev.target.closest("[data-action]");
  if (!el) return;
  const {action,id,key,index,delta} = el.dataset;
  const replaceCard = qid => {
    const card = document.getElementById(qid);
    if (card && activeRoute()[0]==="bank") {
      card.outerHTML = bankCard(byId[qid]);
      const holder = document.getElementById(qid);
      if (holder) $(`[data-action="${action}"]`,holder)?.focus({preventScroll:true});
    }
  };
  switch (action) {
    case "theme":
      state.theme = document.documentElement.dataset.theme==="dark" ? "light" : "dark";
      applyTheme(); save(); break;
    case "search": openSearch(); break;
    case "mock": mock(0); break;
    case "timed-mock": mock(30); break;
    case "topic":
      state.topics[key] = !state.topics[key];
      el.setAttribute("aria-pressed",state.topics[key]);
      el.textContent = state.topics[key] ? "Completed · undo" : "Mark topic complete";
      save(); msg(state.topics[key]?"Topic completed.":"Topic marked incomplete."); break;
    case "topic-bank":
      bank = {...initialFilter(),modules:[Number(key[0])],topics:[key],limit:20,revealed:{},all:false};
      go("bank",true); break;
    case "wrong-bank":
      bank = {...initialFilter(),source:"incorrect",limit:20,revealed:{},all:false};
      go("bank",true); break;
    case "select-modules":
    case "clear-modules": {
      const f = activeRoute()[0]==="bank" ? bank : builder;
      f.modules = action==="clear-modules" ? [] : modules.map(m=>m.id);
      if (!f.modules.length) f.topics=[];
      if (f===bank) bank.limit=20;
      render(true); break;
    }
    case "bank-reset": bank={...initialFilter(),limit:20,revealed:{},all:false}; render(true); break;
    case "reveal":
      bank.revealed[id] = !(bank.revealed[id] ?? bank.all);
      replaceCard(id); break;
    case "bookmark":
      state.bookmarks[id] = !state.bookmarks[id]; save();
      el.textContent = state.bookmarks[id]?"Bookmarked":"Bookmark";
      el.setAttribute("aria-pressed",state.bookmarks[id]);
      if (activeRoute()[0]==="bank" && bank.source==="saved" && !state.bookmarks[id]) {
        updateBank(); $("#bank-count").tabIndex=-1; $("#bank-count").focus();
      }
      break;
    case "reveal-all":
    case "hide-all": bank.all=action==="reveal-all"; bank.revealed={}; updateBank(); break;
    case "more": {
      const first = filterQuestions(bank)[bank.limit];
      bank.limit+=20; updateBank();
      const next = first && document.getElementById(first.id);
      if (next) { next.tabIndex=-1; next.focus(); }
      break;
    }
    case "exam-index": examIndex(Number(index)); break;
    case "flag": {
      const entry = state.active.entries[state.active.index];
      state.active.flags[entry.id] = !state.active.flags[entry.id]; save(); render(true); break;
    }
    case "clear-answer":
      delete state.active.answers[state.active.entries[state.active.index].id]; save(); render();
      $("#exam-prompt").focus(); break;
    case "submit": {
      const exam = state.active;
      const count = exam.entries.length - Object.keys(exam.answers).length;
      confirmAction("Submit this session?",`${count ? `${count} unanswered. ` : ""}Submission locks your choices and opens the explanations.`,"Submit session",()=>finish());
      break;
    }
    case "result-filter": resultFilter=key; render(true); break;
    case "retry":
    case "restart": {
      const exam = state.history.find(e=>e.started===Number(id));
      if (action==="retry") {
        const pool = exam.entries.filter(({id:qid})=>exam.answers[qid]!==0).map(({id:qid})=>byId[qid]);
        begin(pool,pool.length,0,"practice","Retry missed questions","retry");
      } else if (exam.kind==="mock") mock(exam.minutes);
      else if (exam.settings) {
        const pool = filterQuestions(exam.settings);
        if (pool.length<exam.entries.length) {
          builder = {...exam.settings};
          go("builder",true);
          msg("The saved filters now match too few questions to restart automatically.");
        } else begin(pool,exam.entries.length,exam.minutes,exam.mode,exam.title,exam.kind,exam.settings);
      } else begin(exam.entries.map(entry=>byId[entry.id]),exam.entries.length,exam.minutes,exam.mode,exam.title,exam.kind);
      break;
    }
    case "review-clock":
      if (state.review.deadline) {
        state.review.remaining = remaining(state.review.deadline);
        state.review.deadline = 0;
      } else state.review.deadline = Date.now()+state.review.remaining*1000;
      save(); render(true); break;
    case "review-reset":
      state.review.remaining=7200; state.review.deadline=0; save(); render(true); break;
    case "review-order": {
      const a = Number(index), b = a+Number(delta);
      [state.review.order[a],state.review.order[b]]=[state.review.order[b],state.review.order[a]];
      save(); render();
      const moved = $(`[data-action="review-order"][data-index="${b}"][data-delta="${delta}"]`);
      const fallback = $(`[data-action="review-order"][data-index="${b}"]:not(:disabled)`);
      (moved?.disabled ? fallback : moved)?.focus({preventScroll:true});
      msg(`Moved to position ${b+1}.`); break;
    }
    case "reset":
      confirmAction("Reset all study progress?","Topics, attempts, bookmarks, exam history and the final-review checklist will be cleared from this browser.","Reset progress",()=>{
        state={...freshState(),theme:state.theme}; save(); render(); main.focus();
      }); break;
  }
});
function updateTimers() {
  if (state.active?.deadline) {
    const left = remaining(state.active.deadline);
    if (!left) finish(true);
    else if ($("#exam-time")) $("#exam-time").textContent = clock(left);
  }
  if (state.review.deadline) {
    const left = remaining(state.review.deadline);
    if ($("#review-time")) $("#review-time").textContent = clock(left);
    if (!left) {
      state.review.deadline=0;
      state.review.remaining=0;
      save();
      if (activeRoute()[0]==="sprint") render(true);
      msg("The two-hour review timer has finished.");
    }
  }
}
const [initialPage, initialTarget] = activeRoute();
if (initialPage==="bank" && initialTarget) bank={...initialFilter(),limit:20,revealed:{},all:false};
render();
if (initialTarget && initialPage!=="result") requestAnimationFrame(focusRoute);
updateTimers();
setInterval(updateTimers,500);
