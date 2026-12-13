export const BOT_LANGS = ['ru', 'kg', 'uz', 'en'] as const
export type BotLang = (typeof BOT_LANGS)[number]

const TEXTS = {
  ru: {
    welcome:
      'Привет! Это бот <b>FlashCard</b> — сюда приходят коды для входа.\n\nОткройте приложение и нажмите «Получить код».',
    help: 'Коды для FlashCard приходят сюда. Чтобы получить код, нажмите «Получить код» в приложении.',
    shareContact:
      'Чтобы получить код для FlashCard, подтвердите свой номер — нажмите кнопку ниже 👇',
    shareButton: '📱 Поделиться номером',
    linkExpired: 'Ссылка устарела. Вернитесь в приложение и запросите код ещё раз.',
    notYours: 'Нужен ваш собственный номер — нажмите кнопку «📱 Поделиться номером» ниже.',
    mismatch: (tg: string, app: string) =>
      `Номер этого Telegram (${tg}) не совпадает с номером в приложении (${app}).\n\nВойдите в Telegram с номером ${app} или укажите в приложении номер ${tg}.`,
    verifiedNoCode:
      'Номер подтверждён ✅\nВернитесь в приложение и запросите код — он придёт сюда.',
    code: (code: string) =>
      `🔐 Код для FlashCard: <code>${code}</code>\n\nДействует 10 минут. Никому его не сообщайте.`,
  },
  kg: {
    welcome:
      'Салам! Бул <b>FlashCard</b> боту — кирүү коддору ушул жерге келет.\n\nКолдонмону ачып, «Код алуу» баскычын басыңыз.',
    help: 'FlashCard коддору ушул жерге келет. Код алуу үчүн колдонмодо «Код алуу» баскычын басыңыз.',
    shareContact:
      'FlashCard үчүн код алуу үчүн номериңизди ырастаңыз — төмөнкү баскычты басыңыз 👇',
    shareButton: '📱 Номерди бөлүшүү',
    linkExpired: 'Шилтеменин мөөнөтү бүттү. Колдонмого кайтып, кодду кайра сураңыз.',
    notYours: 'Өзүңүздүн номериңиз керек — төмөндөгү «📱 Номерди бөлүшүү» баскычын басыңыз.',
    mismatch: (tg: string, app: string) =>
      `Бул Telegram номери (${tg}) колдонмодогу номерге (${app}) дал келбейт.\n\nTelegram'га ${app} номери менен кириңиз же колдонмодо ${tg} номерин жазыңыз.`,
    verifiedNoCode: 'Номер ырасталды ✅\nКолдонмого кайтып, кодду сураңыз — ал ушул жерге келет.',
    code: (code: string) =>
      `🔐 FlashCard коду: <code>${code}</code>\n\n10 мүнөт жарактуу. Аны эч кимге айтпаңыз.`,
  },
  uz: {
    welcome:
      'Salom! Bu <b>FlashCard</b> boti — kirish kodlari shu yerga keladi.\n\nIlovani oching va «Kod olish» tugmasini bosing.',
    help: 'FlashCard kodlari shu yerga keladi. Kod olish uchun ilovada «Kod olish» tugmasini bosing.',
    shareContact:
      'FlashCard uchun kod olish uchun raqamingizni tasdiqlang — pastdagi tugmani bosing 👇',
    shareButton: '📱 Raqamni ulashish',
    linkExpired: "Havola eskirgan. Ilovaga qayting va kodni qayta so'rang.",
    notYours: "O'zingizning raqamingiz kerak — pastdagi «📱 Raqamni ulashish» tugmasini bosing.",
    mismatch: (tg: string, app: string) =>
      `Bu Telegram raqami (${tg}) ilovadagi raqamga (${app}) mos kelmaydi.\n\nTelegramga ${app} raqami bilan kiring yoki ilovada ${tg} raqamini kiriting.`,
    verifiedNoCode: "Raqam tasdiqlandi ✅\nIlovaga qayting va kodni so'rang — u shu yerga keladi.",
    code: (code: string) =>
      `🔐 FlashCard kodi: <code>${code}</code>\n\n10 daqiqa amal qiladi. Uni hech kimga aytmang.`,
  },
  en: {
    welcome:
      'Hi! This is the <b>FlashCard</b> bot — your sign-in codes arrive here.\n\nOpen the app and tap «Get code».',
    help: 'FlashCard codes arrive here. To get a code, tap «Get code» in the app.',
    shareContact: 'To get your FlashCard code, confirm your phone number — tap the button below 👇',
    shareButton: '📱 Share phone number',
    linkExpired: 'This link has expired. Go back to the app and request the code again.',
    notYours: 'We need your own number — tap the «📱 Share phone number» button below.',
    mismatch: (tg: string, app: string) =>
      `The number of this Telegram account (${tg}) does not match the number in the app (${app}).\n\nSign in to Telegram with ${app} or enter ${tg} in the app.`,
    verifiedNoCode:
      'Number confirmed ✅\nGo back to the app and request the code — it will arrive here.',
    code: (code: string) =>
      `🔐 Your FlashCard code: <code>${code}</code>\n\nValid for 10 minutes. Do not share it with anyone.`,
  },
}

export function botText(lang: BotLang) {
  return TEXTS[lang]
}
