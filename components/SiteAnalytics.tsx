"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { pagePath } from "@/lib/language-pages";
import { sitePages } from "@/lib/site-pages";
import { entrySource } from "@/lib/site-stats";

const paths = new Set<string>(Object.values(sitePages).map(page => page.path));

export function SiteAnalytics() {
  // /ja/quill counts for Quill.
  const path = pagePath(usePathname());
  const previous = useRef<string | null>(null);
  const source = useRef<string | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.globalPrivacyControl || nav.doNotTrack === "1" ||
        !["aldoleka.com", "www.aldoleka.com"].includes(location.hostname) ||
        !paths.has(path) || previous.current === path) return;
    previous.current = path;
    // The referring site's domain only (or "Direct"): never its path, query or fragment.
    source.current ??= entrySource(document.referrer);
    // No queries, fragments, form values, referrer paths or click events.
    fetch("/api/collect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, source: source.current, screen: `${screen.width}x${screen.height}`, language: navigator.language }),
      credentials: "omit",
      keepalive: true,
    }).catch(() => { /* Analytics must never interrupt the site. */ });
  }, [path]);
  return null;
}
