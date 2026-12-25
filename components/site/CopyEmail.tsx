"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

export function CopyEmail({ email, className }: { email: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "glass px-frame px-sm group inline-flex h-11 items-center gap-3 px-4 font-mono text-[11px] text-ink-2 transition-colors [--frame:var(--color-line-2)] hover:text-ink hover:[--frame:color-mix(in_srgb,var(--color-ink)_35%,transparent)]",
        className,
      )}
    >
      <span className="truncate">{email}</span>
      <span
        aria-live="polite"
        className={cn(
          "px-frame bg-raise px-2 py-0.5 text-[11px] uppercase tracking-[0.1em] transition-colors [--s:2px]",
          copied ? "text-accent-hi [--frame:color-mix(in_srgb,var(--color-accent)_45%,transparent)]" : "text-muted [--frame:var(--color-line-2)] group-hover:text-ink-2",
        )}
      >
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}
