"use client";

import { rememberArrival, SigningIn } from "./arrival";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { finishGoogle, prepareGoogle } from "./google-actions";

type GIS = {
  initialize(config: { client_id: string; nonce: string; auto_select: false;
    callback: (response: { credential: string }) => void }): void;
  renderButton(host: HTMLElement, options: Record<string, string | number>): void;
  prompt(): void;
  cancel(): void;
};
declare global { interface Window { google?: { accounts?: { id?: GIS } } } }

// GIS keeps one configuration per document, including during Next client navigation.
let setup: Promise<GIS> | undefined;
let callback: ((credential: string) => void) | undefined;
let used = false;
let deadline = 0;

function initialize(client: string) {
  return setup ??= (async () => {
    const id = window.google?.accounts?.id;
    if (!id) throw Error("Script unavailable");
    const nonce = await prepareGoogle();
    if (!nonce) throw Error("Unavailable");
    deadline = Date.now() + 290000;
    id.initialize({ client_id: client, nonce, auto_select: false,
      callback: result => callback?.(result.credential) });
    return id;
  })();
}

export function GoogleButton({ client, prompt, next, hasFlow }: { client: string; hasFlow: boolean; prompt: boolean; next: string }) {
  // Sign-out clears the cookie even if a client navigation retained GIS.
  const restart = useRef(Boolean(setup && !hasFlow));
  const host = useRef<HTMLDivElement>(null);
  const [opening, setOpening] = useState(false);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "busy" | "failed">("loading");
  useEffect(() => {
    if (status !== "loading") return;
    const timer = setTimeout(() => setStatus("failed"), 15000);
    return () => clearTimeout(timer);
  }, [status]);
  useEffect(() => {
    if (!ready || !host.current) return;
    if (restart.current) { window.location.reload(); return; }
    let live = true;
    let frame: ReturnType<typeof setTimeout>;
    let timer: ReturnType<typeof setTimeout>;
    const root = host.current;
    let observer: MutationObserver | undefined;
    initialize(client).then(id => {
      if (!live) return;
      if (used || deadline <= Date.now()) throw Error("Expired");
      callback = async credential => {
        if (!live || used) return;
        used = true;
        clearTimeout(timer);
        setStatus("busy");
        const result = await finishGoogle(credential, next).catch(() => null);
        if (result) {
          rememberArrival(result.scope, result.onboarding);
          setOpening(true);
          window.location.replace(result.target);
        } else if (live) setStatus("failed");
      };
      function drawButton() {
        if (!live || used || deadline <= Date.now()) return;
        root.replaceChildren();
        id.renderButton(root, { type: "standard",
          theme: document.documentElement.dataset.theme === "dark" ? "filled_black" : "outline",
          size: "large", shape: "pill", text: "continue_with", width: Math.min(400, root.clientWidth) });
      }
      drawButton();
      observer = new MutationObserver(() => {
        try { drawButton(); } catch { setStatus("failed"); }
      });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      function checkFrame() {
        if(!live||used) return;
        if(root.querySelector("iframe")) setStatus("ready");
        else if(Date.now()-started<12000) frame=setTimeout(checkFrame,300);
        else setStatus("failed");
      }
      const started=Date.now();
      checkFrame();
      timer = setTimeout(() => {
        callback = undefined;
        id.cancel();
        setStatus("failed");
      }, deadline - Date.now());
      if (prompt) id.prompt();
    }).catch(() => { if (live) setStatus("failed"); });
    return () => {
      live = false;
      observer?.disconnect();
      clearTimeout(frame);
      clearTimeout(timer);
      callback = undefined;
      window.google?.accounts?.id?.cancel();
      root.replaceChildren();
    };
  }, [client, next, prompt, ready]);

  return <div className="googleAccess">
    {status === "busy" && <SigningIn opening={opening} />}
    <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive"
      onReady={() => setReady(true)} onError={() => setStatus("failed")} />
    <div className="providerDivider">or</div>
    <div className="googleHost" ref={host} hidden={status === "failed" || status === "busy"} />
    <div role="status">
      {status === "loading" && <span className="sbGoogleWait">Google sign-in is optional. You can use your password now.</span>}
      {status === "busy" && "Signing in…"}
      {status === "failed" && <>Google sign-in unavailable or expired. <button type="button"
        onClick={() => window.location.reload()}>Reload to retry</button> or use email.</>}
    </div>
  </div>;
}
