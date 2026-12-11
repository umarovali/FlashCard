import { LANGS, type Lang } from './types'

// Без импортов React — этот файл используется и в серверном layout
export const LANG_COOKIE = 'flashcard-lang'

export const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang)
