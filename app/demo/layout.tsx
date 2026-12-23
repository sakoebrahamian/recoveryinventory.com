import { createPublicPageMetadata } from "@/lib/site-metadata";

export const metadata = createPublicPageMetadata({
  title: "Interactive Demo",
  description:
    "Preview Step 10 daily inventories, Step 4 workbooks, journals for every step, personal analytics, and a sample chat with Serenity, the AI reflection guide.",
  path: "/demo",
});

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children;
}

