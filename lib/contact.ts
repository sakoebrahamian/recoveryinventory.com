import { languageRoutes, type Language } from "./languages";
import { translateForLanguage } from "./localization";

export const contactRoutes = languageRoutes("/contact");
export const contactRecipients = {
  info: "info@recoveryinventory.com",
  support: "support@recoveryinventory.com",
};
export const contactSubjectLimit = 160;
export const contactMessageLimit = 4000;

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
