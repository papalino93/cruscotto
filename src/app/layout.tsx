import type { Metadata, Viewport } from "next";
import { Geist_Mono, Montserrat, Open_Sans } from "next/font/google";
import "./globals.css";

// Caratteri del brand book: Montserrat per titoli e sottotitoli, Open Sans per i testi.
// Geist Mono resta solo per codici, versioni e nomi tecnici.
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"] });
const openSans = Open_Sans({ variable: "--font-open-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "cruscotto", template: "%s · cruscotto" },
  description: "Pannello personale dei progetti Next.js su Vercel",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0a0c0f", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${montserrat.variable} ${openSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-bg text-fg">{children}</body>
    </html>
  );
}
