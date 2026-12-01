import { MemberContactInbox } from "@/components/recovery/contact-messages";
import { createPrivatePageMetadata } from "@/lib/site-metadata";

export const metadata = createPrivatePageMetadata({
  title: "Member inbox",
  description: "Read replies to your contact messages.",
  path: "/app/inbox",
});

export default function Page() {
  return <MemberContactInbox />;
}
