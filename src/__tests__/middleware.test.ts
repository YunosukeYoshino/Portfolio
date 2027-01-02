import { describe, expect, it, vi } from 'vite-plus/test'

// astro:middleware は vite.config.ts の resolve.alias で恒等 stub に解決される。
// 記事 markdown は microCMS に到達するため、ヘッダ検証には不要な依存を切る。
const { ARTICLE_MARKDOWN, getArticleMarkdownMock } = vi.hoisted(() => {
  const markdown = '# サンプル記事 1\n\npublished: 2026-07-26\n\n本文\n'
  return {
    ARTICLE_MARKDOWN: markdown,
    getArticleMarkdownMock: vi.fn(async (slug: string) =>
      slug === 'sample-blog-1' ? markdown : null
    ),
  }
})
vi.mock('@/lib/server/markdown/article', () => ({
  getArticleMarkdown: getArticleMarkdownMock,
}))

const { onRequest } = await import('@/middleware')

function contextFor(pathname: string, headers: Record<string, string> = {}) {
  const url = new URL(`https://yunosukeyoshino.com${pathname}`)
  return { request: new Request(url, { headers }), url }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Astro の MiddlewareHandler 引数を最小構成で模す
const invoke = (context: unknown, next: unknown) => (onRequest as any)(context, next)

describe('middleware の Vary / Cache-Control 付与', () => {
  it('Accept: text/markdown の / 応答に Vary: Accept を付ける', async () => {
    const response: Response = await invoke(
      contextFor('/', { accept: 'text/markdown' }),
      async () => new Response('unused')
    )

    expect(response.headers.get('content-type')).toContain('text/markdown')
    expect(response.headers.get('vary')).toBe('Accept')
  })

  it('Accept: text/markdown の記事詳細を markdown で返し Vary: Accept と Link を付ける', async () => {
    const response: Response = await invoke(
      contextFor('/article/sample-blog-1', { accept: 'text/markdown' }),
      async () => new Response('unused')
    )

    expect(response.headers.get('content-type')).toContain('text/markdown')
    expect(response.headers.get('vary')).toBe('Accept')
    expect(response.headers.get('link')).toContain('api-catalog')
    expect(response.headers.get('x-frame-options')).toBe('DENY')
    expect(await response.text()).toBe(ARTICLE_MARKDOWN)
  })

  it('/article/page や不正スラッグでは markdown 取得を呼ばずフォールバックする', async () => {
    getArticleMarkdownMock.mockClear()

    const pageRes: Response = await invoke(
      contextFor('/article/page', { accept: 'text/markdown' }),
      async () => new Response('fallback', { status: 404 })
    )
    const traversalRes: Response = await invoke(
      contextFor('/article/..%2Fsecret', { accept: 'text/markdown' }),
      async () => new Response('fallback', { status: 404 })
    )

    expect(pageRes.status).toBe(404)
    expect(traversalRes.status).toBe(404)
    expect(getArticleMarkdownMock).not.toHaveBeenCalled()
  })

  it('末尾スラッシュなしの記事 URL は正規 URL へ 301 する', async () => {
    const response: Response = await invoke(
      contextFor('/article/no-markdown', { accept: 'text/html' }),
      async () => new Response('unused')
    )

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toMatch(/\/article\/no-markdown\/$/)
  })

  it('markdown を持たない記事は HTML 応答にフォールバックする', async () => {
    const response: Response = await invoke(
      contextFor('/article/no-markdown/', { accept: 'text/markdown' }),
      async () =>
        new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    )

    expect(response.headers.get('content-type')).toContain('text/html')
  })

  it('HTML 応答に Vary: Accept と CDN 向け Cache-Control を付ける', async () => {
    const response: Response = await invoke(
      contextFor('/'),
      async () =>
        new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    )

    expect(response.headers.get('vary')).toBe('Accept')
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=0, s-maxage=300, stale-while-revalidate=86400'
    )
  })

  it('上流の Vary を保ったまま Accept を追加する', async () => {
    const response: Response = await invoke(
      contextFor('/'),
      async () =>
        new Response('<!doctype html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8', Vary: 'Cookie' },
        })
    )

    expect(response.headers.get('vary')).toBe('Cookie, Accept')
  })

  it('Vary: * はそのまま残す', async () => {
    const response: Response = await invoke(
      contextFor('/'),
      async () =>
        new Response('<!doctype html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8', Vary: '*' },
        })
    )

    expect(response.headers.get('vary')).toBe('*')
  })

  it('既に Cache-Control を持つ HTML 応答は上書きしない', async () => {
    const response: Response = await invoke(
      contextFor('/'),
      async () =>
        new Response('<!doctype html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        })
    )

    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('上流が設定したセキュリティヘッダは上書きせず不足分のみ補う', async () => {
    const response: Response = await invoke(
      contextFor('/'),
      async () =>
        new Response('<!doctype html>', {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'X-Frame-Options': 'SAMEORIGIN',
          },
        })
    )

    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('HTML 以外の応答には Vary / Cache-Control を付けずセキュリティヘッダを付与する', async () => {
    const response: Response = await invoke(
      contextFor('/api/contact'),
      async () => new Response('{}', { headers: { 'Content-Type': 'application/json' } })
    )

    expect(response.headers.get('vary')).toBeNull()
    expect(response.headers.get('cache-control')).toBeNull()
    expect(response.headers.get('x-frame-options')).toBe('DENY')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('strict-transport-security')).toContain('max-age=31536000')
  })
})
