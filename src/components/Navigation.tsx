"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Settings } from "@/lib/store/settings";

const LINKS = [["/", "Problems"], ["/history", "History"], ["/settings", "Settings"]] as const;

export function Navigation() {
  const path = usePathname();
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => { fetch("/api/settings").then((r) => r.ok ? r.json() : null).then((v) => v && setSettings(v.settings)).catch(() => {}); }, [path]);
  const active = (href: string) => href === "/" ? path === "/" : path.startsWith(href);
  // The setup wizard has a single way forward; app links would only lead back to it.
  if (path === "/setup") return <nav className="nav" aria-label="Main navigation"><span className="brand"><span className="brand-mark" aria-hidden="true" />sdi-simulator</span><span className="nav-status">setup</span></nav>;
  return <nav className="nav" aria-label="Main navigation">
    <Link href="/" className="brand"><span className="brand-mark" aria-hidden="true" />sdi-simulator</Link>
    <div className="nav-links">{LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}>{label}</Link>)}</div>
    {settings && <Link href={settings.defaultProvider ? "/settings" : "/setup"} className="nav-status" title="Default provider and model">
      <span className={`dot${settings.defaultProvider ? " on" : " warn"}`} aria-hidden="true" />
      {settings.defaultProvider ? `${settings.defaultProvider}${settings.defaultModel ? ` / ${settings.defaultModel}` : ""}` : "no default provider"}
    </Link>}
  </nav>;
}
