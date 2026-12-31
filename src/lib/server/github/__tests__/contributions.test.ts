import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadContributions } from '../contributions'

const day = {
  date: '2026-12-31',
  weekday: 4,
  contributionCount: 3,
  contributionLevel: 'SECOND_QUARTILE',
}
const calendar = { totalContributions: 3, weeks: [{ contributionDays: [day] }] }
const success = { data: { user: { contributionsCollection: { contributionCalendar: calendar } } } }

const respondWith = (body: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(body, { status }))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('loadContributions', () => {
  it('トークンがなければ GitHub に問い合わせない', async () => {
    const fetchSpy = respondWith(success)
    await expect(loadContributions(undefined)).resolves.toEqual({
      kind: 'unavailable',
      reason: 'missing-token',
    })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('カレンダーを返す', async () => {
    respondWith(success)
    await expect(loadContributions('token')).resolves.toEqual({ kind: 'available', calendar })
  })

  it.each([
    ['HTTP エラー', () => respondWith({ message: 'Bad credentials' }, 401)],
    ['GraphQL エラー', () => respondWith({ errors: [{ message: 'rate limited' }] })],
    ['通信失敗', () => vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))],
  ])('%s は unavailable になる', async (_name, arrange) => {
    arrange()
    await expect(loadContributions('token')).resolves.toEqual({
      kind: 'unavailable',
      reason: 'request-failed',
    })
  })

  it('成功した結果だけをキャッシュし、次回は再利用する', async () => {
    const store = new Map<string, Response>()
    vi.stubGlobal('caches', {
      open: async () => ({
        match: async (key: string) => store.get(key)?.clone(),
        put: async (key: string, response: Response) => void store.set(key, response),
      }),
    })

    respondWith({ errors: [] }, 500)
    await loadContributions('token')
    expect(store.size).toBe(0)

    const fetchSpy = respondWith(success)
    fetchSpy.mockClear()
    await loadContributions('token')
    await expect(loadContributions('token')).resolves.toEqual({ kind: 'available', calendar })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })
})
