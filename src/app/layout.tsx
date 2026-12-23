import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "WorkPilot: AI Work Assistant for Developers",
  description:
    "AI work assistant that prepares a developer's morning brief, drafts Jira time logs and shows release readiness, with a person reviewing every action.",
  keywords: [
    "AI Assistant",
    "Work Operations",
    "Developer Tools",
    "Release Readiness",
    "GitHub",
    "Jira",
    "Human Review",
  ],
  authors: [{ name: "Muskan Gupta" }],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#080c14] text-slate-100">
        {children}
      </body>
    </html>
  );
}
