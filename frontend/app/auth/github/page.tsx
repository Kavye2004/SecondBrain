"use client";

import { useEffect, useRef, useState } from "react";
import { finishGithub } from "../../github-actions";
import { SigningIn, rememberArrival } from "../../arrival";

export default function GithubCallback() {
  const started = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    window.history.replaceState(null, "", "/auth/github");
    const codes = params.getAll("code");
    const code = !params.has("error") && codes.length === 1 ? codes[0] : "";
    finishGithub(code).then(result => {
      if (!result) return setFailed(true);
      rememberArrival(result.scope, result.onboarding);
      window.location.replace(result.target);
    }).catch(() => setFailed(true));
  }, []);
  return <main className="githubReturn">
    {failed ? <>
      <h1>GitHub sign-in didn’t finish</h1>
      <p role="alert">Try again with a verified primary GitHub email or use another sign-in method.</p>
      <a href="/login" className="primary">Back to sign in</a>
    </> : <><p role="status">Finishing GitHub sign-in…</p><SigningIn opening={false} /></>}
  </main>;
}
