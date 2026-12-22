"use client";

import { useEffect, useState } from "react";
import { startGithub } from "./github-actions";
import { SigningIn } from "./arrival";

export function GithubButton({ next }: { next: string }) {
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
    const url = await startGithub(next).catch(() => null);
    if (url) window.location.assign(url);
    else setStatus("failed");
  }
  return <div className="githubAccess">
    <button className="outline" type="button" disabled={status === "busy"} onClick={begin}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M9 22v-3c-5 1-5-2-7-3m13 6v-4q0-2-1-2.5c4-.5 7-2 7-7q0-2-2-4 .5-1.5 0-3-2 0-4 1.5-3-.8-6 0Q7 1.5 5 1.5q-.5 1.5 0 3-2 2-2 4c0 5 3 6.5 7 7Q9 16 9 18v1"/>
      </svg>
      {status === "busy" ? "Opening GitHub…" : "Continue with GitHub"}
    </button>
    {status === "busy" && <SigningIn opening={false} />}
    {status === "failed" && <p role="alert">Couldn’t reach GitHub. Please retry or use email.</p>}
  </div>;
}
