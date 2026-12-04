"use client";

import { useState } from "react";

/**
 * Shares a match result to the group chat: the phone's share sheet where there
 * is one, otherwise WhatsApp in a new tab. The text is plain so it reads well
 * in any chat app.
 */
export function ShareResult({ text, path }: { text: string; path: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
        return;
      } catch {
        /* cancelled: fall through to nothing */
        return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener");
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* clipboard blocked: the WhatsApp tab is enough */
    }
  };
  return (
    <button type="button" className="btn" onClick={share}>
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <path d="M8 2v8M4.8 5.2 8 2l3.2 3.2M3 9.5V13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {copied ? "Copied, paste it in" : "Share the result"}
    </button>
  );
}
