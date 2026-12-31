import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { loadDefaultJapaneseParser } from 'budoux'
import satori, { type Font } from 'satori'
import { AUTHOR_NAME, AUTHOR_TAGLINE, SITE_URL } from '@/lib/siteMetadata'

export const OG_WIDTH = 1200
export const OG_HEIGHT = 630

const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '')
const DEFAULT_STACK_LINE =
  'React · Astro · TypeScript · Cloudflare · Claude Code · Codex · GrokBot · T3 Code · Devin'

const MAX_TITLE_LENGTH = 72
const GOOGLE_FONTS_TTF_USER_AGENT =
  'Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1'

const jaParser = loadDefaultJapaneseParser()
const fontBufferCache = new Map<string, Promise<ArrayBuffer>>()
let cachedAvatarDataUri: Promise<string> | null = null

export interface RenderOgOptions {
  readonly fonts?: Font[]
  readonly avatarDataUri?: string
}

interface SatoriNode {
  readonly type: string
  readonly props: Record<string, unknown>
}

function el(
  type: string,
  style: Record<string, string | number>,
  children?: SatoriNode | SatoriNode[] | string,
  extraProps?: Record<string, unknown>
): SatoriNode {
  return {
    type,
    props: {
      ...extraProps,
      style,
      ...(children !== undefined ? { children } : {}),
    },
  }
}

/**
 * タイトル文字列を BudouX の文節単位＋空白区切りでトークン化する。
 * Satori の flex-wrap コンテナ内で不自然な語中改行を防ぐ。
 */
export function splitTitleTokens(rawTitle: string): string[] {
  const normalized = rawTitle.replace(/\s+/g, ' ').trim()
  const truncated =
    normalized.length > MAX_TITLE_LENGTH
      ? `${normalized.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`
      : normalized

  if (!truncated) return []

  const tokens: string[] = []
  for (const phrase of jaParser.parse(truncated)) {
    const parts = phrase.match(/\S+\s*|\s+/g)
    if (parts) {
      tokens.push(...parts)
    }
  }
  return tokens
}

/**
 * タイトル長に応じて OGP カード内に収まりやすいフォントサイズを選ぶ。
 */
export function selectTitleFontSize(title: string): number {
  const length = title.trim().length
  if (length <= 26) return 54
  if (length <= 42) return 46
  return 40
}

function uniqueChars(text: string): string {
  return Array.from(new Set(text)).toSorted().join('')
}

async function fetchGoogleFontTtf(weight: 400 | 700, text: string): Promise<ArrayBuffer> {
  const subset = uniqueChars(text)
  const cacheKey = `${weight}:${subset}`
  const existing = fontBufferCache.get(cacheKey)
  if (existing) return existing

  const promise = (async () => {
    const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@${weight}&text=${encodeURIComponent(subset)}`
    const cssResponse = await fetch(cssUrl, {
      headers: { 'User-Agent': GOOGLE_FONTS_TTF_USER_AGENT },
    })
    if (!cssResponse.ok) {
      throw new Error(`Failed to fetch Google Fonts CSS (${cssResponse.status})`)
    }

    const css = await cssResponse.text()
    const match = css.match(/src:\s*url\(([^)]+)\)\s*format\('truetype'\)/)
    if (!match?.[1]) {
      throw new Error(`Could not extract TTF URL from Google Fonts CSS for weight ${weight}`)
    }

    const fontResponse = await fetch(match[1])
    if (!fontResponse.ok) {
      throw new Error(`Failed to fetch Google Font binary (${fontResponse.status})`)
    }

    return fontResponse.arrayBuffer()
  })().catch((error) => {
    fontBufferCache.delete(cacheKey)
    throw error
  })

  fontBufferCache.set(cacheKey, promise)
  return promise
}

async function loadFontsForText(regularText: string, boldText: string): Promise<Font[]> {
  const [regularData, boldData] = await Promise.all([
    fetchGoogleFontTtf(400, regularText),
    fetchGoogleFontTtf(700, boldText),
  ])

  return [
    { name: 'Noto Sans JP', data: regularData, weight: 400, style: 'normal' },
    { name: 'Noto Sans JP', data: boldData, weight: 700, style: 'normal' },
  ]
}

async function loadAvatarDataUri(): Promise<string> {
  if (!cachedAvatarDataUri) {
    const avatarPath = resolve(process.cwd(), 'public/assets/images/my-image.jpg')
    cachedAvatarDataUri = readFile(avatarPath)
      .then((buf) => `data:image/jpeg;base64,${buf.toString('base64')}`)
      .catch((error) => {
        cachedAvatarDataUri = null
        throw error
      })
  }
  return cachedAvatarDataUri
}

function buildAuthorFooter(avatarDataUri: string): SatoriNode {
  return el(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      gap: 18,
    },
    [
      el(
        'img',
        {
          width: 54,
          height: 54,
          borderRadius: 9999,
          objectFit: 'cover',
          border: '1.5px solid rgba(38, 36, 31, 0.14)',
        },
        undefined,
        { src: avatarDataUri, width: 54, height: 54 }
      ),
      el(
        'div',
        {
          display: 'flex',
          alignItems: 'center',
          fontSize: 28,
          lineHeight: 1.2,
          letterSpacing: '-0.01em',
        },
        [
          el(
            'span',
            {
              fontWeight: 700,
              color: '#26241f',
            },
            AUTHOR_NAME
          ),
          el(
            'span',
            {
              fontWeight: 400,
              color: '#9a9284',
              marginLeft: 12,
              marginRight: 12,
            },
            '/'
          ),
          el(
            'span',
            {
              fontWeight: 400,
              color: '#6b6659',
            },
            SITE_HOST
          ),
        ]
      ),
    ]
  )
}

const FRAME_PADDING = 36

function buildCardShell(body: SatoriNode, avatarDataUri: string): SatoriNode {
  return el(
    'div',
    {
      display: 'flex',
      boxSizing: 'border-box',
      alignItems: 'center',
      justifyContent: 'center',
      width: OG_WIDTH,
      height: OG_HEIGHT,
      // サイト背景 (#f4f1ea 紙調) に調和するウォームベージュ〜アンバー系グラデーション
      backgroundImage: 'linear-gradient(135deg, #dfc49f 0%, #f0e3cc 50%, #cfa474 100%)',
      fontFamily: '"Noto Sans JP"',
    },
    el(
      'div',
      {
        display: 'flex',
        boxSizing: 'border-box',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: OG_WIDTH - FRAME_PADDING * 2,
        height: OG_HEIGHT - FRAME_PADDING * 2,
        backgroundColor: '#ffffff',
        borderRadius: 24,
        paddingTop: 64,
        paddingRight: 72,
        paddingBottom: 52,
        paddingLeft: 72,
        boxShadow: '0 14px 36px rgba(38, 36, 31, 0.08)',
      },
      [body, buildAuthorFooter(avatarDataUri)]
    )
  )
}

async function renderNodeToPng(node: SatoriNode, fonts: Font[]): Promise<Uint8Array> {
  // satori は ReactElement 互換の { type, props } オブジェクトをそのまま受け取れる
  const svg = await satori(node as unknown as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts,
  })

  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: OG_WIDTH,
    },
  })
  return resvg.render().asPng()
}

async function resolveRenderResources(
  regularText: string,
  boldText: string,
  options?: RenderOgOptions
): Promise<{ readonly avatarDataUri: string; readonly fonts: Font[] }> {
  const [avatarDataUri, fonts] = await Promise.all([
    options?.avatarDataUri ? Promise.resolve(options.avatarDataUri) : loadAvatarDataUri(),
    options?.fonts ? Promise.resolve(options.fonts) : loadFontsForText(regularText, boldText),
  ])
  return { avatarDataUri, fonts }
}

/**
 * 記事タイトル入りの OGP 画像 (1200x630 PNG) を生成する。
 */
export async function renderArticleOgPng(
  title: string,
  options?: RenderOgOptions
): Promise<Uint8Array> {
  const tokens = splitTitleTokens(title)
  const displayTitle = tokens.join('') || AUTHOR_NAME
  const fontSize = selectTitleFontSize(displayTitle)
  const { avatarDataUri, fonts } = await resolveRenderResources(
    `/ ${SITE_HOST}`,
    `${displayTitle}${AUTHOR_NAME}`,
    options
  )

  const titleBlock = el(
    'div',
    {
      display: 'flex',
      flexWrap: 'wrap',
      alignContent: 'flex-start',
      fontSize,
      fontWeight: 700,
      lineHeight: 1.42,
      letterSpacing: '-0.02em',
      color: '#26241f',
    },
    tokens.length > 0
      ? tokens.map((token) => el('span', { whiteSpace: 'pre' }, token))
      : [el('span', {}, AUTHOR_NAME)]
  )

  return renderNodeToPng(buildCardShell(titleBlock, avatarDataUri), fonts)
}

/**
 * サイト共通のデフォルト OGP 画像 (1200x630 PNG) を生成する。
 */
export async function renderDefaultOgPng(options?: RenderOgOptions): Promise<Uint8Array> {
  const { avatarDataUri, fonts } = await resolveRenderResources(
    `${AUTHOR_TAGLINE}${DEFAULT_STACK_LINE}/ ${SITE_HOST}`,
    AUTHOR_NAME,
    options
  )

  const heroBlock = el(
    'div',
    {
      display: 'flex',
      flexDirection: 'column',
    },
    [
      el(
        'div',
        {
          fontSize: 60,
          fontWeight: 700,
          lineHeight: 1.15,
          letterSpacing: '-0.025em',
          color: '#26241f',
        },
        AUTHOR_NAME
      ),
      el(
        'div',
        {
          marginTop: 22,
          fontSize: 30,
          fontWeight: 400,
          lineHeight: 1.4,
          color: '#4a463c',
        },
        AUTHOR_TAGLINE
      ),
      el(
        'div',
        {
          marginTop: 28,
          fontSize: 20,
          fontWeight: 400,
          lineHeight: 1.5,
          color: '#787266',
        },
        DEFAULT_STACK_LINE
      ),
    ]
  )

  return renderNodeToPng(buildCardShell(heroBlock, avatarDataUri), fonts)
}
