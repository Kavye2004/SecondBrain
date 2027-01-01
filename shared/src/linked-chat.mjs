import {validStyle} from "./reply-style.mjs";
import {validSelection} from "./chat-scope.mjs";
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
export const validIds=x=>Array.isArray(x)&&x.length<=3&&new Set(x).size===x.length&&x.every(uuid);
export function validLink(c){
 if(!c||typeof c!=="object"||Array.isArray(c)||!(c.target===null||uuid(c.target)))return false;
 const only=(...keys)=>Object.keys(c).every(k=>["op","target",...keys].includes(k));
 if(c.sources!==undefined&&(!validIds(c.sources)||c.sources.includes(c.target)))return false;
 if(c.op==="preview")return only("sources","add")&&(!("add" in c)||uuid(c.add));
 if(!validIds(c.sources))return false;
 if(c.title!==undefined&&(typeof c.title!=="string"||!c.title.trim()||c.title!==c.title.trim()||
    [...c.title].length>80||/[\p{Cc}\p{Cs}]/u.test(c.title)))return false;
 if(c.op==="apply")return !!c.target&&only("sources","stamp","title")&&typeof c.stamp==="string"&&/^[a-f0-9]{32}$/.test(c.stamp);
 if(!c.sources.length)return false;
 if(c.op==="suggest")return only("sources");
 return c.op==="send"&&only("sources","question","selection","title","project","once","style")&&(c.style===undefined||validStyle(c.style))&&
  (c.once===undefined||(Number.isInteger(c.once)&&c.once>0&&c.once<=c.sources.length))&&(c.project===null||uuid(c.project))&&(!c.target||c.title===undefined)&&
  typeof c.question==="string"&&!!c.question.trim()&&[...c.question].length<=1000&&
  (c.selection===undefined||validSelection(c.selection));
}
const cut=(s,n)=>Array.from(s).slice(0,n).join("");
const words=s=>s.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}-]*/gu)??[];
const skip=new Set("how what where when does the for why who were will you explain from this and that about with are can our compare have tell your using please could should which these those give their they more some also into make just another example examples one two not any should would has only here often best help write down give want know get day".split(" "));
const terms=s=>words(s).filter(w=>w.length>2&&!skip.has(w));
function topics(t){
 const counts=new Map();
 for(const row of t.samples){
   for(const word of new Set(terms(row.q)))counts.set(word,(counts.get(word)??0)+2+row.n/Math.max(t.count,1));
 }
 const base=t.title.replace(/^(?:please )?(?:how (?:does|do)|what (?:is|are)|explain|describe|tell me about) /i,"").replace(/[?？.]+$/,"").replace(/\s+/g," ").trim();
 const extra=Array.from(counts).filter(([word])=>!words(base).includes(word)).sort((a,b)=>b[1]-a[1])[0]?.[0];
 const last=t.samples.at(-1);
 const recent=terms(last?.q??"").filter(w=>!words(base).includes(w));
 const phrase=recent.includes(extra)&&recent.length>=2?recent.slice(-2).join(" "):extra;
 return (base||"Chat")+(phrase&&t.count>1?" · "+phrase:"");
}
export function topicTitle(p){
 const labels=[p.target,...p.sources].filter(Boolean).map(topics);
 const size=Math.floor((80-3*(labels.length-1))/Math.max(1,labels.length));
 const shortened=labels.map(s=>Array.from(s).length<=size?s:cut(s,size-1).trimEnd()+"…");
 return shortened.join(" + ");
}
export function contextFor(p,question){
 const keywords=new Set(terms(question));
 const linked=[],parts=[],hints=[];
 for(const t of [...p.sources,...(p.target?[p.target]:[])]){
  const score=r=>new Set(terms(r.q+" "+r.a).filter(w=>keywords.has(w))).size;
  const ranked=t.samples.slice().sort((a,b)=>score(b)-score(a)||b.n-a.n);
  const rows=ranked.slice(0,2).sort((a,b)=>a.n-b.n);
  if(!rows.length)continue;
  const title=cut(t.title,80);
  if(t!==p.target)linked.push({id:t.id,title,count:t.count,turns:rows.map(({id,n})=>({id,n}))});
  hints.push(cut(title,52)+" "+cut(ranked[0].q,95));
  parts.push({chat:title,turns:rows.map(row=>({question:cut(row.q,156),priorReply:cut(row.a,140)}))});
 }
 return {linked,background:JSON.stringify(parts),query:question+"\n"+hints.join("\n")};
}
