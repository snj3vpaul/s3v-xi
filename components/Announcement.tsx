"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { announceKey } from "@/config/announcement";


/**
 * Dismissible site-wide strip, one line. Dismissal is remembered per browser;
 * an inline script in the layout reads it before first paint (data-announce
 * on <html>), so a dismissed strip never flashes back. Not shown on the
 * sign-up and log-in pages, where it means nothing yet.
 */
export function Announcement({ id, title, body, href, linkText }: { id: string; title: string; body: string; href: string; linkText: string }) {
  const [hidden, setHidden] = useState(false);
  const path = usePathname();
  if (hidden || path === "/join" || path === "/login") return null;
  return (
    <div className="announce-bar" role="region" aria-label="Announcement">
      <div className="wrap">
        <p className="announce-text">
          <span className="announce-pill">New</span> <b>{title}:</b> {body}
        </p>
        <span className="announce-actions">
          <Link href={href}>{linkText}</Link>
          <button
            type="button"
            className="announce-close"
            aria-label="Dismiss announcement"
            onClick={() => {
              setHidden(true);
              try {
                localStorage.setItem(announceKey(id), "1");
              } catch {
                /* ignore */
              }
            }}
          >
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </button>
        </span>
      </div>
    </div>
  );
}
