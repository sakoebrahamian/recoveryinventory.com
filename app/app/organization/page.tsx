import { OrganizationAdmin } from "@/components/recovery/organization-admin";
import { createPrivatePageMetadata } from "@/lib/site-metadata";

export const dynamic = "force-dynamic";

export const metadata = createPrivatePageMetadata({
  title: "Program seats",
  description: "Manage your program's seats and join codes.",
  path: "/app/organization",
});

export default function Page() {
  return <OrganizationAdmin />;
}
