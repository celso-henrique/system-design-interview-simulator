import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Navigation } from "@/components/Navigation";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Interview Simulator",
  description: "Run timed system design mock interviews against an AI interviewer, locally.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}><body><Navigation />{children}</body></html>;
}
