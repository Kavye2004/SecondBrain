import type { MetadataRoute } from "next";

// Basic PWA manifest per Decision #1 (Next.js + PWA). This makes the app
// installable; full offline support (service worker, caching strategy) is
// PRD Phase 3 polish, not Phase 0 — see AI_MEMORY/TASK_CONTEXT.md.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Second Brain",
    short_name: "Second Brain",
    description: "An AI-powered personal knowledge management system.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#171717",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
