/**
 * Готовые темы. ИИ выбирает для слова одну из них — только из этого списка, чтобы не было
 * дублей вроде «Животные» / «Звери». Названия, иконки и цвета — на фронте (lib/topics.ts).
 * Порядок ключей = порядок тем в приложении.
 */
export const TOPICS = {
  animals: 'animals, birds, fish, insects, pets',
  food: 'food, drinks, cooking, meals, kitchen',
  people: 'family, relatives, friends, people and relationships, age, appearance',
  body: 'body parts, health, illness, medicine, doctor',
  home: 'house, rooms, furniture, household items, chores',
  school: 'school, studying, lessons, classroom objects, exams, language learning',
  work: 'jobs, professions, office, business, workplace',
  clothes: 'clothes, shoes, accessories, fashion',
  nature: 'nature, weather, seasons, plants, landscape, environment',
  city: 'city, buildings, places in town, streets, transport, directions',
  travel: 'travel, holidays, hotels, tourism, countries',
  sport: 'sport, games, hobbies, free time, music, art, films',
  feelings: 'feelings, emotions, character, personality',
  time: 'time, dates, days, months, numbers, frequency',
  shopping: 'shopping, money, prices, shops',
  tech: 'technology, computers, phones, internet, media',
  general:
    'general words without a clear topic: most adjectives, adverbs, common verbs (have, go, make), grammar and function words, phrases',
} as const

export type TopicKey = keyof typeof TOPICS
export const TOPIC_KEYS = Object.keys(TOPICS) as [TopicKey, ...TopicKey[]]

/** Список тем для подсказки модели */
export const TOPICS_PROMPT = TOPIC_KEYS.map((k) => `- ${k}: ${TOPICS[k]}`).join('\n')

/** Цвета своих тем — те же названия, что у градиентов на фронте */
export const TOPIC_COLORS = [
  'violet',
  'pink',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'slate',
] as const
