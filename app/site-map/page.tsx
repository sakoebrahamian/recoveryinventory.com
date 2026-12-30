import { SiteMapPage } from "@/components/recovery/site-map-page";
import { siteMapCopy, siteMapRoutes } from "@/lib/site-map";
import { createPublicPageMetadata } from "@/lib/site-metadata";

export const metadata = createPublicPageMetadata({
  title: siteMapCopy.en.title,
  description: siteMapCopy.en.description,
  path: siteMapRoutes.en,
  languages: { ...siteMapRoutes, "x-default": siteMapRoutes.en },
});

export default function Page() {
  return <SiteMapPage language="en" />;
}
