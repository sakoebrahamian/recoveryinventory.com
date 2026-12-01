import { ContactReplyForm } from "@/components/recovery/contact-reply-form";
import { SiteFooter } from "@/components/recovery/site-footer";
import { SiteHeader } from "@/components/recovery/site-header";
import { createPrivatePageMetadata } from "@/lib/site-metadata";

export const metadata = createPrivatePageMetadata({
  title: "Contact message",
  description: "Reply to a Recovery Inventory contact message.",
  path: "/contact/reply",
});

export default function Page() {
  return (
    <div className="inner-page">
      <SiteHeader />
      <main className="contact-shell" lang="en" dir="ltr">
        <h1>Contact message</h1>
        <ContactReplyForm />
      </main>
      <SiteFooter />
    </div>
  );
}
