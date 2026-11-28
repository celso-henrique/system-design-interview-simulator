"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Settings } from "@/lib/store/settings";

export function Navigation() {
  const path = usePathname();
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => { fetch('/api/settings').then(r => r.ok ? r.json() : null).then(v => v && setSettings(v.settings)).catch(() => {}); }, [path]);
  return <nav className="nav" aria-label="Main navigation"><Link href="/" className="brand"><span className="brand-mark">SD</span>Design practice</Link><div className="nav-links">{[["/", "Practice"], ["/history", "History"], ["/settings", "Settings"]].map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>)}</div><div className="nav-status">{settings?.defaultProvider ? `${settings.defaultProvider}${settings.defaultModel ? ` / ${settings.defaultModel}` : ''}` : 'Your local workspace'}</div></nav>;
}
