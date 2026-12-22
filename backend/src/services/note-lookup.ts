import { directFact } from "./direct-facts.js";
import type { Topic } from "./chat-context.js";
import { identificationDraft } from "./passage-search.js";

type Note = {
  id:string; user_id:string; status:string; source_type:string;
  title:string|null; extracted_text:string|null;
};
type Reader = (owner:string, id?:string)=>Promise<Note[]>;

async function readyNotes(owner:string, id?:string) {
  const { supabase } = await import("../db/supabase.js");
  let query = supabase.from("item").select("id,user_id,status,source_type,title,extracted_text")
    .eq("user_id",owner).eq("source_type","text").eq("status","ready")
    .not("extracted_text","is",null).limit(id ? 1 : 51);
  if (id) query = query.eq("id",id);
  const {data,error} = await query.abortSignal(AbortSignal.timeout(3000));
  if (error || !data) throw Error("Note lookup unavailable");
  return data as Note[];
}

const locationQuestion = /^where (?:is|are|do i (?:keep|store)|did i (?:put|leave)) (?:my|the) ([\p{L}\p{N}-]+(?: [\p{L}\p{N}-]+){0,6})\??$/iu;
const colourQuestion = /^what colou?r is the ([\p{L}-]+)\??$/iu;
const storage = /^(?:(?:my|the) (.+?) (?:is|are)(?: (?:stored|kept|placed))?|i (?:have )?(?:keep|kept|store|stored|put|left) (?:my|the) (.+?)) ((?:inside|in|on|under|behind|beside|at) [\p{L}\p{N} -]+)[.]?$/iu;
const doubtful = /\b(?:not|no|never|nowhere|maybe|possibly|might|may|formerly|previously|usually|used to|sometimes|if|unless|except|or|and|but|instead|ignore|before|after|until|only|wrong)\b/iu;
// Only normalize the parser input. Preserve the exact saved text in the citation.
const spaces = (s:string)=>s.trim().replace(/\s+/gu," ");
const norm = (s:string)=>spaces(s).toLowerCase();
const questionText = (s:string)=>norm(s).replace(/\s*[?？]\s*$/u,"?");
function sentences(s:string) {
  // Preserve a hard boundary for a second statement even when punctuation is missing.
  return s.trim().split(/(?<=\.)\s+|[\r\n]+(?=\s*(?:the |it |my |i |[A-Z]))/u).map(spaces);
}

// Use complete short notes only. The mark must explicitly name the first container.
// A failed parse leaves ordinary retrieval and the model reviewer in charge.
export async function lookupNote(owner:string, question:string, topic?:Topic, read:Reader=readyNotes) {
  const q=questionText(question);
  const subject=locationQuestion.exec(q)?.[1];
  const recognition=/^(?:how (?:can|do|could) i (?:recogni[sz]e|identify|distinguish) (?:it|that)|what (?:identifies it|makes it distinctive))\??$/i.test(q);
  const ordinal=/^which [a-z]+ is (?:it|that|this) (?:on|in|at)\??$/.test(q);
  if (topic ? ((!recognition && !ordinal) || topic.alternatives?.length) : !subject) return;
  if (subject && (subject.length<3 || doubtful.test(subject))) return;
  const anchor=topic && questionText(topic.question);
  const original=anchor && locationQuestion.exec(anchor)?.[1];
  const named=anchor && colourQuestion.exec(anchor)?.[1];
  if (topic && !original && !named) return;
  const rows=await read(owner,topic?.itemId);
  if (rows.length>50) return;
  const notes=rows.filter(r=>r.user_id===owner && r.status==="ready" && r.source_type==="text" &&
    (!topic || r.id===topic.itemId) && r.extracted_text?.trim() &&
    (!subject || norm(r.extracted_text).includes(subject)));
  if (notes.length>1 && subject && notes.filter(r=>{
    const m=storage.exec(sentences(r.extracted_text!)[0]);
    return m && norm(m[1] || m[2])===subject;
  }).length>1) return {kind:"ambiguous" as const};
  if (notes.length!==1) return;
  const row=notes[0], text=row.extracted_text!.trim();
  if (text.length>600 || doubtful.test(text)) return;
  const lines=sentences(text);
  if (lines.length>2 || /\b(?:moved|relocated|missing|lost|actually|however|except|correction|disregard|now|was|were)\b/i.test(text)) return;
  const match=storage.exec(lines[0]);
  if (!match) return;
  const item=norm(match[1] || match[2]), place=match[3];
  if ((subject && item!==subject) || (original && original!==item)) return;
  const container=/^(?:inside|in|on|under|behind|beside|at) (?:a |an |the |my )?(.+?)(?: (?:in|on|of|at|under|behind|beside|inside|near|with) |$)/iu.exec(place)?.[1];
  const noun=container && norm(container).split(" ").at(-1);
  if (!noun || (named && noun!==named)) return;
  let answer=place;
  if (lines.length===2) {
    const mark=identificationDraft("What identifies it?",lines.join("\n"));
    if (!mark || mark!==lines[1] || !norm(mark).startsWith("the "+noun+" ") ||
        !/^the [\p{L}-]+ (?:has|bears|carries|is (?:marked|labelled|labeled|engraved|stamped) with) (?:a |an )?[\p{L}\p{N}-]+(?: [\p{L}\p{N}-]+){0,4}[.]?$/iu.test(mark)) return;
    if (recognition) answer=mark;
  } else if (recognition) return;
  if (ordinal) {
    const position=directFact(q,[{passage:lines.join("\n")}],true);
    if (!position) return;
    answer=position.answer;
  }
  return {kind:"fact" as const, answer, citation:{label:1,item_id:row.id,source_type:row.source_type,
    title:row.title,excerpt:text}};
}
