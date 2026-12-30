import { languageRoutes, type Language } from "./languages";

/** The visitor site map. Only pages anyone can open without an account belong here. */
export const siteMapRoutes = languageRoutes("/site-map");

type SiteMapCopy = {
  title: string;
  description: string;
  main: string;
  about: string;
  account: string;
  legal: string;
};

export const siteMapCopy: Record<Language, SiteMapCopy> = {
  en: {
    title: "Site map",
    description: "Every public page on Recovery Inventory, in one place.",
    main: "Main pages",
    about: "About and contact",
    account: "Account",
    legal: "Privacy and terms",
  },
  es: {
    title: "Mapa del sitio",
    description: "Todas las páginas públicas de Recovery Inventory, en un solo lugar.",
    main: "Páginas principales",
    about: "Acerca de y contacto",
    account: "Cuenta",
    legal: "Privacidad y términos",
  },
  fa: {
    title: "نقشه سایت",
    description: "همه صفحه‌های عمومی Recovery Inventory در یک‌جا.",
    main: "صفحه‌های اصلی",
    about: "درباره ما و تماس",
    account: "حساب",
    legal: "حریم خصوصی و شرایط استفاده",
  },
  fr: {
    title: "Plan du site",
    description: "Toutes les pages publiques de Recovery Inventory, au même endroit.",
    main: "Pages principales",
    about: "À propos et contact",
    account: "Compte",
    legal: "Confidentialité et conditions",
  },
  "pt-BR": {
    title: "Mapa do site",
    description: "Todas as páginas públicas do Recovery Inventory em um só lugar.",
    main: "Páginas principais",
    about: "Sobre e contato",
    account: "Conta",
    legal: "Privacidade e termos",
  },
  ar: {
    title: "خريطة الموقع",
    description: "جميع الصفحات العامة في Recovery Inventory في مكان واحد.",
    main: "الصفحات الرئيسية",
    about: "من نحن واتصل بنا",
    account: "الحساب",
    legal: "الخصوصية والشروط",
  },
  de: {
    title: "Seitenübersicht",
    description: "Alle öffentlichen Seiten von Recovery Inventory an einem Ort.",
    main: "Hauptseiten",
    about: "Über uns und Kontakt",
    account: "Konto",
    legal: "Datenschutz und Bedingungen",
  },
  hy: {
    title: "Կայքի քարտեզ",
    description: "Recovery Inventory-ի բոլոր հանրային էջերը մեկ տեղում։",
    main: "Հիմնական էջեր",
    about: "Մեր մասին և կապ",
    account: "Հաշիվ",
    legal: "Գաղտնիություն և պայմաններ",
  },
  it: {
    title: "Mappa del sito",
    description: "Tutte le pagine pubbliche di Recovery Inventory in un unico posto.",
    main: "Pagine principali",
    about: "Chi siamo e contatti",
    account: "Account",
    legal: "Privacy e termini",
  },
  el: {
    title: "Χάρτης ιστότοπου",
    description: "Όλες οι δημόσιες σελίδες του Recovery Inventory σε ένα σημείο.",
    main: "Κύριες σελίδες",
    about: "Σχετικά και επικοινωνία",
    account: "Λογαριασμός",
    legal: "Απόρρητο και όροι",
  },
};
