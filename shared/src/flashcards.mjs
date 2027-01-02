// Cards are personal writing. Only the attached, unedited quote counts as evidence.
export function anchorOf({index,text,start,cue,seconds}){
  return {index,text,start,...(cue===undefined?{}:{cue,seconds})};
}
export function matches(a,row){
  return !!row && a.index===row.index && a.start===row.start && a.text===row.text &&
    a.cue===row.cue && a.seconds===row.seconds;
}
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const keys=(x,allowed)=>object(x)&&Object.keys(x).every(k=>allowed.includes(k));
const valid=(s,n)=>typeof s==="string"&&s.length<=n&&s.trim()!==""&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff]/u.test(s);
const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
export function validCommand(x){
  if(!object(x))return false;
  if(x.op==="get")return keys(x,["op"]);
  if(!Number.isSafeInteger(x.revision)||x.revision<0)return false;
  if(x.op==="delete")return keys(x,["op","revision","id"])&&uuid(x.id);
  return x.op==="save"&&keys(x,["op","revision","id","front","back","anchor"])&&
   (x.id===undefined||uuid(x.id))&&valid(x.front,320)&&valid(x.back,1200)&&
   keys(x.anchor,["index","text","start","cue","seconds"])&&Number.isSafeInteger(x.anchor.index)&&x.anchor.index>=0;
}
const normalized=s=>s.normalize("NFKC").trim().replace(/\s+/gu," ").toLowerCase();
export function changeDeck(deck,cmd,rows,makeId=()=>crypto.randomUUID()){
  if(!validCommand(cmd))throw Error("INVALID");
  if(cmd.op==="get")return deck;
  if(deck.revision!==cmd.revision)throw Error("CONFLICT");
  const cards=deck.cards.slice();
  const pos=cards.findIndex(c=>c.id===cmd.id);
  if(cmd.id&&pos<0)throw Error("CONFLICT");
  if(cmd.op==="delete")cards.splice(pos,1);
  else {
    const row=rows[cmd.anchor.index];
    if(!matches(cmd.anchor,row))throw Error("SOURCE");
    if(pos<0&&cards.length>=100)throw Error("FULL");
    if(cards.some(c=>c.id!==cmd.id&&normalized(c.front)===normalized(cmd.front)))throw Error("DUPLICATE");
    cards[pos<0?cards.length:pos]={id:cmd.id??makeId(),front:cmd.front.trim(),back:cmd.back.trim(),anchor:anchorOf(row)};
  }
  return {cards,revision:deck.revision+1};
}
export function visibleDeck({revision,cards},rows){
  return {revision,cards:cards.map(c=>({...c,stale:!matches(c.anchor,rows[c.anchor.index])}))};
}
