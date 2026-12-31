import { isExternalUrl } from '@/lib/link'
import { highlightContentCore } from '@/lib/server/highlight'
import { parseContentMarkdownCore } from '@/lib/server/markdown'

/**
 * microCMS 記事本文をビルド時に HTML へ描画する。
 *
 * 1. Markdown（リッチエディタの # 見出し）を marked で HTML 化
 * 2. Shiki でコードブロックをハイライト
 * 3. TL;DR 段落と外部リンクの target/rel を付与
 *
 * 出力は Astro 側で set:html で注入する。元実装（TanStack loader + CodeHighlight
 * クライアント後処理）と等価な結果を作る。
 */
export async function renderArticleContent(content: string): Promise<string> {
  if (!content) return ''
  const { html: parsed } = await parseContentMarkdownCore(content)
  const highlighted = await highlightContentCore(parsed)
  return applyClientPostProcessing(highlighted)
}

/**
 * 元実装の CodeHighlight ref コールバック相当の HTML 後処理。
 * ビルド時（サーバー）に文字列置換で完結させることで React island 不要にする。
 */
function applyClientPostProcessing(html: string): string {
  return transformArticleHeadings(addTldrCallout(addExternalLinkAttrs(html)))
}

/** <h2> 見出しに Sue Park 風のドットディバイダーとサブテキスト(年代など)を付与する。 */
function transformArticleHeadings(html: string): string {
  const usedIds = new Map<string, number>()

  return html.replace(
    /<h2((?:\s[^>]*)?)>([\s\S]*?)<\/h2>/gi,
    (_match, _attrs: string, body: string) => {
      const rawText = body.replace(/<[^>]+>/g, '').trim()
      let title = body.trim()
      let meta = ''

      if (rawText.includes('|')) {
        const parts = body.split('|')
        title = parts[0].trim()
        meta = parts.slice(1).join('|').trim()
      }

      const baseId = title
        .replace(/<[^>]+>/g, '')
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .replace(/\s+/g, '-')

      let idAttr = ''
      if (baseId) {
        const count = (usedIds.get(baseId) ?? 0) + 1
        usedIds.set(baseId, count)
        const uniqueId = count === 1 ? baseId : `${baseId}-${count}`
        idAttr = ` id="${uniqueId}"`
      }

      return `<h2${idAttr} class="flex items-center gap-3 mt-14 mb-6 group">
      <span class="font-serif text-xl sm:text-2xl text-ink font-normal tracking-tight">${title}</span>
      <span class="flex-1 h-[2px] heading-divider-line opacity-40"></span>
      ${meta ? `<span class="font-mono text-xs text-ink-label whitespace-nowrap">${meta}</span>` : ''}
    </h2>`
    }
  )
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
