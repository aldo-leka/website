import Link from "next/link";
import { VisitCounter } from "./SiteStats";
export function SiteHeader() {
  return (
    <header className="site-header no-wordmark wrap">
      <nav aria-label="Main navigation">
        <Link href="/#apps">Apps</Link>
        <Link href="/about">About</Link>
        <Link href="/contact">Contact</Link>
      </nav>
    </header>
  );
}
export function SiteFooter() {
  return (
    <footer className="site-footer wrap">
      <div className="footer-top">
        <VisitCounter />
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Aldo Leka</span>
      </div>
    </footer>
  );
}
