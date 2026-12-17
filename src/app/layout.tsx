import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-thai",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MacroLens — AI Food & Body Composition Tracker",
  description:
    "บันทึกโภชนาการจากรูปถ่ายด้วย AI และติดตามแนวโน้มสัดส่วนร่างกายรายสัปดาห์",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MacroLens",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F6F7" },
    { media: "(prefers-color-scheme: dark)", color: "#09090B" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="th"
      suppressHydrationWarning
      className={`${notoSansThai.variable} ${inter.variable}`}
    >
      <body className="min-h-dvh bg-canvas text-ink-primary antialiased selection:bg-accent selection:text-on-accent">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
