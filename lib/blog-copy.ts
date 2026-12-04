import type { Language } from "./languages";

export const blogCopy = {
  en: { title: "Blog", intro: "Practical articles for 12-step reflection and journaling.", empty: "Articles in this language will appear here when available.", previous: "Newer articles", next: "Older articles" },
  es: { title: "Blog", intro: "Artículos prácticos sobre reflexión y escritura en los 12 pasos.", empty: "Los artículos en este idioma aparecerán aquí cuando estén disponibles.", previous: "Artículos más recientes", next: "Artículos anteriores" },
  fa: { title: "وبلاگ", intro: "مطالب کاربردی برای تأمل و یادداشت‌نویسی در برنامهٔ دوازده‌گامی.", empty: "مطالب این زبان پس از انتشار در اینجا نمایش داده می‌شوند.", previous: "مطالب جدیدتر", next: "مطالب قدیمی‌تر" },
  fr: { title: "Blog", intro: "Des articles pratiques sur la réflexion et l’écriture dans un programme en 12 étapes.", empty: "Les articles dans cette langue apparaîtront ici dès leur publication.", previous: "Articles plus récents", next: "Articles plus anciens" },
  "pt-BR": { title: "Blog", intro: "Artigos práticos sobre reflexão e escrita em programas de 12 passos.", empty: "Os artigos neste idioma aparecerão aqui quando estiverem disponíveis.", previous: "Artigos mais recentes", next: "Artigos mais antigos" },
  ar: { title: "المدونة", intro: "مقالات عملية للتأمل وتدوين اليوميات في برنامج الخطوات الاثنتي عشرة.", empty: "ستظهر المقالات بهذه اللغة هنا عند نشرها.", previous: "المقالات الأحدث", next: "المقالات الأقدم" },
  de: { title: "Blog", intro: "Praxisnahe Artikel über Reflexion und Schreiben im Zwölf-Schritte-Programm.", empty: "Beiträge in dieser Sprache erscheinen hier, sobald sie verfügbar sind.", previous: "Neuere Beiträge", next: "Ältere Beiträge" },
  hy: { title: "Բլոգ", intro: "Գործնական հոդվածներ 12 քայլերի ծրագրում մտորումների և օրագիր վարելու մասին։", empty: "Այս լեզվով հոդվածները կհայտնվեն այստեղ հրապարակումից հետո։", previous: "Ավելի նոր հոդվածներ", next: "Ավելի հին հոդվածներ" },
  it: { title: "Blog", intro: "Articoli pratici sulla riflessione e la scrittura nei programmi in 12 passi.", empty: "Gli articoli in questa lingua appariranno qui quando saranno disponibili.", previous: "Articoli più recenti", next: "Articoli precedenti" },
  el: { title: "Ιστολόγιο", intro: "Πρακτικά άρθρα για τον αναστοχασμό και την τήρηση ημερολογίου στο πρόγραμμα των 12 βημάτων.", empty: "Τα άρθρα σε αυτή τη γλώσσα θα εμφανίζονται εδώ όταν δημοσιεύονται.", previous: "Νεότερα άρθρα", next: "Παλαιότερα άρθρα" },
} satisfies Record<Language, { title: string; intro: string; empty: string; previous: string; next: string }>;
