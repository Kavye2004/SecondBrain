// Disposable sample decks exist only for the lifetime of the fixture.
import {anchorOf,changeDeck,visibleDeck} from "../../shared/src/flashcards.mjs";
import {studyPassages} from "../../shared/src/study.mjs";
import {quizSample} from "./quiz.mjs";
export function sampleCards(){
 const decks=new Map();
 return (id,source,cmd)=>{
   const rows=studyPassages(source);
   if(!decks.has(id)){
     const cards=source.extracted_text===quizSample.text?[
       ["What turns liquid water into vapour at the surface?","Evaporation"],
       ["How do tiny liquid droplets form?","Water vapour condenses into droplets."],
       ["Which four forms of precipitation are listed?","Rain, snow, sleet and hail."]
     ].map(([front,back],i)=>({id:crypto.randomUUID(),front,back,anchor:anchorOf(rows[i])})):[];
     decks.set(id,{revision:0,cards});
   }
   try{
     const deck=changeDeck(decks.get(id),cmd,rows);
     decks.set(id,deck);
     return {value:visibleDeck(deck,rows),status:200};
   }catch(e){return {value:{error:e.message},status:409}}
 };
}
