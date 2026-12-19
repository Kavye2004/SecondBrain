import type { MetadataRoute } from "next";

// Basic PWA manifest per Decision #1 (Next.js + PWA). This makes the app
// installable; full offline support (service worker, caching strategy) is
// PRD Phase 3 polish, not Phase 0 — see AI_MEMORY/TASK_CONTEXT.md.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SecondBrain",
    short_name: "SecondBrain",
    description: "An AI-powered personal knowledge management system.",
    start_url: "/",
    display: "standalone",
    background_color: "#0e1019",
    theme_color: "#10121d",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
