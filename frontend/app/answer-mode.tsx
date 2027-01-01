"use client";
import {useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {AnswerMode} from "@second-brain/shared";
import {answerPlan,resolveBehaviour} from "@second-brain/shared/src/reply-style.mjs";
import {Panel} from "./panel";
import {Icon} from "./art";

const modes={
 auto:{name:"Auto",icon:"sparkle",help:"Use the wording of each question"},
 direct:{name:"Direct",icon:"bolt",help:"Give the answer first, with essential details"},
 teach:{name:"Teach",icon:"school",help:"Connect the main idea to the supporting facts"}
};
const keys=Object.keys(modes) as AnswerMode[];
const names={standard:"Standard",teach:"Teach",direct:"Direct"};
function Picker({initial,close,apply}:{initial:AnswerMode;close:()=>void;apply:(value:AnswerMode)=>void}){
 const panel=useRef<HTMLDialogElement>(null);
 const [choice,choose]=useState(initial);
 useLayoutEffect(()=>{
   const node=panel.current!;
   node.showModal();
   node.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true});
   return ()=>node.close();
 },[]);
 return createPortal(<Panel className="styleEditor modePicker" ref={panel} aria-label="Answer mode"
   onCancel={e=>{e.preventDefault();close()}}>
  <header><span className="binMark"><Icon name="school"/></span>
   <div><h2>Answer mode</h2><small>For your next send</small></div>
   <button className="icon" type="button" aria-label="Close answer mode" onClick={close}><Icon name="close"/></button>
  </header>
  <div className="modeList" role="group" aria-label="Choose a mode">
   {keys.map(k=><button type="button" key={k} aria-label={modes[k].name} aria-pressed={choice===k} onClick={()=>choose(k)}>
    <span><Icon name={modes[k].icon}/></span>
    <span><strong>{modes[k].name}</strong><small>{modes[k].help}</small></span>
    {choice===k&&<Icon name="check"/>}
   </button>)}
  </div>
  <section className="modeSample" aria-live="polite">
   <small>Example · How do I practise recall?</small>
   {choice==="auto"?<p>Auto picks <b>Teach</b> for a walkthrough and <b>Direct</b> for a specific fact like a date.</p>:
    choice==="direct"?<p>Close the book, write what you remember, then check your notes.</p>:
    <p>Start with a question and close the book. Write the answer from memory. Then compare it with your notes to find the gaps you should practise next.</p>}
  </section>
  <p className="modeHelp">Your saved detail and format still apply. Type /auto, /direct or /teach to override a choice.</p>
  <footer><button type="button" onClick={close}>Cancel</button>
    <button type="button" onClick={()=>{apply(choice);close()}}>Use {modes[choice].name}</button></footer>
 </Panel>,document.body);
}
export function useAnswerMode(parts:string[],visible:boolean,disabled:boolean){
 const [mode,set]=useState<AnswerMode>("auto");
 const [open,toggle]=useState(false);
 const plans=parts.map(q=>resolveBehaviour(q,{mode})).flatMap(r=>{
   if(!r.ok)return [];
   const chosen=r.settings.mode??"auto";
   return [{chosen,...answerPlan(r.message,chosen)}];
 });
 const first=plans[0];
 const chosen=first?.chosen??mode;
 const explanation=plans.length>1?plans.map((p,i)=>(i+1)+". "+names[p.kind]).join(" · "):
   first?(chosen==="auto"?"Auto → "+names[first.kind]+" · "+first.why:
    chosen!==mode?"Command overrides "+modes[mode].name+" for this question.":first.why):"";
 return {mode,clear:()=>set("auto"),
  trigger:<><button className="contextButton modeTrigger" aria-label="Answer mode" data-linked={chosen!=="auto"}
    type="button" disabled={disabled} aria-haspopup="dialog" onClick={()=>toggle(true)}>
    <Icon name={modes[chosen].icon}/>{modes[chosen].name}<Icon name="down"/></button>
   {open&&visible&&<Picker initial={mode} close={()=>toggle(false)} apply={set}/>}</>,
  hint:explanation?<div className="modeReason">{explanation}</div>:null};
}

export function RecallAnswer({answer,available}:{answer:string;available:boolean}){
 const [hidden,hide]=useState(false);
 if(!available)return <div className="reply" dir="auto">{answer}</div>;
 return <>
  {hidden?<p className="recallCue">Answer from memory, then check your explanation against the original.</p>:
   <div className="reply" dir="auto">{answer}</div>}
  <button className="recallAction" type="button" onClick={()=>hide(!hidden)} aria-expanded={!hidden}>
   <Icon name={hidden?"bulb":"school"}/>{hidden?"Reveal answer":"Practise recall"}</button>
 </>;
}
