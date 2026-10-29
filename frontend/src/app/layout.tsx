import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ExposeIt",
  description:
    "ExposeIt is a civic issue platform for India. Pin problems in your neighbourhood to a map, upvote the ones that matter, and explore reports by state, category or distance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="antialiased min-h-screen bg-canvas text-fg selection:bg-accent-soft selection:text-fg">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
