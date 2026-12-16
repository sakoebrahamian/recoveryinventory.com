import type { Language } from "./languages";

export const memberInboxPath = "/app/inbox";

/** Email telling a member that a reply is waiting. It never contains the reply itself. */
const copy: Record<Language, { subject: string; body: string }> = {
  en: {
    subject: "New reply in your Recovery Inventory inbox",
    body: "There is a new reply to your message in your private member inbox. For your privacy, this email does not include the reply. Sign in to read it:",
  },
  es: {
    subject: "Nueva respuesta en tu bandeja de Recovery Inventory",
    body: "Hay una nueva respuesta a tu mensaje en tu bandeja de entrada privada. Por tu privacidad, este correo no incluye la respuesta. Inicia sesión para leerla:",
  },
  fa: {
    subject: "پاسخ تازه در صندوق پیام Recovery Inventory",
    body: "به پیام شما در صندوق پیام خصوصی اعضا پاسخ تازه‌ای داده شده است. برای حفظ حریم خصوصی شما، متن پاسخ در این ایمیل نیامده است. برای خواندن آن وارد حساب خود شوید:",
  },
  fr: {
    subject: "Nouvelle réponse dans votre messagerie Recovery Inventory",
    body: "Une nouvelle réponse à votre message vous attend dans votre messagerie privée. Pour protéger votre vie privée, cet e-mail ne contient pas la réponse. Connectez-vous pour la lire :",
  },
  "pt-BR": {
    subject: "Nova resposta na sua caixa de entrada do Recovery Inventory",
    body: "Há uma nova resposta à sua mensagem na sua caixa de entrada privada. Para proteger sua privacidade, este e-mail não inclui a resposta. Entre na sua conta para lê-la:",
  },
  ar: {
    subject: "ردّ جديد في صندوق الوارد في Recovery Inventory",
    body: "وصل ردّ جديد على رسالتك في صندوق الوارد الخاص بك. حفاظًا على خصوصيتك، لا يتضمن هذا البريد نص الرد. سجّل الدخول لقراءته:",
  },
  de: {
    subject: "Neue Antwort in deinem Recovery-Inventory-Postfach",
    body: "In deinem privaten Mitgliederpostfach wartet eine neue Antwort auf deine Nachricht. Zum Schutz deiner Privatsphäre enthält diese E-Mail die Antwort nicht. Melde dich an, um sie zu lesen:",
  },
  hy: {
    subject: "Նոր պատասխան Recovery Inventory-ի ձեր փոստարկղում",
    body: "Ձեր հաղորդագրությանը նոր պատասխան կա ձեր անձնական փոստարկղում։ Ձեր գաղտնիությունը պաշտպանելու համար այս նամակը պատասխանը չի պարունակում։ Մուտք գործեք՝ այն կարդալու համար՝",
  },
  it: {
    subject: "Nuova risposta nella tua casella di Recovery Inventory",
    body: "C'è una nuova risposta al tuo messaggio nella tua casella privata. Per tutelare la tua privacy, questa email non contiene la risposta. Accedi per leggerla:",
  },
  el: {
    subject: "Νέα απάντηση στα εισερχόμενά σας στο Recovery Inventory",
    body: "Υπάρχει νέα απάντηση στο μήνυμά σας στα ιδιωτικά εισερχόμενά σας. Για την προστασία του απορρήτου σας, αυτό το email δεν περιλαμβάνει την απάντηση. Συνδεθείτε για να τη διαβάσετε:",
  },
};

export function replyNoticeText(language: Language, link: string) {
  const { subject, body } = copy[language] ?? copy.en;
  return { subject, text: `Recovery Inventory\n\n${body}\n${link}` };
}
