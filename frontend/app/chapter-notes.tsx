"use client";

import {useState} from "react";
import {chapterText,locationOf,type Chapter,type DeepLesson,type Point} from "@second-brain/shared/src/chapters.mjs";
import type {Passage} from "@second-brain/shared/src/study.mjs";
import {useStudy} from "./use-study";
import {Icon} from "./art";
import {Thread} from "./signature";

type Snapshot=Chapter & {revision:string;ai:boolean;sample?:boolean};
type Props={id:string;title:string;jump:(row:Passage)=>void};
type LessonResult={index:number;revision:string;lesson:DeepLesson};
function label(chapter:Chapter["outline"][number]){
  return chapter.title+(chapter.part>1?" · "+chapter.part:"");
}

function StudySet({page,title,jump,id,move}:Props&{page:Snapshot;move:(index:number)=>void}){
  const [requested,setRequested]=useState(false);
  const [copied,notify]=useState("");
  const [reveal,show]=useState(false);
  const {busy,data,error,retry}=useStudy<LessonResult>(requested?
    JSON.stringify({id,action:"teach",index:page.index,revision:page.revision}):"");
  const lesson=data&&data.index===page.index&&data.revision===page.revision&&
    [...data.lesson.steps,data.lesson.answer].every(p=>Number.isInteger(p.source)&&page.notes[p.source-1])?data.lesson:undefined;
  const first=page.outline[0].index;
  const after=first+page.outline.length;
  const notes=()=>chapterText(title,page,lesson);
  async function copy(){
    try{await navigator.clipboard.writeText(notes());notify("Copied to clipboard.")}
    catch{notify("Clipboard unavailable. Use Download instead.")}
  }
  function download(){
    const url=URL.createObjectURL(new Blob([notes()],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a");
    link.href=url;link.download="SecondBrain-notes-"+(page.index+1)+".txt";
    link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  function point(row:Point){
    const passage=page.notes[row.source-1];
    return <p dir="auto">{row.point} <button className="noteLink" title="Open supporting passage"
      onClick={()=>jump(passage)}>[{row.source}] {locationOf(passage)} <Icon name="arrow"/></button></p>;
  }
  return <>
    <div className="chapterLayout">
      <nav aria-label="Chapter outline">
        <small>Contents</small>
        {first>0&&<button onClick={()=>move(first-1)}>← Earlier sections</button>}
        {page.outline.map(n=><button key={n.index} aria-current={n.index===page.index?"step":undefined}
          onClick={()=>move(n.index)}><b>{String(n.index+1).padStart(2,"0")}</b><span dir="auto">{label(n)}</span></button>)}
        {after<page.total&&<button onClick={()=>move(after)}>Later sections →</button>}
      </nav>
      <div className="chapterBody">
        <select aria-label="Choose chapter" value={page.index} onChange={e=>move(Number(e.target.value))}>
          {first>0&&<option value={first-1}>Earlier sections</option>}
          {page.outline.map(n=><option key={n.index} value={n.index}>{n.index+1}. {label(n)}</option>)}
          {after<page.total&&<option value={after}>Later sections</option>}
        </select>
        <div className="chapterCover">
          <Thread/>
          <small>{page.printed?"Source heading":"Grouped passages"} · {page.index+1} / {page.total}</small>
          <h3 dir="auto">{label(page)}</h3>
        </div>
        <div className="noteTools"><h4>Source notes</h4>
          <button onClick={copy} title="Copy notes"><Icon name="copy"/>Copy</button>
          <button onClick={download}>Download</button>
        </div>
        {copied&&<p className="studyHint" role="status">{copied}</p>}
        <ol className="sourceNotes">
          {page.notes.map((row,i)=><li key={i}>
            <b>{i+1}</b>
            <div>
              <p dir="auto">{row.lead}{row.lead.length<row.text.length&&!/[.!?।。！？]$/u.test(row.lead)?"…":""}</p>
              <div className="noteActions">
                <button className="noteLink" onClick={()=>jump(row)}>Open {locationOf(row)} <Icon name="arrow"/></button>
                {row.kind!=="Passage"&&<span>{row.kind==="Definition"?"Possible definition":"Example"}</span>}
              </div>
              {row.lead!==row.text&&<details><summary>Full passage</summary><blockquote dir="auto">{row.text}</blockquote></details>}
            </div>
          </li>)}
        </ol>
        <section className="chapterLesson">
          <h4><Icon name="sparkle"/>Go deeper</h4>
          {!page.ai?<p>Local AI is disabled. You can still read, copy and download the source notes.</p>:<>
            <p className="studyHint">{page.sample?"Offline sample · Prewritten explanation": "Only this section goes to local Qwen. Check the explanation against its linked passages."}</p>
            {!requested&&<button className="teachButton" onClick={()=>{setRequested(true);notify("")}}>Explain this section <Icon name="arrow"/></button>}
            {busy&&<p role="status">Building a step-by-step explanation…</p>}
            {requested&&!busy&&!lesson&&<p role="alert">{error||"Could not match the lesson to this source."} <button onClick={retry}>Retry</button></p>}
            {lesson&&<>
              <ol>{lesson.steps.map((step,i)=><li key={i}>{point(step)}</li>)}</ol>
              <div className="recall"><small>Test yourself</small><p dir="auto">{lesson.question}</p>
                <button aria-expanded={reveal} onClick={()=>show(!reveal)}>{reveal?"Hide answer":"Reveal answer"}</button>
                {reveal&&<div className="recallAnswer">{point(lesson.answer)}</div>}
              </div>
            </>}
          </>}
        </section>
      </div>
    </div>
    <footer>
      <button disabled={!page.index} onClick={()=>move(page.index-1)}>← Previous</button>
      <span>{page.index+1} / {page.total}</span>
      <button disabled={page.index+1>=page.total} onClick={()=>move(page.index+1)}>Next →</button>
    </footer>
  </>;
}

export function ChapterNotes(props:Props){
  const [position,set]=useState<{index:number;revision?:string}>({index:0});
  const {data,error,busy,retry}=useStudy<Snapshot>(JSON.stringify({id:props.id,action:"chapter",...position}));
  if(busy)return <p className="chapterStatus" role="status">Opening notes…</p>;
  if(error||!data||data.index!==position.index||(position.revision&&data.revision!==position.revision)){
    return <p role="alert">{error||"Could not match the chapter."} <button onClick={retry}>Retry</button></p>;
  }
  return <StudySet {...props} key={data.index} page={data} move={index=>set({index,revision:data.revision})}/>;
}
