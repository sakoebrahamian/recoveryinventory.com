import { ContactPage } from "@/components/recovery/contact-page";
import { contactCopy, contactRoutes } from "@/lib/contact";
import { createPublicPageMetadata } from "@/lib/site-metadata";

export const metadata = createPublicPageMetadata({
  ...contactCopy("en"),
  path: contactRoutes.en,
  languages: { ...contactRoutes, "x-default": contactRoutes.en },
});

export default function Page() {
  return <ContactPage language="en" />;
}
