"use client";

import Link from "next/link";
import { useState } from "react";
import { JIMMY_LAB_ROUTES } from "@/lib/jimmy-lab-routes";
import "./jimmy-lab.css";

interface LabNavPillProps {
  currentPath: string;
  dark?: boolean;
}

export function LabNavPill({ currentPath, dark = false }: LabNavPillProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  if (collapsed) {
    return (
      <div className={`lab-nav-wrap${dark ? " is-dark" : ""}`}>
        <button
          type="button"
          className="lab-nav-restore"
          onClick={() => setCollapsed(false)}
          aria-label="Open preview navigation"
          title="Preview lab navigation"
        >
          <span className="lab-nav-dot" aria-hidden="true" />
          <span>Lab</span>
        </button>
      </div>
    );
  }

  return (
    <nav
      className={`lab-nav-wrap${dark ? " is-dark" : ""}`}
      aria-label="Homepage lab versions"
    >
      {hoveredName ? (
        <span className="lab-nav-tooltip" role="status">
          {hoveredName}
        </span>
      ) : null}
      <div className="lab-nav-pill">
        <div className="lab-nav-links">
          {JIMMY_LAB_ROUTES.map((route) => {
            const active = route.href === currentPath;
            return (
              <Link
                key={route.href}
                href={route.href}
                className={`lab-nav-link${active ? " is-active" : ""}${route.href === "/" ? " is-home" : ""}`}
                aria-current={active ? "page" : undefined}
                title={route.name}
                onMouseEnter={() => setHoveredName(route.name)}
                onMouseLeave={() => setHoveredName(null)}
                onFocus={() => setHoveredName(route.name)}
                onBlur={() => setHoveredName(null)}
              >
                {route.short}
              </Link>
            );
          })}
        </div>
        <button
          type="button"
          className="lab-nav-collapse"
          onClick={() => setCollapsed(true)}
          aria-label="Collapse preview navigation"
          title="Hide preview bar"
        >
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 6l4 4 4-4" />
          </svg>
        </button>
      </div>
    </nav>
  );
}
