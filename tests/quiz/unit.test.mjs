import assert from "node:assert/strict";
import test from "node:test";
import {quizSample} from "../../scripts/preview/quiz.mjs";
import {advanceQuiz,beginQuiz,gradeQuiz,missedQuiz,normalizeAnswer,quizBank} from "../../shared/src/quiz.mjs";
const fromText=extracted_text=>quizBank({source_type:"text",extracted_text});
const bank=fromText(quizSample.text);
const stable=()=>.9;
test("reconstruct every original sentence, including punctuation and line offsets",()=>{
 assert.equal(bank.length,10);
 for(const q of bank){
  const r=q.evidence;
  assert.equal(q.left+q.answer+q.right,r.text);
  assert.equal(quizSample.text.slice(r.start,r.end),r.text);
  assert.equal(quizSample.text.split("\n\n")[r.paragraph-1],r.text);
  assert.ok(q.priority);
 }
});
test("each question has one correct option and no outside distractors",()=>{
 for(const q of beginQuiz(bank,10,"choice",stable).questions){
  assert.equal(q.options.length,4);
  assert.equal(new Set(q.options.map(normalizeAnswer)).size,q.options.length);
  assert.equal(q.options.filter(x=>normalizeAnswer(x)===normalizeAnswer(q.answer)).length,1);
  for(const opt of q.options)assert.ok(bank.some(candidate=>candidate.answer===opt));
 }
});
test("Unicode, Hindi and CRLF offsets stay aligned with the reader",()=>{
 const text="🧠\r\n\r\nप्रकाश संश्लेषण का अर्थ पौधों द्वारा भोजन बनाने की प्रक्रिया है।\r\n\r\nCafé culture is a tradition in many cities.";
 const rows=fromText(text);
 assert.equal(rows.length,2);
 assert.equal(rows[0].evidence.paragraph,2);
 for(const {evidence:r} of rows)assert.equal(text.slice(r.start,r.end),r.text);
 assert.equal(normalizeAnswer("  CAFE\u0301  au  lait  "),"café au lait");
});
test("video questions use the exact saved cue, including a valid zero timestamp",()=>{
 const video_cues=[{text:"Snow is a type of precipitation in cold regions.",start:0,end:4},{text:"  Rainfall replenishes rivers in the valley.",start:61.5,end:70}];
 const rows=quizBank({source_type:"video",video_cues,extracted_text:"Decoy content must never be used here."});
 assert.equal(rows.length,2);
 for(const {evidence:r} of rows){
  assert.equal(video_cues[r.cue].text.slice(r.start,r.end),r.text);
  assert.equal(video_cues[r.cue].start,r.seconds);
 }
 assert.deepEqual(quizBank({source_type:"video",video_cues:[{...video_cues[0],end:-1}],extracted_text:quizSample.text}),[]);
});
test("empty, short, linked and heading-only material creates no quiz",()=>{
 for(const s of [null,"","one two","## The study of mountains and valleys","Source · https://example.org/my/link","Email the author at name@example.org"])assert.deepEqual(fromText(s),[]);
});
test("short sources use a typed question when there are too few alternatives",()=>{
 const rows=fromText("Recall means bringing an idea to mind.");
 const run=beginQuiz(rows,5);
 assert.equal(run.questions.length,1);
 assert.equal(run.questions[0].options.length,0);
 assert.equal(run.questions[0].answer,"Recall");
});
test("repeated lines and duplicate answers are suppressed",()=>{
 const rows=fromText(quizSample.text+"\n\n"+quizSample.text);
 assert.equal(rows.length,10);
 assert.equal(new Set(rows.map(q=>normalizeAnswer(q.answer))).size,10);
});
test("shortened round length and bank bounds are respected",()=>{
 for(const n of [1,2,3,4,5,6,7,8,9,10])assert.equal(beginQuiz(bank,n).questions.length,n);
 const huge=Array.from({length:900},(_,i)=>"Station "+(1800+i)+" has recorded the monthly rainfall.").join("\n\n");
 assert.equal(fromText(huge).length,100);
});
test("typed marking ignores extra whitespace and case but requires the saved words",()=>{
 const rows=fromText("Active recall means retrieving the answer without looking.");
 const run=beginQuiz(rows,3,"type");
 assert.equal(gradeQuiz(run,"  ACTIVE   RECALL ").responses[0].correct,true);
 assert.equal(gradeQuiz(run,"Recall").responses[0].correct,false);
 assert.equal(gradeQuiz(run,"   "),run);
 assert.equal(gradeQuiz(run,"a".repeat(141)),run);
});
test("a second submission or fabricated option cannot change the score",()=>{
 const run=beginQuiz(bank,5);
 assert.equal(advanceQuiz(run),run);
 assert.equal(gradeQuiz(run,"invented"),run);
 const chosen=gradeQuiz(run,run.questions[0].answer);
 assert.equal(gradeQuiz(chosen,null),chosen);
 assert.equal(chosen.responses.length,1);
});
test("retry only includes missed or skipped questions and starts at zero",()=>{
 let run=beginQuiz(bank,3,"type");
 for(const answer of [run.questions[0].answer,"wrong",null])run=advanceQuiz(gradeQuiz(run,answer));
 assert.equal(run.index,3);
 assert.deepEqual(run.responses.map(x=>x.correct),[true,false,false]);
 const next=missedQuiz(run);
 assert.equal(next.questions.length,2);
 assert.ok(next.questions.every(x=>x.answer!==run.questions[0].answer));
 assert.equal(next.index,0);assert.equal(next.responses.length,0);
 assert.equal(advanceQuiz(run),run);assert.equal(gradeQuiz(run,"again"),run);
});
