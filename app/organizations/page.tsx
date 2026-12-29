import { OrganizationsPage } from "@/components/recovery/organizations-page";
import { organizationsCopy } from "@/lib/organizations-content";
import { organizationsRoutes } from "@/lib/organizations-page";
import { createPublicPageMetadata } from "@/lib/site-metadata";

export const metadata = createPublicPageMetadata({
  title: organizationsCopy.en.title,
  description: organizationsCopy.en.description,
  path: organizationsRoutes.en,
  languages: { ...organizationsRoutes, "x-default": organizationsRoutes.en },
});

export default function Page() {
  return <OrganizationsPage language="en" />;
}
