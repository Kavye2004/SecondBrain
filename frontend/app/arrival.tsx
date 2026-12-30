"use client";
import {Panel} from "./panel";

import { useEffect, useRef, useState } from "react";

const marker = "sb:provider-arrival";

export function rememberArrival(scope: string, onboarding: boolean) {
  try {
    sessionStorage.setItem(marker, JSON.stringify({ scope, onboarding, until: Date.now() + 900000 }));
  } catch { /* Storage restrictions should never prevent navigation. */ }
}

function Orbit() {
  return <div className="sbOrbit" aria-hidden="true">
    <i /><i /><span />
  </div>;
}

export function SigningIn({ opening }: { opening: boolean }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const node = modal.current!;
    const show = setTimeout(() => {if(node.isConnected && !node.open)node.showModal();}, 350);
    const hint = setTimeout(() => setSlow(true), 12000);
    const stop=setTimeout(()=>{if(node.isConnected && node.open)node.close();},30000);
    return () => { clearTimeout(stop); clearTimeout(show); clearTimeout(hint); if(node.isConnected && node.open)node.close(); };
  }, []);
  return <Panel className="sbTransit" aria-labelledby="sbProgress" ref={modal}>
    <button type="button" className="icon panelX" aria-label="Close" onClick={()=>modal.current?.close()}>×</button>
    <Orbit />
    <h2 id="sbProgress" role="status">{opening ? "Opening SecondBrain…" : "Signing you in…"}</h2>
    {slow && <p>This is taking longer than usual. <button type="button"
      onClick={() => window.location.reload()}>Reload page</button></p>}
  </Panel>;
}

function consumeGreeting(scope: string) {
  let password = false;
  try {
    password = document.cookie.split(";").some(part => part.trim() === "sb-password-arrival=" + scope);
    if (password) document.cookie = "sb-password-arrival=; Max-Age=0; Path=/; SameSite=Lax" +
      (window.location.protocol === "https:" ? "; Secure" : "");
  } catch { /* Provider greetings can still use tab storage. */ }
  try {
    const value = sessionStorage.getItem(marker);
    if (value) {
      sessionStorage.removeItem(marker);
      const entry = JSON.parse(value);
      if (!password && entry?.scope === scope && entry.until > Date.now())
        return entry.onboarding ? "Welcome" : "Welcome back";
    }
  } catch { /* Tab storage may be unavailable. */ }
  return password ? "Welcome back" : null;
}

export function Welcome({ scope, name }: { scope: string; name?: string }) {
  const modal = useRef<HTMLDialogElement>(null);
  const greeting = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = modal.current!;
    try {
      const text = consumeGreeting(scope);
      if (!text) return;
      greeting.current!.textContent = text;
      node.showModal();
    } catch { /* The workspace remains usable without a greeting. */ }
  }, [scope]);

  return <Panel className="sbArrival" ref={modal} aria-labelledby="sbWelcome">
    <button type="button" className="icon panelX" aria-label="Close" onClick={()=>modal.current?.close()}>×</button>
    <Orbit />
    <h2 id="sbWelcome"><span ref={greeting} />{name && <>, <bdi>{name}</bdi></>}!</h2>
    <p>Your SecondBrain is ready.</p>
    <button className="primary" type="button" onClick={() => modal.current?.close()}>
      Continue <span aria-hidden="true">→</span>
    </button>
  </Panel>;
}
