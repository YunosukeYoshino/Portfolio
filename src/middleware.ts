import { defineMiddleware } from 'astro:middleware'

import { articlePath } from '@/lib/siteMetadata'
import { getArticleMarkdown } from '@/lib/server/markdown/article'
import { homeMarkdown } from '@/lib/server/markdown/home'

const LINK_HEADER = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</sitemap.xml>; rel="describedby"; type="application/xml"',
].join(', ')

// public/_headers は Cloudflare Static Assets にしか効かないため、
// Worker が直接応答する SSR / API / Markdown ルートにも同等のセキュリティヘッダを付与する。
const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ['X-Frame-Options', 'DENY'],
  ['X-Content-Type-Options', 'nosniff'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'],
  ['Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload'],
  [
    'Content-Security-Policy',
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  ],
]

// microCMS コンテンツ ID の許可文字集合。予約パス "page" (/article/page/[page]) も除外する。
const ARTICLE_SLUG_PATTERN = /^[a-zA-Z0-9_-]+$/

function applySecurityHeaders(headers: Headers): void {
  for (const [name, value] of SECURITY_HEADERS) {
    if (!headers.has(name)) {
      headers.set(name, value)
    }
  }
}

function parseArticleSlug(rawSegment: string): string | null {
  let decoded: string
  try {
    decoded = decodeURIComponent(rawSegment)
  } catch {
    return null
  }
  if (decoded === 'page' || !ARTICLE_SLUG_PATTERN.test(decoded)) {
    return null
  }
  return decoded
}

function wantsMarkdown(request: Request): boolean {
  const accept = request.headers.get('accept') ?? ''
  return /(^|,\s*)text\/markdown(\s*;|\s*,|\s*$)/.test(accept)
}

function approxTokens(text: string): string {
  return String(Math.ceil(text.length / 4))
}

// SSR の HTML はエッジで短時間だけ共有キャッシュし、背後で再検証する。
const HTML_CACHE_CONTROL = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400'

/**
 * 上流が付けた Vary（Cookie など）を保ったまま Accept を足す。
 * `Vary: *` は全ヘッダで変化する指定なのでそのまま残す。
 */
function appendVaryAccept(headers: Headers): void {
  const existing = headers.get('vary')
  if (!existing) {
    headers.set('vary', 'Accept')
    return
  }
  const fields = existing.split(',').map((field) => field.trim())
  if (fields.includes('*') || fields.some((field) => field.toLowerCase() === 'accept')) return
  headers.set('vary', `${existing}, Accept`)
}

/**
 * LLM クライアント向けの markdown 配信と HTML Link ヘッダ注入。
 *
 * - Accept: text/markdown で / と /article/[slug] への GET を markdown で返す
 * - SSR ルートの HTML 応答に api-catalog / sitemap の Link ヘッダを付与
 *   （静的ルートは Layout.astro の <link> で代替）
 * - 同一 URL で markdown / HTML を出し分けるため、双方に Vary: Accept を付与
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url } = context

  if (request.method === 'GET' && wantsMarkdown(request)) {
    if (url.pathname === '/') {
      const response = new Response(homeMarkdown, {
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Cache-Control': 'public, max-age=0, must-revalidate',
          Vary: 'Accept',
          Link: LINK_HEADER,
          'x-markdown-tokens': approxTokens(homeMarkdown),
        },
      })
      applySecurityHeaders(response.headers)
      return response
    }

    const articleMatch = url.pathname.match(/^\/article\/([^/]+)\/?$/)
    if (articleMatch) {
      const slug = parseArticleSlug(articleMatch[1])
      const md = slug ? await getArticleMarkdown(slug) : null
      if (md) {
        const response = new Response(md, {
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=0, must-revalidate',
            Vary: 'Accept',
            Link: LINK_HEADER,
            'x-markdown-tokens': approxTokens(md),
          },
        })
        applySecurityHeaders(response.headers)
        return response
      }
    }
  }

  const unslashedArticle = url.pathname.match(/^\/article\/([^/]+)$/)
  if ((request.method === 'GET' || request.method === 'HEAD') && unslashedArticle) {
    const slug = parseArticleSlug(unslashedArticle[1])
    if (slug) {
      const location = `${articlePath(slug)}${url.search}`
      return new Response(null, { status: 301, headers: { Location: location } })
    }
  }

  const response = await next()

  applySecurityHeaders(response.headers)

  const contentType = response.headers.get('content-type') ?? ''
  if (contentType.includes('text/html')) {
    const existing = response.headers.get('link')
    response.headers.set('link', existing ? `${existing}, ${LINK_HEADER}` : LINK_HEADER)
    appendVaryAccept(response.headers)
    // API ルートなど、既に Cache-Control を持つ応答は尊重する。
    if (!response.headers.has('cache-control')) {
      response.headers.set('cache-control', HTML_CACHE_CONTROL)
    }
  }

  return response
})
