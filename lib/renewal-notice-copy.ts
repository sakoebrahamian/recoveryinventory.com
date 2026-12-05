import { dateTimeFormat, languageLocale, type Language } from "./languages";

export const subscriptionManagementPath = "/app/subscription";
export const annualRenewalReminderDays = 30;

export type AnnualRenewalNotice = { renewalAt: number; usdCents: number; confirmed: boolean };

const copy = {
  en: {
    title: "Annual subscription renewal reminder",
    heading: "Annual renewal reminders",
    timing: "Yearly subscriptions get a reminder about {days} days before renewal.",
    delivery: "Look for the reminder in your private member inbox. We also send a copy to your verified email address if you added one.",
    scheduled: "Your subscription is scheduled to renew for one year on {date} unless you cancel.",
    conditional: "If automatic renewal is on, your subscription will renew for one year on {date} unless you cancel.",
    price: "The annual price is {price} before any discounts or taxes.",
    manage: "Manage or cancel your subscription",
  },
  es: {
    title: "Recordatorio de renovación anual de tu suscripción",
    heading: "Recordatorios de renovación anual",
    timing: "Recibirás un recordatorio unos {days} días antes de que se renueve tu suscripción anual.",
    delivery: "Busca el recordatorio en tu bandeja de entrada privada. También enviaremos una copia a tu correo electrónico verificado si agregaste uno.",
    scheduled: "Tu suscripción se renovará por un año el {date}, a menos que la canceles.",
    conditional: "Si la renovación automática está activada, tu suscripción se renovará por un año el {date}, a menos que la canceles.",
    price: "El precio anual es de {price} antes de descuentos o impuestos.",
    manage: "Administra o cancela tu suscripción",
  },
  fa: {
    title: "یادآوری تمدید اشتراک سالانه",
    heading: "یادآوری تمدید سالانه",
    timing: "حدود {days} روز پیش از تمدید اشتراک سالانه، یادآوری دریافت می‌کنید.",
    delivery: "یادآوری را در صندوق پیام خصوصی اعضا ببینید. اگر ایمیل تأییدشده‌ای به حساب اضافه کرده‌اید، نسخه‌ای نیز به همان نشانی می‌فرستیم.",
    scheduled: "اشتراک شما در {date} برای یک سال تمدید می‌شود، مگر اینکه آن را لغو کنید.",
    conditional: "اگر تمدید خودکار فعال باشد، اشتراک شما در {date} برای یک سال تمدید می‌شود، مگر اینکه آن را لغو کنید.",
    price: "هزینه سالانه پیش از اعمال تخفیف یا مالیات {price} است.",
    manage: "مدیریت یا لغو اشتراک",
  },
  fr: {
    title: "Rappel de renouvellement de votre abonnement annuel",
    heading: "Rappels de renouvellement annuel",
    timing: "Vous recevez un rappel environ {days} jours avant le renouvellement de votre abonnement annuel.",
    delivery: "Vous trouverez le rappel dans votre messagerie privée. Nous envoyons également une copie à votre adresse e-mail vérifiée si vous en avez ajouté une.",
    scheduled: "Votre abonnement sera renouvelé pour un an le {date}, sauf si vous le résiliez.",
    conditional: "Si le renouvellement automatique est activé, votre abonnement sera renouvelé pour un an le {date}, sauf si vous le résiliez.",
    price: "Le tarif annuel est de {price} avant toute remise ou taxe.",
    manage: "Gérer ou résilier votre abonnement",
  },
  "pt-BR": {
    title: "Lembrete de renovação da assinatura anual",
    heading: "Lembretes de renovação anual",
    timing: "Você recebe um lembrete cerca de {days} dias antes da renovação da assinatura anual.",
    delivery: "Veja o lembrete na sua caixa de entrada privada. Também enviamos uma cópia para o e-mail verificado da sua conta, se você tiver adicionado um.",
    scheduled: "Sua assinatura será renovada por um ano em {date}, a menos que você a cancele.",
    conditional: "Se a renovação automática estiver ativada, sua assinatura será renovada por um ano em {date}, a menos que você a cancele.",
    price: "O valor anual é de {price} antes de descontos ou impostos.",
    manage: "Gerenciar ou cancelar sua assinatura",
  },
  ar: {
    title: "تذكير بتجديد الاشتراك السنوي",
    heading: "تذكيرات التجديد السنوي",
    timing: "يصلك تذكير قبل تجديد اشتراكك السنوي بحوالي {days} يومًا.",
    delivery: "ستجد التذكير في صندوق الوارد الخاص بك. ونرسل نسخة أيضًا إلى بريدك الإلكتروني الموثّق إذا أضفته إلى حسابك.",
    scheduled: "من المقرر تجديد اشتراكك لمدة سنة في {date} ما لم تلغه.",
    conditional: "إذا كان التجديد التلقائي مفعّلًا، فسيُجدّد اشتراكك لمدة سنة في {date} ما لم تلغه.",
    price: "السعر السنوي هو {price} قبل أي خصومات أو ضرائب.",
    manage: "إدارة اشتراكك أو إلغاؤه",
  },
  de: {
    title: "Erinnerung an die Verlängerung deines Jahresabos",
    heading: "Erinnerungen zur Verlängerung des Jahresabos",
    timing: "Du erhältst etwa {days} Tage vor der Verlängerung deines Jahresabos eine Erinnerung.",
    delivery: "Die Erinnerung findest du in deinem privaten Postfach. Wenn du eine bestätigte E-Mail-Adresse hinterlegt hast, schicken wir dir auch eine Kopie dorthin.",
    scheduled: "Dein Abo verlängert sich am {date} um ein Jahr, sofern du es nicht kündigst.",
    conditional: "Wenn die automatische Verlängerung aktiviert ist, verlängert sich dein Abo am {date} um ein Jahr, sofern du es nicht kündigst.",
    price: "Der Jahrespreis beträgt {price} vor Abzug von Rabatten und ohne Steuern.",
    manage: "Abo verwalten oder kündigen",
  },
  hy: {
    title: "Տարեկան բաժանորդագրության երկարաձգման հիշեցում",
    heading: "Տարեկան երկարաձգման հիշեցումներ",
    timing: "Տարեկան բաժանորդագրության երկարաձգումից մոտ {days} օր առաջ հիշեցում կստանաք։",
    delivery: "Հիշեցումը կգտնեք ձեր անձնական հաղորդագրությունների բաժնում։ Եթե հաստատված էլփոստի հասցե եք ավելացրել, պատճենը կուղարկենք նաև այդ հասցեին։",
    scheduled: "Ձեր բաժանորդագրությունը {date}-ին կերկարաձգվի ևս մեկ տարով, եթե այն չեղարկած չլինեք։",
    conditional: "Եթե ավտոմատ երկարաձգումը միացված է, ձեր բաժանորդագրությունը {date}-ին կերկարաձգվի ևս մեկ տարով, եթե այն չեղարկած չլինեք։",
    price: "Տարեկան գինը {price} է՝ առանց զեղչերը կամ հարկերը հաշվի առնելու։",
    manage: "Կառավարել կամ չեղարկել բաժանորդագրությունը",
  },
  it: {
    title: "Promemoria per il rinnovo dell’abbonamento annuale",
    heading: "Promemoria di rinnovo annuale",
    timing: "Riceverai un promemoria circa {days} giorni prima del rinnovo dell’abbonamento annuale.",
    delivery: "Trovi il promemoria nella tua casella privata. Se hai aggiunto un indirizzo email verificato, ti inviamo anche una copia a quell’indirizzo.",
    scheduled: "Il tuo abbonamento si rinnoverà per un anno il {date}, salvo disdetta.",
    conditional: "Se il rinnovo automatico è attivo, il tuo abbonamento si rinnoverà per un anno il {date}, salvo disdetta.",
    price: "Il prezzo annuale è di {price} prima di eventuali sconti o imposte.",
    manage: "Gestisci o disdici il tuo abbonamento",
  },
  el: {
    title: "Υπενθύμιση ανανέωσης ετήσιας συνδρομής",
    heading: "Υπενθυμίσεις ετήσιας ανανέωσης",
    timing: "Θα λάβεις υπενθύμιση περίπου {days} ημέρες πριν ανανεωθεί η ετήσια συνδρομή σου.",
    delivery: "Θα βρεις την υπενθύμιση στα ιδιωτικά εισερχόμενά σου. Αν έχεις προσθέσει διεύθυνση email που έχει επαληθευτεί, θα σου στείλουμε εκεί και ένα αντίγραφο.",
    scheduled: "Η συνδρομή σου θα ανανεωθεί για έναν χρόνο στις {date}, εκτός αν την ακυρώσεις.",
    conditional: "Αν είναι ενεργή η αυτόματη ανανέωση, η συνδρομή σου θα ανανεωθεί για έναν χρόνο στις {date}, εκτός αν την ακυρώσεις.",
    price: "Η ετήσια τιμή είναι {price} πριν από τυχόν εκπτώσεις ή φόρους.",
    manage: "Διαχειρίσου ή ακύρωσε τη συνδρομή σου",
  },
} satisfies Record<Language, {
  title: string;
  heading: string;
  timing: string;
  delivery: string;
  scheduled: string;
  conditional: string;
  price: string;
  manage: string;
}>;

export function annualRenewalPolicy(language: Language) {
  const { heading, timing, delivery } = copy[language];
  const days = new Intl.NumberFormat(languageLocale(language)).format(annualRenewalReminderDays);
  return { heading, timing: timing.replace("{days}", days), delivery };
}

export function annualRenewalText(language: Language, notice: AnnualRenewalNotice) {
  const strings = copy[language];
  const locale = languageLocale(language, true);
  const date = dateTimeFormat(locale, { dateStyle: "long", timeZone: "America/Los_Angeles" }).format(notice.renewalAt * 1000);
  const price = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", currencyDisplay: "code" }).format(notice.usdCents / 100);
  return {
    title: strings.title,
    detail: (notice.confirmed ? strings.scheduled : strings.conditional).replace("{date}", date),
    price: strings.price.replace("{price}", price),
    manage: strings.manage,
  };
}
