import { afterEach, describe, expect, it } from 'vite-plus/test'
import { MicroCMSClient } from '../client'
import { MicroCMSBlogRepository } from '../repository'

describe('MicroCMSClient & MicroCMSBlogRepository', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('does not fall back to mock data in production when credentials are missing', async () => {
    const client = new MicroCMSClient({
      serviceDomain: '',
      apiKey: '',
      isDevelopment: false,
      isProduction: true,
    })
    const repository = new MicroCMSBlogRepository(client)

    expect(client.shouldUseMock()).toBe(false)
    await expect(repository.findAll()).rejects.toThrow(/Failed to fetch blogs/)
    await expect(repository.findById('any-slug')).rejects.toThrow(/Failed to fetch blog: any-slug/)
    await expect(repository.getAllIds()).rejects.toThrow(/Failed to fetch blog IDs/)
  })

  it('uses mock data in development when credentials are placeholder', async () => {
    const client = new MicroCMSClient({
      serviceDomain: 'placeholder-domain',
      apiKey: 'placeholder-api-key',
      isDevelopment: true,
      isProduction: false,
    })
    const repository = new MicroCMSBlogRepository(client)

    expect(client.shouldUseMock()).toBe(true)
    const ids = await repository.getAllIds()
    expect(ids.length).toBeGreaterThan(0)
  })

  it('paginates getAllIds with limit=100 instead of exceeding microCMS limit', async () => {
    const requestedUrls: URL[] = []
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input.toString())
      requestedUrls.push(url)
      const offset = Number(url.searchParams.get('offset') ?? '0')
      const limit = Number(url.searchParams.get('limit') ?? '10')
      const totalCount = 120
      const count = Math.max(0, Math.min(limit, totalCount - offset))
      const contents = Array.from({ length: count }, (_, i) => ({ id: `post-${offset + i + 1}` }))
      return new Response(JSON.stringify({ contents, totalCount, offset, limit }), { status: 200 })
    }) as typeof fetch

    const client = new MicroCMSClient({
      serviceDomain: 'example.microcms.io',
      apiKey: 'secret-key',
      isDevelopment: false,
      isProduction: true,
    })
    const repository = new MicroCMSBlogRepository(client)

    const ids = await repository.getAllIds()

    expect(ids).toHaveLength(120)
    expect(requestedUrls).toHaveLength(2)
    expect(requestedUrls[0]?.searchParams.get('limit')).toBe('100')
    expect(requestedUrls[0]?.searchParams.get('offset')).toBe('0')
    expect(requestedUrls[1]?.searchParams.get('limit')).toBe('100')
    expect(requestedUrls[1]?.searchParams.get('offset')).toBe('100')
  })

  it('URL-encodes id in findById requests', async () => {
    let requestedUrl = ''
    globalThis.fetch = (async (input: string | URL | Request) => {
      requestedUrl = input instanceof Request ? input.url : input.toString()
      return new Response(JSON.stringify({ id: 'safe' }), { status: 200 })
    }) as typeof fetch

    const client = new MicroCMSClient({
      serviceDomain: 'example.microcms.io',
      apiKey: 'secret-key',
      isDevelopment: false,
      isProduction: true,
    })
    const repository = new MicroCMSBlogRepository(client)

    await repository.findById('../secret?draftKey=1')
    expect(requestedUrl).toBe('https://example.microcms.io/api/v1/blogs/..%2Fsecret%3FdraftKey%3D1')
  })
})
