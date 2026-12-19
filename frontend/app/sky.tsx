"use client";

import { useEffect, useRef } from "react";

// Paint once per resize. Only the composited layers move during interaction.
function paint(canvas: HTMLCanvasElement, width: number, height: number, front: boolean) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const scale = Math.min(2, window.devicePixelRatio, 2400 / width, 1850 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  g.scale(scale, scale);
  let seed = 904;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const w = width, h = height, horizon = h * .706;
  const xMoon = w * (h > w ? .63 : .69), yMoon = h * .34;
  const r = Math.min(w * .092, h * .12);
  function haze(x: number, y: number, radius: number, color: string) {
    if (!g) return;
    const glow = g.createRadialGradient(x,y,0,x,y,radius);
    glow.addColorStop(0,color); glow.addColorStop(1,color.slice(0,7)+"00");
    g.fillStyle = glow;
    g.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  if (!front) {
    const sky = g.createLinearGradient(0,0,0,h);
    ["#100f2e","#2a245c","#7963bb","#f1a6b3","#453876"].forEach((color,i) => sky.addColorStop(i/4,color));
    g.fillStyle = sky;
    g.fillRect(0,0,w,h);
    haze(xMoon,h*.66,h*.74,"#ff9f9cd0");
    haze(w*.25,h*.44,w*.38,"#766aff75");
    // A folded veil of light. The distance between contours controls its brightness.
    g.globalCompositeOperation = "screen";
    for (let j=0;j<145;j++) {
      const t = j/144;
      g.beginPath();
      g.moveTo(-w*.1,h*(.62-.5*t));
      g.bezierCurveTo(.22*w,h*(-.53+t*.94),.43*w,h*(1.01-.73*t),1.1*w,h*(-.47+t*.71));
      g.lineWidth = 1 + h/270;
      g.strokeStyle = "rgba(111,123,255," + (.012+.042*Math.sin(t*Math.PI)**2) + ")";
      g.stroke();
    }
    for (let i=0;i<w*h/600;i++) {
      const x=random()*w, y=random()**1.4*h*.67;
      const size = .23+random()**6*1.05;
      g.fillStyle="rgba(255,245,255," + (.22+random()*.76) + ")";
      g.beginPath(); g.arc(x,y,size,0,Math.PI*2); g.fill();
      if (size>1.215) {
        haze(x,y,8,"#b8caff83");
        g.fillRect(x-.28,y-3,.56,6); g.fillRect(x-3,y-.28,6,.56);
      }
    }
    haze(xMoon,yMoon,4*r,"#ffb1c7a6");
    haze(xMoon,yMoon,1.7*r,"#fff4eeaa");
    g.globalCompositeOperation="source-over";
    const lunar=g.createLinearGradient(0,yMoon-r,0,yMoon+r);
    lunar.addColorStop(0,"#fffff7"); lunar.addColorStop(1,"#ffe1cf");
    g.fillStyle=lunar; g.beginPath(); g.arc(xMoon,yMoon,r,0,Math.PI*2); g.fill();
    // Reflections break into increasingly wide strokes towards the near shore.
    const lake = g.createLinearGradient(0,horizon,0,h);
    lake.addColorStop(0,"#b88cca"); lake.addColorStop(1,"#302b6a");
    g.fillStyle=lake; g.fillRect(0,horizon,w,h-horizon);
    for(let i=0;i<w*1.8;i++){
      const d=random(), x=random()*w;
      g.fillStyle=Math.abs(x-xMoon)<r*(.26+random()*d) ? "#ffe9ddae" : random()>.5 ? "#fff5e927" : "#27246832";
      g.fillRect(x,horizon+d*(h-horizon),random()*w*.031,.3+random()*.8);
    }
  }

  // Multiscale, seeded ridgelines keep their shape through hydration and resizing.
  const ridges=front ? ["#171535","#0d1024"] : ["#986bab","#695199","#494083","#312b61"];
  ridges.forEach((color,i) => {
    const layer = front ? i+4 : i;
    const heights = Array.from({length:2049},()=>0);
    for(let stride=1024;stride>=1;stride/=2) {
      for(let j=stride;j<2048;j+=stride*2) {
        heights[j]=(heights[j-stride]+heights[j+stride])/2 + (random()-.5)*.54*(stride/1024)**.77;
      }
    }
    const shore = horizon + layer*h*.023;
    seed=1400+layer;
    g.beginPath(); g.moveTo(0,shore);
    const profile = heights.map((noise,j)=>{
      const u=j/2048;
      const slope = Math.abs(u-.62);
      const valley = Math.exp(-(((u-.665)/.17)**2));
      const y=h*(.53+.074*layer - slope*(.34+.052*layer) + noise*.74 +
        .055*Math.sin(u*12+layer*2) + valley*(.09+.013*layer));
      return Math.min(shore,y);
    });
    profile.forEach((y,j)=>g.lineTo(j*w/2048,y));
    g.lineTo(w,shore); g.closePath();
    const fade=g.createLinearGradient(0,.36*h,0,shore);
    fade.addColorStop(0,color); fade.addColorStop(1,front ? color : color+"bc");
    g.fillStyle=fade; g.fill();
    if (front) {
      g.fillStyle=color;
      for(let j=0;j<w;j+=1+random()*3) {
        const y=profile[Math.floor(j/w*2048)];
        if(y>=shore-2) continue;
        const size=(.13+random()**2)*(.1+Math.abs(j/w-.57))*h*(i ? .32 : .13);
        g.beginPath(); g.moveTo(j,y-size);
        for(const sign of [1,-1]) {
          g.moveTo(j,y-size);
          for (let branch=1;branch<8;branch++) {
            const tip=y-size+size*branch/7;
            g.lineTo(j+sign*size*branch*.023,tip+1);
            g.lineTo(j+sign*size*branch*.01,tip-size*.04);
          }
          g.lineTo(j,y+2); g.closePath();
        }
        g.fill();
      }
    }
  });
}

export function Sky() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el=host.current;
    if (!el) return;
    const [back,front]=el.querySelectorAll("canvas");
    let frame=0;
    const resize=new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect;
      cancelAnimationFrame(frame);
      if (!width || !height) return;
      frame=requestAnimationFrame(()=>{
        paint(back,width,height,false);
        paint(front,width,height,true);
      });
    });
    resize.observe(el);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    function move(event: PointerEvent) {
      if (!el || reduced.matches || event.pointerType !== "mouse" || el.closest('[data-still="true"]')) return;
      const rect=el.getBoundingClientRect();
      el.style.setProperty("--dx", ((event.clientX-rect.left)/rect.width-.5)*18+"px");
      el.style.setProperty("--dy", ((event.clientY-rect.top)/rect.height-.5)*9+"px");
    }
    function reset() {
      el?.style.removeProperty("--dx"); el?.style.removeProperty("--dy");
    }
    el.addEventListener("pointermove",move);
    el.addEventListener("pointerleave",reset);
    return ()=>{
      cancelAnimationFrame(frame); resize.disconnect();
      el.removeEventListener("pointermove",move);
      el.removeEventListener("pointerleave",reset);
    };
  },[]);
  return <div className="sky" ref={host} aria-hidden="true">
    <canvas/><span className="veil"/><canvas/><i className="meteor"/>
  </div>;
}
