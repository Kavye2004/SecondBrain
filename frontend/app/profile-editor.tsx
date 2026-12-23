"use client";

import { useState } from "react";
import { saveProfile } from "./edit-profile";

type Fields = { first_name: string; last_name: string | null; username: string };

export function ProfileEditor({ fields, scope }: { fields: Fields; scope: string }) {
  const [draft, setDraft] = useState<Fields | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  return <section className="preferences userEditor" aria-label="Profile">
    <h2>Profile</h2>
    {draft ? <form aria-busy={busy} onSubmit={async event => {
      event.preventDefault();
      if (busy) return;
      const form = new FormData(event.currentTarget);
      setBusy(true);
      setNotice("");
      try {
        const error = await saveProfile(scope, form);
        if (!error) setDraft(null);
        setNotice(error || "Profile saved.");
      } catch { setNotice("Refresh to check whether your changes were saved."); }
      finally { setBusy(false); }
    }}>
      <div className="namePair">
        <label>First name<input required name="first_name" autoComplete="given-name" maxLength={60}
          value={draft.first_name} disabled={busy} onChange={e => setDraft({...draft, first_name:e.target.value})}/></label>
        <label>Last name (optional)<input name="last_name" autoComplete="family-name" maxLength={60}
          value={draft.last_name ?? ""} disabled={busy} onChange={e => setDraft({...draft, last_name:e.target.value})}/></label>
      </div>
      <label>Username<input required name="username" autoCapitalize="none" spellCheck={false}
        autoComplete="username" pattern="[A-Za-z0-9_]{3,30}" maxLength={30} aria-describedby="handleHelp"
        value={draft.username} disabled={busy} onChange={e => setDraft({...draft, username:e.target.value})}/></label>
      <p id="handleHelp">Use 3–30 letters (A–Z, a–z), digits or underscores. Sign in with the exact capitalization.</p>
      {fields.username !== draft.username && <p>Your new username will replace @{fields.username} for sign-in.
        {fields.username.toLowerCase() !== draft.username.toLowerCase() && " Someone else can claim your old username."}</p>}
      <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
      <button type="button" disabled={busy} onClick={() => {setDraft(null); setNotice("");}}>Cancel</button>
    </form> : <>
      <p><bdi>{[fields.first_name, fields.last_name].filter(Boolean).join(" ")}</bdi> · @{fields.username}</p>
      <button type="button" onClick={() => {setNotice(""); setDraft(fields);}}>Edit profile</button>
    </>}
    <div role="status">{notice}</div>
  </section>;
}
