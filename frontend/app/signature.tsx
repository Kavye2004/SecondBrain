import {useId,type ReactNode} from "react";
import Link from "next/link";
import {ThemeToggle} from "./theme-picker";
import {Icon} from "./art";

// The same continuous S runs from the app icon to the edge of the sign-in screen.
const curve = "M801 114C690 -48 241 -25 209 207C175 449 796 333 762 604C730 865 242 853 118 648";
export function Signature(){
  const id=useId();
  return <svg aria-hidden="true" className="signature" viewBox="0 0 960 800" fill="none">
    <defs>
      <linearGradient id={id} x1=".25" x2=".8" y1="0" y2="1">
        <stop stopColor="var(--ribbonA)"/><stop offset=".46" stopColor="var(--ribbonB)"/><stop offset="1" stopColor="var(--ribbonA)"/>
      </linearGradient>
      <path id={id+"-curve"} d={curve}/>
    </defs>
    <use href={"#"+id+"-curve"} stroke={"url(#"+id+")"} strokeWidth="177"/>
    <g stroke="currentColor" strokeWidth="1.2" opacity=".24">
      {Array.from({length:14},(_,i)=><use key={i} href={"#"+id+"-curve"} transform={"translate(480 400) scale("+(1+i*.011)+" "+(1+i*.015)+") translate(-480 -400)"}/>)}
    </g>
    <path d={curve} stroke="currentColor" opacity=".5" strokeDasharray="2 8" strokeWidth="1.8"/>
    {[[801,114],[277,89],[403,349],[762,604],[577,781],[118,648]].map(([x,y])=>
      <g key={x} transform={"translate("+x+" "+y+")"} fill="currentColor">
        <circle r="22" opacity=".1"/><circle r="13" stroke="currentColor" strokeOpacity=".5" fill="none"/><circle r="6"/>
      </g>)}
  </svg>;
}

export function AccountScene({children,preview=false}:{children:ReactNode;preview?:boolean}){
  return <main className="entry accounts identityPage">
    <div className="signatureField"><Signature/></div>
    <header className="identityTop">
      <Link href={preview?"/login":"/"} prefetch={false} className="brand w-fit"><span aria-hidden="true"/>SecondBrain</Link>
      <ThemeToggle/>
    </header>
    <div className="identityContent">
      <div className="identityIntro">
        <div className="identityHeadline">Your ideas,<br/><em>connected.</em></div>
        <p>Save notes, lectures and links. Ask a question and follow the answer back to your sources.</p>
        <div className="sourceTrail" aria-hidden="true">
          {["text","pdf","audio","image","map"].map((name,i)=><span key={name} style={{top:[0,-14,3,-6,-23][i]}}><Icon name={name}/></span>)}
        </div>
      </div>
      <section className="panel">{children}</section>
    </div>
  </main>;
}

// A compact visual thread for the reading pane. No external graphics or canvas.
export function Thread(){
  const id=useId();
  return <svg className="thought threadArt" viewBox="0 0 800 160" aria-hidden="true" preserveAspectRatio="none">
    <defs>
      <linearGradient id={id} x1="0" x2="1" y1=".7" y2=".18">
        <stop stopColor="var(--fieldA)"/><stop offset=".53" stopColor="var(--fieldB)"/><stop offset="1" stopColor="var(--fieldC)"/>
      </linearGradient>
      <linearGradient id={id+"l"} x1="0" x2="1">
        <stop stopColor="#98f8ff"/><stop offset=".45" stopColor="#ececff"/><stop offset="1" stopColor="#c2a1ff"/>
      </linearGradient>
      <pattern width="25" height="25" patternUnits="userSpaceOnUse" id={id+"d"}><circle cx="12" cy="12" r="1" fill="#fff" opacity=".25"/></pattern>
    </defs>
    <path fill={"url(#"+id+")"} d="M0 0h800v160H0z"/>
    <rect width="800" height="160" fill={"url(#"+id+"d)"}/>
    <g fill="none" stroke={"url(#"+id+"l)"}>
      {Array.from({length:30},(_,i)=><path key={i} strokeOpacity={i===11?.95:.25} strokeWidth={i===11?2:1}
        d={"M-5 "+(70+i*5)+" C180 "+(250-i*6)+" 270 "+(-174+i*12)+" 442 "+(62+i*2)+" S710 "+(104-i*4)+" 810 "+(20+i*5)}/>)}
    </g>
    <path stroke="white" opacity=".46" fill="none" d="M95 130 229 48 338 88 457 32 548 122 649 97 777 138M229 48 457 32M338 88 548 122"/>
    {[[95,130],[229,48],[338,88],[457,32],[548,122],[649,97],[777,138]].map(([cx,cy])=>
      <g key={cx} fill="white"><circle cx={cx} cy={cy} r="11" opacity=".15"/><circle cx={cx} cy={cy} r="4.2"/></g>)}
  </svg>;
}
