import {sampleCards} from "./flashcards.mjs";
const cards=sampleCards();
import {quizSample} from "./quiz.mjs";
import {ShareDemo} from "./share";
import {ClipDemo} from "./clip";
import {demoPreference,demoAnswer} from "./style.mjs";
const prefs=demoPreference();
import {sampleExport} from "./export.mjs";
import {samplePairs} from "./duplicates.mjs";
import {sampleTrash} from "./trash.mjs";
import {mockLinks,numbered} from "./context.mjs";
import {sampleMetadata} from "./metadata.mjs";
import {sampleCollections} from "./collections.mjs";
import {chapterPage} from '../../shared/src/chapters.mjs';
import {startProjects,inProject,sampleProject,previewBoard} from './projects';
import {studyGuide,studyPassages} from '../../shared/src/study.mjs';
import {AccountScene} from '../../frontend/app/signature';
import {useState,Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {Shelf,WorkspaceView,AccountMenu} from '../../frontend/app/workspace';
import {route} from '../../frontend/app/routes';
import {usePathname} from './adapter';

const notes=[
 ["text","How memory works","memory,learning,psychology","Memory is a process, not a place. When we learn a new idea, we connect it to what we already know.\n\nEncoding turns an experience into a trace. Storage keeps that trace available. Retrieval brings it back when a question, a smell or a familiar place gives us a cue.\n\nFor Friday’s study group, try closing the book and writing down three things you remember. Check what you missed, then try again tomorrow.","Recalling an idea strengthens your ability to find it again. Space out practice and check your answers after each attempt."],
 ["text","Retrieval practice","learning,revision","Start each session with one question. Write your answer before looking at your notes."],
 ["text","The spacing effect","memory,learning","Review after one day, then three days, then a week. Keep the intervals flexible."],
 ["text","Designing a quiet study space","focus,habits","Put the phone away, clear the desk and keep a notebook within reach."],
 ["pdf","Cognitive science handbook","psychology,memory","Chapter 3 · Working memory is the mental workspace we use for a task."],
 ["pdf","Algorithm design handbook","computer science","An algorithm is a finite sequence of steps for solving a problem."],
 ["pdf","Data structures · Unit 4","computer science","A tree is a connected graph with no cycles."],
 ["video","Lecture 07 · Attention","learning,focus","Transcript sample · Let’s begin with selective attention and how it shapes what we remember."],
 ["video","Lecture 07 · Attention","learning,focus",""],
 ["article","Dijkstra’s algorithm","graphs,study","Use a priority queue to expand the nearest unsettled vertex."],
 ["image","Neuron sketch","psychology,science","OCR sample · Dendrite, cell body, axon and synapse."],
 ["audio","Study group recording","revision,learning","Audio transcript · Compare active recall with rereading in the next session."],
 ["article","Better questions","revision","What makes a question useful for self-testing?"],
 ["image","Whiteboard · sorting","computer science","Merge sort follows a divide-and-conquer approach."],
 ["audio","Morning reflection","habits","Today I will finish the exercise before reading the solutions."],
 ["video","Recursion walkthrough","computer science","Check the base case, then follow a single recursive call."],
 ["pdf","Field guide to observation","research","Record the time and location of every observation."],
 ["text","Planning the next semester and keeping track of weekly review sessions","habits","Leave room for review before adding more material."],
 ["text","Learning that lasts","learning,revision",`## Active recall

Retrieval practice means bringing an idea to mind before checking your notes. The effort exposes gaps that rereading can hide.

For example, close your book and sketch a circuit from memory. Compare your drawing with the original and mark the missing connections.

Use those gaps to decide what to practise next.

## Spacing your practice

Leave time between attempts so that you have to retrieve the idea again.

For example, review the circuit tomorrow, in three days, and a week later. Bring the next attempt forward if you lose a key detail.

## Learning from mistakes

Keep a short error log. Record the question, your first attempt and the correction.

Write down why the correction works. Test the same idea later with a different example.

## A weekly review

Choose two topics from the week and explain them without your notes.

Check the explanations against the source. Turn each missing point into a question for the next session.

Reading · The Critical Importance of Retrieval for Learning (2008). DOI 10.1126/science.1152408`],
];
const uid=i=>'12345678-1234-4234-8234-'+String(i).padStart(12,'0');
startProjects(uid);
let items=notes.map(([type,title,tags,text,summary],i)=>({id:uid(i+1),type,title,original:title,status:i===8?'failed':'ready',
 text,summary:summary||null,tags:tags.split(','),date:'2026-12-'+String(27-i).padStart(2,'0'),cues:[],customTitle:null}));
const pairs=samplePairs();
items.push({...items[1],id:uid(20),title:"Active recall · saved copy",original:"Active recall · saved copy",date:"2026-12-02",tags:["exam"],summary:"Start with a question. Try answering it from memory."},
 {...items[2],id:uid(21),title:"Study intervals",original:"Study intervals",date:"2026-12-01",tags:["revision"],text:"Review the next day, after three days, and again a week later. Adjust the schedule as you learn."});
items.push({...items[0],id:uid(22),title:quizSample.title,original:quizSample.title,text:quizSample.text,summary:null,tags:["geography","revision"]});
let sessions=['Memory and recall','Exam revision plan','Research methods','Research methods','How does sleep help?','Study techniques','Attention and focus','Graphs and trees','Spacing out practice','Psychology glossary','A week of revision','Review my lecture','Sorting examples','Where do I start?','Compare the readings','Learning habits'].map((title,i)=>({id:uid(i+101),title,original:title,pinned:i===0,created_at:'2026-12-'+String(27-i).padStart(2,'0')+'T09:15:00Z'}));
// A long sample conversation makes page scrolling testable offline.
sessions[0].turns=["What helps a memory stick?","How can I test myself?","How often should I review?","What can I do before bed?","What should I write down?","Give me another example.","How do I make a revision plan?"].map((question,i)=>turn(items[i],question));
let refresh;
const profile={email:'mira@example.invalid',name:'Mira Sen',initials:'MS',since:'July 2026'};
const bin=sampleTrash();
const collections=sampleCollections([
 {id:uid(501),name:"Exam essentials",archived:false,files:[1,2,4,6,10].map(uid),chats:[101,102].map(uid)},
 {id:uid(502),name:"Learning science",archived:false,files:[1,3,5,19].map(uid),chats:[101].map(uid)},
 {id:uid(503),name:"Watch later",archived:false,files:[8,9].map(uid),chats:[]},
 {id:uid(504),name:"First semester",archived:true,files:[4,9].map(uid),chats:[103].map(uid)}
]);
for(const [n,type,title] of [[955,"pdf","Cognitive science · lecture slides"],[956,"text","Reading list for January"],[957,"audio","Study group notes"]]){
 const example={...items.find(x=>x.type===type),id:uid(n),title,original:title,status:"ready"};
 bin({op:"move",id:example.id},[example],[]);
}
window.fetch=async(path,options)=>{
 if(path==="/flashcards"){
   const {item,cmd}=JSON.parse(options.body),r=items.find(x=>x.id===item);
   if(!r)return Response.json({error:"MISSING"},{status:404});
   const {value,status}=cards(item,{source_type:r.type,extracted_text:r.text,video_cues:r.cues},cmd);
   return Response.json(value,{status});
 }
 if(path==="/style-data"){
   const data=prefs(JSON.parse(options.body));
   return Response.json(data,{status:data.error?409:200});
 }
 if(path==="/export-data"){
   const data=sampleExport(JSON.parse(options.body));
   return data instanceof Uint8Array?new Response(data,{headers:{"X-Original-Ext":"png"}}):Response.json(data);
 }
 if(path==="/duplicate-data"){
   const cmd=JSON.parse(options.body),active=items.slice();
   const result=pairs(cmd,active,collections({op:"list"},items,sessions).groups,bin);
   if(cmd.op==="move"&&!result.error){items=active;refresh()}
   return Response.json(result,{status:result.error?409:200});
 }
 if(path==="/trash-data"){
   const cmd=JSON.parse(options.body);
   const active=items.slice();
   const result=bin(cmd,active,collections({op:"list"},items,sessions).groups);
   if(cmd.op!=="list"&&!result.error){items=active;refresh()}
   return Response.json(result,{status:result.error?409:200});
 }
 if(path==="/item-metadata"){
   const cmd=JSON.parse(options.body);
   const result=sampleMetadata(cmd,items);
   if(cmd.op==="edit"&&!result.error){items=[...items];refresh()}
   return Response.json(result,{status:result.error?409:200});
 }
 if(path==="/collection-data"){
   const b=collections(JSON.parse(options.body),items,sessions);
   return Response.json(b,{status:b.error?409:200});
 }
 if(path==="/project-data")return previewBoard(JSON.parse(options.body),items,sessions);
 if(path==='/references'){
  const {mode,value,consent}=JSON.parse(options.body);
  const row={doi:"10.1126/science.1152408",title:"The Critical Importance of Retrieval for Learning",
    authors:"Karpicke, Roediger",year:2008,journal:"Science",publisher:"American Association for the Advancement of Science (AAAS)",notice:false};
  const match=mode==="doi"?value===row.doi:row.title.toLowerCase().includes(value.toLowerCase());
  return Response.json({rows:consent===true&&match?[row]:[]});
 }
 if(path==='/study'){
  const {id,action,index,query,page}=JSON.parse(options.body);
  const row=items.find(x=>x.id===id);
  if(!row)return Response.json({},{status:404});
  const rows=studyPassages({source_type:row.type,extracted_text:row.text});
  if(action==='chapter'){
    const page=chapterPage({source_type:row.type,extracted_text:row.text},index);
    return Response.json({...page,sample:true,ai:true,revision:'sample'});
  }
  if(action==='teach'){
    const page=chapterPage({source_type:row.type,extracted_text:row.text},index);
    const examples=[
      ['Start with an unaided attempt. It tells you what you can retrieve before the text gives you any hints.','Check the circuit drawing against the original. A missing wire identifies a connection to practise next.','Why draw the circuit before checking your book?','The drawing reveals gaps in recall that rereading can conceal.'],
      ['Time between attempts gives you another chance to retrieve the idea.','Use the proposed intervals as a starting point, then shorten the next gap if you miss a detail.','When should you bring a review forward?','When you lose a key detail.'],
      ['Compare your first attempt with the correction in the log.','Explain the reason behind the correction and apply it to another example.','What belongs in an error log?','The question, your first attempt and the correction.'],
      ['Begin with two topics and explain both without notes.','Use the original to spot gaps and turn those gaps into questions.','What should you do with a missing point?','Turn it into a question for the next session.']
    ];
    const second=Math.min(2,page.notes.length);
    const [first,next,q,a]=id===uid(19)?examples[index]:['Read the first passage and restate its main claim in your own words.','Check each detail in your explanation against the selected text.','What does the first note say?',page.notes[0].lead];
    return Response.json({revision:'sample',index,lesson:{steps:[{point:first,source:1},{point:next,source:second}],question:q,answer:{point:a,source:id===uid(19)&&[1,3].includes(index)?2:1}}});
  }
  if(action==='guide')return Response.json({...studyGuide(rows,page,query),sample:true,ai:true,revision:'sample'});
  const quote=rows[index].lead;
  const memory=id===uid(1)&&index===0;
  return Response.json({revision:'sample',index,lesson:{
   concept:memory?'Connecting new ideas':row.title,quote,
   explanation:memory?'Memory links unfamiliar information to things you already know. That connection gives you another way to recall it later.':'Try explaining this passage in your own words, then compare your explanation with the quotation below.',
   example:memory?'When learning about circuits, connect the idea of current to water flowing through a familiar pipe.':''}});
 }
 if(path!=='/content')throw Error('Offline preview');
 const {id,query}=JSON.parse(options.body);
 const row=items.find(x=>x.id===id);
 return Response.json(id?{text:row.text,summary:row.summary,summaryManual:!!row.summary_manual,cues:[]}:items.filter(x=>x.text.toLowerCase().includes(query)).map(x=>x.id));
};
const rename=async(id,v)=>{items=items.map(x=>x.id===id?{...x,title:v||x.original,customTitle:v}:x);refresh();return true};
function turn(x,question){
 return {question,result:{status:'answered',answer:'Sample excerpt · '+x.text.slice(0,148),citations:[{label:1,item_id:x.id,title:x.title,source_type:x.type,excerpt:x.text.slice(0,240)}]}};
}
const sampleTurns=s=>numbered(s,s.turns??(items.length?[turn(items[0],s.original)]:[]));
async function chat({kind,style,id,title,query,pinned,question,selection,project,cmd,links,once,contextTitle,offset=0}){
 if(kind==="context")return mockLinks(sessions,cmd,sampleTurns);
 let s=sessions.find(v=>v.id===id);
 if(kind==='list')return {sessions:sessions.filter(x=>[x.title,...(x.turns??[]).flatMap(t=>[t.question,t.result.answer])].join(' ').toLowerCase().includes((query||'').toLowerCase())).sort((x,y)=>Number(y.pinned)-Number(x.pinned)).map(x=>({...x}))};
 if(kind==='graph')return {graph:sessions.map((x,i)=>({...x,links:items.slice(i,i+3).map(y=>({item_id:y.id,turns:1}))}))};
 if(kind==='related')return {related:{limited:false,indexed:items.length,links:items.slice(1,6).map(x=>({a:items[0].id,b:x.id,score:.84,same:false}))}};
 if(kind==='delete'){sessions=sessions.filter(x=>x.id!==id);return {deleted:id}}
 if(kind==='pin'){s.pinned=pinned;return {pinned}}
 if(kind==='rename'){s.title=title||s.original;s.custom_title=s.title;return {renamed:s.title}}
 if(kind==='open')return s?{turns:sampleTurns(s).slice(offset,offset+50),contextIds:s.contextIds,customTitle:s.title,isPinned:s.pinned}:{error:'Chat unavailable'};
 if(!items.length)return {error:'Save a sample note first.'};
 const eligible=project?inProject(project,items):[];
 if(project&&!eligible.length)return {error:"No ready files in this project."};
 const info=links?mockLinks(sessions,{op:"send",target:id,question,sources:links},sampleTurns):null;
 if(info?.error)return info;
 if(!s){s={id:uid(Date.now()%1e12),title:question.slice(0,56),original:question.slice(0,56),turns:[],created_at:new Date().toISOString()};sessions.unshift(s)}
 const chosen=selection?.ids.map(key=>items.find(x=>x.id===key&&x.status==="ready"));
 if(chosen?.some(x=>!x))return {error:"A selected item is unavailable."};
 const t=turn(chosen?.[0]??eligible[0]??items[0],question);
 if(project)sampleProject(project,s,t,items);
 if(chosen){
   t.result.selection=selection;
   t.result.citations=chosen.map((x,i)=>({...turn(x,question).result.citations[0],label:i+1}));
   t.result.answer="Offline sample · "+(selection.mode==="compare"?"Side by side":"Selected excerpts")+"\n"+
     chosen.map((x,i)=>"["+(i+1)+"] "+x.title+" — "+x.text.slice(0,120)).join("\n");
 }
 if(info){
   s.contextIds=once?links.slice(0,-once):links;if(!id&&contextTitle)s.title=contextTitle;
   t.result.linked=info.linked;
   t.result.answer="Offline sample · "+info.linked.map(x=>x.title).join(" + ")+"\n"+t.result.answer;
 }
 if(Object.keys(style||{}).length||question.trim().startsWith("/")){
   t.result.answer=demoAnswer(question,style,chosen||info||project?t.result.answer:(eligible[0]??items[0]).text);
 }
 s.turns=sampleTurns(s);s.turns.push(t);return {id:s.id,turn:t};
}
async function capture(form){
 const type=form.get('kind'),text=form.get('value'),title=form.get('title')||text.slice(0,65);
 items=[{id:uid(Date.now()%1e12),type,text,title,original:title,date:'2026-12-28',status:'ready',tags:[],cues:[]},...items];refresh();
 return {saved:type,labelled:true};
}
async function search(term){
 return {items:items.filter(x=>[x.title,x.text,...x.tags].join(' ').toLowerCase().includes(term.toLowerCase())).slice(0,10).map(x=>({...x,source_type:x.type,excerpt:x.text.slice(0,120)}))};
}
function reset(){try{sessionStorage.removeItem('demo:workspace')}catch{}location.hash='/library';location.reload()}
function App(){
 const path=usePathname();
 const [,set]=useState(0);
 refresh=()=>set(i=>i+1);

 if(path==="/share")return <ShareDemo large={()=>{
  if(!items.some(i=>i.id===uid(10100))){
   const more=Array.from({length:Math.max(0,1200-items.length)},(_,i)=>{
    const base=items[i%items.length],title=base.title+" · "+String(i+items.length+1).padStart(4,"0");
    return {...base,title,original:title,id:uid(10100+i)};
   });
   items=[...items,...more];
  }
  location.hash="/library";
 }} insert={c=>{
  items=[{id:uid(Date.now()%1e12),original:c.title,tags:[],date:"2027-01-01",status:"ready",...c},...items];
 }}/>;
 if(path==="/clip")return <ClipDemo insert={c=>{
  const title=c.title.trim()||"New clip";
  items=[{id:uid(Date.now()%1e12),type:c.kind,title,original:title,tags:[],date:"2027-01-01",status:"ready",
    text:c.kind==="text"?c.body+"\n\nSource · "+c.url:c.kind==="image"?"Sample screenshot":c.url,
    url:c.kind==="article"?c.url:null},...items];
 }}/>;
 if(path==='/login')return <AccountScene preview><div className="login">
  <h1>Welcome back</h1><p>Explore a study library with sample notes, files and conversations.</p>
  <div className="identity" style={{marginBlock:'26px'}}><span className="avatar">MS</span><div><strong>Mira Sen</strong><small>Sample account · {items.length} sources</small></div></div>
  <button className="primary" onClick={()=>location.hash='/library'}>Open sample library →</button>
  <button className="outline" style={{width:"100%",marginTop:12}} onClick={()=>location.hash='/chat'}>Try selected-source chat</button>
  <button className="outline" style={{width:"100%",marginTop:10}} onClick={()=>location.hash='/projects'}>Preview nested projects</button>
  <p style={{textAlign:'center',fontSize:'13px',marginBottom:0}}>Offline preview · No sign-in required</p>
 </div></AccountScene>
 return <main className="workspace">
  <header><a className="brand w-fit" href="#/library"><span/>SecondBrain</a><AccountMenu profile={profile} signOutAction={reset}/></header>
  <Suspense fallback={<p>Opening…</p>}>
   <Shelf profile={profile} scope="sample" chat={chat} capture={capture} search={search} rename={rename} items={items}
    outlet={<WorkspaceView view={route(path).view}/>}/>
  </Suspense>
  <footer className="demoFlag">18.2 <button onClick={()=>location.hash='/share'}>Share</button> <button onClick={()=>location.hash='/clip'}>Clipper</button> <span className="dragHint">· Sample replies</span> <button onClick={()=>location.hash='/projects'}>Projects</button><button onClick={()=>location.hash='/login'}>Login</button> <button onClick={reset}>Reset</button></footer>
 </main>
}
if(!location.hash||["#/quiz","#/flashcards"].includes(location.hash)){
 const target=location.hash==="#/quiz"?".quizTrigger":".flashTrigger";
 location.hash='/library/'+uid(22);
 const openQuiz=new MutationObserver(()=>{
  const button=document.querySelector(target);
  if(button){openQuiz.disconnect();button.click()}
 });
 openQuiz.observe(document.getElementById('root'),{childList:true,subtree:true});
 setTimeout(()=>openQuiz.disconnect(),10000);
}
if(location.hash==="#/lesson"){
 location.hash='/library/'+uid(19);
 const ready=new MutationObserver(()=>{
   const tab=[...document.querySelectorAll(".studySwitch button")].find(el=>el.textContent==="References");
   if(tab){ready.disconnect();tab.click();return}
   const button=document.querySelector('.studyTrigger');
   if(button&&!document.querySelector(".studyGuide"))button.click()
 });
 ready.observe(document.getElementById('root'),{childList:true,subtree:true});
 setTimeout(()=>ready.disconnect(),6000);
}
createRoot(document.getElementById('root')).render(<App/>);
