import type { KeyboardEvent } from "react";

// Move focus without switching tools. Enter or Space activates the native
// button so browsing the available tabs never discards an unfinished form.
export function navigateTabs(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const group = event.currentTarget;
  const tabs = Array.from(group.querySelectorAll<HTMLButtonElement>(':scope > button[role="tab"]:enabled'));
  const current = tabs.findIndex(tab => tab === event.target);
  if (current === -1) return;
  event.preventDefault();
  const rtl = getComputedStyle(group).direction === "rtl";
  const delta = (event.key === "ArrowRight") !== rtl ? 1 : -1;
  const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
    : (current + delta + tabs.length) % tabs.length;
  tabs[next].focus();
}
