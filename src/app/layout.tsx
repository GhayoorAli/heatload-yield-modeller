import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Heatload Yield Modeller",
  description: "Hourly heat load, heat pump JAZ and PV self-consumption for 40 sample office buildings, validated against published reference buildings.",
};

const NAV = [
  { href: "/", label: "Portfolio" },
  { href: "/validation", label: "Validation" },
  { href: "/methodology", label: "Methodology" },
] as const;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-line bg-card">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span aria-hidden className="inline-block size-2.5 rounded-full bg-accent" />
              Heatload Yield Modeller
            </Link>
            <nav aria-label="Main" className="flex gap-5 text-sm text-ink-2">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="hover:text-ink">
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
