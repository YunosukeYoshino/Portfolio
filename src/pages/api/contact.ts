import type { APIRoute } from 'astro'
import { z } from 'zod'
import { contactSchema, sendResendEmail } from '@/lib/server/contactMail'
import { SITE_URL } from '@/lib/siteMetadata'

// on-demand SSR（Cloudflare Workers 上で動かす）
export const prerender = false

// 許可するリクエスト元 (Origin) のホワイトリスト。
const PROD_ALLOWED_ORIGINS = [SITE_URL]
// プレビュー環境 (cloudflare.config.ts の preview mode の worker name 由来)。
// workers.dev は必ずアカウントサブドメインを含む (https://<worker>.<account>.workers.dev)。
const PREVIEW_WORKER_ORIGIN_PATTERN =
  /^https:\/\/yunosuke-portfolio-preview\.[a-z0-9-]+\.workers\.dev$/
// astro dev (デフォルト 4321 番) は本番ビルドでは絶対に許可しない。
const DEV_ALLOWED_ORIGINS = ['http://localhost:4321']
export const ALLOWED_ORIGINS = new Set(
  import.meta.env.DEV ? [...PROD_ALLOWED_ORIGINS, ...DEV_ALLOWED_ORIGINS] : PROD_ALLOWED_ORIGINS
)

function originHeader(request: Request): string | null {
  const origin = request.headers.get('origin')
  if (!origin) return null
  return ALLOWED_ORIGINS.has(origin) || PREVIEW_WORKER_ORIGIN_PATTERN.test(origin) ? origin : null
}

// Cache API を用いた best-effort の per-IP レートリミット (1 分窓 / 3 回上限)。
// `caches` が存在しないローカル / テスト環境やキャッシュ障害時は fail-open とする。
async function isRateLimited(request: Request): Promise<boolean> {
  if (typeof caches === 'undefined') return false
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
  if (ip === 'unknown') return false // ローカル / dev では緩める
  const key = `https://rate-limit/portfolio-contact/${encodeURIComponent(ip)}`
  try {
    const cache = await caches.open('contact-rate-limit')
    const now = Date.now()
    const WINDOW_MS = 60_000
    const MAX = 3
    const cached = await cache.match(new Request(key))
    const parsed: unknown = cached ? JSON.parse(await cached.text()) : []
    const timestamps = Array.isArray(parsed)
      ? parsed.filter((value): value is number => typeof value === 'number')
      : []
    const recent = timestamps.filter((t) => now - t < WINDOW_MS)
    if (recent.length >= MAX) return true
    recent.push(now)
    await cache.put(
      new Request(key),
      new Response(JSON.stringify(recent), {
        headers: { 'Cache-Control': 'max-age=60' },
      })
    )
    return false
  } catch {
    return false
  }
}

function corsHeadersFor(origin: string | null): Record<string, string> {
  // Origin ごとに Allow-Origin が変わるため、経路上のキャッシュが
  // 別 Origin 向けのヘッダを誤って再利用しないよう Vary: Origin を付ける。
  return {
    Vary: 'Origin',
    ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

// フォーム送信の応答は CDN / ブラウザのどちらにもキャッシュさせない。
function jsonHeadersFor(origin: string | null): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    ...corsHeadersFor(origin),
  }
}

export const POST: APIRoute = async ({ request }) => {
  const allowedOrigin = originHeader(request)
  // Origin ヘッダが存在するがホワイトリスト外のときのみ拒否。
  // Origin が欠損するリクエスト (curl 等の非ブラウザ) は許可する。
  if (request.headers.get('origin') && allowedOrigin === null) {
    return new Response(JSON.stringify({ error: '許可されていない送信元です' }), {
      status: 403,
      headers: jsonHeadersFor(null),
    })
  }

  if (await isRateLimited(request)) {
    return new Response(
      JSON.stringify({ error: 'リクエストが多すぎます。しばらくしてから再試行してください。' }),
      {
        status: 429,
        headers: { ...jsonHeadersFor(allowedOrigin), 'Retry-After': '60' },
      }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return new Response(JSON.stringify({ error: 'リクエストボディが不正なJSON形式です' }), {
      status: 400,
      headers: jsonHeadersFor(allowedOrigin),
    })
  }

  try {
    const validatedData = contactSchema.parse(body)

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      throw new Error('RESEND_API_KEY is not configured')
    }

    const emailResult = await sendResendEmail(apiKey, validatedData)

    return new Response(JSON.stringify({ message: 'メールを送信しました', id: emailResult.id }), {
      status: 200,
      headers: jsonHeadersFor(allowedOrigin),
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return new Response(
        JSON.stringify({ error: '入力データが無効です', details: error.issues }),
        {
          status: 400,
          headers: jsonHeadersFor(allowedOrigin),
        }
      )
    }

    return new Response(JSON.stringify({ error: 'サーバーエラーが発生しました' }), {
      status: 500,
      headers: jsonHeadersFor(allowedOrigin),
    })
  }
}

export const OPTIONS: APIRoute = async ({ request }) => {
  const allowedOrigin = originHeader(request)
  if (request.headers.get('origin') && allowedOrigin === null) {
    return new Response(null, { status: 403, headers: { Vary: 'Origin' } })
  }
  return new Response(null, {
    status: 200,
    headers: corsHeadersFor(allowedOrigin),
  })
}
