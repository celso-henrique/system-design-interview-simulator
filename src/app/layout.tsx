import type { Metadata } from "next";
import { Navigation } from "@/components/Navigation";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Interview Simulator",
  description: "Practice system design interviews in your own workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body><Navigation />{children}</body></html>;
}
