import { LocaleBoundary } from "@/components/recovery/language-provider";
import { installTranslations } from "@/lib/localization";
import { spanishTranslations } from "@/lib/translations-es";

// Both server components and the hydrated navigation need Spanish immediately.
installTranslations("es", spanishTranslations);

export default function SpanishLayout({ children }: { children: React.ReactNode }) {
  return <LocaleBoundary language="es" dictionary={spanishTranslations}>{children}</LocaleBoundary>;
}
