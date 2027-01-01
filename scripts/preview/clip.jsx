import {useState} from 'react';
import {Review} from '../../frontend/app/clip/review';
import {Icon} from '../../frontend/app/art';
const shot="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 360">
<defs><linearGradient id="a"><stop stop-color="#142254"/><stop offset="1" stop-color="#466fce"/></linearGradient></defs>
<rect width="750" height="360" fill="url(#a)"/><circle cx="630" cy="110" r="51" fill="#fff9ce"/>
<path fill="#a5c9f5" d="M281 360 480 195 542 235 665 129 750 200V360Z"/><path fill="#546bc0" d="M248 360 425 222 484 259 628 176 750 242V360Z"/>
<path fill="#283a7c" d="M150 360 394 283 510 301 701 235 750 257V360Z"/>
<text x="45" y="61" fill="#a7d9ff" font-family="sans-serif" font-size="18" letter-spacing="3">FIELD NOTES    /    03</text>
<text x="43" y="161" fill="white" font-family="Georgia,serif" font-size="57">The spacing effect</text>
<text x="46" y="213" fill="#dceaff" font-family="sans-serif" font-size="22">A better rhythm for revision</text></svg>`);
export function ClipDemo({insert}){
 const [kind,pick]=useState("text"),[rev,reset]=useState(0);
 const clip={kind,title:"The spacing effect",url:"https://example.org/field-notes/spacing",
  body:kind==="image"?shot:kind==="article"?"":"Close your notes and write down what you remember. Review the missing details tomorrow, then try again three days later."};
 return <Review key={rev} clip={clip} email="mira@example.org" demo
   save={async c=>{insert(c);return {labelled:true}}}
   tools={<><div className="clipDemo">Offline preview · Choose a sample clip</div>
    <div className="clipModes">{[["article","Page link"],["text","Highlighted text"],["image","Screenshot"]].map(([k,t])=>
     <button key={k} aria-pressed={kind===k} onClick={()=>{pick(k);reset(rev+1)}}><Icon name={k}/>{t}</button>)}</div></>}/>;
}
