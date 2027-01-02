import { describe, expect, it, vi } from 'vite-plus/test'

vi.mock('@/lib/article/fetch', () => ({
  fetchAllArticles: vi.fn(async () => [
    { id: 'first-post', revisedAt: '2026-03-24T00:00:00.000Z' },
    { id: 'a&b', revisedAt: '2023-01-05T00:00:00.000Z' },
  ]),
}))

const { GET } = await import('../sitemap.xml')

const sitemap = async () => {
  const response = await GET({} as Parameters<typeof GET>[0])
  return { response, xml: await response.text() }
}

describe('GET /sitemap.xml', () => {
  it('excludes noindex /privacy-policy/ and encodes dynamic article URLs', async () => {
    const { response, xml } = await sitemap()

    expect(response.headers.get('content-type')).toBe('application/xml')
    expect(xml).toContain('<loc>https://yunosukeyoshino.com/</loc>')
    expect(xml).toContain('<loc>https://yunosukeyoshino.com/about/</loc>')
    expect(xml).toContain('<loc>https://yunosukeyoshino.com/article/first-post/</loc>')
    expect(xml).toContain('<loc>https://yunosukeyoshino.com/article/a%26b/</loc>')
    expect(xml).not.toContain('privacy-policy')
  })

  it('takes lastmod from the content revision, not the build date', async () => {
    const { xml } = await sitemap()

    expect(xml).toContain(
      '<loc>https://yunosukeyoshino.com/article/a%26b/</loc>\n    <lastmod>2023-01-05T00:00:00.000Z</lastmod>'
    )
    expect(xml).not.toContain(new Date().toISOString().slice(0, 10))
  })
})
