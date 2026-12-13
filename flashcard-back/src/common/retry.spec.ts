import { withRetry } from './retry'

const transient = new Error('transient')
const fatal = new Error('fatal')
const retryable = (e: unknown) => e === transient

describe('withRetry', () => {
  it('повторяет временную ошибку и возвращает результат', async () => {
    const fn = jest
      .fn<Promise<string>, [number]>()
      .mockRejectedValueOnce(transient)
      .mockRejectedValueOnce(transient)
      .mockResolvedValue('ok')
    await expect(withRetry(fn, { delays: [1, 1, 1], retryable })).resolves.toBe('ok')
    expect(fn).toHaveBeenCalledTimes(3)
    expect(fn.mock.calls.map((c) => c[0])).toEqual([1, 2, 3])
  })

  it('не повторяет ошибку, после которой повтор бесполезен', async () => {
    const fn = jest.fn().mockRejectedValue(fatal)
    await expect(withRetry(fn, { delays: [1, 1], retryable })).rejects.toBe(fatal)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('сдаётся, когда паузы закончились', async () => {
    const fn = jest.fn().mockRejectedValue(transient)
    const onRetry = jest.fn<void, [unknown, number, number]>()
    await expect(withRetry(fn, { delays: [1, 2], retryable, onRetry })).rejects.toBe(transient)
    expect(fn).toHaveBeenCalledTimes(3)
    expect(onRetry.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      [1, 1],
      [2, 2],
    ])
  })

  it('не начинает повтор, который не успеет до дедлайна', async () => {
    const fn = jest.fn().mockRejectedValue(transient)
    const deadline = Date.now() + 1_000
    await expect(
      withRetry(fn, { delays: [1, 1], retryable, deadline, minAttemptMs: 5_000 }),
    ).rejects.toBe(transient)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
