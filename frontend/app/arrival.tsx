"use client";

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
    const show = setTimeout(() => node.showModal(), 350);
    const hint = setTimeout(() => setSlow(true), 12000);
    return () => { clearTimeout(show); clearTimeout(hint); node.close(); };
  }, []);
  return <dialog className="sbTransit" aria-labelledby="sbProgress" ref={modal}
    onCancel={event => event.preventDefault()}>
    <Orbit />
    <h2 id="sbProgress" role="status">{opening ? "Opening SecondBrain…" : "Signing you in…"}</h2>
    {slow && <p>This is taking longer than usual. <button type="button"
      onClick={() => window.location.reload()}>Reload page</button></p>}
  </dialog>;
}

export function Welcome({ scope, name }: { scope: string; name?: string }) {
  const modal = useRef<HTMLDialogElement>(null);
  const greeting = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = modal.current!;
    try {
      const value = sessionStorage.getItem(marker);
      if (!value) return;
      const entry = JSON.parse(value);
      sessionStorage.removeItem(marker);
      if (entry?.scope !== scope || !(entry.until > Date.now())) return;
      greeting.current!.textContent = entry.onboarding ? "Welcome" : "Welcome back";
      node.showModal();
    } catch { /* The workspace remains usable without a greeting. */ }
  }, [scope]);

  return <dialog className="sbArrival" ref={modal} aria-labelledby="sbWelcome">
    <Orbit />
    <h2 id="sbWelcome"><span ref={greeting} />{name && <>, <bdi>{name}</bdi></>}!</h2>
    <p>Your SecondBrain is ready.</p>
    <button className="primary" type="button" onClick={() => modal.current?.close()}>
      Continue <span aria-hidden="true">→</span>
    </button>
  </dialog>;
}
