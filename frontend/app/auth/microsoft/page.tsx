"use client";

import { useEffect, useRef, useState } from "react";
import { finishMicrosoft } from "../../github-actions";
import { SigningIn, rememberArrival } from "../../arrival";

export default function MicrosoftCallback() {
  const started = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    window.history.replaceState(null, "", "/auth/microsoft");
    const codes = params.getAll("code");
    const code = !params.has("error") && codes.length === 1 ? codes[0] : "";
    finishMicrosoft(code).then(result => {
      if (!result) return setFailed(true);
      rememberArrival(result.scope, result.onboarding);
      window.location.replace(result.target);
    }).catch(() => setFailed(true));
  }, []);
  return <main className="githubReturn">
    {failed ? <>
      <h1>Microsoft sign-in didn’t finish</h1>
      <p role="alert">Try again with a verified Microsoft email or use another sign-in method.</p>
      <a href="/login" className="primary">Back to sign in</a>
    </> : <><p role="status">Finishing Microsoft sign-in…</p><SigningIn opening={false} /></>}
  </main>;
}
