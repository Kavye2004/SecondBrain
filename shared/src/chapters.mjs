import {studyPassages,classify} from "./study.mjs";

// A section is either a printed heading with a bounded reading window, or
// an explicitly labelled study set. Never infer PDF pages or media times.
const size=5;
const titleLine=/^(?:#{1,6}[ \t]+\S|(?:chapter|part|unit|lesson|section|module|अध्याय|इकाई|पाठ)[ \t]+(?:\p{Nd}+|[ivxlcdm]+)(?:[.):\s–—-]|$))/iu;
function heading(text){
  const line=text.trim();
  return line.length<=120 && titleLine.test(line)?line.replace(/^#{1,6}[ \t]+/,""):null;
}

export function chapterPage(source,index=0){
  if(!Number.isSafeInteger(index)||index<0)return null;
  const sets=[];
  let title="",part=0,group,headingRow;
  function add(row){
    if(!group||group.notes.length===size){
      part=title?part+1:1;
      group={index:sets.length,title:title||"Study set "+(sets.length+1),part,printed:!!title,notes:[]};
      sets.push(group);
    }
    group.notes.push(row);
  }
  // Split at standalone heading lines even when OCR left no blank lines.
  // Keep offsets relative to the original paragraph or to the original cue.
  for(const row of studyPassages(source)){
    let cursor=0;
    function emit(end){
      const fragment=row.text.slice(cursor,end);
      const text=fragment.trim();
      if(!text)return;
      const start=row.start+cursor+fragment.length-fragment.trimStart().length;
      const lead=text.split(/(?<=[.!?।。！？])\s+|\r?\n/u,1)[0];
      const slice={...row,kind:classify(text),start,end:start+text.length,text,lead:lead.slice(0,/[\uD800-\uDBFF]/.test(lead[199])?199:200)};
      const label=heading(text);
      if(label){
        if(headingRow)add(headingRow);
        title=label;group=undefined;part=0;headingRow=slice;
      }else{
        headingRow=undefined;
        add(slice);
      }
    }
    for(const match of row.text.matchAll(/[^\r\n]+/gu)){
      if(!heading(match[0]))continue;
      emit(match.index);
      cursor=match.index;
      emit(cursor+match[0].length);
      cursor+=match[0].length;
    }
    emit(row.text.length);
  }
  if(headingRow)add(headingRow);
  const active=sets[index];
  if(!active)return null;
  const first=Math.floor(index/12)*12;
  return {...active,total:sets.length,outline:sets.slice(first,first+12).map(({index,title,part})=>({index,title,part}))};
}

export function locationOf(row){
  if(row.seconds===undefined)return "¶ "+row.paragraph;
  return Math.floor(row.seconds/60)+":"+String(Math.floor(row.seconds%60)).padStart(2,"0");
}

export function chapterText(title,page,lesson){
  const lines=[title,page.title+(page.part>1?" · "+page.part:""),"Source notes"];
  page.notes.forEach((n,i)=>lines.push("["+(i+1)+"] "+locationOf(n)+" · "+n.text));
  if(lesson){
    lines.push("AI explanation · Check against the source");
    for(const step of lesson.steps)lines.push(step.point+" ["+step.source+"]");
    lines.push(lesson.question,lesson.answer.point+" ["+lesson.answer.source+"]");
  }
  return lines.join("\n\n");
}
