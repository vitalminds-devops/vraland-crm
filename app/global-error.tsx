"use client";

import { Inter } from "next/font/google";
import { ErrorState } from "@/components/common/error-state";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

// Replaces the root layout when it fails, so it brings its own <html>, <body> and styles.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <body className="bg-background text-foreground">
        <ErrorState
          title="Something went wrong"
          description="Couldn’t load the CRM. Nothing was changed."
          retry={retry}
          className="min-h-dvh"
        />
      </body>
    </html>
  );
}
