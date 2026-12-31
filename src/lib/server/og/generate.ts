import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { renderArticleOgPng } from './render'

export interface ArticleOgTarget {
  readonly id: string
  readonly title: string
}

interface MicroCmsTitleListResponse {
  readonly contents: readonly ArticleOgTarget[]
  readonly totalCount: number
  readonly limit: number
}

const PAGE_LIMIT = 100
const SAFE_SLUG_PATTERN = /^[a-zA-Z0-9_-]+$/

function isMicroCmsTitleListResponse(value: unknown): value is MicroCmsTitleListResponse {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    Array.isArray(record.contents) &&
    typeof record.totalCount === 'number' &&
    typeof record.limit === 'number'
  )
}

/**
 * microCMS から全記事の id と title をページネーション取得する。
 */
export async function fetchArticleOgTargets(config: {
  readonly serviceDomain: string
  readonly apiKey: string
}): Promise<ArticleOgTarget[]> {
  const targets: ArticleOgTarget[] = []
  let offset = 0
  let totalCount = Number.POSITIVE_INFINITY

  while (offset < totalCount) {
    const url = new URL(`https://${config.serviceDomain}/api/v1/blogs`)
    url.searchParams.set('fields', 'id,title')
    url.searchParams.set('limit', String(PAGE_LIMIT))
    url.searchParams.set('offset', String(offset))

    // eslint-disable-next-line no-await-in-loop -- paginated fetch depends on prior total
    const response = await fetch(url.toString(), {
      headers: { 'X-MICROCMS-API-KEY': config.apiKey },
    })
    if (!response.ok) {
      throw new Error(`microCMS API error: ${response.status} ${response.statusText}`)
    }

    // eslint-disable-next-line no-await-in-loop -- part of paginated fetch
    const json: unknown = await response.json()
    if (!isMicroCmsTitleListResponse(json)) {
      throw new Error('Unexpected microCMS response shape')
    }

    targets.push(...json.contents)
    totalCount = json.totalCount
    if (json.contents.length === 0) break
    offset += json.limit || PAGE_LIMIT
  }

  return targets
}

/**
 * 指定ディレクトリへ各記事の OGP PNG (<id>.png) を書き出す。
 */
export async function generateArticleOgImages(
  targets: readonly ArticleOgTarget[],
  outputDir: string,
  renderer: (title: string) => Promise<Uint8Array> = renderArticleOgPng
): Promise<number> {
  await mkdir(outputDir, { recursive: true })

  let written = 0
  for (const target of targets) {
    if (!SAFE_SLUG_PATTERN.test(target.id)) {
      throw new Error(`Unsafe article slug for OG image output: ${target.id}`)
    }
    // eslint-disable-next-line no-await-in-loop -- sequential to keep Google Fonts requests polite
    const png = await renderer(target.title)
    // eslint-disable-next-line no-await-in-loop -- writes match sequential rendering
    await writeFile(join(outputDir, `${target.id}.png`), png)
    written += 1
  }

  return written
}
