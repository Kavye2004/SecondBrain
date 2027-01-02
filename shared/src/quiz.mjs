// Recall the original wording. Every answer and every option comes from this source.
import {studyPassages} from "./study.mjs";

const common=new Set(("short longer long many important different before works should next tomorrow yesterday hide bring time compare missing decide drawing keep each doing learn sketch same during more about after again also another are because been before being bring both bringing can could each example first from have having here into just like make means more most much next only other over same should some such than that their them then there these they this through those using very what when where which while will with without would your yourself take down later including often between during under called known different always might need does every first turn keep want best needs given notes point words current also start choose check leave much write bring shows very three more just still never should could other before therefore ऐसे अपने अपनी होता होती होते हैं करने किसी जैसे लिए और नहीं इसका उदाहरण जिससे इसमें जाता जाती सबसे").split(" "));
const token=/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-'’][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu;
export const normalizeAnswer=s=>s.normalize("NFC").trim().replace(/\s+/gu," ").toLowerCase();
function shuffled(values,random){
 const list=values.slice();
 for(let i=list.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  [list[i],list[j]]=[list[j],list[i]];
 }
 return list;
}
function acceptable(s){
 if(common.has(normalizeAnswer(s))||s.length>36)return false;
 return /^\p{N}{2,5}$/u.test(s)||/^[A-Z]{2,6}$/.test(s)||(/\p{L}/u.test(s)&&s.length>=(/\p{Script=Latin}/u.test(s)?4:3));
}
function blanks(text){
 const words=[...text.matchAll(token)];
 if(words.length<4||words.length>52)return [];
 const terms=[];
 // Prefer the subject of an explicit definition, including multi-word terms.
 const subject=text.match(/^([\p{L}\p{M}][\p{L}\p{M}'’-]*(?:[ \t]+[\p{L}\p{M}][\p{L}\p{M}'’-]*){0,3})[ \t]+(?:means |refers to |is defined as |is the |is a |are |का अर्थ |को )/iu)?.[1];
 if(subject&&subject.length<=48&&!common.has(normalizeAnswer(subject))&&subject.split(/\s+/u).some(acceptable))terms.push({word:subject,pos:0,rank:100});
 for(const match of words){
  const word=match[0],pos=match.index;
  if(!acceptable(word)||/[.,]\d/.test(text.slice(pos+word.length,pos+word.length+2))||/\d[.,]$/.test(text.slice(0,pos)))continue;
  const rank=/^\p{N}+$/u.test(word)?13:Math.min(12,word.length)+(pos>0?2:0);
  terms.push({word,pos,rank});
 }
 return terms.sort((a,b)=>b.rank-a.rank);
}

export function quizBank(source){
 // Preserve the exact UTF-16 offsets used by the reader. Never fall back from broken
 // video timestamps to a made-up paragraph when the player is showing a transcript.
 const rows=studyPassages(source);
 if(source.source_type==="video"&&source.video_cues?.length&&rows[0]?.cue===undefined)return [];
 const pool=new Map(),used=new Set(),seen=new Set(),candidates=[];
 // Sample evenly across large documents before tokenizing, including the last passage.
 const n=Math.min(rows.length,512);
 for(let i=0;i<n;i++){
  const row=rows[Math.floor(i*(rows.length-1)/Math.max(1,n-1))];
  for(const match of row.text.matchAll(/[^\n]+?(?:[.!?।。！？]+(?=\s|$)|(?=\n|$))/gu)){
   const text=match[0].trim();
   if(text.length<16||text.length>320||/^(?:#|>|\*|- |\d+[.)] )|https?:\/\/|www\.|\bdoi\b|\S+@\S+|\uFFFD|___/iu.test(text))continue;
   const key=normalizeAnswer(text);
   if(seen.has(key))continue;
   seen.add(key);
   const terms=blanks(text);
   if(!terms.length)continue;
   for(const t of terms)if(pool.size<480)pool.set(normalizeAnswer(t.word),t.word);
   const t=terms.find(({word,pos})=>{
    const rest=text.slice(0,pos)+" "+text.slice(pos+word.length);
    return !used.has(normalizeAnswer(word))&&!normalizeAnswer(rest).includes(normalizeAnswer(word));
   });
   if(!t)continue;
   const {word:answer,pos}=t;
   used.add(normalizeAnswer(answer));
   const start=row.start+match.index+match[0].indexOf(text);
   const evidence={...row,text,start,end:start+text.length,lead:text};
   candidates.push({priority:t.rank>=100,evidence,answer,left:text.slice(0,pos),right:text.slice(pos+answer.length)});
  }
 }
 const result=[],size=Math.min(candidates.length,100);
 // For definitions, contrast other defined subjects before unrelated words.
 const subjects=new Map();
 for(const card of candidates)if(card.priority&&subjects.size<100)subjects.set(normalizeAnswer(card.answer),card.answer);
 for(let i=0;i<size;i++){
  const card=candidates[Math.floor(i*(candidates.length-1)/Math.max(1,size-1))];
  const numeric=/^\p{N}+$/u.test(card.answer);
  const phrase=card.answer.includes(" ");
  const alternatives=[];
  const terms=card.priority&&subjects.size>=4?subjects:pool;
  for(const [key,value] of terms){
   if(numeric!==/^\p{N}+$/u.test(value)||normalizeAnswer(card.evidence.text).includes(key)||key.includes(normalizeAnswer(card.answer)))continue;
   if(/\p{Script=Devanagari}/u.test(value)!==/\p{Script=Devanagari}/u.test(card.answer))continue;
   if(phrase!==value.includes(" "))continue;
   alternatives.push(value);
   if(alternatives.length===24)break;
  }
  result.push({...card,alternatives});
 }
 return result;
}
export function beginQuiz(bank,count=5,mode="choice",random=Math.random){
 const limit=Number.isInteger(count)&&count>=1&&count<=10?count:5;
 // Prefer definitions and usable same-source choices, randomizing ties.
 const weight=q=>(mode==="choice"&&q.alternatives.length>=2?2:0)+(q.priority?1:0);
 const questions=shuffled(bank,random).sort((a,b)=>weight(b)-weight(a)).slice(0,limit).map(({alternatives,...card})=>{
  const options=mode==="choice"&&alternatives.length>=2?
   shuffled([card.answer,...shuffled(alternatives,random).slice(0,3)],random):[];
  return {...card,options};
 });
 return {questions,responses:[],index:0};
}
export function gradeQuiz(run,value){
 const q=run.questions[run.index];
 if(!q||run.responses.length!==run.index)return run;
 if(value!==null&&(!value.trim()||value.length>140||(q.options.length&&!q.options.includes(value))))return run;
 const correct=value!==null&&normalizeAnswer(value)===normalizeAnswer(q.answer);
 return {...run,responses:[...run.responses,{value,correct}]};
}
export function advanceQuiz(run){
 return run.index<run.responses.length?{...run,index:run.index+1}:run;
}
export function missedQuiz(run,random=Math.random){
 const wrong=run.questions.filter((_,i)=>run.responses[i]?.correct===false);
 return {questions:shuffled(wrong,random).map(q=>({...q,options:shuffled(q.options,random)})),responses:[],index:0};
}
