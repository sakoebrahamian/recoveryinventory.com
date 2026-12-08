"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import type { learningTemplateLabels } from "@/lib/public-learning";

export function CopyLearningTemplate({
  text,
  labels,
}: {
  text: string;
  labels: typeof learningTemplateLabels.en;
}) {
  const [message, setMessage] = useState("");

  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(labels.copied);
    } catch {
      setMessage(labels.copyUnavailable);
    }
  }

  return (
    <div className="public-learning-template-actions">
      <button className="button button-outline" type="button" onClick={copyTemplate}>
        <Copy size={17} aria-hidden="true" />{labels.copyLabel}
      </button>
      <span role="status">{message}</span>
    </div>
  );
}
