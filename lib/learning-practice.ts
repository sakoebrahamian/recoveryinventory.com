import { expandLocalizedRecord } from "./localization";

export type LearningPractice = {
  title: string;
  intro: string[];
  prompts?: string[];
  steps?: string[];
  exampleTitle?: string;
  example?: [label: string, answer: string][];
  closing?: string;
};

type LearningPracticePages = {
  moralInventory: LearningPractice;
  personalWorksheet: LearningPractice;
  resentment: LearningPractice;
  weeklyReview: LearningPractice;
  weeklyArticleLink: string;
  amends: LearningPractice;
  morning: LearningPractice;
};

export const weeklyReviewArticleHref = "/blog/reviewing-a-week-of-step-10-daily-inventory-entries-for-patterns";

export const learningPracticeCopy = expandLocalizedRecord<LearningPracticePages>({
  en: {
    moralInventory: {
      title: "What people mean by a moral inventory",
      intro: [
        "In twelve-step recovery, a moral inventory is a written look at your actions, your part in specific situations, and patterns you want to change. You may also hear it called a 4th step inventory or a fourth step inventory.",
        "Start with one specific situation. Describe what you observed, how it affected you, and where you can take responsibility. Review your writing with your sponsor and follow your fellowship’s guidance.",
      ],
    },
    personalWorksheet: {
      title: "A Step 4 personal inventory worksheet you can copy",
      intro: [
        "Use these eight questions for one resentment, fear, relationship pattern, or harm. Short answers are fine. You can save your writing and return to it later.",
        "Write down what you saw or heard separately from how you responded. This helps you spot assumptions about someone else’s motives.",
      ],
      prompts: [
        "What person, situation, or event am I writing about?",
        "What did I directly see or hear?",
        "What did I say, do, or avoid?",
        "What did I feel, and where did I notice it in my body?",
        "How did this affect my life or peace of mind?",
        "What is mine to take responsibility for, and what is outside my responsibility?",
        "What principle could guide a different response?",
        "What question do I want to ask my sponsor?",
      ],
      example: [
        ["Inventory subject", "A work meeting that moved to a new time."],
        ["What I observed", "On Tuesday, the shared calendar showed 2:00 instead of 10:00. I hadn’t seen a message about the change."],
        ["What I did", "I stayed quiet during the meeting, then complained about the change to another coworker at lunch."],
        ["What I felt", "My jaw tightened when I opened the calendar. I felt rushed and then annoyed."],
        ["What it affected", "I rearranged my morning and spoke sharply to someone on a call."],
        ["My part", "I complained to a coworker before asking the person who could explain the change."],
        ["Principle to practice", "Honesty. Ask a direct question early."],
        ["Question for my sponsor", "How can I bring up a small work problem the day it happens?"],
      ],
      closing: "Write in your own words. The goal is a specific account you can reread and talk through.",
    },
    resentment: {
      title: "A resentment inventory you can work one line at a time",
      intro: [
        "Choose one resentment you’re still carrying. These prompts match the Resentment section of the Step 4 workbook. Use your sponsor’s format if it differs from this one.",
      ],
      prompts: [
        "Who or what am I resentful at? (a person, institution, or principle)",
        "What happened? What did they do, or what do I believe they did?",
        "What did it hurt or threaten: my self-esteem, security, ambitions, personal relationships, or sexual relationships?",
        "What did I expect, and where did that expectation come from?",
        "Where was I at fault? Was I selfish, dishonest, self-seeking, or afraid?",
        "What is one safe action I can take, and what will I ask my sponsor?",
      ],
      exampleTitle: "Fictional example of a resentment line",
      example: [
        ["Who or what", "A friend."],
        ["What happened", "A friend canceled dinner twice on the day we were supposed to meet."],
        ["What it hurt or threatened", "Self-esteem and personal relationships."],
        ["What I expected", "I expected the plan to hold or my friend to suggest another date."],
        ["My part", "Afraid and dishonest: I said it was fine both times, then stopped inviting them."],
        ["One next action", "Tell my friend how the last-minute change affected me, and ask if they’d like to reschedule."],
      ],
      closing: "If the situation involves trauma, abuse, danger, or legal concerns, pause and talk it through with your sponsor and a qualified professional.",
    },
    weeklyReview: {
      title: "A weekly review of your daily entries",
      intro: [
        "Set aside about fifteen minutes to read a week of entries together. Look for what you practiced, what needed attention, situations that repeated, and actions you followed through on. Record any days you missed without judging yourself.",
      ],
      prompts: [
        "Week of",
        "A principle that needed attention more than once",
        "A principle I practiced and want to keep practicing",
        "A situation that repeated",
        "Days without an entry",
        "One action I planned and whether I took it",
        "One principle to watch and a small action to try this week",
      ],
      closing: "You can review dated entries together by choosing a week in Step 10 analytics.",
    },
    weeklyArticleLink: "Read the full weekly review walkthrough and example",
    amends: {
      title: "Build your amends list",
      intro: [
        "An amends worksheet helps you prepare a conversation with your sponsor. Consider the other person’s boundaries and any risk of further harm before deciding whether to make contact.",
      ],
      prompts: [
        "Who was affected?",
        "What did I do or fail to do, and how did it affect them?",
        "Is there a resentment toward this person I need to let go of first?",
        "What kind of amends fits: a direct conversation, a letter, repaying or replacing, or changed behavior over time?",
        "Could making contact or taking this action cause further harm?",
        "What is my sponsor’s guidance, and when, if appropriate, should I act?",
        "After making amends: what happened, and what ongoing change am I committing to?",
      ],
      exampleTitle: "Fictional example of an amends plan",
      example: [
        ["Who was affected", "A former housemate."],
        ["What I did", "I twice returned their car without refueling or warning them."],
        ["Impact", "They told me they had to stop for fuel and were late for work."],
        ["Possible repair", "Acknowledge what I did and offer to repay the cost of the fuel."],
        ["Risk and guidance", "Ask my sponsor whether a message is appropriate and respect any request for space."],
        ["When", "After reviewing it with my sponsor, send one short message if contact is appropriate."],
        ["Ongoing change", "Return anything I borrow on time and with a full tank."],
      ],
      closing: "Bring the list to your sponsor before you act. Respecting someone’s wish for space can be part of making amends.",
    },
    morning: {
      title: "The one-minute version for days with no time",
      intro: ["When the morning is busy, take one minute to choose a principle and decide where to practice it."],
      steps: [
        "Pause and take one slow breath.",
        "Name one principle you want to practice today.",
        "Pick one place you might need it, such as a meeting, a call, or the drive home.",
        "Tonight, notice where it showed up.",
      ],
      closing: "If the morning is especially rushed, choose the principle the night before.",
    },
  },
  es: {
    moralInventory: {
      title: "Qué significa hacer un inventario moral",
      intro: [
        "En la recuperación de doce pasos, un inventario moral es una revisión escrita de tus acciones, tu parte en situaciones concretas y los patrones que quieres cambiar. También se conoce como inventario del cuarto paso o inventario del Paso 4.",
        "Empieza por una situación concreta. Describe lo que observaste, cómo te afectó y de qué puedes hacerte responsable. Revisa lo que escribas con tu padrino o madrina y sigue la orientación de tu comunidad.",
      ],
    },
    personalWorksheet: {
      title: "Una hoja de inventario personal del Paso 4 que puedes copiar",
      intro: [
        "Usa estas ocho preguntas para un solo resentimiento, miedo, patrón en una relación o daño. Está bien responder brevemente. Puedes guardar lo que escribas y retomarlo después.",
        "Anota por separado lo que viste u oíste y cómo respondiste. Así te será más fácil reconocer lo que estás suponiendo sobre las intenciones de otra persona.",
      ],
      prompts: [
        "¿Sobre qué persona, situación o hecho estoy escribiendo?",
        "¿Qué vi u oí directamente?",
        "¿Qué dije, hice o evité?",
        "¿Qué sentí y en qué parte del cuerpo lo noté?",
        "¿Cómo afectó esto a mi vida o a mi tranquilidad?",
        "¿De qué me corresponde hacerme responsable y qué queda fuera de mi responsabilidad?",
        "¿Qué principio podría ayudarme a responder de otra manera?",
        "¿Qué quiero preguntarle a mi padrino o madrina?",
      ],
      example: [
        ["Tema", "Una reunión de trabajo que cambió de horario."],
        ["Lo que observé", "El martes, el calendario compartido marcaba las 2:00 en vez de las 10:00. No había visto ningún mensaje sobre el cambio."],
        ["Lo que hice", "No dije nada durante la reunión. A la hora de comer me quejé con otra persona del trabajo."],
        ["Lo que sentí", "Se me tensó la mandíbula al abrir el calendario. Sentí que iba con prisa y luego me molesté."],
        ["En qué me afectó", "Reorganicé mi mañana y le hablé con brusquedad a alguien durante una llamada."],
        ["Mi parte", "Me quejé con un compañero antes de preguntarle a quien podía explicarme el cambio."],
        ["Principio para practicar", "Honestidad. Hacer una pregunta directa desde el principio."],
        ["Pregunta para mi padrino o madrina", "¿Cómo puedo hablar de un pequeño problema de trabajo el mismo día en que ocurre?"],
      ],
      closing: "Escribe con tus propias palabras. El objetivo es tener un relato concreto que puedas releer y comentar.",
    },
    resentment: {
      title: "Un inventario de resentimientos, línea por línea",
      intro: [
        "Elige un resentimiento que todavía llevas contigo. Estas preguntas coinciden con la sección de Resentimientos del cuaderno del Paso 4. Si tu padrino o madrina usa otro formato, sigue el suyo.",
      ],
      prompts: [
        "¿Con quién o con qué estoy resentido? (una persona, una institución o un principio)",
        "¿Qué pasó? ¿Qué hizo, o qué creo que hizo?",
        "¿Qué dañó o amenazó: mi autoestima, mi seguridad, mis ambiciones, mis relaciones personales o mis relaciones sexuales?",
        "¿Qué esperaba y de dónde venía esa expectativa?",
        "¿Dónde tuve la culpa? ¿Fui egoísta, deshonesto, interesado o actué con miedo?",
        "¿Qué acción segura puedo tomar y qué le preguntaré a mi padrino o madrina?",
      ],
      exampleTitle: "Ejemplo ficticio de una entrada en el inventario de resentimientos",
      example: [
        ["Con quién o con qué", "Una amistad."],
        ["Lo que pasó", "Una amistad canceló la cena dos veces el mismo día en que habíamos quedado."],
        ["Lo que dañó o amenazó", "La autoestima y las relaciones personales."],
        ["Lo que esperaba", "Esperaba que se mantuviera el plan o que me propusiera otra fecha."],
        ["Mi parte", "Miedo y deshonestidad: dije las dos veces que no pasaba nada y luego dejé de invitar a esa persona."],
        ["Próxima acción", "Contarle cómo me afectó el cambio de última hora y preguntarle si quiere quedar otro día."],
      ],
      closing: "Si hay trauma, abuso, peligro o asuntos legales, haz una pausa y habla con tu padrino o madrina y con un profesional cualificado.",
    },
    weeklyReview: {
      title: "Una revisión semanal de tus anotaciones diarias",
      intro: [
        "Dedica unos quince minutos a leer juntas las anotaciones de una semana. Observa lo que practicaste, lo que necesitó atención, las situaciones que se repitieron y las acciones que llevaste a cabo. Anota los días en que no escribiste sin juzgarte.",
      ],
      prompts: [
        "Semana del",
        "Un principio que necesitó atención más de una vez",
        "Un principio que practiqué y quiero seguir practicando",
        "Una situación que se repitió",
        "Días sin anotación",
        "Una acción que planeé y si la llevé a cabo",
        "Un principio al que prestar atención y una pequeña acción que probar esta semana",
      ],
      closing: "Elige una semana en los análisis del Paso 10 para revisar juntas las anotaciones por fecha.",
    },
    weeklyArticleLink: "Leer la guía completa de revisión semanal y su ejemplo (en inglés)",
    amends: {
      title: "Prepara tu lista de enmiendas",
      intro: [
        "Una hoja de enmiendas te ayuda a preparar una conversación con tu padrino o madrina. Considera los límites de la otra persona y el riesgo de causarle más daño antes de decidir si vas a comunicarte con ella.",
      ],
      prompts: [
        "¿Quién se vio afectado?",
        "¿Qué hice o dejé de hacer y cómo le afectó?",
        "¿Tengo algún resentimiento hacia esta persona que necesito soltar primero?",
        "¿Qué tipo de enmienda corresponde: una conversación directa, una carta, devolver o reponer algo, o un cambio de conducta con el tiempo?",
        "¿Podría causar más daño al comunicarme o al tomar esta medida?",
        "¿Qué me aconsejó mi padrino o madrina y cuándo sería apropiado actuar?",
        "Después de hacer la enmienda: ¿qué pasó y con qué cambio continuo me comprometo?",
      ],
      exampleTitle: "Ejemplo ficticio de un plan de enmiendas",
      example: [
        ["Quién se vio afectado", "Una persona con la que antes compartía casa."],
        ["Lo que hice", "Devolví su auto dos veces sin poner gasolina ni avisar."],
        ["Impacto", "Me contó que tuvo que parar a poner gasolina y llegó tarde al trabajo."],
        ["Posible reparación", "Reconocer lo que hice y ofrecerle pagar la gasolina."],
        ["Riesgo y orientación", "Preguntar a mi padrino o madrina si conviene enviar un mensaje y respetar si la persona pide espacio."],
        ["Cuándo", "Después de hablarlo con mi padrino o madrina, enviar un mensaje breve si es apropiado comunicarnos."],
        ["Cambio continuo", "Devolver a tiempo lo que me presten, y con el tanque lleno."],
      ],
      closing: "Lleva la lista a tu padrino o madrina antes de actuar. Respetar el deseo de otra persona de mantener su espacio puede ser parte de la reparación.",
    },
    morning: {
      title: "Una versión de un minuto para las mañanas con prisa",
      intro: ["Cuando tengas poco tiempo, dedica un minuto a elegir un principio y decidir dónde practicarlo."],
      steps: [
        "Haz una pausa y respira lentamente una vez.",
        "Nombra un principio que quieras practicar hoy.",
        "Elige un lugar o momento en el que podrías necesitarlo, como una reunión, una llamada o el camino a casa.",
        "Esta noche, fíjate en dónde se presentó la oportunidad.",
      ],
      closing: "Si la mañana va a ser especialmente ajetreada, elige el principio la noche anterior.",
    },
  },
  fa: {
    moralInventory: {
      title: "منظور از ترازنامه اخلاقی چیست؟",
      intro: [
        "در بهبودی دوازده‌قدمی، ترازنامه اخلاقی نوشته‌ای درباره رفتار خودتان، سهم شما در موقعیت‌های مشخص و الگوهایی است که می‌خواهید تغییر دهید. به آن ترازنامه قدم چهارم یا ترازنامه قدم ۴ هم می‌گویند.",
        "از یک موقعیت مشخص شروع کنید. بنویسید چه دیدید یا شنیدید، آن موقعیت چه اثری بر شما گذاشت و مسئولیت چه چیزی با شماست. نوشته‌تان را با راهنمای خود مرور کنید و از راهنمایی انجمنتان پیروی کنید.",
      ],
    },
    personalWorksheet: {
      title: "کاربرگ قابل کپی ترازنامه شخصی قدم ۴",
      intro: [
        "این هشت پرسش را برای یک رنجش، ترس، الگوی رابطه یا آسیب به کار ببرید. پاسخ کوتاه کافی است. می‌توانید نوشته‌تان را ذخیره کنید و بعداً به آن برگردید.",
        "آنچه دیدید یا شنیدید را جدا از واکنش خودتان بنویسید. این کار کمک می‌کند حدس‌های خود درباره نیت دیگری را تشخیص دهید.",
      ],
      prompts: [
        "درباره چه شخص، موقعیت یا رویدادی می‌نویسم؟",
        "خودم چه دیدم یا شنیدم؟",
        "چه گفتم، چه کردم یا از چه کاری خودداری کردم؟",
        "چه احساسی داشتم و آن را در کجای بدنم حس کردم؟",
        "این موضوع چه اثری بر زندگی یا آرامش من گذاشت؟",
        "مسئولیت چه بخشی با من است و چه بخشی در حیطه مسئولیت من نیست؟",
        "چه اصلی می‌تواند به من کمک کند جور دیگری پاسخ بدهم؟",
        "می‌خواهم چه پرسشی از راهنمایم بپرسم؟",
      ],
      example: [
        ["موضوع", "زمان یک جلسه کاری تغییر کرد."],
        ["آنچه دیدم", "سه‌شنبه در تقویم مشترک دیدم جلسه به‌جای ساعت ۱۰، ساعت ۲ بعدازظهر است. پیامی درباره تغییر ندیده بودم."],
        ["کاری که کردم", "در جلسه چیزی نگفتم و موقع ناهار از تغییر ساعت به همکار دیگری گله کردم."],
        ["احساسم", "وقتی تقویم را باز کردم فکم سفت شد. اول حس کردم وقت کم دارم و بعد کلافه شدم."],
        ["تأثیر", "برنامه صبحم را تغییر دادم و در یک تماس با کسی تند حرف زدم."],
        ["سهم من", "پیش از اینکه از فردی که می‌توانست توضیح دهد بپرسم، پیش همکار دیگری گله کردم."],
        ["اصل برای تمرین", "صداقت. زودتر مستقیم بپرسم."],
        ["پرسش از راهنما", "چطور یک مسئله کوچک کاری را همان روز مطرح کنم؟"],
      ],
      closing: "با واژه‌های خودتان بنویسید. هدف این است که نوشته‌ای مشخص داشته باشید تا بتوانید دوباره آن را بخوانید و درباره‌اش گفت‌وگو کنید.",
    },
    resentment: {
      title: "ترازنامه رنجش‌ها، خط‌به‌خط",
      intro: [
        "رنجشی را انتخاب کنید که هنوز همراهتان است. این پرسش‌ها با بخش رنجش‌ها در دفتر قدم ۴ هماهنگ‌اند. اگر قالب راهنمایتان با این متفاوت است، از قالب او استفاده کنید.",
      ],
      prompts: [
        "از چه کسی یا چه چیزی رنجش دارم؟ (فرد، نهاد یا اصل)",
        "چه اتفاقی افتاد؟ او چه کرد یا من فکر می‌کنم چه کرد؟",
        "به چه چیزی آسیب زد یا چه چیزی را تهدید کرد: عزت نفس، امنیت، آرزوها، روابط شخصی یا روابط جنسی‌ام؟",
        "چه انتظاری داشتم و این انتظار از کجا می‌آمد؟",
        "کجا مقصر بودم؟ آیا خودخواه، ناصادق، منفعت‌طلب یا ترسیده بودم؟",
        "چه اقدام امنی می‌توانم انجام دهم و از راهنمایم چه خواهم پرسید؟",
      ],
      exampleTitle: "نمونه فرضی یک مورد در ترازنامه رنجش‌ها",
      example: [
        ["از چه کسی یا چه چیزی", "یک دوست."],
        ["آنچه اتفاق افتاد", "دوستم دو بار در همان روزی که قرار شام داشتیم آن را لغو کرد."],
        ["آنچه آسیب دید یا تهدید شد", "عزت نفس و روابط شخصی."],
        ["انتظار من", "انتظار داشتم قرار پابرجا بماند یا دوستم روز دیگری پیشنهاد کند."],
        ["سهم من", "ترس و عدم صداقت: هر دو بار گفتم اشکالی ندارد، ولی بعد دیگر دعوتش نکردم."],
        ["اقدام بعدی", "به دوستم بگویم تغییر لحظه آخر چه اثری بر من گذاشت و بپرسم آیا می‌خواهد برای روز دیگری قرار بگذاریم."],
      ],
      closing: "اگر موقعیت با آسیب روانی، سوءاستفاده، خطر یا نگرانی حقوقی همراه است، مکث کنید و با راهنمای خود و یک متخصص واجد صلاحیت صحبت کنید.",
    },
    weeklyReview: {
      title: "مرور هفتگی نوشته‌های روزانه",
      intro: [
        "حدود پانزده دقیقه وقت بگذارید و نوشته‌های یک هفته را کنار هم بخوانید. ببینید چه اصلی را تمرین کردید، چه چیزی به توجه نیاز داشت، چه موقعیتی تکرار شد و کدام کار را انجام دادید. روزهایی را که ننوشتید بدون سرزنش خودتان یادداشت کنید.",
      ],
      prompts: [
        "هفته‌ای که از این تاریخ شروع شد",
        "اصلی که بیش از یک بار به توجه نیاز داشت",
        "اصلی که تمرین کردم و می‌خواهم ادامه دهم",
        "موقعیتی که تکرار شد",
        "روزهای بدون نوشته",
        "کاری که قصد داشتم انجام دهم و اینکه آیا آن را انجام دادم",
        "یک اصل برای توجه و یک کار کوچک برای امتحان در این هفته",
      ],
      closing: "در بخش تحلیل قدم ۱۰ یک هفته را انتخاب کنید تا نوشته‌های تاریخ‌دار آن را کنار هم ببینید.",
    },
    weeklyArticleLink: "راهنمای کامل مرور هفتگی و نمونه آن را بخوانید (به انگلیسی)",
    amends: {
      title: "فهرست جبران خود را آماده کنید",
      intro: [
        "کاربرگ جبران به شما کمک می‌کند برای گفت‌وگو با راهنمایتان آماده شوید. پیش از تصمیم درباره تماس، مرزهای فرد مقابل و احتمال آسیب بیشتر را در نظر بگیرید.",
      ],
      prompts: [
        "چه کسی تحت‌تأثیر قرار گرفت؟",
        "چه کردم یا چه کاری را انجام ندادم و چه اثری بر او گذاشت؟",
        "آیا رنجشی نسبت به این فرد دارم که باید اول رهایش کنم؟",
        "چه نوع جبرانی مناسب است: گفت‌وگوی مستقیم، نامه، بازپرداخت یا جایگزینی، یا تغییر رفتار در طول زمان؟",
        "آیا تماس یا انجام این کار ممکن است آسیب بیشتری ایجاد کند؟",
        "راهنمایم چه پیشنهادی دارد و اگر اقدام مناسب است، چه زمانی آن را انجام دهم؟",
        "پس از جبران: چه شد و به چه تغییر ادامه‌داری متعهد می‌شوم؟",
      ],
      exampleTitle: "نمونه فرضی یک برنامه جبران",
      example: [
        ["فردی که تحت‌تأثیر قرار گرفت", "هم‌خانه سابقم."],
        ["کاری که کردم", "دو بار ماشینش را بدون بنزین زدن و بدون اطلاع دادن پس دادم."],
        ["تأثیر", "گفت برای بنزین زدن توقف کرد و دیر به محل کار رسید."],
        ["راه جبران", "کارم را بپذیرم و پیشنهاد دهم هزینه بنزین را بپردازم."],
        ["خطر و راهنمایی", "از راهنمایم بپرسم پیام دادن مناسب است یا نه و اگر فرد مقابل فاصله می‌خواهد، به خواسته‌اش احترام بگذارم."],
        ["زمان", "پس از مرور با راهنمایم، اگر تماس مناسب بود یک پیام کوتاه بفرستم."],
        ["تغییر ادامه‌دار", "هر چیزی را که قرض می‌گیرم به‌موقع و با باک پر پس بدهم."],
      ],
      closing: "پیش از اقدام، فهرست را با راهنمای خود مرور کنید. احترام به خواسته فرد مقابل برای حفظ فاصله می‌تواند بخشی از جبران باشد.",
    },
    morning: {
      title: "نسخه یک‌دقیقه‌ای برای صبح‌های شلوغ",
      intro: ["اگر صبح وقت کمی دارید، یک دقیقه بگذارید تا اصلی را انتخاب کنید و ببینید کجا می‌توانید آن را تمرین کنید."],
      steps: [
        "مکث کنید و یک نفس آرام بکشید.",
        "نام یک اصل را که امروز می‌خواهید تمرین کنید بگویید.",
        "موقعیتی را انتخاب کنید که شاید به آن اصل نیاز داشته باشید، مثل جلسه، تماس یا مسیر برگشت به خانه.",
        "شب ببینید کجا فرصتی برای تمرین آن پیش آمد.",
      ],
      closing: "اگر صبح خیلی عجله دارید، اصل موردنظر را شب قبل انتخاب کنید.",
    },
  },
});
