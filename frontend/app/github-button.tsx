"use client";

import { useEffect, useState } from "react";
import { startGithub, startMicrosoft } from "./github-actions";
import { SigningIn } from "./arrival";

export function ProviderButton({ next, provider }: { next: string; provider: "GitHub" | "Microsoft" }) {
  const start = provider === "Microsoft" ? startMicrosoft : startGithub;
  const [status, setStatus] = useState<"idle" | "busy" | "failed">("idle");
  useEffect(() => {
    function reset(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  async function begin() {
    setStatus("busy");
    const url = await start(next).catch(() => null);
    if (url) window.location.assign(url);
    else setStatus("failed");
  }
  return <div className="githubAccess">
    <button className="outline" type="button" disabled={status === "busy"} onClick={begin}>
      {provider === "Microsoft" ? <svg width="18" height="18" viewBox="0 0 19 19" aria-hidden="true">
        <path fill="#f25022" d="M0 0h9v9H0z"/><path fill="#7fba00" d="M10 0h9v9h-9z"/>
        <path fill="#00a4ef" d="M0 10h9v9H0z"/><path fill="#ffb900" d="M10 10h9v9h-9z"/>
      </svg> : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M9 22v-3c-5 1-5-2-7-3m13 6v-4q0-2-1-2.5c4-.5 7-2 7-7q0-2-2-4 .5-1.5 0-3-2 0-4 1.5-3-.8-6 0Q7 1.5 5 1.5q-.5 1.5 0 3-2 2-2 4c0 5 3 6.5 7 7Q9 16 9 18v1"/>
      </svg>}
      {status === "busy" ? "Opening " + provider + "…" : "Continue with " + provider}
    </button>
    {status === "busy" && <SigningIn opening={false} />}
    {status === "failed" && <p role="alert">Couldn’t reach {provider}. Please retry or use email.</p>}
  </div>;
}
