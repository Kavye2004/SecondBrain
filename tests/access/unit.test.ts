import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,canSave} from '../../frontend/app/share/draft';
import {CARD_ROWS,FILE_ROWS,QUICK_ROWS,range,moveChoice} from '../../frontend/app/windowed';

test("empty, whitespace, source spaces and title alone cannot enable Save",()=>{
 for(const fields of [{},{title:"A title"},{text:" \t\n "},{url:"   "},{text:"  ",title:"test",url:"\n"}]){
  assert.equal(canSave({...blank,...fields}),false);
 }
});
test("only valid notes, links and supported files enable the action",()=>{
 assert.ok(canSave({...blank,text:"एक नोट"}));
 assert.ok(canSave({...blank,url:"https://example.org/"}));
 assert.ok(canSave({...blank,file:new File(["image"],"photo.png",{type:"image/png"})}));
 assert.equal(canSave({...blank,url:"javascript:alert(1)"}),false);
 assert.equal(canSave({...blank,text:"https://reader:secret@example.org"}),false);
 assert.equal(canSave({...blank,file:new File([],"photo.png")}),false);
});
test("clearing or removing the last source always disables Save again",()=>{
 const d={...blank,title:"Saved title",text:"actual note"};
 assert.ok(canSave(d));
 assert.equal(canSave({...d,text:""}),false);
 assert.equal(canSave({...d,text:" ",file:null}),false);
});
test("every item is reachable once in each view including uneven last pages",()=>{
 for(const size of [FILE_ROWS,CARD_ROWS,QUICK_ROWS]){
  for(const n of [0,1,size-1,size,size+1,1200,1201,10001]){
   const rows=Array.from({length:n},(_,i)=>i),seen:number[]=[];
   for(let i=0;i<range(n,0,size).pages;i++){
    const {start,end}=range(n,i,size);
    assert.ok(end-start<=size);
    seen.push(...rows.slice(start,end));
   }
   assert.deepEqual(seen,rows);
  }
 }
});
test("shrink and empty collections keep the visible range valid",()=>{
 assert.deepEqual(range(0,100,20),{start:0,end:0,total:0,page:0,pages:1});
 assert.deepEqual(range(41,60,20),{start:40,end:41,total:41,page:2,pages:3});
 assert.equal(range(230,-12,20).page,0);
});
test("Quick open crosses page boundaries and wraps without losing its active result",()=>{
 for(const [key,i,expected] of [["ArrowDown",39,40],["ArrowUp",0,94],["ArrowDown",94,0],["PageUp",40,0],["PageDown",80,94],["Home",92,0],["End",0,94]] as const){
  const next=moveChoice(key,i,95);
  assert.equal(next,expected);
  const {start,end}=range(95,Math.floor(next/QUICK_ROWS),QUICK_ROWS);
  assert.ok(next>=start&&next<end);
 }
 assert.equal(moveChoice("ArrowDown",0,0),-1);
});
