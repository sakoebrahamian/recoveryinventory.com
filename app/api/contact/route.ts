import { env } from "cloudflare:workers";
import { getAccount } from "@/lib/auth";
import { contactLifetime, contactRecipients } from "@/lib/contact";
import { contactLanguageName, contactResponse, contactSubmission, isEnglish, readContactRequest, translateContact } from "@/lib/contact-server";
import { removeContactThread, saveContactThread } from "@/lib/contact-store";
import { encryptJson, randomToken, sha256 } from "@/lib/server-crypto";
import { SITE_URL } from "@/lib/site-metadata";

export async function GET(request: Request) {
  try {
    return contactResponse({ signedIn: Boolean(await getAccount(request)) });
  } catch {
    return contactResponse({ error: "account" }, 502);
  }
}

export async function POST(request: Request) {
  const submission = contactSubmission.safeParse(await readContactRequest(request));
  if (!submission.success) return contactResponse({ error: "invalid" }, 400);

  try {
    const ip = request.headers.get("cf-connecting-ip") ?? "local";
    const { success } = await env.CONTACT_RATE_LIMITER.limit({ key: `contact:${ip}` });
    if (!success) return contactResponse({ error: "limited" }, 429);

    const { topic, subject, message, language, replyMethod } = submission.data;
    const account = replyMethod === "member" ? await getAccount(request) : null;
    if (replyMethod === "member" && !account) return contactResponse({ error: "sign_in" }, 401);
    const email = submission.data.replyMethod === "email" ? submission.data.email : null;
    const translated = await translateContact({ subject, message, sourceHint: language, target: "en" }).catch(() => null);
    const originalLanguage = translated?.sourceLanguage ?? language;
    const createdAt = Date.now();
    const expiresAt = createdAt + contactLifetime;
    const token = await encryptJson({
      type: "contact-reply",
      topic,
      email,
      subject,
      language: originalLanguage,
      detected: Boolean(translated),
      expiresAt,
      replyMethod,
    });
    const id = await sha256(token);
    const visitorToken = replyMethod === "anonymous" ? randomToken() : null;
    const replyUrl = new URL("/contact/reply", env.APP_ORIGIN?.trim() || SITE_URL);
    replyUrl.hash = token;

    const original = `Original message${translated ? ` (${contactLanguageName(originalLanguage)})` : ""}\n\n${message}`;
    const english = translated
      ? (isEnglish(originalLanguage) ? "" : `English translation\nSubject: ${translated.subject}\n\n${translated.message}`)
      : "English translation is temporarily unavailable. Open the message to try again.";
    const reply = `Open the message and reply in English:\n${replyUrl}`;
    const from = email ?? (replyMethod === "member" ? "Member inbox" : "Anonymous visitor");

    await saveContactThread({
      id, memberId: account?.id ?? null, visitorToken, createdAt, expiresAt,
      thread: { topic, subject, message, translation: translated },
    });
    try {
      await env.EMAIL.send({
        to: contactRecipients[topic],
        from: { name: "Recovery Inventory Contact", email: env.EMAIL_FROM_ADDRESS?.trim() || "login@recoveryinventory.com" },
        subject,
        text: [`From: ${from}`, original, english, reply].filter(Boolean).join("\n\n"),
      });
    } catch (error) {
      await removeContactThread(id).catch(() => console.error("Unsent contact message cleanup failed."));
      throw error;
    }
    return contactResponse(visitorToken ? { ok: true, visitorToken } : { ok: true });
  } catch {
    console.error("Contact message delivery failed.");
    return contactResponse({ error: "delivery" }, 502);
  }
}
