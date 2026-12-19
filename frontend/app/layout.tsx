import { themeBoot } from "./theme";
import { ThemeSync } from "./theme-picker";
import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="en" data-theme="dusk" suppressHydrationWarning className="h-full antialiased">
      <head><script dangerouslySetInnerHTML={{ __html: themeBoot }} /></head>
      <body className="min-h-full flex flex-col"><ThemeSync />{children}</body>
    </html>
  );
}
