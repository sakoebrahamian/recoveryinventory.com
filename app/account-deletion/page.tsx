import { AccountDeletion } from "@/components/recovery/account-deletion";
import { createPrivatePageMetadata } from "@/lib/site-metadata";

export const metadata = createPrivatePageMetadata({
  title: "Account deletion",
  description: "Request account deletion or check the status of an existing request.",
  path: "/account-deletion",
});

export default function Page() {
  return <AccountDeletion />;
}
