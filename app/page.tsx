import { HomePage } from "@/components/recovery/home-page";
import { createPublicPageMetadata, SITE_DESCRIPTION, SITE_HOME_TITLE } from "@/lib/site-metadata";

export const metadata = {
  ...createPublicPageMetadata({
    title: SITE_HOME_TITLE,
    description: SITE_DESCRIPTION,
    path: "/",
  }),
  title: { absolute: SITE_HOME_TITLE },
};

export default function Home() {
  return <HomePage />;
}
