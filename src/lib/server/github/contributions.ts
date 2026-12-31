import { z } from 'zod'

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql'
const GITHUB_LOGIN = 'YunosukeYoshino'
const CACHE_NAME = 'github-contributions'
const CACHE_KEY = `https://cache.internal/github-contributions/${GITHUB_LOGIN}`
const CACHE_TTL_SECONDS = 6 * 60 * 60
const REQUEST_TIMEOUT_MS = 5_000

const QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount contributionLevel } }
      }
    }
  }
}`

const calendarSchema = z.object({
  totalContributions: z.number(),
  weeks: z.array(
    z.object({
      contributionDays: z.array(
        z.object({
          date: z.string(),
          weekday: z.number().int().min(0).max(6),
          contributionCount: z.number(),
          contributionLevel: z.enum([
            'NONE',
            'FIRST_QUARTILE',
            'SECOND_QUARTILE',
            'THIRD_QUARTILE',
            'FOURTH_QUARTILE',
          ]),
        })
      ),
    })
  ),
})

const responseSchema = z.object({
  data: z.object({
    user: z.object({
      contributionsCollection: z.object({ contributionCalendar: calendarSchema }),
    }),
  }),
})

export type ContributionCalendar = z.infer<typeof calendarSchema>
export type ContributionLevel =
  ContributionCalendar['weeks'][number]['contributionDays'][number]['contributionLevel']

export type Contributions =
  | { kind: 'available'; calendar: ContributionCalendar }
  | { kind: 'unavailable'; reason: 'missing-token' | 'request-failed' }

async function openCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null
  try {
    return await caches.open(CACHE_NAME)
  } catch {
    return null
  }
}

async function readCache(cache: Cache): Promise<ContributionCalendar | null> {
  try {
    const cached = await cache.match(CACHE_KEY)
    if (!cached) return null
    return calendarSchema.safeParse(await cached.json()).data ?? null
  } catch {
    return null
  }
}

async function writeCache(cache: Cache, calendar: ContributionCalendar): Promise<void> {
  try {
    await cache.put(
      CACHE_KEY,
      Response.json(calendar, {
        headers: { 'Cache-Control': `max-age=${CACHE_TTL_SECONDS}` },
      })
    )
  } catch {
    return
  }
}

async function requestCalendar(token: string): Promise<ContributionCalendar | null> {
  try {
    const response = await fetch(GRAPHQL_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'portfolio-site',
      },
      body: JSON.stringify({ query: QUERY, variables: { login: GITHUB_LOGIN } }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const parsed = responseSchema.safeParse(await response.json())
    return parsed.data?.data.user.contributionsCollection.contributionCalendar ?? null
  } catch {
    return null
  }
}

export async function loadContributions(token: string | undefined): Promise<Contributions> {
  if (!token) return { kind: 'unavailable', reason: 'missing-token' }

  const cache = await openCache()
  const cached = cache ? await readCache(cache) : null
  if (cached) return { kind: 'available', calendar: cached }

  const calendar = await requestCalendar(token)
  if (!calendar) return { kind: 'unavailable', reason: 'request-failed' }

  if (cache) await writeCache(cache, calendar)
  return { kind: 'available', calendar }
}
