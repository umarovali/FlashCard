import { z } from 'zod'

/** Части речи в словарной статье — подробнее, чем на карточке */
export const ENTRY_POS = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'determiner',
  'interjection',
  'phrase',
] as const

/** Формы слова: подписи переводит сайт */
export const FORM_KINDS = [
  'plural',
  'third_person',
  'past',
  'past_participle',
  'ing',
  'comparative',
  'superlative',
] as const

/** Сколько значений показываем у одной части речи — остальное модель не пишет, а лишнее обрезаем */
export const MAX_MEANINGS = 5
export const MAX_PARTS = 4

// Ограничения длины массивов в схеме для structured outputs не поддерживаются — держим их в промпте
// и обрезаем в коде (normalizeEntry)
export const WordEntrySchema = z.object({
  word: z.string(),
  transcription: z.string().nullable(),
  parts: z.array(
    z.object({
      partOfSpeech: z.enum(ENTRY_POS),
      meanings: z.array(
        z.object({
          translations: z.array(z.string()),
          gloss: z.string(),
          example: z.object({ en: z.string(), translation: z.string() }),
        }),
      ),
    }),
  ),
  forms: z.array(z.object({ kind: z.enum(FORM_KINDS), form: z.string() })),
})

export type WordEntry = z.infer<typeof WordEntrySchema>

/** Обрезаем лишнее и пустое: модель иногда пишет больше, чем просили */
export function normalizeEntry(entry: WordEntry): WordEntry {
  const parts = entry.parts
    .map((part) => ({
      ...part,
      meanings: part.meanings
        .map((m) => ({
          ...m,
          translations: m.translations
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 3),
        }))
        .filter((m) => m.translations.length > 0)
        .slice(0, MAX_MEANINGS),
    }))
    .filter((part) => part.meanings.length > 0)
    .slice(0, MAX_PARTS)
  const seen = new Set<string>()
  // Порядок как в учебнике: множественное число, потом формы глагола, потом степени сравнения
  const forms = entry.forms
    .filter((f) => f.form.trim() && !seen.has(f.kind) && seen.add(f.kind))
    .sort((a, b) => FORM_KINDS.indexOf(a.kind) - FORM_KINDS.indexOf(b.kind))
  return { ...entry, transcription: entry.transcription?.trim() || null, parts, forms }
}

const LANGUAGE: Record<string, string> = {
  ru: 'Russian',
  kg: 'Kyrgyz (Cyrillic script)',
  uz: "Uzbek, always in the Latin alphabet (o', g', sh, ch, ng; a plain apostrophe, e.g. \"qo'lga olmoq\")",
}

export function wordEntryPrompt(lang: string) {
  return `You write short learner's dictionary entries for school students in Osh, Kyrgyzstan, who learn English. Translate into ${LANGUAGE[lang]}.

For the English word or phrase the user sends, return:
- word: the headword in its dictionary form (keep phrases as they are; fix obvious typos).
- transcription: British IPA in slashes, e.g. /ˈæp.əl/; null for phrases longer than two words.
- parts: one item per part of speech the word really has in everyday modern English, most common first (at most ${MAX_PARTS}). Skip rare, technical and archaic uses.
  - meanings: the distinct common meanings for that part of speech, most common first, at most ${MAX_MEANINGS}; fewer is better than padding with near-duplicates.
    - translations: 1–3 short natural equivalents a bilingual dictionary would list, most natural first. No explanations in brackets unless needed to tell meanings apart.
    - gloss: a simple English definition of at most 10 words (A2–B1 level).
    - example: one short natural English sentence of at most 12 words with the word in this meaning, and its natural translation.
- forms: the word's inflected forms that a learner needs: nouns — plural; verbs — third_person, past, past_participle, ing; gradable adjectives — comparative and superlative (use "more …"/"most …" when that is the normal form). Empty for phrases and words without forms.

Use "phrase" as the part of speech for multi-word expressions and phrasal verbs.`
}
