import { translateForLanguage } from '@/lib/localization'
import { languages } from '@/lib/languages'

// Extra navigation labels, in the site's language order.
const labels = [
  'Journals|Diarios|دفترها|Journaux|Diários|اليوميات|Tagebücher|Օրագրեր|Diari|Ημερολόγια',
  'Next|Siguiente|بعدی|Suivant|Próximo|التالي|Weiter|Հաջորդ|Avanti|Επόμενο',
  'Back|Atrás|بازگشت|Retour|Voltar|رجوع|Zurück|Հետ|Indietro|Πίσω',
  'Save|Guardar|ذخیره|Enregistrer|Salvar|حفظ|Speichern|Պահել|Salva|Αποθήκευση',
  'Saved|Guardado|ذخیره شد|Enregistré|Salvo|تم الحفظ|Gespeichert|Պահված է|Salvato|Αποθηκεύτηκε',
  'Language|Idioma|زبان|Langue|Idioma|اللغة|Sprache|Լեզու|Lingua|Γλώσσα',
  'Theme|Tema|پوسته|Thème|Tema|السمة|Farbschema|Թեմա|Tema|Θέμα',
  'Chat with Serenity|Chat con Serenity|گفت‌وگو با سرنیتی|Discuter avec Serenity|Converse com Serenity|تحدث مع سيرينيتي|Chat mit Serenity|Զրուցել Serenity-ի հետ|Chat con Serenity|Συνομιλία με τη Serenity',
  'Daily reminder|Recordatorio diario|یادآوری روزانه|Rappel quotidien|Lembrete diário|تذكير يومي|Tägliche Erinnerung|Օրական հիշեցում|Promemoria giornaliero|Καθημερινή υπενθύμιση',
  'App lock|Bloqueo de aplicación|قفل برنامه|Verrouillage|Bloqueio do app|قفل التطبيق|App-Sperre|Հավելվածի կողպում|Blocco app|Κλείδωμα εφαρμογής',
  'Demo|Demo|نسخه نمایشی|Démo|Demo|تجربة|Demo|Փորձնական|Demo|Δοκιμή',
  'Full inventory|Inventario completo|ترازنامه کامل|Inventaire complet|Inventário completo|الجرد الكامل|Volles Inventar|Ամբողջական գույքագրում|Inventario completo|Πλήρης απογραφή',
  'New workbook|Nuevo cuaderno|دفتر جدید|Nouveau cahier|Novo caderno|دفتر جديد|Neues Arbeitsbuch|Նոր տետր|Nuovo quaderno|Νέο τετράδιο',
  'Add entry|Añadir entrada|افزودن نوشته|Ajouter une entrée|Adicionar registro|إضافة إدخال|Eintrag hinzufügen|Ավելացնել գրառում|Aggiungi voce|Νέα καταχώρηση',
  'Create account|Crear cuenta|ساخت حساب|Créer un compte|Criar conta|إنشاء حساب|Konto erstellen|Ստեղծել հաշիվ|Crea account|Δημιουργία λογαριασμού',
  'Review|Revisar|مرور|Relire|Revisar|مراجعة|Prüfen|Վերանայել|Rivedi|Έλεγχος',
  'Send|Enviar|ارسال|Envoyer|Enviar|إرسال|Senden|Ուղարկել|Invia|Αποστολή',
  'Progress|Progreso|پیشرفت|Progrès|Progresso|التقدم|Fortschritt|Առաջընթաց|Progressi|Πρόοδος',
  'History|Historial|تاریخچه|Historique|Histórico|السجل|Verlauf|Պատմություն|Cronologia|Ιστορικό',
  'Sign in|Iniciar sesión|ورود|Connexion|Entrar|تسجيل الدخول|Anmelden|Մուտք|Accedi|Σύνδεση',
  'Your journal|Tu diario|دفتر شما|Votre journal|Seu diário|دفترك|Dein Tagebuch|Ձեր օրագիրը|Il tuo diario|Το ημερολόγιό σας',
  'Continue|Continuar|ادامه|Continuer|Continuar|متابعة|Weiter|Շարունակել|Continua|Συνέχεια',
  'Previous|Anterior|قبلی|Précédent|Anterior|السابق|Zurück|Նախորդ|Precedente|Προηγούμενο',
  'Close|Cerrar|بستن|Fermer|Fechar|إغلاق|Schließen|Փակել|Chiudi|Κλείσιμο'
].map(x=>x.split('|'))
export function translator(lang) {
  return (text,fa) => {
    const translated=translateForLanguage(lang,text,fa)
    return translated!==text ? translated : labels.find(row=>row[0]===text)?.[languages.indexOf(lang)] || text
  }
}
