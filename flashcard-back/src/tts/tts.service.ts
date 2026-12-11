import { BadGatewayException, Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createHash } from 'node:crypto'
import { PrismaService } from '../prisma/prisma.service'
import type { Accent } from './tts.dto'

/** Голоса Google Cloud по умолчанию — женские Neural2; другой можно задать в .env */
const DEFAULT_VOICES: Record<Accent, string> = {
  'en-GB': 'en-GB-Neural2-A',
  'en-US': 'en-US-Neural2-F',
}

/** Голос Google Переводчика: неофициальный адрес без ключа, отдаёт MP3 для en-GB и en-US */
const TRANSLATE_URL = 'https://translate.google.com/translate_tts'
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'

/**
 * Произношение слов MP3-файлом с сервера.
 * Голос телефона (speechSynthesis) работает не везде: во встроенном браузере Telegram
 * и на многих Android его нет. MP3 с сервера играет любой браузер.
 *
 * Источник: Google Cloud TTS, если задан GOOGLE_TTS_API_KEY, иначе — голос Google Переводчика.
 * Каждое слово запрашивается один раз и хранится в базе: повторы не ходят в Google вовсе,
 * поэтому даже если Переводчик когда-нибудь закроет доступ, уже сохранённые слова продолжат звучать.
 */
@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name)
  /** Одно и то же слово, запрошенное одновременно (класс на одном уроке), синтезируем один раз */
  private readonly inFlight = new Map<string, Promise<Uint8Array>>()

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
  ) {}

  private voice(accent: Accent, apiKey: string | undefined) {
    if (!apiKey) return `translate-${accent}`
    const custom = this.config.get<string>(
      accent === 'en-GB' ? 'GOOGLE_TTS_VOICE_GB' : 'GOOGLE_TTS_VOICE_US',
    )
    return custom || DEFAULT_VOICES[accent]
  }

  async audio(text: string, accent: Accent): Promise<Uint8Array> {
    const clean = text.replace(/\s+/g, ' ').trim()
    const apiKey = this.config.get<string>('GOOGLE_TTS_API_KEY')
    const voice = this.voice(accent, apiKey)
    // Голос входит в ключ: смена голоса в .env не отдаст старые записи
    const key = createHash('sha1').update(`${voice}|${clean.toLowerCase()}`).digest('hex')

    const saved = await this.prisma.ttsAudio.findUnique({ where: { key }, select: { audio: true } })
    if (saved) return saved.audio

    let job = this.inFlight.get(key)
    if (!job) {
      job = (
        apiKey ? this.synthesize(apiKey, clean, accent, voice) : this.fromTranslate(clean, accent)
      )
        .then(async (audio) => {
          await this.prisma.ttsAudio.upsert({
            where: { key },
            create: { key, accent, text: clean, audio },
            update: {},
          })
          return audio
        })
        .finally(() => this.inFlight.delete(key))
      this.inFlight.set(key, job)
    }
    return job
  }

  private async fromTranslate(text: string, accent: Accent) {
    const url = `${TRANSLATE_URL}?${new URLSearchParams({ ie: 'UTF-8', client: 'tw-ob', tl: accent, q: text })}`
    let res: Response
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': BROWSER_UA },
        signal: AbortSignal.timeout(10_000),
      })
    } catch (e) {
      this.logger.error(`Google Translate TTS unreachable: ${(e as Error).message}`)
      throw new BadGatewayException({ code: 'TTS_FAILED', message: 'Text-to-speech failed' })
    }
    const type = res.headers.get('content-type') ?? ''
    if (!res.ok || !type.startsWith('audio/')) {
      // Например, 429 — Google решил, что запросов слишком много; фронт скажет голосом телефона
      this.logger.error(`Google Translate TTS ${res.status} ${type}`)
      throw new BadGatewayException({ code: 'TTS_FAILED', message: 'Text-to-speech failed' })
    }
    return new Uint8Array(await res.arrayBuffer())
  }

  private async synthesize(apiKey: string, text: string, accent: Accent, voice: string) {
    let res: Response
    try {
      res = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey },
        body: JSON.stringify({
          input: { text },
          voice: { languageCode: accent, name: voice },
          // Чуть медленнее обычного — для учеников
          audioConfig: { audioEncoding: 'MP3', speakingRate: 0.9 },
        }),
        signal: AbortSignal.timeout(10_000),
      })
    } catch (e) {
      this.logger.error(`Google TTS unreachable: ${(e as Error).message}`)
      throw new BadGatewayException({ code: 'TTS_FAILED', message: 'Text-to-speech failed' })
    }
    if (!res.ok) {
      this.logger.error(`Google TTS ${res.status}: ${await res.text()}`)
      throw new BadGatewayException({ code: 'TTS_FAILED', message: 'Text-to-speech failed' })
    }
    const { audioContent } = (await res.json()) as { audioContent: string }
    return new Uint8Array(Buffer.from(audioContent, 'base64'))
  }
}
