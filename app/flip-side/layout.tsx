import { createPublicPageMetadata } from "@/lib/site-metadata";

export const metadata = createPublicPageMetadata({
  title: "Flip Side Practice Game",
  description:
    "Every defect has a flip side. Practice and learn while you play Flip Side: match a character defect to the principle that answers it. Try a free sample of Step 1, in English, with no timer and no score.",
  path: "/flip-side",
});

export default function FlipSideLayout({ children }: { children: React.ReactNode }) {
  return children;
}
