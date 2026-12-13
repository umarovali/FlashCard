import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { PARTS_OF_SPEECH } from '../common/constants'
import { TOPIC_KEYS, TOPICS_PROMPT, type TopicKey } from '../common/topics'
import { PrismaService } from '../prisma/prisma.service'
import { withRetry } from '../common/retry'
import {
  normalizeEntry,
  WordEntrySchema,
  wordEntryPrompt,
  type WordEntry,
} from '../words/word-entry.schema'

const ScannedCardSchema = z.object({
  number: z
    .number()
    .int()
    .describe('Номер слова, как напечатан; если номеров нет — порядковый, с 1'),
  word: z.string(),
  transcription: z.string().nullable(),
  partOfSpeech: z.enum(PARTS_OF_SPEECH),
  unit: z.string().nullable(),
  topic: z.enum(TOPIC_KEYS),
  translation: z.object({
    ru: z.string(),
    kg: z.string(),
    uz: z.string(),
  }),
})

export const ScanResultSchema = z.object({
  title: z.string(),
  cards: z.array(ScannedCardSchema),
})

export type ScannedCard = z.infer<typeof ScannedCardSchema>
export type ScanResult = z.infer<typeof ScanResultSchema>

const TopicResultSchema = z.object({
  results: z.array(z.object({ id: z.number().int(), topic: z.enum(TOPIC_KEYS) })),
})

export const TOPIC_PROMPT = `You sort English vocabulary into topics for school students' flashcards. For every word choose the one topic from the list that the word is most about. Use "general" when no topic clearly fits — do not force abstract words into a topic.

Topics:
${TOPICS_PROMPT}`

/** Вердикт по одному ответу диктанта: верно, верно с опечаткой, неверно */
export const VERDICTS = ['correct', 'typo', 'wrong'] as const
export type Verdict = (typeof VERDICTS)[number]

const GradeResultSchema = z.object({
  results: z.array(z.object({ id: z.number().int(), verdict: z.enum(VERDICTS) })),
})

/** Ответ, который не совпал с переводом из карточки: его смотрит модель */
export interface AnswerToGrade {
  id: number
  /** Английское слово с карточки */
  word: string
  /** Язык, на котором ученик писал перевод */
  lang: 'ru' | 'kg' | 'uz'
  /** Перевод из карточки (1–3 варианта через запятую) */
  expected: string
  answer: string
}

const LANG_NAMES = { ru: 'Russian', kg: 'Kyrgyz', uz: 'Uzbek' } as const

export const GRADE_PROMPT = `You check a vocabulary dictation for school students in Osh, Kyrgyzstan. For each item the student saw an English word and typed its translation. The flashcard translation is given as a reference, but it is not the only correct answer.

Return a verdict for every item:
- "correct": the answer means the same as the English word in a common sense — a synonym, another valid translation, a different grammatical form (plural, infinitive vs. imperative, gender) or missing/extra particles still count.
- "typo": the student clearly meant a correct translation but misspelled it (a missing or wrong letter, a wrong script letter, keyboard slip).
- "wrong": a different meaning, an unrelated word, a translation of a different English word, or text in a wrong language.

Be fair but not generous: if the meaning is only loosely related (e.g. "small" for "tiny" is fine, "cat" for "dog" is wrong), decide by whether a teacher would accept it.`

export const SYSTEM_PROMPT = `You turn photos of English vocabulary lists (dictionary pages, textbook word lists, handwritten notes) into flashcards for school students in Osh, Kyrgyzstan. Their main language is Russian; many also speak Kyrgyz or Uzbek.

For every English vocabulary entry visible in the photo, return one card:
- number: the entry number as printed. If entries are not numbered, number them in reading order starting from 1.
- word: the English word or phrase exactly as it should be learned (fix obvious OCR mistakes, keep multi-word phrases together, no article unless part of a fixed phrase).
- transcription: IPA in slashes, e.g. /ˈbjuːtɪfəl/. Use the printed one if present, otherwise give the standard British pronunciation.
- partOfSpeech: "noun", "verb", "adjective", "phrase" (multi-word expressions, phrasal verbs, idioms) or "other" (adverbs, prepositions, pronouns, conjunctions, numerals, interjections).
- unit: the unit or lesson number if the page shows one (e.g. "3"), otherwise null.
- translation.ru: a short natural Russian translation, 1–3 variants separated by commas.
- translation.kg: the same meaning in Kyrgyz (Cyrillic script).
- translation.uz: the same meaning in Uzbek, always in the Latin alphabet (o', g', sh, ch, ng; a plain apostrophe, e.g. "qo'lga olmoq", "ma'no").

Printed translations win. Dictionary pages and teachers' word lists often print a translation next to each word — in Russian, Kyrgyz or Uzbek, sometimes in two of them. The teacher checks students against that printed translation, so:
- copy every printed translation into its language field exactly as printed: keep the printed variants and their order, fix only obvious OCR mistakes, do not replace them with synonyms you like better;
- Uzbek printed in Cyrillic (e.g. "қўлга олмоқ"): transliterate it to the Uzbek Latin alphabet ("qo'lga olmoq") — keep the same words, only change the script;
- translate the languages that are not printed from the printed meaning, not from the English word alone. Example: "capture" printed as "брать в плен" → Kyrgyz and Uzbek must also mean "take prisoner", not "screen capture";
- if the page prints no translation for an entry, translate the English word yourself.
- topic: the one topic from the list below that the word is most about. Use "general" when no topic clearly fits — do not force abstract words into a topic.

Topics:
${TOPICS_PROMPT}

title: a short title for this set based on the page heading (e.g. "Unit 3 — Food"); if there is no heading, a short descriptive title in Russian.

Skip page headers, example sentences, exercise instructions and page numbers. If the photo contains no English vocabulary, return an empty cards array.`

/** Цены Anthropic, $ за 1 млн токенов (thinking-токены входят в output) */
const PRICE_PER_MTOK: Record<string, { input: number; output: number }> = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name)
  // Сервер в РФ: Claude API оттуда недоступен, запросы идут через Vercel
  // (ANTHROPIC_BASE_URL=https://<сайт>/claude — SDK читает его сам). Vercel пропускает
  // только запросы с секретным заголовком CLAUDE_PROXY_SECRET — чужим прокси не воспользоваться.
  private readonly client = new Anthropic({
    defaultHeaders: process.env.CLAUDE_PROXY_SECRET
      ? { 'x-proxy-secret': process.env.CLAUDE_PROXY_SECRET }
      : undefined,
  })
  private readonly model: string

  constructor(
    config: ConfigService,
    private prisma: PrismaService,
  ) {
    // Haiku: ~0.25 сома за фото на 30 слов (Opus — ~9 сомов)
    this.model = config.get('CLAUDE_MODEL') ?? 'claude-haiku-5-5'
  }

  /**
   * Карточки с фото страницы. Связь с Claude идёт через прокси и иногда пропадает на десятки секунд,
   * поэтому временные сбои повторяем сами, пока ученик видит «ИИ читает страницу…».
   * attempt (если передан) — сколько попыток ушло и почему не получилось: для статистики сканов.
   */
  async extractCards(
    image: Buffer,
    range: { from?: number; to?: number } = {},
    userId?: string,
    attempt: ScanAttempt = { count: 0 },
  ): Promise<ScanResult> {
    const rangeHint =
      range?.from || range?.to
        ? `Only include entries numbered from ${range.from ?? 1} to ${range.to ?? 'the end'} (inclusive).`
        : 'Include all entries on the page.'

    const deadline = Date.now() + SCAN_BUDGET_MS
    const response = await withRetry(
      (n) => {
        attempt.count = n
        return this.client.beta.messages.parse(
          {
            model: this.model,
            max_tokens: 16000,
            // Запасная модель при отказе есть только у Opus/Sonnet; Haiku на fallbacks отвечает 400
            ...(this.model.startsWith('claude-haiku')
              ? {}
              : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
            output_config: {
              // low: на тесте качество то же, что medium, но быстрее (17 с против 22 с)
              effort: 'low',
              format: betaZodOutputFormat(ScanResultSchema),
            },
            system: SYSTEM_PROMPT,
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'image',
                    source: {
                      type: 'base64',
                      media_type: 'image/jpeg',
                      data: image.toString('base64'),
                    },
                  },
                  { type: 'text', text: `Make flashcards from this page. ${rangeHint}` },
                ],
              },
            ],
          },
          // Повторяем сами (паузы длиннее, чем у SDK); попытка не дольше оставшегося времени
          { maxRetries: 0, timeout: Math.max(5_000, deadline - Date.now()) },
        )
      },
      {
        delays: SCAN_RETRY_DELAYS_MS,
        retryable: isTransientAiError,
        deadline,
        minAttemptMs: MIN_SCAN_ATTEMPT_MS,
        onRetry: (error, n, delay) =>
          this.logger.warn(
            `Scan attempt ${n} failed (${describeAiError(error)}), retrying in ${delay / 1000}s`,
          ),
      },
    ).catch((error: unknown) => {
      attempt.detail = describeAiError(error)
      return this.toHttpError(error)
    })

    this.logCost('scan', userId, response.model, response.usage)

    if (response.stop_reason === 'refusal') {
      throw new UnprocessableEntityException({
        code: 'REFUSED',
        message: 'Could not process this image',
      })
    }
    if (response.stop_reason === 'max_tokens' || !response.parsed_output) {
      this.logger.warn(`Scan not parsed, stop_reason=${response.stop_reason}`)
      throw new UnprocessableEntityException({
        code: 'TOO_MANY_WORDS',
        message: 'Too many words on one photo — set a smaller range',
      })
    }

    return response.parsed_output
  }

  /**
   * Проверка ответов диктанта по смыслу: синонимы, другие формы слова, опечатки.
   * Вызывается только для ответов, которые не совпали с карточкой при простой проверке.
   * Возвращает вердикт по id; при любой ошибке модели — пустую карту (ответы останутся «неверно»).
   */
  async gradeAnswers(items: AnswerToGrade[], userId?: string): Promise<Map<number, Verdict>> {
    if (!items.length) return new Map()
    const list = items.map(({ lang, ...item }) => ({ ...item, language: LANG_NAMES[lang] }))

    try {
      const response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 4000,
        output_config: { effort: 'low', format: betaZodOutputFormat(GradeResultSchema) },
        system: GRADE_PROMPT,
        messages: [{ role: 'user', content: JSON.stringify(list) }],
      })
      this.logCost('grade', userId, response.model, response.usage)
      const ids = new Set(items.map((i) => i.id))
      return new Map(
        (response.parsed_output?.results ?? [])
          .filter((r) => ids.has(r.id))
          .map((r) => [r.id, r.verdict]),
      )
    } catch (error) {
      this.logger.warn(`Grading failed, keeping local verdicts: ${(error as Error).message}`)
      return new Map()
    }
  }

  /**
   * Темы для слов без фото — для карточек, созданных до появления тем.
   * Возвращает тему по id; слова, по которым модель не ответила, в карту не попадают.
   */
  async classifyTopics(
    words: { id: number; word: string; translation: string }[],
    userId?: string,
  ): Promise<Map<number, TopicKey>> {
    if (!words.length) return new Map()
    const response = await this.client.beta.messages
      .parse({
        model: this.model,
        max_tokens: 8000,
        output_config: { effort: 'low', format: betaZodOutputFormat(TopicResultSchema) },
        system: TOPIC_PROMPT,
        messages: [{ role: 'user', content: JSON.stringify(words) }],
      })
      .catch((error: unknown) => this.toHttpError(error))
    this.logCost('topics', userId, response.model, response.usage)
    return new Map((response.parsed_output?.results ?? []).map((r) => [r.id, r.topic]))
  }

  /**
   * Словарная статья для «Подробнее»: все части речи, значения с переводами, примеры, формы.
   * Короткие сбои связи повторяем — ученик в это время видит загрузку.
   */
  async wordEntry(word: string, lang: string, userId?: string): Promise<WordEntry> {
    const deadline = Date.now() + WORD_BUDGET_MS
    const response = await withRetry(
      () =>
        this.client.beta.messages.parse(
          {
            model: this.model,
            max_tokens: 8000,
            output_config: { effort: 'low', format: betaZodOutputFormat(WordEntrySchema) },
            system: wordEntryPrompt(lang),
            messages: [{ role: 'user', content: word }],
          },
          // Обычно статья готова за 2–5 с; дольше — значит, связь повисла
          {
            maxRetries: 0,
            timeout: Math.min(WORD_ATTEMPT_MS, Math.max(5_000, deadline - Date.now())),
          },
        ),
      {
        delays: WORD_RETRY_DELAYS_MS,
        retryable: isTransientAiError,
        deadline,
        minAttemptMs: 8_000,
        onRetry: (error, attempt, delay) =>
          this.logger.warn(
            `Word entry attempt ${attempt} failed (${describeAiError(error)}), retry in ${delay} ms`,
          ),
      },
    ).catch((error: unknown) => this.toHttpError(error))
    this.logCost('word', userId, response.model, response.usage)
    if (!response.parsed_output) {
      throw new BadGatewayException({ code: 'AI_UNAVAILABLE', message: 'Empty dictionary entry' })
    }
    return normalizeEntry(response.parsed_output)
  }

  /** Токены и цена каждого запроса: в лог и в базу — из базы расходы видны в аналитике */
  private logCost(
    kind: 'scan' | 'grade' | 'topics' | 'word',
    userId: string | undefined,
    model: string,
    usage: { input_tokens: number; output_tokens: number },
  ) {
    const price = PRICE_PER_MTOK[model]
    const costUsd = price
      ? (usage.input_tokens * price.input + usage.output_tokens * price.output) / 1e6
      : 0
    const cost = price ? `$${costUsd.toFixed(4)}` : 'unknown price'
    this.logger.log(
      `${kind} ${model}: input ${usage.input_tokens} tok, output ${usage.output_tokens} tok → ${cost}`,
    )
    // Не ждём и не роняем ответ ученику, если запись не удалась
    this.prisma.aiUsage
      .create({
        data: {
          kind,
          userId,
          model,
          inputTokens: usage.input_tokens,
          outputTokens: usage.output_tokens,
          costUsd,
        },
      })
      .catch((error: unknown) =>
        this.logger.warn(`AI usage not saved: ${(error as Error).message}`),
      )
  }

  /** Ошибки SDK → понятные HTTP-ошибки с кодом для фронта */
  private toHttpError(error: unknown): never {
    if (error instanceof Anthropic.AuthenticationError) {
      this.logger.error('Anthropic auth failed — check ANTHROPIC_API_KEY')
      throw new ServiceUnavailableException({
        code: 'AI_UNAVAILABLE',
        message: 'AI service is not configured',
      })
    }
    // Не достучались до Claude (прокси, связь сервера) — это не перегрузка и не ошибка в фото
    if (error instanceof Anthropic.APIConnectionError) {
      this.logger.error(`Anthropic unreachable: ${describeAiError(error)}`)
      throw new ServiceUnavailableException({
        code: 'AI_UNREACHABLE',
        message: 'Cannot reach AI service, try again in a few minutes',
      })
    }
    if (error instanceof Anthropic.RateLimitError || isOverloaded(error)) {
      this.logger.warn(`Anthropic busy: ${describeAiError(error)}`)
      throw new ServiceUnavailableException({
        code: 'AI_BUSY',
        message: 'AI service is busy, try again in a minute',
      })
    }
    if (error instanceof Anthropic.APIError) {
      this.logger.error(`Anthropic API error ${error.status}: ${error.message}`)
      throw new BadGatewayException({ code: 'AI_UNAVAILABLE', message: 'AI service error' })
    }
    throw error
  }
}

/** Как долго ждём скан целиком: браузер и nginx ждут 120 с, нужен запас на ответ */
const SCAN_BUDGET_MS = 100_000
/** Паузы между повторами скана: сбои связи через прокси длятся от секунд до минуты */
const SCAN_RETRY_DELAYS_MS = [2_000, 5_000, 10_000, 20_000]
/** «Подробнее»: ученик ждёт на экране, поэтому повторов меньше, чем у скана */
const WORD_RETRY_DELAYS_MS = [1_500, 4_000]
/** Дольше ученик ждать не станет: лучше честно сказать «нет связи» и дать кнопку «Повторить» */
const WORD_BUDGET_MS = 40_000
const WORD_ATTEMPT_MS = 20_000
/** Скан идёт 15–40 с: если до конца бюджета меньше — повтор не успеет, сразу отвечаем ошибкой */
const MIN_SCAN_ATTEMPT_MS = 20_000

/** Попытки одного скана: сколько раз обращались к Claude и чем кончилась последняя неудача */
export interface ScanAttempt {
  count: number
  detail?: string
}

/** Claude перегружен (529) — то же, что «занят», просто другой код */
const isOverloaded = (error: unknown) => error instanceof Anthropic.APIError && error.status === 529

/** Временный сбой: нет связи, таймаут, лимит запросов, ошибка на стороне Claude — стоит повторить */
export function isTransientAiError(error: unknown) {
  if (error instanceof Anthropic.APIConnectionError) return true // в т.ч. таймаут
  if (!(error instanceof Anthropic.APIError)) return false
  return error.status === 429 || (error.status !== undefined && error.status >= 500)
}

/** Коротко для журнала и админки: «connection: Connection error.», «529: Overloaded» */
export function describeAiError(error: unknown) {
  if (error instanceof Anthropic.APIConnectionTimeoutError) return 'timeout'
  if (error instanceof Anthropic.APIConnectionError) return `connection: ${error.message}`
  if (error instanceof Anthropic.APIError) return `${error.status}: ${error.message}`.slice(0, 300)
  return (error instanceof Error ? error.message : String(error)).slice(0, 300)
}
