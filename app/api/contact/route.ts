import { env } from "cloudflare:workers";
import { contactRecipients } from "@/lib/contact";
import { contactLanguageName, contactResponse, contactSubmission, isEnglish, readContactRequest, translateContact } from "@/lib/contact-server";
import { encryptJson } from "@/lib/server-crypto";
import { SITE_URL } from "@/lib/site-metadata";

const replyLifetime = 30 * 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  const submission = contactSubmission.safeParse(await readContactRequest(request));
  if (!submission.success) return contactResponse({ error: "invalid" }, 400);

  try {
    const ip = request.headers.get("cf-connecting-ip") ?? "local";
    const { success } = await env.CONTACT_RATE_LIMITER.limit({ key: `contact:${ip}` });
    if (!success) return contactResponse({ error: "limited" }, 429);

    const { topic, email, subject, message, language } = submission.data;
    const translated = await translateContact({ subject, message, sourceHint: language, target: "en" }).catch(() => null);
    const originalLanguage = translated?.sourceLanguage ?? language;
    const token = await encryptJson({
      type: "contact-reply",
      topic,
      email,
      subject,
      language: originalLanguage,
      detected: Boolean(translated),
      expiresAt: Date.now() + replyLifetime,
    });
    const replyUrl = new URL("/contact/reply", env.APP_ORIGIN?.trim() || SITE_URL);
    replyUrl.hash = token;

    const original = `Original message${translated ? ` (${contactLanguageName(originalLanguage)})` : ""}\n\n${message}`;
    const english = translated
      ? (isEnglish(originalLanguage) ? "" : `English translation\nSubject: ${translated.subject}\n\n${translated.message}`)
      : "English translation is temporarily unavailable. Use the reply link to confirm the visitor's language.";
    const reply = `Reply in English using this link to send an answer in the visitor's language:\n${replyUrl}`;

    await env.EMAIL.send({
      to: contactRecipients[topic],
      from: { name: "Recovery Inventory Contact", email: env.EMAIL_FROM_ADDRESS?.trim() || "login@recoveryinventory.com" },
      subject,
      text: [`From: ${email}`, original, english, reply].filter(Boolean).join("\n\n"),
    });
    return contactResponse({ ok: true });
  } catch {
    console.error("Contact message delivery failed.");
    return contactResponse({ error: "delivery" }, 502);
  }
}
