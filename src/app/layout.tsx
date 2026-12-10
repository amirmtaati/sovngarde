import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { SkyShell } from "@/components/sky/sky-shell";
import { en } from "@/copy/en";
import "@/styles/globals.css";

const cinzel = localFont({
  src: "../../node_modules/@fontsource-variable/cinzel/files/cinzel-latin-wght-normal.woff2",
  variable: "--type-display",
  weight: "400 900",
  display: "swap",
});

const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--type-body",
  weight: "100 900",
  display: "swap",
});

const jetBrainsMono = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--type-mono",
  weight: "100 800",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: en.name,
  description: en.homeDescription,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${inter.variable} ${jetBrainsMono.variable}`}
    >
      <body>
        <SkyShell>{children}</SkyShell>
      </body>
    </html>
  );
}
