"use client";

import { trialRule } from "@/lib/trial-copy";

import { SiteFooter } from "@/components/recovery/site-footer";
import { SiteHeader } from "@/components/recovery/site-header";
import { useLanguage } from "@/components/recovery/language-provider";
import { signupTermsUpdatedOn } from "@/lib/signup-terms";
import { dateTimeFormat, languageLocale } from "@/lib/languages";

export default function TermsPage() {
  const { language, t } = useLanguage();
  const locale = languageLocale(language, true);
  const country = new Intl.DisplayNames(locale, { type: "region" }).of("US") ?? "United States";
  const updated = dateTimeFormat(locale, {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(signupTermsUpdatedOn));
  return (
    <main className="inner-page">
      <SiteHeader />
      <article className="legal-shell">
        <h1>{t("Terms of use", "شرایط استفاده")}</h1>
        <p>{t("Last updated {date}", "آخرین به‌روزرسانی: {date}").replace("{date}", updated)}</p>
        <div className="legal-card dashboard-card">
          <section><h2>{t("Age requirement", "شرط سنی")}</h2><p>{t("You must be 18 or older to create a Recovery Inventory account.", "برای ایجاد حساب در Recovery Inventory باید حداقل ۱۸ سال داشته باشید.")}</p></section>
          <section><h2>{t("Free accounts", "حساب‌های رایگان")}</h2><p>{t("Creating an account is free and requires no card. During the first 30 days after account creation, you may save up to 30 daily Step 10 entries and review their analytics. You retain access to read and export saved Step 10 after the 30-day free period. A paid subscription is optional and adds ongoing saving, Step 4 workbooks, and the AI guide. Upgrading keeps the same account and entries. Free accounts do not automatically become paid subscriptions.", "ایجاد حساب رایگان است و به کارت نیاز ندارد. در ۳۰ روز اول پس از ایجاد حساب، می‌توانید تا ۳۰ ترازنامه روزانه گام ۱۰ ذخیره و تحلیل آن‌ها را مرور کنید. پس از دوره رایگان ۳۰ روزه، دسترسی خواندن و خروجی گرفتن گام ۱۰ ذخیره‌شده را نگه می‌دارید. اشتراک پولی اختیاری است و ذخیره مداوم، دفترهای گام ۴ و راهنمای هوش مصنوعی را اضافه می‌کند. هنگام ارتقا، همان حساب و نوشته‌ها حفظ می‌شوند. حساب‌های رایگان خودکار به اشتراک پولی تبدیل نمی‌شوند.")}</p><p>{trialRule(t)}</p></section>
          <section><h2>{t("Purpose of the service", "هدف سرویس")}</h2><p>{t("Recovery Inventory is a private self-reflection and journaling tool. It is not treatment, medical or mental-health advice, crisis support, or a substitute for professional care.", "Recovery Inventory ابزاری خصوصی برای خوداندیشی و یادداشت‌نویسی است. این ابزار درمان، توصیه پزشکی یا سلامت روان، پشتیبانی بحران یا جایگزین مراقبت حرفه‌ای نیست.")}</p></section>
          <section><h2>{t("Independent service", "سرویس مستقل")}</h2><p>{t("Recovery Inventory is independent and has no affiliation with or endorsement from any twelve-step fellowship or service organization. Our prompts, six workbook sections, selected 24 principles, explanations, and mappings are an original reflection framework. They support personal reflection alongside meetings, sponsorship, and your fellowship’s literature and guidance.", "Recovery Inventory مستقل است و به هیچ انجمن دوازده‌گامی یا نهاد خدماتی آن وابسته نیست و تأیید آن‌ها را ندارد. پرسش‌ها، شش بخش دفتر کار، ۲۴ اصل منتخب، توضیحات و پیوندهای میان آن‌ها، چارچوب اصلی تأمل این سرویس هستند. این ابزارها در کنار جلسات، راهنمایی حامی و منابع و راهنمایی انجمن شما از تأمل شخصی حمایت می‌کنند.")}</p></section>
          <section><h2>{t("Website subscription and renewal", "اشتراک وب‌سایت و تمدید")}</h2><p>{t("Choose $4.99 USD per month, billed monthly, or $25 USD per year, billed annually. Both subscriptions include the same features and automatically renew at the selected billing interval until canceled. The yearly subscription saves $34.88 (about 58%) compared with 12 monthly payments totaling $59.88, before any discounts or applicable tax. You may cancel at any time in the billing portal; cancellation normally takes effect at the end of the current paid period. Except where required by law, completed payments are non-refundable.", "اشتراک ماهانه ۴٫۹۹ دلار آمریکا با پرداخت ماهانه یا اشتراک سالانه ۲۵ دلار آمریکا با پرداخت سالانه را انتخاب کنید. هر دو اشتراک امکانات یکسانی دارند و تا زمان لغو، بر اساس دوره پرداخت انتخاب‌شده به‌طور خودکار تمدید می‌شوند. اشتراک سالانه در مقایسه با ۱۲ پرداخت ماهانه به مجموع ۵۹٫۸۸ دلار، پیش از تخفیف یا مالیات احتمالی، ۳۴٫۸۸ دلار (حدود ۵۸٪) صرفه‌جویی دارد. می‌توانید هر زمان در پنل پرداخت لغو کنید؛ لغو معمولاً در پایان دوره پرداخت‌شده جاری اعمال می‌شود. به‌جز موارد الزامی قانونی، پرداخت‌های تکمیل‌شده قابل بازپرداخت نیستند.")}</p></section>
          <section><h2>{t("After your paid period ends", "پس از پایان دوره پرداخت‌شده")}</h2><p>{t("You can still read and export saved Step 10 entries. Paid features, including Step 4, the additional journals, and Serenity, become unavailable. Export any paid-journal material you want to keep before access ends.", "همچنان می‌توانید نوشته‌های ذخیره‌شده گام ۱۰ را بخوانید و از آن‌ها خروجی بگیرید. امکانات پولی از جمله گام ۴، دفترهای دیگر و Serenity از دسترس خارج می‌شوند. پیش از پایان دسترسی، از نوشته‌های دفترهای پولی که می‌خواهید نگه دارید خروجی بگیرید.")}</p></section>
          <section>
            <h2>{t("Account closure and suspension", "بستن یا تعلیق حساب")}</h2>
            <p>{t("Members can request account closure and deletion from a signed-in account. Save any exports you want to keep and review your subscription before closure. You can contact support if you cannot sign in or need help with the request.", "اعضا می‌توانند پس از ورود به حساب، درخواست بستن و حذف آن را ثبت کنند. پیش از بستن حساب، خروجی‌هایی را که می‌خواهید نگه دارید ذخیره کنید و وضعیت اشتراک را بررسی کنید. در صورت مشکل در ورود یا نیاز به کمک، با پشتیبانی تماس بگیرید.")}{" "}<a href={`/account-deletion?lang=${language}`}>{t("Request account deletion", "درخواست حذف حساب")}</a></p>
            <p>{t("We may suspend access when reasonably necessary for security, abuse, or legal reasons. Contact support to ask for a review or help obtaining your data. We will explain how the decision affects paid access where we can.", "اگر برای امنیت، جلوگیری از سوءاستفاده یا رعایت قانون لازم باشد، ممکن است دسترسی را تعلیق کنیم. برای درخواست بررسی یا دریافت کمک برای دسترسی به داده‌هایتان، با پشتیبانی تماس بگیرید. در صورت امکان، توضیح می‌دهیم تصمیم چه اثری بر دسترسی پولی دارد.")}</p>
          </section>
          <section><h2>{t("Account responsibility", "مسئولیت حساب")}</h2><p>{t("Anonymous members may use a private username and password without providing a real name or email, but they must also copy or download the recovery code provided during signup and keep it private. Verified email members may add username-and-password access later. Adding a login method keeps the same inventories, analytics, website subscription, and billing connection. Do not share passwords, recovery codes, or email sign-in codes with a sponsor or anyone else; use the separate inventory-sharing controls.", "اعضای ناشناس می‌توانند بدون ارائه نام واقعی یا ایمیل از نام کاربری و رمز عبور خصوصی استفاده کنند، اما باید کد بازیابی ارائه‌شده هنگام ثبت‌نام را نیز کپی یا دانلود کرده و خصوصی نگه دارند. اعضای ایمیلی می‌توانند بعداً ورود با نام کاربری و رمز عبور را اضافه کنند. افزودن روش ورود، همان ترازنامه‌ها، تحلیل‌ها، اشتراک وب‌سایت و اتصال پرداخت را حفظ می‌کند. رمز عبور، کد بازیابی یا کد ورود ایمیلی را با حامی یا هیچ شخص دیگری به اشتراک نگذارید؛ از کنترل‌های جداگانه اشتراک‌گذاری ترازنامه استفاده کنید.")}</p></section>
          <section>
            <h2>{t("Account recovery", "بازیابی حساب")}</h2>
            <p>{t("If you lose access to your account, use your saved recovery code or another sign-in method you set up. Support cannot restore access from an alias alone.", "اگر دسترسی به حساب‌تان را از دست دادید، از کد بازیابی ذخیره‌شده یا روش ورود دیگری که قبلاً تنظیم کرده‌اید استفاده کنید. پشتیبانی نمی‌تواند فقط با نام مستعار دسترسی را بازگرداند.")}</p>
          </section>
          <section>
            <h2>{t("Serenity AI reflection guide", "Serenity، راهنمای تأمل با هوش مصنوعی")}</h2>
            <p>{t("Serenity is an optional AI guide for personal reflection. Its responses can be inaccurate or incomplete. It cannot provide sponsorship, professional care, or emergency support. For decisions about treatment, safety, or other important matters, seek guidance from a qualified professional or other appropriate support.", "Serenity راهنمای اختیاری مبتنی بر هوش مصنوعی برای تأمل شخصی است. پاسخ‌های آن ممکن است نادرست یا ناقص باشند. این راهنما نمی‌تواند نقش حامی را ایفا کند یا مراقبت حرفه‌ای یا پشتیبانی اضطراری ارائه دهد. برای تصمیم‌گیری درباره درمان، ایمنی یا مسائل مهم دیگر، از متخصص واجد صلاحیت یا منبع حمایتی مناسب راهنمایی بگیرید.")}</p>
            <p>{t("If you are in immediate danger or having a medical emergency, call local emergency services now.", "اگر در خطر فوری هستید یا وضعیت اضطراری پزشکی دارید، فوراً با خدمات اضطراری محل خود تماس بگیرید.")}</p>
          </section>
          <section><h2>{t("Acceptable use", "استفاده قابل قبول")}</h2><p>{t("Do not use the service to harm others, break the law, interfere with security, or attempt unauthorized access. We may restrict service when reasonably necessary to protect users or the platform.", "از سرویس برای آسیب به دیگران، نقض قانون، اختلال در امنیت یا تلاش برای دسترسی غیرمجاز استفاده نکنید. در صورت لزوم برای حفاظت از کاربران یا پلتفرم، ممکن است دسترسی محدود شود.")}</p></section>
          <section><h2>{t("Availability and liability", "دسترسی‌پذیری و مسئولیت")}</h2><p>{t("The service is provided on an as-available basis. Keep copies of any material you cannot afford to lose. To the extent allowed by law, Recovery Inventory is not liable for indirect or consequential loss arising from use or unavailability of the service.", "سرویس بر اساس میزان دسترسی ارائه می‌شود. از مطالبی که نمی‌توانید از دست بدهید نسخه پشتیبان نگه دارید. تا حد مجاز قانون، Recovery Inventory مسئول زیان‌های غیرمستقیم یا تبعی ناشی از استفاده یا عدم دسترسی به سرویس نیست.")}</p></section>
          <section>
            <h2>{t("Changes to these terms", "تغییر در این شرایط")}</h2>
            <p>{t("We will publish updated terms and their effective date here. We will give notice of material changes and ask for renewed agreement when applicable law requires it.", "شرایط به‌روزشده و تاریخ اجرای آن را در اینجا منتشر می‌کنیم. تغییرات مهم را اطلاع می‌دهیم و هرگاه قانون لازم بداند، موافقت دوباره می‌گیریم.")}</p>
          </section>
          <section>
            <h2>{t("Consumer rights and translations", "حقوق مصرف‌کننده و ترجمه‌ها")}</h2>
            <p>{t("These terms preserve all rights and remedies that applicable law does not allow you to waive. If a provision cannot be enforced, the other provisions continue to apply where permitted. You can contact support about disputes and use the remedies available under applicable law.", "این شرایط همه حقوق و راه‌های جبرانی را که قانون اجازه صرف‌نظر کردن از آن‌ها را نمی‌دهد حفظ می‌کند. اگر بندی قابل اجرا نباشد، بندهای دیگر در حد مجاز معتبر می‌مانند. برای اختلاف‌ها می‌توانید با پشتیبانی تماس بگیرید و از راه‌های جبرانی قانونی استفاده کنید.")}</p>
            <p>{t("English is our reference version. If a translation is unclear, contact support for help. Applicable consumer protections continue to apply.", "نسخه انگلیسی مرجع ماست. اگر بخشی از ترجمه روشن نیست، از پشتیبانی کمک بگیرید. حمایت‌های قانونی مصرف‌کننده همچنان اعمال می‌شوند.")}</p>
          </section>
          <section>
            <h2>{t("Copyright concerns", "مسائل حق نشر")}</h2>
            <p>{t("To report a copyright concern, email support@recoveryinventory.com with the page address, a description of the work, and a way to contact you.", "برای گزارش مسئله‌ای درباره حق نشر، نشانی صفحه، توضیحی درباره اثر و راه تماس خود را به support@recoveryinventory.com بفرستید.")}</p>
          </section>
          <section>
            <h2>{t("Contact", "تماس")}</h2>
            <p>{country}</p>
            <p>{t("Questions about these terms: support@recoveryinventory.com", "پرسش درباره این شرایط: support@recoveryinventory.com")}</p>
          </section>
        </div>
      </article>
      <SiteFooter />
    </main>
  );
}
