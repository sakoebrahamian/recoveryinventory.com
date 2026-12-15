// Labels match the website’s six Step 4 sections.
export function workbookPrompts(type, t) {
    const shared = {
      feelings: t("What feelings came up?", "چه احساساتی ایجاد شد؟"),
      defects: t("What patterns or character defects did I notice?", "چه الگوها یا نقص‌های شخصیتی را دیدم؟"),
      shortcomings: t("What specific actions or reactions did I notice?", "چه رفتارها یا واکنش‌های مشخصی را دیدم؟"),
      principles: t("What principles could guide a different response?", "چه اصولی می‌توانند راهنمای پاسخی متفاوت باشند؟"),
    };
    if (type === "fear") return {
      subject: t("What am I afraid of?", "از چه چیزی می‌ترسم؟"),
      feelings: t("What do I notice in my body or thoughts when this fear shows up?", "وقتی این ترس پیدا می‌شود، در بدن یا افکارم چه چیزی حس می‌کنم؟"),
      myPart: t("What do I usually do when this fear shows up?", "وقتی این ترس پیدا می‌شود، معمولاً چه می‌کنم؟"),
      event: t("What facts, memories, or beliefs sit underneath this fear?", "چه واقعیت‌ها، خاطره‌ها یا باورهایی پشت این ترس هستند؟"),
      effect: t("What does this fear make harder for me right now?", "این ترس همین حالا چه کاری را برایم سخت‌تر می‌کند؟"),
      defects: t("What recurring pattern do I notice?", "چه الگوی تکرارشونده‌ای می‌بینم؟"),
      shortcomings: shared.shortcomings,
      principles: shared.principles,
      nextAction: t("What is one small, safe step I can take?", "چه قدم کوچک و امنی می‌توانم بردارم؟"),
    };
    if (type === "relationship") return {
      subject: t("Person, relationship, or conduct pattern", "فرد، رابطه یا الگوی رفتاری"),
      event: t("What happened, including relevant facts, motives, honesty, consent, and boundaries?", "چه اتفاقی افتاد، با توجه به واقعیت‌ها، انگیزه‌ها، صداقت، رضایت و مرزها؟"),
      effect: t("How were trust, dignity, safety, or closeness affected?", "اعتماد، کرامت، ایمنی یا صمیمیت چگونه تحت تأثیر قرار گرفت؟"),
      ...shared,
      myPart: t("What was my responsibility, without taking responsibility for someone else?", "مسئولیت من چه بود، بدون اینکه مسئولیت دیگری را به دوش بگیرم؟"),
      nextAction: t("What healthier ideal, boundary, or behavior will guide me?", "چه الگوی سالم‌تر، مرز یا رفتاری راهنمای من خواهد بود؟"),
    };
    if (type === "harm") return {
      subject: t("Person, group, or area of life affected", "فرد، گروه یا بخشی از زندگی که آسیب دید"),
      event: t("What did I do or fail to do? Describe the facts without minimizing or exaggerating.", "چه کاری انجام دادم یا انجام ندادم؟ واقعیت‌ها را بدون کوچک یا بزرگ کردن توضیح دهید."),
      effect: t("What was the likely impact on them, me, or others?", "تأثیر احتمالی بر آنها، من یا دیگران چه بود؟"),
      ...shared,
      myPart: t("What responsibility is mine to acknowledge?", "کدام مسئولیت متعلق به من است که باید بپذیرم؟"),
      nextAction: t("What guidance, changed behavior, or safe repair should I discuss with a trusted person?", "چه راهنمایی، تغییر رفتار یا جبران امنی را باید با فردی قابل اعتماد بررسی کنم؟"),
    };
    if (type === "pattern") return {
      subject: t("Character defect or recurring pattern", "نقص شخصیتی یا الگوی تکراری"),
      event: t("What situations trigger it, and what examples show the pattern?", "چه موقعیت‌هایی آن را فعال می‌کنند و چه نمونه‌هایی این الگو را نشان می‌دهند؟"),
      effect: t("What consequences does it create in recovery, relationships, work, or self-respect?", "چه پیامدهایی در بهبودی، روابط، کار یا عزت نفس ایجاد می‌کند؟"),
      ...shared,
      myPart: t("How do I feed, excuse, hide, or repeat this pattern?", "چگونه این الگو را تقویت، توجیه، پنهان یا تکرار می‌کنم؟"),
      nextAction: t("How will I practice these principles in specific actions?", "چگونه این اصول را در رفتارهای مشخص تمرین خواهم کرد؟"),
    };
    if (type === "strength") return {
      subject: t("Strength, asset, or positive quality", "توانایی، دارایی یا ویژگی مثبت"),
      event: t("Where have I seen this quality in action?", "کجا این ویژگی را در عمل دیده‌ام؟"),
      effect: t("How has it supported recovery, relationships, or well-being?", "چگونه از بهبودی، روابط یا سلامت حمایت کرده است؟"),
      feelings: t("What do I feel when I recognize this strength?", "وقتی این توانایی را می‌بینم چه احساسی دارم؟"),
      myPart: t("What choices helped this strength grow?", "چه انتخاب‌هایی به رشد این توانایی کمک کردند؟"),
      defects: t("What fear or defect sometimes blocks this strength?", "چه ترس یا نقصی گاهی این توانایی را مسدود می‌کند؟"),
      shortcomings: t("What behavior tells me I have moved away from this strength?", "چه رفتاری نشان می‌دهد از این توانایی فاصله گرفته‌ام؟"),
      principles: t("What principle does this strength express?", "این توانایی بیانگر چه اصلی است؟"),
      nextAction: t("How can I practice this strength again?", "چگونه می‌توانم دوباره این توانایی را تمرین کنم؟"),
    };
    return {
      subject: t("Give this reflection a short title", "برای این تأمل عنوان کوتاهی بنویسم"),
      feelings: shared.feelings,
      event: t("What happened, in my own words?", "به زبان خودم، چه اتفاقی افتاد؟"),
      effect: t("How has this experience stayed with me?", "این تجربه چه اثری در من به جا گذاشته است؟"),
      myPart: t("Which choices or responses were within my control?", "کدام انتخاب‌ها یا واکنش‌ها در اختیار من بود؟"),
      defects: t("What recurring pattern do I notice?", "چه الگوی تکرارشونده‌ای می‌بینم؟"),
      shortcomings: shared.shortcomings,
      principles: shared.principles,
      nextAction: t("What principle, boundary, or action can guide my response?", "چه اصل، مرز یا اقدامی می‌تواند پاسخ من را هدایت کند؟"),
    };
  }

export const workbookSummary = t => ({
  patternsSummary: t("What repeating patterns or character defects can I now see?", "اکنون چه الگوهای تکراری یا نقص‌های شخصیتی را می‌بینم؟"),
  strengthsSummary: t("What strengths, assets, and healthy choices do I want to keep building?", "چه توانایی‌ها، دارایی‌ها و انتخاب‌های سالمی را می‌خواهم تقویت کنم؟"),
  principlesPlan: t("Which principles will I practice, and what will that look like?", "کدام اصول را تمرین خواهم کرد و این کار چگونه خواهد بود؟"),
  supportPlan: t("What support, sponsor guidance, or professional help may be useful?", "چه حمایت، راهنمایی حامی یا کمک حرفه‌ای می‌تواند مفید باشد؟"),
  notes: t("Additional private notes", "یادداشت‌های خصوصی بیشتر"),
})
