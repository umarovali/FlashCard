export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface RetryOptions {
  /** Паузы перед повторами, мс. Сколько пауз — столько повторов после первой попытки */
  delays: number[]
  /** Есть ли смысл повторять после этой ошибки (нет связи, сервис перегружен) */
  retryable: (error: unknown) => boolean
  /** Момент (Date.now()), после которого ответ уже никому не нужен — например, браузер перестанет ждать */
  deadline?: number
  /** Сколько нужно одной попытке: если после паузы до дедлайна останется меньше — не повторяем */
  minAttemptMs?: number
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void
}

/**
 * Повтор операции при временных сбоях. fn получает номер попытки (с 1).
 * Последняя ошибка уходит наружу как есть.
 */
export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn(attempt)
    } catch (error) {
      const delay = options.delays[attempt - 1]
      if (delay === undefined || !options.retryable(error)) throw error
      if (options.deadline !== undefined) {
        const left = options.deadline - Date.now() - delay
        if (left < (options.minAttemptMs ?? 0)) throw error
      }
      options.onRetry?.(error, attempt, delay)
      await sleep(delay)
    }
  }
}
