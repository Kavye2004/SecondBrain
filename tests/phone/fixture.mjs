import {sampleCards} from "../../scripts/preview/flashcards.mjs";
let deck=sampleCards();
import {quizSample} from "../../scripts/preview/quiz.mjs";
import {demoPreference,demoAnswer} from "../../scripts/preview/style.mjs";
let prefs;
import {sampleExport} from "../../scripts/preview/export.mjs";
import {samplePairs} from "../../scripts/preview/duplicates.mjs";
let pairs;
import {sampleTrash} from "../../scripts/preview/trash.mjs";
import {mockLinks,numbered} from "../../scripts/preview/context.mjs";
import {sampleMetadata} from "../../scripts/preview/metadata.mjs";
import {sampleCollections} from "../../scripts/preview/collections.mjs";
let collections,bin;
import {chapterPage} from "../../shared/src/chapters.mjs";
import {studyGuide,studyPassages} from '../../shared/src/study.mjs';
import http from 'node:http';
import fs from 'node:fs';
let rows=[],sessions=[],projects;
const exam="00000000-0000-4000-8000-300000000001";
const notes="00000000-0000-4000-8000-300000000002";
function init(){
prefs=demoPreference();
pairs=samplePairs();bin=sampleTrash();collections=sampleCollections();
rows=Array.from({length:process.env.SB_ACCESS_SAMPLE?1200:33},(_,i)=>({id:'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),source_type:['text','pdf','video','video','article','audio','image'][i%7],status:i===3?'failed':'ready',title:process.env.SB_ACCESS_SAMPLE?'Sample '+String(i+1).padStart(4,'0'):['How memory works','Neural pathways','Morning lecture','Morning lecture','Learning in context','Audio journal','Study diagram'][i%7],extracted_text:(i===0?'Working memory keeps a small amount of information active.':'Key point. '.repeat(process.env.SB_ACCESS_SAMPLE?20:20000)+' late passage'),created_at:'2026-12-21T12:00:00Z',tags:['memory','science'],summary:'A study of memory and learning.'}));
if(process.env.SB_FLASH_SAMPLE){
 Object.assign(rows[2],{title:"Water cycle captions",extracted_text:"Water turns to vapour.",video_cues:[
  {start:1,end:6,text:"First caption."},{start:63.5,end:68,text:"Water turns to vapour."}
 ]});
}
if(process.env.SB_QUIZ_SAMPLE){
 Object.assign(rows[0],{title:quizSample.title,extracted_text:quizSample.text,summary:null,tags:["geography","revision"]});
}
sessions=rows.map((r,i)=>({...r,custom_title:'Review '+(i>1?i:0),pinned:false}));
projects={nodes:[{id:exam,name:"Revision",parent:null,trashed:false},{id:notes,name:"Memory",parent:exam,trashed:false}],
 files:{[rows[0].id]:notes},chats:sessions.map(s=>({id:s.id,title:s.custom_title,date:s.created_at,parent:null}))};
}init();
http.createServer(async(req,res)=>{
const u=new URL(req.url,'http://localhost'),path=u.pathname;
const media=/^\/items\/(pdf|image|audio|video)$/.exec(path);
let payload='';for await(const c of req)if(!media)payload+=c;
let b;
try{b=JSON.parse(payload||'{}')}catch{return send({},400)}
function send(x,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(x))}
const m=fs.existsSync('api-fixture-mode')?fs.readFileSync('api-fixture-mode','utf8').trim():'';
if(path==='/reset'){deck=sampleCards();init();return send({})}
if(path==='/auth/v1/user')return send({email:'reader@example.invalid'})
if(path==='/auth/v1/token')return send({access_token:'sample',refresh_token:'sample-refresh',expires_in:3600,user:{id:'fixture',email_confirmed_at:'2026-01-01'}})
if(path==='/internal/check')return send({ok:true})
if(path==='/account/profile')return send({profile:{first_name:'Mira',last_name:'Sen',username:'mira'}})
if(req.method==='POST'&&(path==='/items'||media)){
 if(req.headers.authorization!=="Bearer sample")return send({},401);
 const item={id:crypto.randomUUID(),source_type:media?.[1]||b.source_type,created_at:new Date().toISOString(),
  extracted_text:media?"Sample file. Contents were discarded.":b.text||"",source_url:b.source_url||null,
  title:media?"Sample "+media[1]:null,status:"ready",tags:[]};
 rows.unshift(item);
 return send({id:item.id},201)
}
if(path==='/items'||path==='/items/catalog'){
 if(m==='slow')return setTimeout(()=>send([]),22000)
 if(m==='expired')return send({},401)
 if(m==='offline')return send({},503)
 let data=m==='small'?rows.slice(0,1):rows;
 return send(path==='/items'?data:data.map(r=>({...r,summary:r.summary?.slice(0,480),extracted_text:r.extracted_text.slice(0,240)})))
}
if(path==='/chat/style'){
 if(req.headers.authorization!=="Bearer sample"||req.method!=="POST")return send({},401);
 const data=prefs(b);return send(data,data.error?409:200);
}
if(path==='/workspace/export'){
 if(req.headers.authorization!=="Bearer sample"||req.method!=="POST")return send({},401);
 const data=sampleExport(b);
 if(data instanceof Uint8Array){res.writeHead(200,{'Content-Type':'application/octet-stream','X-Original-Ext':'png'});return res.end(data)}
 return send(data)
}
if(path==='/items/duplicates'){
 if(req.headers.authorization!=="Bearer sample"||req.method!=="POST")return send({},401);
 const result=pairs(b,rows,collections({op:"list"},rows,sessions).groups,bin);
 return send(result,result.error?409:200)
}
if(path==='/items/trash'){
 if(req.headers.authorization!=="Bearer sample"||req.method!=="POST")return send({},401);
 const result=bin(b,rows,collections({op:"list"},rows,sessions).groups);
 return send(result,result.error?409:200)
}
if(path==='/items/metadata'){
 if(req.headers.authorization!=="Bearer sample"||req.method!=="POST")return send({},401);
 const result=sampleMetadata(b,rows);return send(result,result.error?409:200)
}
if(path==='/collections'){
 if(req.headers.authorization!=="Bearer sample"||req.method!=="POST")return send({},401);
 const result=collections(b,rows,sessions);return send(result,result.error?409:200)}
if(path==='/projects'){
 if(req.headers.authorization!=="Bearer sample"||req.method!=="POST")return send({},401);
 const n=projects.nodes.find(row=>row.id===b.id);
 projects.changed=b.id??null;
 if(b.op==="create"){
  projects.changed=crypto.randomUUID();
  projects.nodes.push({id:projects.changed,parent:b.parent,name:b.name,trashed:false});
 }else if(b.op==="files"){for(const id of b.ids)projects.files[id]=b.parent}
 else if(b.op==="chats"){for(const c of projects.chats)if(b.ids.includes(c.id))c.parent=b.parent}
 else if(b.op==="search")return send({error:{code:"SEARCH_DISABLED"}},503);
 else if(b.op!=="list"){
   if(!n)return send({},409);
   if(b.name)n.name=b.name;
   if("parent" in b)n.parent=b.parent;
   n.trashed=b.op==="trash";
 }
 return send(projects)
}
if(path==='/references'){
 if(req.method!=="POST"||req.headers.authorization!=="Bearer sample"||b.consent!==true||
   b.mode!=="doi"||b.value!=="10.1126/science.1152408"||Object.keys(b).length!==3)return send({},400);
 return send({rows:[{doi:b.value,title:"The Critical Importance of Retrieval for Learning",authors:"Karpicke, Roediger",year:2008,journal:"Science",publisher:"AAAS",notice:false}]});
}
if(path==='/items/matches')return send(rows.filter(r=>r.extracted_text.includes(b.query)).map(r=>r.id))
if(path.startsWith('/items/')){
 let r=rows.find(r=>path.includes(r.id));if(!r)return send({},404);
 if(path.endsWith('/flashcards')){
   if(req.method!=="POST"||req.headers.authorization!=="Bearer sample")return send({},401);
   const {value,status}=deck(r.id,r,b);
   return send(value,status);
 }
 if(path.endsWith('/study')){
  if(b.action==='chapter')return send({...chapterPage(r,b.index),revision:'0'.repeat(64),ai:false});
  if(b.action!=='guide')return send({},403);
  return send({...studyGuide(studyPassages(r),b.page,b.query),revision:'0'.repeat(64),ai:false});
 }
 if(req.method==='PATCH'){r.custom_title=b.title;return send(b)}
 if(req.method==='DELETE'){rows=rows.filter(x=>x!==r);return send(null,204)}
 return send(r)
}
if(path==='/chat/context'){
 const turns=s=>numbered(s,s.turns??[{question:s.custom_title,result:{status:"insufficient_context",citations:[],answer:"Sample earlier reply"}}]);
 for(const s of sessions)if(b.sources?.includes(s.id))s.contextSource=true;
 const r=mockLinks(sessions,b,turns);
 if(r.error)return send({error:{code:"LINK_CYCLE"}},409);
 if(b.op==="send"){
   let s=sessions.find(row=>row.id===b.target);
   if(!s){s={id:crypto.randomUUID(),created_at:new Date().toISOString(),custom_title:b.title??b.question,turns:[]};sessions.unshift(s)}
   s.contextIds=b.once?b.sources.slice(0,-b.once):b.sources;
   const result={status:"insufficient_context",citations:[],answer:"No fixture evidence.",linked:r.linked};
   s.turns=turns(s);s.turns.push({question:b.question,result});return send({...result,sessionId:s.id});
 }
 return send(r.context??(r.applied?{id:r.applied}:r));
}
if(path==='/chat/sessions/search')return send({sessions:sessions.filter(s=>s.custom_title.includes(b.query))});
if(path==='/chat/sessions'&&req.method==='POST'){
 const id=crypto.randomUUID();
 sessions.unshift({id,custom_title:'New chat',created_at:new Date().toISOString(),turns:[]});
 return send({id},201);
}
if(path==='/chat/sessions')return send({sessions:sessions.slice().sort((a,b)=>Number(b.pinned)-Number(a.pinned))});
if(path==='/chat/sessions/graph')return send({graph:[]})
let s=sessions.find(s=>path.includes(s.id))
if(s){
 if(path.endsWith('/messages')&&req.method==='POST'){
   const result={status:"answered",answer:demoAnswer(b.question,b.style,"Recall information. Check your notes. Try again tomorrow."),citations:[{item_id:rows[0].id,label:1,title:rows[0].title,source_type:"text",excerpt:rows[0].extracted_text}]};
   s.turns??=[];s.turns.push({question:b.question,result});return send(result);
 }
 if(req.method==='DELETE'){sessions=sessions.filter(x=>x!==s);return send(null,204)}
 if(path.endsWith('/pin')){s.pinned=b.pinned;return send(b)}
 if(req.method==='PATCH'){s.custom_title=b.title;return send(b)}
 return send({custom_title:s.custom_title,pinned:s.pinned,contextIds:s.contextIds,turns:s.turns??(s.contextSource?numbered(s,[{question:s.custom_title,result:{status:"insufficient_context",citations:[],answer:"Sample earlier reply"}}]):[])})
}
return send({},404)
}).listen(process.env.SB_ACCESS_SAMPLE?4197:process.env.SB_QUIZ_SAMPLE&&process.env.PORT==="4211"?4211:4182,'127.0.0.1')
