import axios from 'axios'
import { http } from '@/lib/api'
import { useAuth } from '@/store/auth'
import { useSettings, type Accent } from '@/store/settings'
import { track } from '@/lib/track'

/*
 * Произношение. Основной путь — MP3 с сервера (голос Google): играет в любом браузере,
 * включая встроенный в Telegram, где голоса телефона нет. Голос телефона (speechSynthesis) —
 * запасной путь: если сервер не смог получить звук или пропал интернет.
 */

/** Начало и конец звучания — чтобы, например, анимация «звуковой волны» шла ровно пока слышно слово */
export interface SpeakEvents {
  onStart?: () => void
  onEnd?: () => void
}

/** Номер последнего вызова speak(): запоздавший звук не должен перебить уже новое слово */
let calls = 0

// ---------- Звук с сервера ----------

/** Сервер ответил «озвучка не настроена» — до перезагрузки страницы не спрашиваем */
let serverDisabled = false

/** Готовые записи: ключ «акцент|слово» → blob-URL */
const recordings = new Map<string, Promise<string | null>>()

function fetchRecording(text: string, accent: Accent) {
  const key = `${accent}|${text.trim().toLowerCase()}`
  let job = recordings.get(key)
  if (!job) {
    job = http
      .get<Blob>('/tts', { params: { text, accent }, responseType: 'blob' })
      .then((res) => URL.createObjectURL(res.data))
      .catch((e: unknown) => {
        recordings.delete(key) // сбой сети — в следующий раз попробуем снова
        if (axios.isAxiosError(e) && e.response?.status === 503) serverDisabled = true
        return null
      })
    recordings.set(key, job)
  }
  return job
}

const canUseServer = () => !serverDisabled && !!useAuth.getState().token

/** Загрузить заранее (например, когда карточка появилась на экране) — тогда звук пойдёт сразу */
export function preloadSpeech(text: string, accent: Accent = useSettings.getState().accent) {
  if (typeof window !== 'undefined' && canUseServer()) void fetchRecording(text, accent)
}

let player: HTMLAudioElement | null = null
/** Тишина: iPhone разрешает звук только плееру, запущенному прямо в нажатии */
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='

function getPlayer() {
  if (!player) {
    player = new Audio()
    player.preload = 'auto'
  }
  return player
}

/** Вызывать синхронно в обработчике нажатия, до любых await */
function unlockPlayer() {
  const audio = getPlayer()
  if (audio.dataset.unlocked) return
  audio.dataset.unlocked = '1'
  audio.src = SILENCE
  audio.play().catch(() => {})
}

/** onEnd звучащей записи: при остановке ради нового слова тоже сообщаем «закончил» */
let endRecording: (() => void) | null = null

function stopAll() {
  const end = endRecording
  endRecording = null
  end?.()
  if (player) {
    player.onplaying = player.onended = player.onerror = null
    player.pause()
  }
  if (supported() && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
    window.speechSynthesis.cancel()
  }
}

async function playRecording(call: number, text: string, accent: Accent, events: SpeakEvents) {
  const url = await fetchRecording(text, accent)
  if (call !== calls) return
  if (!url) return speakWithDevice(call, text, accent, events)

  const audio = getPlayer()
  let started = false
  const finish = () => {
    if (endRecording !== finish) return
    endRecording = null
    events.onEnd?.()
  }
  // Файл не проигрался — пробуем голосом телефона
  const fallback = () => {
    if (call !== calls || started) return finish()
    endRecording = null
    speakWithDevice(call, text, accent, events)
  }
  endRecording = finish
  audio.onplaying = () => {
    if (!started) track('speak', { source: 'server', accent })
    started = true
    events.onStart?.()
  }
  audio.onended = finish
  audio.onerror = fallback
  audio.src = url
  audio.play().catch(fallback)
}

// ---------- Голос телефона ----------

const supported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

// Список голосов браузер отдаёт не сразу: загружаем заранее, чтобы первое нажатие не ждало
let voices: SpeechSynthesisVoice[] = []
if (supported()) {
  const load = () => (voices = window.speechSynthesis.getVoices())
  load()
  window.speechSynthesis.addEventListener('voiceschanged', load)
}

/**
 * Голос с нужным акцентом. Сначала — встроенные в устройство: они начинают говорить сразу,
 * а сетевые (Google, Microsoft Online) сперва грузят звук из интернета — отсюда была задержка.
 */
function pickVoice(accent: Accent) {
  const sameAccent = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-') === accent
  const english = (v: SpeechSynthesisVoice) => v.lang.startsWith('en')
  return (
    voices.find((v) => v.localService && sameAccent(v)) ??
    voices.find((v) => v.localService && english(v)) ??
    voices.find(sameAccent) ??
    voices.find(english)
  )
}

/** Ссылка на текущую фразу: иначе Chrome может собрать её сборщиком мусора и оборвать звук */
let current: SpeechSynthesisUtterance | null = null

/** Через сколько мс считаем, что браузер потерял фразу (так бывает при самом первом вызове) */
const START_TIMEOUT = 700

function utter(text: string, accent: Accent, events: SpeakEvents, onStarted: () => void) {
  const synth = window.speechSynthesis
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = accent
  const voice = pickVoice(accent)
  if (voice) utterance.voice = voice
  utterance.onstart = () => {
    onStarted()
    track('speak', { source: 'device', accent, voice: voice?.name })
    events.onStart?.()
  }
  utterance.onend = utterance.onerror = () => {
    if (current === utterance) current = null
    events.onEnd?.()
  }
  current = utterance
  // Иногда синтезатор «залипает» на паузе — тогда speak() молчит
  if (synth.paused) synth.resume()
  synth.speak(utterance)
}

/**
 * Первый вызов после загрузки страницы Chrome иногда молча теряет: голоса ещё не загружены.
 * Если звук не начался, повторяем один раз, когда голоса появятся.
 */
function speakWithDevice(call: number, text: string, accent: Accent, events: SpeakEvents) {
  if (!supported()) return events.onEnd?.()
  const synth = window.speechSynthesis
  // cancel() без нужды в Chrome иногда притормаживает следующий speak()
  if (synth.speaking || synth.pending) synth.cancel()

  let started = false
  const markStarted = () => (started = true)
  utter(text, accent, events, markStarted)

  setTimeout(() => {
    if (call !== calls || started || synth.speaking) return
    voices = synth.getVoices()
    synth.cancel()
    utter(text, accent, events, markStarted)
  }, START_TIMEOUT)
}

// ---------- Общий вход ----------

/** Произнести слово; акцент — из настроек профиля */
export function speak(text: string, accent: Accent = useSettings.getState().accent, events: SpeakEvents = {}) {
  if (typeof window === 'undefined') return
  const call = ++calls
  stopAll()
  if (canUseServer()) {
    unlockPlayer()
    void playRecording(call, text, accent, events)
  } else {
    speakWithDevice(call, text, accent, events)
  }
}
