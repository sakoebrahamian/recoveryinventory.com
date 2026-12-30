import { languageRoutes, type Language } from "./languages";

/** The public page for organizations that want group seats. The full copy is in organizations-content.ts. */
export const organizationsRoutes = languageRoutes("/organizations");

/** Short labels, kept apart so the header does not load the whole page's copy. "menu" keeps the desktop header on one row. */
export const organizationsLinkCopy: Record<Language, { nav: string; menu: string; teaser: string; link: string }> = {
  en: { nav: "For Organizations", menu: "For Organizations", teaser: "Run a treatment program, sober living home, or recovery group? Group seats start at $15 per person per year, with a free 60-day pilot.", link: "See group seats" },
  es: { nav: "Para organizaciones", menu: "Organizaciones", teaser: "¿Diriges un programa de tratamiento, una vivienda de vida sobria o un grupo de recuperación? Las plazas de grupo cuestan desde $15 por persona al año, con una prueba gratuita de 60 días.", link: "Ver plazas de grupo" },
  fa: { nav: "برای سازمان‌ها", menu: "برای سازمان‌ها", teaser: "یک مرکز درمان، خانه زندگی پاک یا گروه بهبودی را اداره می‌کنید؟ جایگاه‌های گروهی از سالی ۱۵ دلار برای هر نفر شروع می‌شود، با ۶۰ روز آزمایش رایگان.", link: "مشاهده جایگاه‌های گروهی" },
  fr: { nav: "Pour les organisations", menu: "Organisations", teaser: "Vous dirigez un programme de traitement, une maison de vie sobre ou un groupe de rétablissement ? Les places de groupe commencent à $15 par personne et par an, avec un essai gratuit de 60 jours.", link: "Voir les places de groupe" },
  "pt-BR": { nav: "Para organizações", menu: "Organizações", teaser: "Você dirige um programa de tratamento, uma casa de vida sóbria ou um grupo de recuperação? As vagas em grupo custam a partir de $15 por pessoa por ano, com um piloto gratuito de 60 dias.", link: "Ver vagas em grupo" },
  ar: { nav: "للمؤسسات", menu: "للمؤسسات", teaser: "هل تدير برنامج علاج أو منزلًا للحياة الرصينة أو مجموعة تعافٍ؟ تبدأ المقاعد الجماعية من $15 للشخص في السنة، مع تجربة مجانية لمدة 60 يومًا.", link: "عرض المقاعد الجماعية" },
  de: { nav: "Für Organisationen", menu: "Für Organisationen", teaser: "Leiten Sie ein Behandlungsprogramm, eine nüchterne Wohngemeinschaft oder eine Genesungsgruppe? Gruppenplätze gibt es ab $15 pro Person und Jahr, mit einer kostenlosen 60-tägigen Testphase.", link: "Gruppenplätze ansehen" },
  hy: { nav: "Կազմակերպությունների համար", menu: "Կազմակերպություններ", teaser: "Ղեկավարո՞ւմ եք բուժման ծրագիր, սթափ կյանքի տուն կամ վերականգնման խումբ։ Խմբային տեղերն սկսվում են տարեկան $15-ից մեկ անձի համար՝ 60-օրյա անվճար փորձաշրջանով։", link: "Տեսնել խմբային տեղերը" },
  it: { nav: "Per le organizzazioni", menu: "Organizzazioni", teaser: "Gestisci un programma di trattamento, una casa per la vita sobria o un gruppo di recupero? I posti di gruppo partono da $15 a persona all’anno, con una prova gratuita di 60 giorni.", link: "Vedi i posti di gruppo" },
  el: { nav: "Για οργανισμούς", menu: "Οργανισμοί", teaser: "Διευθύνετε πρόγραμμα θεραπείας, σπίτι νηφάλιας διαβίωσης ή ομάδα ανάρρωσης; Οι ομαδικές θέσεις ξεκινούν από $15 ανά άτομο τον χρόνο, με δωρεάν δοκιμή 60 ημερών.", link: "Δείτε τις ομαδικές θέσεις" },
};
