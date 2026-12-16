import type { Metadata } from "next";
import { Google_Sans_Code, Google_Sans_Flex, Kantumruy_Pro } from "next/font/google";
import "./globals.css";

const googleSansFlex = Google_Sans_Flex({
  variable: "--font-google-sans-flex",
  subsets: ["latin", "latin-ext"],
  // next/font has no fallback metrics for this family yet; skip the adjusted fallback.
  adjustFontFallback: false,
});

const kantumruyPro = Kantumruy_Pro({
  variable: "--font-kantumruy-pro",
  subsets: ["khmer"],
});

// Course codes, IDs and references (AI2604-101, STU-2026-00001).
const googleSansCode = Google_Sans_Code({
  variable: "--font-google-sans-code",
  subsets: ["latin"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Ann & Associates Academy",
  description: "Professional training for legal, tax, business and technology careers in Cambodia.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${googleSansFlex.variable} ${kantumruyPro.variable} ${googleSansCode.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
