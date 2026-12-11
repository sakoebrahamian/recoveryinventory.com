import type { ComponentPropsWithoutRef } from "react";

// Use a real document navigation for routes where Vinext cannot reliably
// intercept the transition (especially after changing account or locale).
export function FullPageLink({ href, ...props }: ComponentPropsWithoutRef<"a"> & { href: `/${string}` }) {
  return <a href={href} {...props} />;
}
