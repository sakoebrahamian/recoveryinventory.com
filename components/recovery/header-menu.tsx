"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function HeaderMenu({ className, children }: { className: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const details = menu.current;
    if (!open || !details) return;
    const dismiss = (event: Event) => {
      if (!event.composedPath().includes(details)) details.open = false;
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || details.querySelector("dialog[open]")) return;
      details.open = false;
      details.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return <details ref={menu} className={className} onToggle={event => setOpen(event.currentTarget.open)}>
    {children}
  </details>;
}
