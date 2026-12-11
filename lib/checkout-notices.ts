import type { Language } from "./languages";

type CheckoutNotice = { busy: string; different: string; submitted: string };

export const checkoutNotices: Record<Language, CheckoutNotice> = {
  en: {
    busy: "Checkout is already starting. Check your membership before trying again.",
    different: "A checkout is already open. Use the same plan and promotion code to resume, or wait up to 32 minutes to change your selection.",
    submitted: "Checkout was submitted. Check your membership status before trying again.",
  },
  es: {
    busy: "El pago ya se está iniciando. Revisa tu suscripción antes de volver a intentarlo.",
    different: "Ya hay un pago abierto. Usa el mismo plan y código promocional para continuar o espera hasta 32 minutos para cambiar tu selección.",
    submitted: "Ya se ha enviado la solicitud de pago. Comprueba el estado de tu suscripción antes de volver a intentarlo.",
  },
  fa: {
    busy: "صفحهٔ پرداخت در حال باز شدن است. پیش از تلاش دوباره، وضعیت اشتراکتان را بررسی کنید.",
    different: "یک صفحهٔ پرداخت باز است. برای ادامه، همان طرح و کد تخفیف را انتخاب کنید یا برای تغییر انتخابتان تا ۳۲ دقیقه صبر کنید.",
    submitted: "درخواست پرداخت ارسال شده است. پیش از تلاش دوباره، وضعیت اشتراکتان را بررسی کنید.",
  },
  ar: {
    busy: "يجري فتح صفحة الدفع. تحقّق من اشتراكك قبل المحاولة مجددًا.",
    different: "هناك عملية دفع مفتوحة. استخدم الخطة والرمز الترويجي نفسيهما للمتابعة، أو انتظر ما يصل إلى ٣٢ دقيقة لتغيير اختيارك.",
    submitted: "أُرسل طلب الدفع. تحقّق من حالة اشتراكك قبل المحاولة مجددًا.",
  },
  fr: {
    busy: "Le paiement est déjà en cours de préparation. Vérifiez votre abonnement avant de réessayer.",
    different: "Une page de paiement est déjà ouverte. Reprenez avec la même formule et le même code promo ou attendez jusqu’à 32 minutes pour modifier votre choix.",
    submitted: "La demande de paiement a été envoyée. Vérifiez l’état de votre abonnement avant de réessayer.",
  },
  "pt-BR": {
    busy: "O pagamento já está sendo iniciado. Verifique sua assinatura antes de tentar novamente.",
    different: "Já há um pagamento em aberto. Use o mesmo plano e código promocional para continuar ou aguarde até 32 minutos para mudar sua escolha.",
    submitted: "A solicitação de pagamento foi enviada. Verifique o status da sua assinatura antes de tentar novamente.",
  },
  de: {
    busy: "Der Bezahlvorgang wird bereits gestartet. Prüfe dein Abo, bevor du es erneut versuchst.",
    different: "Ein Bezahlvorgang ist bereits offen. Verwende denselben Tarif und Aktionscode oder warte bis zu 32 Minuten, um deine Auswahl zu ändern.",
    submitted: "Die Zahlungsanfrage wurde gesendet. Prüfe den Status deines Abos, bevor du es erneut versuchst.",
  },
  hy: {
    busy: "Վճարման էջն արդեն բացվում է։ Նորից փորձելուց առաջ ստուգեք ձեր բաժանորդագրությունը։",
    different: "Վճարման էջն արդեն բաց է։ Շարունակելու համար ընտրեք նույն պլանն ու զեղչի կոդը կամ սպասեք մինչև 32 րոպե՝ ընտրությունը փոխելու համար։",
    submitted: "Վճարման հարցումն ուղարկվել է։ Նորից փորձելուց առաջ ստուգեք ձեր բաժանորդագրության կարգավիճակը։",
  },
  it: {
    busy: "Il pagamento si sta già avviando. Controlla il tuo abbonamento prima di riprovare.",
    different: "È già aperta una pagina di pagamento. Usa lo stesso piano e codice promozionale per continuare oppure attendi fino a 32 minuti per cambiare la scelta.",
    submitted: "La richiesta di pagamento è stata inviata. Controlla lo stato del tuo abbonamento prima di riprovare.",
  },
  el: {
    busy: "Η διαδικασία πληρωμής ξεκινά ήδη. Έλεγξε τη συνδρομή σου πριν προσπαθήσεις ξανά.",
    different: "Υπάρχει ήδη ανοιχτή πληρωμή. Χρησιμοποίησε το ίδιο πρόγραμμα και τον ίδιο κωδικό προσφοράς ή περίμενε έως 32 λεπτά για να αλλάξεις την επιλογή σου.",
    submitted: "Το αίτημα πληρωμής στάλθηκε. Έλεγξε την κατάσταση της συνδρομής σου πριν προσπαθήσεις ξανά.",
  },
};
