"use client";

import { useRef, useState, useImperativeHandle, type Ref } from "react";
import type { Item } from "@second-brain/shared";

type Cues = NonNullable<Item["video_cues"]>;
const stamp = (seconds: number) => new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23);

export function VideoReader({ id, cues, title, seekRef }: { seekRef?:Ref<(index:number)=>void>; id: string; cues: Cues; title: string }) {
  const player = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(-1);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const matches = cues.map((cue, index) => ({ ...cue, index }))
    .filter(cue => cue.text.toLowerCase().includes(query.trim().toLowerCase()));
  const vtt = "WEBVTT\n\n" + cues.map(cue =>
    stamp(cue.start) + " --> " + stamp(cue.end) + "\n" +
    cue.text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  ).join("\n\n") + "\n";
  function seek(start: number) {
    const element = player.current;
    if (!element || failed) return;
    element.currentTime = start;
    void element.play().catch(() => { /* Native controls remain available. */ });
  }
  useImperativeHandle(seekRef,()=>index=>{
    if(!cues[index])return;
    setQuery("");
    setActive(index);
    const video=player.current;
    video?.scrollIntoView({block:"center"});
    video?.focus({preventScroll:true});
    seek(cues[index].start);
    requestAnimationFrame(()=>{
      const current=video?.parentElement?.querySelector<HTMLElement>(".clipLines [aria-current=true]");
      if(current?.parentElement)current.parentElement.scrollTop=current.offsetTop-current.parentElement.offsetTop;
    });
  });
  return <section className="clipReader" aria-label="Video and transcript">
    <video controls playsInline preload="metadata" ref={player} src={"/media/" + id} aria-label={title}
      onError={() => setFailed(true)}
      onTimeUpdate={event => {
        const time = event.currentTarget.currentTime;
        setActive(cues.findIndex(c => c.start <= time && time < c.end));
      }}>
      <track kind="captions" label="Auto captions" srcLang="und" default
        src={"data:text/vtt;charset=utf-8," + encodeURIComponent(vtt)}/>
    </video>
    {failed && <p role="alert">Playback unavailable. Refresh or try another browser. The transcript is still available.</p>}
    <div className="clipTools">
      <h3>Transcript</h3>
      <a download="captions.vtt" href={"data:text/vtt;charset=utf-8," + encodeURIComponent(vtt)}>Save captions ↓</a>
    </div>
    <input type="search" aria-label="Find in transcript" placeholder="Find in transcript" value={query}
      onChange={event => setQuery(event.target.value)}/>
    <div className="clipLines">
      {matches.map(c => <button key={c.index} type="button" aria-current={c.index === active ? "true" : undefined}
        disabled={failed} onClick={() => seek(c.start)}>
        <span>{stamp(c.start).slice(3,8)}</span><span dir="auto">{c.text}</span>
      </button>)}
      {!matches.length && <p>No matching captions.</p>}
    </div>
  </section>;
}
