import { VisitorContactUpdates } from "@/components/recovery/contact-messages";
import { createPrivatePageMetadata } from "@/lib/site-metadata";

export const metadata = createPrivatePageMetadata({
  title: "Private reply link",
  description: "Check for replies to a contact message.",
  path: "/contact/updates",
});

export default function Page() {
  return <VisitorContactUpdates />;
}
