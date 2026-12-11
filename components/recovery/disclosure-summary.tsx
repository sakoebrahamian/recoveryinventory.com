import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";

type SummaryProps = Pick<ComponentPropsWithoutRef<"summary">, "id" | "aria-label" | "children"> & {
  icon?: LucideIcon;
  expandedLabel?: string;
  variant?: "action" | "row";
};

// Keep the native summary as the only focus target. The parent details controls
// the label and chevron even when it is opened by a link or a keyboard shortcut.
export function DisclosureSummary({ icon: Icon, expandedLabel, variant = "action", children, ...props }: SummaryProps) {
  return (
    <summary {...props} className={`disclosure-summary disclosure-${variant}`}>
      {Icon && <Icon size={20} aria-hidden="true" />}
      <span className="disclosure-label">
        {expandedLabel ? <>
          <span className="disclosure-closed">{children}</span>
          <span className="disclosure-open">{expandedLabel}</span>
        </> : children}
      </span>
      <ChevronDown className="disclosure-chevron" size={20} aria-hidden="true" />
    </summary>
  );
}
