import { type ImageSizes, optimizeImages } from '@/lib/article/images'
import { isExternalUrl } from '@/lib/link'
import { highlightContentCore } from '@/lib/server/highlight'
import { parseContentMarkdownCore } from '@/lib/server/markdown'

export interface TocHeading {
  readonly id: string
  readonly text: string
  readonly level: 2 | 3
}

export interface RenderedArticle {
  readonly html: string
  readonly headings: readonly TocHeading[]
}

/**
 * microCMS 記事本文をビルド時に HTML へ描画し、見出し一覧（目次用）も抽出する。
 *
 * 1. Markdown（リッチエディタの # 見出し）を marked で HTML 化
 * 2. Shiki でコードブロックをハイライト
 * 3. TL;DR 段落と外部リンクの target/rel を付与
 * 4. h2/h3 見出しへ一意 ID を付与しつつ目次データを収集
 *
 * 出力は Astro 側で set:html で注入する。元実装（TanStack loader + CodeHighlight
 * クライアント後処理）と等価な結果を作る。
 */
export async function renderArticleWithToc(
  content: string,
  imageSizes: ImageSizes = {}
): Promise<RenderedArticle> {
  if (!content) return { html: '', headings: [] }
  const { html: parsed } = await parseContentMarkdownCore(content)
  const highlighted = await highlightContentCore(parsed)
  return applyClientPostProcessing(optimizeImages(highlighted, imageSizes))
}

export async function renderArticleContent(
  content: string,
  imageSizes: ImageSizes = {}
): Promise<string> {
  const { html } = await renderArticleWithToc(content, imageSizes)
  return html
}

/**
 * 元実装の CodeHighlight ref コールバック相当の HTML 後処理。
 * ビルド時（サーバー）に文字列置換で完結させることで React island 不要にする。
 */
function applyClientPostProcessing(html: string): RenderedArticle {
  const normalized = convertMessageBlocks(normalizeHeadings(html))
  return transformArticleHeadings(
    addTldrCallout(addExternalLinkAttrs(markBareUrls(wrapTables(normalized))))
  )
}

function normalizeHeadings(html: string): string {
  return html
    .replace(/<(\/?)h1\b/gi, '<$1h2')
    .replace(/<h([2-6])\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/h\1>/gi, '')
}

function convertMessageBlocks(html: string): string {
  return html.replace(
    /<p>:::message(?:[ \t]+alert)?(?:<br>|\n|<\/p>\s*<p>)([\s\S]*?)(?:<br>|\n|<\/p>\s*<p>):::<\/p>/g,
    '<aside class="message-callout"><p>$1</p></aside>'
  )
}

function wrapTables(html: string): string {
  return html.replace(/<table\b[\s\S]*?<\/table>/g, '<div class="table-scroll">$&</div>')
}

function markBareUrls(html: string): string {
  return html.replace(
    /(<a\b[^>]*>)(https?:\/\/[^<\s]+)(<\/a>)/g,
    '$1<span class="bare-url">$2</span>$3'
  )
}

function decodeHeadingText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim()
}

/** <h2>/<h3> 見出しに一意 ID を付与し、<h2> には Sue Park 風のドットディバイダーを適用する。 */
function transformArticleHeadings(html: string): RenderedArticle {
  const usedIds = new Map<string, number>()
  const headings: TocHeading[] = []

  const transformed = html.replace(
    /<h([23])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi,
    (_match, levelStr: string, attrs: string, body: string) => {
      const level: 2 | 3 = levelStr === '2' ? 2 : 3
      const rawText = decodeHeadingText(body)
      let title = body.trim()
      let meta = ''

      if (level === 2 && rawText.includes('|')) {
        const parts = body.split('|')
        title = parts[0].trim()
        meta = parts.slice(1).join('|').trim()
      }

      const plainTitle = decodeHeadingText(title)
      const baseId = plainTitle
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .replace(/\s+/g, '-')

      let uniqueId = ''
      if (baseId) {
        const count = (usedIds.get(baseId) ?? 0) + 1
        usedIds.set(baseId, count)
        uniqueId = count === 1 ? baseId : `${baseId}-${count}`
        headings.push({ id: uniqueId, text: plainTitle, level })
      }

      const idAttr = uniqueId ? ` id="${uniqueId}"` : ''
      const focusAttr = uniqueId ? ' tabindex="-1"' : ''

      if (level === 2) {
        return `<h2${idAttr} class="flex items-center gap-3 mt-14 mb-6 scroll-mt-10 group"${focusAttr}>
      <span class="font-serif text-xl sm:text-2xl text-ink font-normal tracking-tight">${title}</span>
      <span class="flex-1 h-[2px] heading-divider-line opacity-40"></span>
      ${meta ? `<span class="font-mono text-xs text-ink-label whitespace-nowrap">${meta}</span>` : ''}
    </h2>`
      }

      const cleanedAttrs = attrs
        .replace(/\s+id=(["'])[^"']*\1/gi, '')
        .replace(/\s+tabindex=(["'])[^"']*\1/gi, '')
      const classMatch = cleanedAttrs.match(/\s+class=(["'])([^"']*)\1/i)
      const nextAttrs = classMatch
        ? cleanedAttrs.replace(
            /\s+class=(["'])([^"']*)\1/i,
            ` class="${classMatch[2]} scroll-mt-10"`
          )
        : `${cleanedAttrs} class="scroll-mt-10"`

      return `<h3${idAttr}${nextAttrs}${focusAttr}>${body}</h3>`
    }
  )

  return { html: transformed, headings }
}

/** TL;DR で始まる段落に .tldr-callout を付与する。 */
function addTldrCallout(html: string): string {
  return html.replace(/<p((?:\s[^>]*)?)>([\s\S]*?)<\/p>/g, (match, attrs: string, body: string) => {
    if (!body.trim().toUpperCase().startsWith('TL;DR')) return match
    const classMatch = attrs.match(/class="([^"]*)"/)
    if (classMatch) {
      return `<p${attrs.replace(/class="([^"]*)"/, 'class="$1 tldr-callout"')}>${body}</p>`
    }
    return `<p${attrs} class="tldr-callout">${body}</p>`
  })
}

/** 外部リンクに target="_blank" と rel="noopener noreferrer" を付与する（既存指定とマージ）。 */
function addExternalLinkAttrs(html: string): string {
  return html.replace(/<a\s+([^>]*?)>/g, (match, attrs: string) => {
    const hrefMatch = attrs.match(/\bhref=(["'])([^"']*)\1/i)
    if (!hrefMatch || !isExternalUrl(hrefMatch[2])) return match

    let nextAttrs = attrs
    if (!/\btarget\s*=/i.test(nextAttrs)) {
      nextAttrs = `${nextAttrs} target="_blank"`
    }

    const relMatch = nextAttrs.match(/\brel=(["'])([^"']*)\1/i)
    if (relMatch) {
      const tokens = relMatch[2].split(/\s+/).filter(Boolean)
      const lowerTokens = new Set(tokens.map((t) => t.toLowerCase()))
      if (!lowerTokens.has('noopener')) tokens.push('noopener')
      if (!lowerTokens.has('noreferrer')) tokens.push('noreferrer')
      nextAttrs = nextAttrs.replace(/\brel=(["'])([^"']*)\1/i, `rel="${tokens.join(' ')}"`)
    } else {
      nextAttrs = `${nextAttrs} rel="noopener noreferrer"`
    }

    return `<a ${nextAttrs}>`
  })
}
