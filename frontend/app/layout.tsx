import { Startup } from "./boot";
import { themeBoot } from "./theme";
import { ThemeSync } from "./theme-picker";
import type { Metadata } from "next";
import "./globals.css";
import "./studio.css";
import "./daybreak.css";
import "./signature.css";
import "./study.css";
import "./source-picker.css";
import "./conversation.css";
import "./projects.css";
import "./navigator.css";
import "./collections.css";
import "./metadata.css";
import "./collection-drag.css";
import "./context.css";
import "./trash.css";
import "./duplicates.css";
import "./export.css";
import "./reply.css";
import "./clip.css";
import "./share.css";
import "./access.css";
import "./quiz.css";
import "./flashcards.css";

export const metadata: Metadata = {
  title: "SecondBrain",
  description: "An AI-powered personal knowledge management system.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className="h-full antialiased">
      <head><script dangerouslySetInnerHTML={{__html:`window.addEventListener("error",function(e){if(e.target instanceof HTMLScriptElement||e.target instanceof HTMLLinkElement)document.documentElement.dataset.assetError="yes"},true)`}}/><script dangerouslySetInnerHTML={{ __html: themeBoot }} /></head>
      <body className="min-h-full flex flex-col"><Startup/><ThemeSync />{children}</body>
    </html>
  );
}
