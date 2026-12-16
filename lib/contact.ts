import { languageRoutes, type Language } from "./languages";
import { translateForLanguage } from "./localization";

export const contactRoutes = languageRoutes("/contact");
export const contactRecipients = {
  info: "info@recoveryinventory.com",
  support: "support@recoveryinventory.com",
};
export const contactSubjectLimit = 160;
export const contactMessageLimit = 4000;
export const contactLifetime = 30 * 24 * 60 * 60 * 1000;
export const contactReplyMethods = ["email", "anonymous", "member"] as const;

export type ContactTopic = keyof typeof contactRecipients;
export type ContactReplyMethod = (typeof contactReplyMethods)[number];
export type ContactTranslation = { sourceLanguage: string; subject: string; message: string };
export type ContactMessageView = {
  topic: ContactTopic;
  subject: string;
  message: string;
  replies: string[];
};
export type ContactInboxItem = { id: string; subject: string; createdAt: number; replied: boolean; unread: boolean };

export function contactCopy(language: Language) {
  const t = (english: string, farsi: string) => translateForLanguage(language, english, farsi);
  return {
    title: t("Contact Us", "تماس با ما"),
    description: t("Send a general question or get help with Recovery Inventory.", "پرسش عمومی خود را بفرستید یا برای استفاده از Recovery Inventory کمک بگیرید."),
  };
}

export function isContactReplyToken(value: string) {
  return /^[A-Za-z0-9_-]{39,4096}$/.test(value);
}

export function isContactVisitorToken(value: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}
