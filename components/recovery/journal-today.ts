"use client";

import { createContext, useContext } from "react";
import { todayIso } from "@/lib/inventory";

// Free journals and their reports use the same day boundary as the save API.
export const JournalToday = createContext<string | null>(null);

export function useJournalToday() {
  return useContext(JournalToday) ?? todayIso();
}
