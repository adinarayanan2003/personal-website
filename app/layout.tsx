import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";

import { DjMode } from "@/components/site/DjMode";
import { site } from "@/lib/data";

import { fontVariables } from "./fonts";

import "./globals.css";

const title = `${site.name} | Founder and engineer`;

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: title,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.fullName, url: site.url }],
  creator: site.fullName,
  keywords: [
    "Adi Narayanan",
    "Adi Narayanan Koroth",
    "Owly",
    "Oracle",
    "database engineer",
    "AI agents",
    "Graph RAG",
    "founder",
    "Bengaluru",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: site.name,
    title,
    description: site.description,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: site.description,
    creator: site.social.x.handle,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#141414",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <head>
        <noscript>
          <style>{".reveal{opacity:1!important;transform:none!important}"}</style>
        </noscript>
      </head>
      <body>
        {children}
        <DjMode />
        <Analytics />
      </body>
    </html>
  );
}
