"use client";

import { SigningIn } from "./arrival";
import { ProviderButton } from "./github-button";
import { GoogleButton } from "./google-button";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { forgetWorkspace } from "./tab-state";
import { submitAccount } from "./account-actions";

const screens = {
  login: ["Welcome back", "Sign in to your personal library.", "Sign in"],
  signup: ["Create account", "Choose a username for your personal library.", "Send verification code"],
  verify: ["Check your email", "Enter the latest registration code in this browser within five minutes. Then sign in.", "Verify email"],
  resend: ["Get a new code", "Enter the email you used to create your account.", "Resend verification code"],
  forgot: ["Forgot password?", "We’ll email a reset code if the address belongs to an account.", "Send reset code"],
  reset: ["Reset password", "If a verified password account exists, a reset code will arrive by email. Use it here within five minutes.", "Update password"],
  complete: ["Finish your profile", "Choose an available username. Your saved items stay with this account.", "Save profile"],
};
export type Mode = keyof typeof screens;

function Password({ name, label, login }: { name: string; label: string; login?: boolean }) {
  const [visible, show] = useState(false);
  return <>
    <label htmlFor={name}>{label}</label>
    <div className="password">
      <input id={name} name={name} type={visible ? "text" : "password"} required
        minLength={login ? undefined : 12} maxLength={login ? undefined : 128}
        placeholder={login ? "Enter your password" : name === "confirm" ? "Repeat your password" : "At least 12 characters"}
        autoComplete={login ? "current-password" : "new-password"} />
      <button type="button" aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
        onClick={() => show(!visible)}>{visible ? "Hide" : "Show"}</button>
    </div>
  </>;
}

export function AccountForm({ microsoft, github, google, suggestedName, mode, next, expired, reset, confirmed, enabled }: {
  microsoft: boolean; github: boolean; google: {client: string; hasFlow: boolean; prompt: boolean} | null; suggestedName?: string;
  mode: Mode; next: string; expired: boolean; reset: boolean; confirmed: boolean; enabled: boolean;
}) {
  useEffect(() => { if (mode !== "complete") forgetWorkspace(); }, [mode]);
  const [error, submit, pending] = useActionState(submitAccount, "");
  const [fields, setFields] = useState<Record<string,string>>({ first_name: suggestedName?.slice(0, 60) ?? "" });
  function bind(name: string) {
    return { name, id: name, value: fields[name] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setFields({ ...fields, [name]: e.target.value }) };
  }
  const [heading, hint, action] = screens[mode];
  const login = mode === "login";
  const either = login && enabled;
  const suffix = "?next=" + encodeURIComponent(next);
  return <div className="login">
    <h1>{heading}</h1>
    <p>{login && expired ? "Your session expired. Sign in again." :
      login && confirmed ? "Email verified. Sign in with your password to continue." :
      login && reset ? "Password updated. Sign in again." : hint}</p>
    {login && pending && <SigningIn opening={false} />}
    <form action={submit} aria-busy={pending}>
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="next" value={next} />
      {(mode === "signup" || mode === "complete") && <>
        <div className="namePair">
          <div><label htmlFor="first_name">First name</label>
            <input {...bind("first_name")} required maxLength={60} autoComplete="given-name" dir="auto" /></div>
          <div><label htmlFor="last_name">Last name <small>(optional)</small></label>
            <input {...bind("last_name")} maxLength={60} autoComplete="family-name" dir="auto" /></div>
        </div>
        <label htmlFor="username">Username</label>
        <input {...bind("username")} required autoCapitalize="none" autoComplete="username"
          pattern="[a-zA-Z0-9_]{3,30}" maxLength={30} aria-describedby="handleRule" />
        <small id="handleRule">Case-sensitive · 3–30 letters (A–Z, a–z), digits or underscores</small>
      </>}
      {!["complete", "reset", "verify"].includes(mode) && <>
        <label htmlFor="email">{either ? "Username (case-sensitive) or email" : "Email address"}</label>
        <input {...bind("email")} required type={either ? "text" : "email"} maxLength={254}
          autoCapitalize="none" autoComplete={login ? "username" : "email"} placeholder={either ? "Username or you@example.com" : "you@example.com"} />
      </>}
      {(mode === "verify" || mode === "reset") && <>
        <label htmlFor="code">Email code</label>
        <input id="code" name="code" required inputMode="numeric" pattern="[0-9]{6,10}" autoComplete="one-time-code" />
      </>}
      {login && <Password label="Password" name="password" login />}
      {(mode === "signup" || mode === "reset") && <>
        <Password label={mode === "reset" ? "New password" : "Password"} name="password" />
        <Password label="Confirm password" name="confirm" />
      </>}
      {login && enabled && <Link className="forgotLink" href={"/forgot-password" + suffix}>Forgot password?</Link>}
      {error && <div role="alert">{error}</div>}
      <button className="primary" disabled={pending}>{pending ? (login ? "Signing you in…" : "Please wait…") : action}<span aria-hidden="true">→</span></button>
    </form>
    {google && <GoogleButton {...google} next={next} />}
    {(github || microsoft) && !google && <div className="providerDivider">or</div>}
    {github && <ProviderButton provider="GitHub" next={next} />}
    {microsoft && <ProviderButton provider="Microsoft" next={next} />}
    {enabled && <div className="accountLinks">
      {login && <>New here? <Link href={"/signup" + suffix}>Create account</Link></>}
      {mode === "verify" && <Link href={"/resend" + suffix}>Request another code</Link>}
      {mode === "reset" && <Link href={"/forgot-password" + suffix}>Request another code</Link>}
      {login && <Link href={"/resend" + suffix}>Resend signup code</Link>}
      {mode === "complete" ? <Link href={next}>Finish later</Link> :
        !login && <Link href={"/login" + suffix}>Back to sign in</Link>}
    </div>}
  </div>;
}
