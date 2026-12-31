import { describe, expect, it, vi } from 'vite-plus/test'

vi.mock('@/infrastructure/di', () => ({
  useCases: {
    getAllBlogIds: {
      execute: vi.fn(async () => ['first-post', 'a&b']),
    },
  },
}))

const { GET } = await import('../sitemap.xml')

describe('GET /sitemap.xml', () => {
  it('excludes noindex /privacy-policy/ and encodes dynamic article URLs', async () => {
    const response = await GET({} as Parameters<typeof GET>[0])
    const xml = await response.text()

    expect(response.headers.get('content-type')).toBe('application/xml')
    expect(xml).toContain('<loc>https://yunosukeyoshino.com/</loc>')
    expect(xml).toContain('<loc>https://yunosukeyoshino.com/about/</loc>')
    expect(xml).toContain('<loc>https://yunosukeyoshino.com/article/first-post/</loc>')
    expect(xml).toContain('<loc>https://yunosukeyoshino.com/article/a%26b/</loc>')
    expect(xml).not.toContain('privacy-policy')
  })
})
