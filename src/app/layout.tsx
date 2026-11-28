import localFont from "next/font/local";
import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import "./globals.css";

const dmSans = localFont({
  src: [
    { path: "../../public/fonts/dm-sans-latin.woff2", weight: "100 1000", style: "normal" },
    { path: "../../public/fonts/dm-sans-italic-latin.woff2", weight: "100 1000", style: "italic" },
  ],
  variable: "--font-dm",
  display: "swap",
  preload: true,
  fallback: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Hyper Notepad — notes on your own server",
  description:
    "A self-hosted, lightweight rich-text notepad. Write, format and share notes from your own VPS.",
  applicationName: "Hyper Notepad",
  icons: { icon: "/favicon.svg" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#18181b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${dmSans.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
