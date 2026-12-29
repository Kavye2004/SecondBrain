"use client";

export default function ErrorPage({reset}:{reset:()=>void}){
  return <main className="empty"><h1>Couldn’t open SecondBrain</h1>
    <p>Check your network and the local server. Copy any open drafts before reloading.</p>
    <button className="primary" onClick={reset}>Try again</button>
    <a href="">Reload page</a>
  </main>;
}
