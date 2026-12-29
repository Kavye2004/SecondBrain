import { useId } from "react";

// Deterministic vector landscape. All instances share the same geometry.
// One compound path per bank keeps the number of DOM nodes independent of tree count.
function grove(left: number, right: number, base: number, height: number, reverse = false) {
  let path = "";
  let seed = 17 + left;
  const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let x = left; x < right; x += 2 + Math.floor(noise() * 5)) {
    const t = (x - left) / (right - left);
    const scale = Math.pow(reverse ? t : 1 - t, 1.55);
    const size = Math.round(3 + height * scale * (.22 + noise() * .78));
    const y = Math.round(base - scale * height * .4 + 2 * noise());
    const w = Math.max(1,Math.round(size * .18));
    path += "M" + x + " " + (y-size);
    for (const dir of [1,-1]) {
      for (const k of (dir===1 ? [4,6,8,10] : [10,8,6,4])) {
        const branch = (n:number) => "L"+(x+dir*Math.round(w*n/10))+" "+Math.round(y-size*(1-n/10));
        const inner = "L"+(x+dir*Math.round(w*(k-3)/10))+" "+Math.round(y-size*(1-(k-.7)/10));
        path += dir===1 ? branch(k)+inner : inner+branch(k);
      }
    }
    path+="Z";
  }
  return path;
}
const leftPines=grove(0,245,193,97);
const rightPines=grove(620,903,196,113,true);
const islands=grove(0,365,156,36)+grove(575,901,154,42,true);
const stars=Array.from({length:44},(_,i)=>"M"+(47+i*137%816)+" "+(6+i*i*37%98)+"h.1").join("");
const glow=Array.from({length:34},(_,i)=>{
  const len=2+(i*13%16)+Math.round(i*.55);
  return "M"+(495+i*i*7%31-len/2)+" "+(147+2*i)+"h"+len;
}).join("");

export function Sky({simple=false}:{simple?:boolean}) {
  const prefix=useId();
  const paint=(key:string)=>"url(#"+prefix+key+")";
  return <svg className="thought" aria-hidden="true" focusable="false" viewBox="0 0 900 220" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id={prefix+"air"} x2="0" y2="1">
        <stop stopColor="var(--zenith)"/><stop offset=".64" stopColor="var(--dawn)"/>
        <stop offset="1" stopColor="var(--haze)"/>
      </linearGradient>
      <linearGradient id={prefix+"lake"} x2="0" y2="1">
        <stop stopColor="var(--haze)"/><stop offset=".34" stopColor="var(--dawn)"/>
        <stop offset="1" stopColor="var(--water)"/>
      </linearGradient>
      <radialGradient id={prefix+"glow"}>
        <stop stopColor="var(--halo)" stopOpacity=".96"/><stop offset="1" stopColor="var(--halo)" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={prefix+"ridge"} x2=".1" y2="1">
        <stop stopColor="var(--summit)"/><stop offset="1" stopColor="var(--dawn)"/>
      </linearGradient>
    </defs>
    <rect width="900" height="147" fill={paint("air")}/>
    <ellipse cx="511" cy="92" rx="287" ry="150" fill={paint("glow")}/>
    <path className="nightSky" stroke="#fff" strokeWidth="2" strokeLinecap="round" d={stars}/>
    <circle cx="511" cy="85" r="33" fill="#fffbe8"/>
    <path opacity=".57" fill="var(--haze)" d="M0 29q86 12 140 5l55-6 115 19-47-4 74 11-115-10L64 46 0 41ZM900 15 748 41l-82 4-78 14 83-8 80 2 149-26ZM321 77q92 3 149-2l-54 6zM527 93l50-5 55 1-78 6z"/>
    <path fill="var(--far)" d="M0 140 260 92l34 8 60-18 44 17 20-3 35 19 12-2 23 11 42-6 38-26 24 5 43-18 87 2 178 31v42H0Z"/>
    <path fill={paint("ridge")} d="M0 57 57 73 98 48 120 61 162 44 181 49 212 23 237 51 247 48 267 66 277 64 310 89 350 96 391 115 422 119 469 147H0ZM486 148l53-24 26 1 50-31 21-3 19-21 10 4 30-29 21 17 31-18 153 55v53Z"/>
    <path fill="var(--snow)" d="M132 68l50-20 30-25 25 28 10-3 20 18 10-2 33 25-42-19 1 7-20-16-4 4-17-9-13-24 5 26-9-9-25 24 9-22-30 20 8-12ZM605 101l31-10 19-21 10 4 30-29 21 17 31-18-31 26-18-15 6 19-14-9-28 26 4-12-13 4-7 12z"/>
    <path fill="var(--hill)" opacity=".7" d="M0 40q40 29 87 33t82 26l39 2 108 25 57-3 69 27H0ZM531 147l71-17 50-17 54-28 30-1 82-43 82 5v107Z"/>
    <path fill="var(--hill)" d="M0 70q104 27 162 56l49-2 58 8 63 3 57 13H0ZM566 147l56-10 39-1 113-39 45-3 81-32v90Z"/>
    <path fill="var(--birds)" d="M342 46q11 1 14 8 4-6 16-5-10 1-16 10-5-9-14-13M380 34q8 0 11 4 4-4 11-3-7 2-11 7-3-5-11-8M399 57q6-1 9 2 3-4 10-4-7 2-10 7-4-4-9-5"/>
    <path fill={paint("lake")} d="M0 146h900v74H0z"/>
    <path stroke="var(--glint)" strokeWidth="1.8" strokeLinecap="round" opacity=".8" d={glow}/>
    <path stroke="var(--glint)" opacity=".65" d="M285 164h116m30-5h49m63-5h43m-40 17h112m-88 16h62m-253-4h91m-53 15h-81m194 9h131"/>
    <g fill="var(--island)">
      {!simple&&<path d={islands}/>}<path d="M0 138q222 6 368 18l23 3H0ZM554 156l100-12 246-14v26Z"/>
      <path opacity=".36" d="M0 159h374l-112 5 27 4-202 7H0ZM578 156h322v23l-212-12 59-2Z"/>
    </g>
    <g fill="var(--pine)">
      {!simple&&<path d={leftPines+rightPines}/>}
      <path d="M0 149q75 4 131 28l39 3 95 16 38 1 39 8H0ZM565 204l74-12 30 2 88-19 143-25v61Z"/>
      <path d="M0 203h298l-112 5 28 4-44 1 1 7H0ZM900 200H601l67 6-22 4 121 10h133Z" opacity=".66"/>
    </g>
    <path fill="var(--near)" d="M0 175q95 18 164 45H0ZM900 176l-113 24-92 20h205Z"/>
  </svg>;
}
