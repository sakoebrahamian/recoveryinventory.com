import { env } from "cloudflare:workers";
import { getAccount, isAnalyticsOwner } from "@/lib/auth";
import { contactLifetime, contactRecipients, type ContactTranslation } from "@/lib/contact";
import { contactLanguageName, contactReplyRequest, contactReplyTicket, contactResponse, isEnglish, readContactRequest, translateContact } from "@/lib/contact-server";
import { readContactReplies, readContactThread, replyNoticeRecipient, saveContactReply, saveContactThread, saveContactTranslation } from "@/lib/contact-store";
import { memberInboxPath, replyNoticeText } from "@/lib/contact-reply-notice-copy";
import { isValidEmail } from "@/lib/email-auth";
import { supportedLanguage } from "@/lib/languages";
import { decryptJson, sha256 } from "@/lib/server-crypto";
import { SITE_URL } from "@/lib/site-metadata";

export async function POST(request: Request) {
  try {
    const account = await getAccount(request);
    if (!account) return contactResponse({ error: "sign_in" }, 401);
    if (!isAnalyticsOwner(account)) return contactResponse({ error: "owner_required" }, 403);

    const data = contactReplyRequest.safeParse(await readContactRequest(request));
    if (!data.success) return contactResponse({ error: "invalid" }, 400);
    const input = data.data;
    const { token } = input;
    const parsed = contactReplyTicket.safeParse(await decryptJson<unknown>(token).catch(() => null));
    if (!parsed.success || parsed.data.expiresAt <= Date.now()) return contactResponse({ error: "invalid_link" }, 404);
    const ticket = parsed.data;
    const id = await sha256(token);
    let thread = await readContactThread(id);

    if (!("message" in input)) {
      if (!thread && "restoreOriginal" in input && ticket.replyMethod === "email") {
        const { restoreOriginal: message } = input;
        const translated = await translateContact({ subject: ticket.subject, message, sourceHint: ticket.language, target: "en" }).catch(() => null);
        await saveContactThread({
          id, memberId: null, visitorToken: null, createdAt: ticket.expiresAt - contactLifetime, expiresAt: ticket.expiresAt,
          thread: { subject: ticket.subject, topic: ticket.topic, message, translation: translated },
        });
        thread = await readContactThread(id);
      }
      if (thread && !thread.translation && "translateOriginal" in input) {
        const translation = await translateContact({ subject: thread.subject, message: thread.message, sourceHint: ticket.language, target: "en" }).catch(() => null);
        if (!translation) return contactResponse({ error: "translation" }, 502);
        if (!await saveContactTranslation(id, thread, translation)) return contactResponse({ error: "invalid_link" }, 404);
        thread = { ...thread, translation };
      }
      const translation: ContactTranslation | null = thread?.translation ?? null;
      const language = translation?.sourceLanguage ?? ticket.language;
      return contactResponse({
        subject: ticket.subject,
        email: ticket.email,
        recipient: contactRecipients[ticket.topic],
        replyMethod: ticket.replyMethod,
        original: thread?.message ?? null,
        translation: isEnglish(language) ? null : translation,
        language,
        languageName: contactLanguageName(language),
        detected: Boolean(translation) || ticket.detected,
        replies: ticket.replyMethod === "email" ? [] : await readContactReplies(id),
      });
    }

    if (!thread && ticket.replyMethod !== "email") return contactResponse({ error: "invalid_link" }, 404);
    const originalLanguage = thread?.translation?.sourceLanguage ?? ticket.language;
    const target = input.language === originalLanguage ? originalLanguage : supportedLanguage(input.language) ?? originalLanguage;
    const { success } = await env.CONTACT_RATE_LIMITER.limit({ key: `reply:${account.id}` });
    if (!success) return contactResponse({ error: "limited" }, 429);

    let text = input.message;
    if (!isEnglish(target)) {
      const translated = await translateContact({ subject: "", message: input.message, sourceHint: "en", target }).catch(() => null);
      if (!translated) return contactResponse({ error: "translation" }, 502);
      text = translated.message;
    }

    if (ticket.replyMethod === "email") {
      if (!ticket.email) return contactResponse({ error: "invalid_link" }, 404);
      await env.EMAIL.send({
        to: ticket.email,
        from: { name: "Recovery Inventory", email: contactRecipients[ticket.topic] },
        subject: /^re:/i.test(ticket.subject) ? ticket.subject : `Re: ${ticket.subject}`,
        text,
      });
    } else {
      if (!await saveContactReply(id, text)) return contactResponse({ error: "invalid_link" }, 404);
      if (ticket.replyMethod === "member") await sendReplyNotice(id);
      return contactResponse({ ok: true, reply: text });
    }
    return contactResponse({ ok: true });
  } catch {
    console.error("Contact reply delivery failed.");
    return contactResponse({ error: "delivery" }, 502);
  }
}

// The reply is already saved in the member inbox, so a failed notice must not fail the reply.
async function sendReplyNotice(threadId: string) {
  try {
    const recipient = await replyNoticeRecipient(threadId);
    if (!recipient || !isValidEmail(recipient.email)) return;
    const language = supportedLanguage(recipient.language) ?? "en";
    const link = new URL(memberInboxPath, env.APP_ORIGIN?.trim() || SITE_URL);
    if (language !== "en") link.searchParams.set("lang", language);
    const { subject, text } = replyNoticeText(language, link.href);
    await env.EMAIL.send({
      from: { name: "Recovery Inventory", email: env.EMAIL_FROM_ADDRESS?.trim() || "login@recoveryinventory.com" },
      replyTo: "support@recoveryinventory.com",
      to: recipient.email,
      subject,
      text,
    });
  } catch {
    console.error("Member reply notice could not be sent.");
  }
}
