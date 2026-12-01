import { env } from "cloudflare:workers";
import { getAccount, isAnalyticsOwner } from "@/lib/auth";
import { contactRecipients } from "@/lib/contact";
import { contactLanguageName, contactReplyRequest, contactReplyTicket, contactResponse, isEnglish, readContactRequest, translateContact } from "@/lib/contact-server";
import { supportedLanguage } from "@/lib/languages";
import { decryptJson } from "@/lib/server-crypto";

export async function POST(request: Request) {
  try {
    const account = await getAccount(request);
    if (!account) return contactResponse({ error: "sign_in" }, 401);
    if (!isAnalyticsOwner(account)) return contactResponse({ error: "owner_required" }, 403);

    const data = contactReplyRequest.safeParse(await readContactRequest(request));
    if (!data.success) return contactResponse({ error: "invalid" }, 400);
    const { token, message, language } = data.data;
    const parsed = contactReplyTicket.safeParse(await decryptJson<unknown>(token).catch(() => null));
    if (!parsed.success || parsed.data.expiresAt <= Date.now()) return contactResponse({ error: "invalid_link" }, 404);
    const ticket = parsed.data;

    if (!message) {
      return contactResponse({
        subject: ticket.subject,
        language: ticket.language,
        languageName: contactLanguageName(ticket.language),
        detected: ticket.detected,
      });
    }

    const target = language === ticket.language ? ticket.language : supportedLanguage(language) ?? ticket.language;
    const { success } = await env.CONTACT_RATE_LIMITER.limit({ key: `reply:${account.id}` });
    if (!success) return contactResponse({ error: "limited" }, 429);

    let text = message;
    if (!isEnglish(target)) {
      const translated = await translateContact({ subject: "", message, sourceHint: "en", target }).catch(() => null);
      if (!translated) return contactResponse({ error: "translation" }, 502);
      text = translated.message;
    }

    await env.EMAIL.send({
      to: ticket.email,
      from: { name: "Recovery Inventory", email: contactRecipients[ticket.topic] },
      subject: /^re:/i.test(ticket.subject) ? ticket.subject : `Re: ${ticket.subject}`,
      text,
    });
    return contactResponse({ ok: true });
  } catch {
    console.error("Contact reply delivery failed.");
    return contactResponse({ error: "delivery" }, 502);
  }
}
