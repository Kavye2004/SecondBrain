"use client";
import {useEffect,useRef,useState} from "react";
import {advanceQuiz,beginQuiz,gradeQuiz,missedQuiz,quizBank,type Run} from "@second-brain/shared/src/quiz.mjs";
import type {Passage,Source} from "@second-brain/shared/src/study.mjs";
import {Icon} from "./art";

type Props={source:Source;run?:Run;update:(value:Run|undefined)=>void;jump:(p:Passage)=>void};
function place(row:Passage){
 const t=row.seconds;
 return t===undefined?"Paragraph "+row.paragraph:Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
}
function Artwork(){
 return <svg className="quizArt" aria-hidden="true" viewBox="0 0 250 176" fill="none">
   <circle cx="142" cy="92" r="80" fill="white" opacity=".07"/>
   <circle cx="142" cy="92" r="62" stroke="#e0e5ff" opacity=".28" strokeDasharray="4 6"/>
   <g transform="rotate(-17 118 88)"><rect x="66" y="36" width="93" height="113" rx="12" fill="#a4c3ff"/><path d="M81 54h53M81 66h42" stroke="white" opacity=".7" strokeWidth="5" strokeLinecap="round"/></g>
   <g transform="rotate(10 136 83)"><rect x="91" y="25" width="99" height="124" rx="13" fill="#fff"/>
    <circle cx="140" cy="69" r="27" fill="#e9eaff"/>
    <path d="M131 62c0-14 25-12 19 1-2 5-10 5-10 12M140 84v.2" stroke="#5745dc" strokeWidth="5" strokeLinecap="round"/>
    <path d="M112 112h55M112 124h36" stroke="#c6d3f8" strokeWidth="6" strokeLinecap="round"/></g>
   <circle cx="190" cy="122" r="22" fill="#71e5c0"/><path d="m180 122 7 7 13-15" stroke="#074d52" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
   <path d="M47 20q1 14 14 15-13 1-14 15-1-14-14-15 13-1 14-15M219 44q1 10 11 11-10 1-11 11-1-10-11-11 10-1 11-11" fill="#ffe597"/>
   <circle cx="54" cy="134" r="4" fill="#94f8dc"/><circle cx="199" cy="20" r="3" fill="white"/>
 </svg>;
}
function Setup({source,update}:{source:Source;update:Props["update"]}){
 const [bank]=useState(()=>quizBank(source));
 const [count,size]=useState(Math.min(5,bank.length));
 const [mode,set]=useState<"choice"|"type">(bank.some(q=>q.alternatives.length>=2)?"choice":"type");
 const lengths=Array.from(new Set([3,5,10].map(n=>Math.min(bank.length,n))));
 if(!bank.length)return <div className="quizEmpty">
   <Icon name="text"/><h3>More text needed</h3>
   <p>Try a source with a few complete sentences. Headings, links and short fragments alone can’t make a reliable quiz.</p>
 </div>;
 return <>
  <div className="quizHero"><div><span>Active recall</span><h3>Test your memory</h3>
    <p>Find the missing words, then check the exact line in your source.</p></div><Artwork/></div>
  <fieldset className="quizFormats"><legend>Answer style</legend>
   <button aria-pressed={mode==="choice"} disabled={!bank.some(q=>q.alternatives.length>=2)} onClick={()=>set("choice")}>
    <Icon name="filter"/><span>Multiple choice<small>Pick the original wording</small></span></button>
   <button aria-pressed={mode==="type"} onClick={()=>set("type")}>
    <Icon name="edit"/><span>Type answers<small>Recall without options</small></span></button>
  </fieldset>
  <fieldset className="quizLength"><legend>Questions</legend>
   {lengths.map(n=><button key={n} aria-pressed={count===n} onClick={()=>size(n)}>{n}</button>)}
  </fieldset>
  <p className="quizHint">{mode==="choice"?"If the source has too few choices, type the missing words instead.":"Use the exact words. Capitalization and extra spaces don’t matter."}</p>
  <button className="quizGo" onClick={()=>update(beginQuiz(bank,count,mode))}>Start quiz <Icon name="arrow"/></button>
  <p className="quizHint quizPrivacy">Progress stays in this reader until you change files or reload.</p>
 </>;
}
function Quote({row,jump}:{row:Passage;jump:Props["jump"]}){
 return <div className="quizQuote"><blockquote dir="auto">{row.text}</blockquote>
   <button onClick={()=>jump(row)}><Icon name="text"/>Open source · {place(row)} <Icon name="arrow"/></button>
 </div>;
}
function Question({run,update,jump}:Props & {run:Run}){
 const q=run.questions[run.index],result=run.responses[run.index];
 const [draft,write]=useState("");
 const heading=useRef<HTMLHeadingElement>(null);
 const total=run.questions.length;
 const done=run.responses.length;
 const typed=!q.options.length;
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[]);
 function submit(value:string|null){update(gradeQuiz(run,value))}
 return <>
   <div className="quizStat"><strong>Question {run.index+1} of {total}</strong><span>{run.responses.filter(r=>r.correct).length} correct</span></div>
   <progress aria-label="Answered" max={total} value={done}/>
   <h3 tabIndex={-1} ref={heading}>Complete the source text</h3>
   <p className="quizStem" dir="auto">{q.left}{result?<mark>{q.answer}</mark>:<span aria-label="blank" role="img" className="quizGap"/>}{q.right}</p>
   {result?<div className="quizFeedback">
    <div role="status" data-right={result.correct}>
     <b>{result.correct?"Correct":result.value===null?"Skipped":"Review this answer"}</b>
     {!result.correct&&result.value!==null&&<p>Your answer · <bdi>{result.value}</bdi></p>}
     <p>Source answer · <strong dir="auto">{q.answer}</strong></p>
    </div>
    <Quote row={q.evidence} jump={jump}/>
    <button autoFocus className="quizGo" onClick={()=>update(advanceQuiz(run))}>{done===total?"See results":"Next question"} <Icon name="arrow"/></button>
   </div>:<form className="quizForm" onSubmit={e=>{e.preventDefault();submit(draft)}}>
    {typed?<label>Missing words<input autoComplete="off" dir="auto" value={draft} maxLength={140} onChange={e=>write(e.target.value)} placeholder="Type the original words"/></label>:
    <fieldset className="quizOptions"><legend>Choose one answer</legend>
      {q.options.map((word,i)=><label key={word}><input name="answer" type="radio" value={word} checked={draft===word} onChange={()=>write(word)}/>
       <span>{String.fromCharCode(65+i)}</span><bdi>{word}</bdi></label>)}
    </fieldset>}
    <div className="quizActions"><button type="button" onClick={()=>submit(null)}>Skip</button>
     <button className="quizGo" disabled={!draft.trim()}>Check answer <Icon name="check"/></button></div>
   </form>}
 </>;
}
function Results({run,update,jump}:Props & {run:Run}){
 const hits=run.responses.filter(r=>r.correct).length,total=run.questions.length;
 const missed=total-hits;
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[]);
 return <>
  <div className="quizFinish"><div className="quizScore" style={{backgroundImage:"conic-gradient(var(--accent) "+(100*hits/total)+"%, var(--line) 0)"}}><b>{hits}/{total}</b></div>
   <div><h3 tabIndex={-1} ref={heading}>Quiz complete</h3><p>{missed?missed+" to review, including "+run.responses.filter(r=>r.value===null).length+" skipped.":"All correct on this round."}</p></div>
  </div>
  <div className="quizActions"><button onClick={()=>update(undefined)}>New quiz</button>
    {missed>0&&<button className="quizGo" onClick={()=>update(missedQuiz(run))}>Retry missed ({missed})</button>}</div>
  <h3>Answer review</h3>
  {run.questions.map((q,i)=>{
    const r=run.responses[i];
    return <details key={i} className="quizReview">
     <summary><span data-right={r.correct}>{r.correct?"Correct":r.value===null?"Skipped":"Missed"}</span><bdi>{i+1}. {q.answer}</bdi><Icon name="chevron"/></summary>
     {r.value&&!r.correct&&<p>Your answer · <bdi>{r.value}</bdi></p>}
     <Quote row={q.evidence} jump={jump}/>
    </details>;
  })}
 </>;
}
export function Quiz(props:Props){
 const {run}=props;
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{root.current?.scrollTo(0,0)},[run?.index,run?.responses.length]);
 return <div className="quizBody" ref={root}>
  {!run?<Setup {...props}/>:run.index>=run.questions.length?<Results {...props} run={run}/>:<Question key={run.index} {...props} run={run}/>}
 </div>;
}
