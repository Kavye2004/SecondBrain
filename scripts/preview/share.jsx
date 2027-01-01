import {useState} from 'react';
import {ShareForm} from '../../frontend/app/share/share-form';
import {blank} from '../../frontend/app/share/draft';
import {inspectFile} from '../../frontend/app/file-types';
import {Icon} from '../../frontend/app/art';
const image=new File([Uint8Array.from(atob(__SAMPLE__),c=>c.charCodeAt(0))],"SecondBrain.png",{type:"image/png"});
const samples={
 text:{...blank,title:"Notes from the train",text:"Review the questions you missed today. Try answering them from memory tomorrow, then compare your answers with the reading.",url:"https://example.org/study/recall"},
 article:{...blank,title:"A guide to active recall",url:"https://example.org/study/recall"},
 image:{...blank,title:"SecondBrain icon study",file:image},
 manual:blank
};
export function ShareDemo({insert,large}){
 const [kind,pick]=useState("manual"),[rev,reset]=useState(0);
 return <ShareForm key={rev} initial={samples[kind]} email="mira@example.org" demo incoming={kind!=="manual"}
   save={async c=>{
    const type=c.kind==="file"?inspectFile(c.file).kind:c.kind;
    insert({type,title:c.title||c.file?.name||c.value?.slice(0,48),text:c.value||"Demo file · "+c.file.name,url:type==="article"?c.value:null});
    return {labelled:true};
   }}
   tools={<><div className="clipDemo">Offline preview · Try an empty tap or a sample share</div>
    <div className="clipModes">{[["text","Note"],["article","Link"],["image","Image"],["manual","Manual"]].map(([k,t])=>
     <button key={k} aria-pressed={kind===k} onClick={()=>{pick(k);reset(rev+1)}}><Icon name={k==="manual"?"plus":k}/>{t}</button>)}</div>
    <button type="button" onClick={large} style={{display:"block",margin:"0 auto 14px",color:"var(--soft)",fontWeight:600,fontSize:14,padding:"9px 15px",borderRadius:20,background:"var(--tint)"}}>Browse 1,200 sample files →</button></>}/>;
}
