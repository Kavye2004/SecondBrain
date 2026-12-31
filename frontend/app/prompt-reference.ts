import {validIds} from "@second-brain/shared/src/linked-chat.mjs";
export type Mention={id:string;from:number;to:number;token:string};
export function readMentions(json:string,draft:string):Mention[]{
  if(!json)return [];
  try{
    const refs:Mention[]=JSON.parse(json);
    if(!Array.isArray(refs)||!validIds(refs.map(x=>x.id)))return [];
    return refs.filter((x,i)=>Number.isInteger(x.from)&&Number.isInteger(x.to)&&x.from>=0&&x.to<=draft.length&&
      (!i||refs[i-1].to<=x.from)&&x.token.startsWith("@")&&x.token===draft.slice(x.from,x.to));
  }catch{return []}
}

// Keep the original identity only while its complete text survives. Never guess by title.
export function edited(before:string,after:string,refs:Mention[],end?:number){
  if(before===after)return refs;
  const diff=after.length-before.length;
  let left=0,right=before.length;
  const bound=end===undefined?Math.min(before.length,after.length):Math.min(end,end-diff);
  while(left<bound&&before[left]===after[left])left++;
  while(right>left&&right+diff>Math.max(left,end??0)&&before[right-1]===after[right+diff-1])right--;
  return refs.flatMap(x=>x.to<=left?[x]:x.from>=right?[{...x,from:x.from+diff,to:x.to+diff}]:[])
    .filter(x=>x.token===after.slice(x.from,x.to));
}

export function insertTitle(draft:string,refs:Mention[],id:string,title:string,position:number){
  const token="@"+title.replace(/\s+/g," ").trim();
  let at=Math.min(draft.length,Math.max(0,position));
  const hit=refs.find(x=>x.from<at&&at<x.to);
  if(hit)at=hit.to;
  const left=draft.slice(0,at),right=draft.slice(at);
  const prefix=left&&!/\s$/.test(left)?" ":"";
  const suffix=/^[\s.,!?;:]/.test(right)?"":" ";
  const from=at+prefix.length,to=from+token.length;
  const chunk=prefix+token+suffix;
  const text=left+chunk+right;
  const entries=[...refs.map(x=>x.from>=at?{...x,from:x.from+chunk.length,to:x.to+chunk.length}:x),
    {id,from,to,token}].sort((a,b)=>a.from-b.from);
  return {text,entries,caret:at+chunk.length};
}
