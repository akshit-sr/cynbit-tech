import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });

export const metadata: Metadata = {
  title: "Project Blueprint | Concept prototype",
  description: "Describe a project and get a tailored plan before the first call.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="bg-surface font-sans text-ink antialiased">
        <p className="bg-notice px-4 py-2 text-center text-sm text-notice-ink print:hidden">
          Concept prototype, not operated by Cynbit Technologies. Please use test details only.
        </p>
        {children}
      </body>
    </html>
  );
}
