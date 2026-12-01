import { ContactReplyForm } from "@/components/recovery/contact-reply-form";
import { SiteFooter } from "@/components/recovery/site-footer";
import { SiteHeader } from "@/components/recovery/site-header";
import { createPrivatePageMetadata } from "@/lib/site-metadata";

export const metadata = createPrivatePageMetadata({
  title: "Reply to a contact message",
  description: "Reply to a Recovery Inventory contact message.",
  path: "/contact/reply",
});

export default function Page() {
  return (
    <div className="inner-page">
      <SiteHeader />
      <main className="contact-shell" lang="en" dir="ltr">
        <h1>Reply to a contact message</h1>
        <p>Write in English and send your reply in the visitor’s language.</p>
        <ContactReplyForm />
      </main>
      <SiteFooter />
    </div>
  );
}
