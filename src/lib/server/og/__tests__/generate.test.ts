import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { fetchArticleOgTargets, generateArticleOgImages } from '../generate'

const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

describe('fetchArticleOgTargets', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('paginates microCMS id,title responses across multiple pages', async () => {
    const requestedUrls: URL[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(input instanceof Request ? input.url : input.toString())
      requestedUrls.push(url)
      const offset = Number(url.searchParams.get('offset') ?? '0')
      const limit = Number(url.searchParams.get('limit') ?? '100')
      const totalCount = 105
      const count = Math.max(0, Math.min(limit, totalCount - offset))
      const contents = Array.from({ length: count }, (_, i) => ({
        id: `post-${offset + i + 1}`,
        title: `Title ${offset + i + 1}`,
      }))
      return new Response(JSON.stringify({ contents, totalCount, offset, limit }), { status: 200 })
    })

    const targets = await fetchArticleOgTargets({
      serviceDomain: 'example.microcms.io',
      apiKey: 'secret-key',
    })

    expect(targets).toHaveLength(105)
    expect(requestedUrls).toHaveLength(2)
    expect(requestedUrls[0]?.searchParams.get('fields')).toBe('id,title')
    expect(requestedUrls[0]?.searchParams.get('limit')).toBe('100')
    expect(requestedUrls[1]?.searchParams.get('offset')).toBe('100')
  })
})

describe('generateArticleOgImages', () => {
  it('writes PNG files for each article slug into outputDir', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'og-gen-test-'))
    try {
      const count = await generateArticleOgImages(
        [
          { id: 'first-post', title: '最初の記事' },
          { id: 'second_post', title: '2つ目の記事' },
        ],
        dir,
        async () => PNG_SIGNATURE
      )

      expect(count).toBe(2)
      const bytes = new Uint8Array(await readFile(join(dir, 'first-post.png')))
      expect(Array.from(bytes)).toEqual(Array.from(PNG_SIGNATURE))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('rejects unsafe slugs containing path traversal characters', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'og-gen-test-'))
    try {
      await expect(
        generateArticleOgImages([{ id: '../escape', title: 'bad' }], dir, async () => PNG_SIGNATURE)
      ).rejects.toThrow(/Unsafe article slug/)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
