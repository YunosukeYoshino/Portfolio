import { describe, expect, it, vi } from 'vite-plus/test'

const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

vi.mock('astro:content', () => ({
  getCollection: vi.fn(async () => [{ id: 'post-1', data: { title: 'テスト記事タイトル' } }]),
}))

vi.mock('@/lib/server/og/render', () => ({
  renderArticleOgPng: vi.fn(async () => PNG_SIGNATURE),
}))

const { GET, getStaticPaths, prerender } = await import('../[slug].png')

describe('GET /og/[slug].png', () => {
  it('is statically prerendered for all articles', async () => {
    expect(prerender).toBe(true)

    const paths = await getStaticPaths()
    expect(paths).toEqual([
      {
        params: { slug: 'post-1' },
        props: { title: 'テスト記事タイトル' },
      },
    ])
  })

  it('returns PNG bytes with image/png Content-Type', async () => {
    const response = await GET({
      props: { title: 'テスト記事タイトル' },
    } as never)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect(Array.from(bytes.slice(0, 8))).toEqual(Array.from(PNG_SIGNATURE))
  })
})
