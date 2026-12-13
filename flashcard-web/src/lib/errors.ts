import axios from 'axios'
import type { TFunction } from 'i18next'

/** Код ошибки от сервера ({ code: 'OTP_INVALID' } и т.п.), если он есть */
export function errorCode(error: unknown): string | undefined {
  return axios.isAxiosError(error) ? (error.response?.data as { code?: string } | undefined)?.code : undefined
}

/** Сервер не ответил совсем (а не вернул ошибку): нет интернета, VPN, таймаут */
export function isNetworkError(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response
}

/** Сервер присылает { code } — переводим его; иначе общий текст по статусу */
export function errorMessage(error: unknown, t: TFunction): string {
  if (!axios.isAxiosError(error)) return t('errors.unknown')
  if (!error.response) {
    return error.code === 'ECONNABORTED' ? t('errors.timeout') : t('errors.network')
  }

  const { status, data } = error.response
  const code = (data as { code?: string } | undefined)?.code
  if (code) return t(`errors.${code}`, { defaultValue: t('errors.unknown') })

  if (status === 429) return t('errors.tooMany')
  if (status === 413) return t('errors.BAD_IMAGE')
  if (status >= 500) return t('errors.server')
  return t('errors.unknown')
}
