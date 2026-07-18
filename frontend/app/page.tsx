export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">🧠 Second Brain</h1>
      <p className="max-w-md text-zinc-600 dark:text-zinc-400">
        Phase 0 scaffold. Capture, chat, and search UI land in Phase 1 — see{" "}
        <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-sm dark:bg-zinc-800">
          AI_MEMORY/TASK_CONTEXT.md
        </code>{" "}
        for what&apos;s being built next.
      </p>
    </main>
  );
}
