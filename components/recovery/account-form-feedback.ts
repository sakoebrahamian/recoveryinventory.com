"use client";

import { useState } from "react";

// Choose the styling and announcement from the outcome, in every language.
export function useAccountFeedback() {
  const [notice, setNotice] = useState({ text: "", success: false });
  return {
    message: notice.text,
    success: notice.success,
    clearMessage: () => setNotice({ text: "", success: false }),
    showError: (text: string) => setNotice({ text, success: false }),
    showSuccess: (text: string) => setNotice({ text, success: true }),
  };
}

// Accept Persian and Arabic-Indic numerals from localized phone keyboards.
export function verificationDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/\D/g, "")
    .slice(0, 6);
}
