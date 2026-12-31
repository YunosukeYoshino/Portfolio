import type { HighlighterCore } from 'shiki/core'

const SUPPORTED_LANGS = [
  'javascript',
  'typescript',
  'jsx',
  'tsx',
  'bash',
  'shell',
  'css',
  'json',
  'html',
  'markdown',
] as const

type SupportedLang = (typeof SUPPORTED_LANGS)[number]

const LANG_ALIASES: Readonly<Record<string, SupportedLang>> = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  sh: 'bash',
  zsh: 'bash',
  shellscript: 'shell',
  htm: 'html',
  md: 'markdown',
}

function isSupportedLang(value: string): value is SupportedLang {
  return (SUPPORTED_LANGS as readonly string[]).includes(value)
}

export function resolveLanguage(rawLanguage: string): SupportedLang | null {
  const normalized = rawLanguage.trim().toLowerCase()
  if (isSupportedLang(normalized)) return normalized
  return LANG_ALIASES[normalized] ?? null
}

export function detectLanguage(decodedCode: string): SupportedLang {
  if (
    /\btype\s+\w+\s*=/.test(decodedCode) ||
    /\binterface\s+\w+\s*\{/.test(decodedCode) ||
    /\bclass\s+\w+\s+(extends|implements)\b/.test(decodedCode) ||
    /\benum\s+\w+\s*\{/.test(decodedCode)
  ) {
    return 'typescript'
  }
  if (/import|export|const|let|var|class|function|=>|React\.|\(props\)/.test(decodedCode)) {
    return 'javascript'
  }
  if (
    /\b(npm|npx|yarn|bun|pnpm|cd|ls|git|docker)\b/.test(decodedCode) ||
    decodedCode.startsWith('$ ')
  ) {
    return 'bash'
  }
  return 'shell'
}

// Workers cannot initialize the default WASM engine from binary data,
// so use Shiki's fine-grained core with the JavaScript regex engine and only
// the themes/languages we actually need.
let cachedHighlighterPromise: Promise<HighlighterCore> | null = null

function getHighlighter(): Promise<HighlighterCore> {
  if (!cachedHighlighterPromise) {
    cachedHighlighterPromise = Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
      import('shiki/themes/github-dark-default.mjs'),
      import('shiki/langs/javascript.mjs'),
      import('shiki/langs/typescript.mjs'),
      import('shiki/langs/jsx.mjs'),
      import('shiki/langs/tsx.mjs'),
      import('shiki/langs/bash.mjs'),
      import('shiki/langs/shell.mjs'),
      import('shiki/langs/css.mjs'),
      import('shiki/langs/json.mjs'),
      import('shiki/langs/html.mjs'),
      import('shiki/langs/markdown.mjs'),
    ])
      .then(([{ createHighlighterCore }, { createJavaScriptRegexEngine }, theme, ...langs]) =>
        createHighlighterCore({
          themes: [theme.default],
          langs: langs.map((lang) => lang.default),
          engine: createJavaScriptRegexEngine({ forgiving: true }),
        })
      )
      .catch((error) => {
        cachedHighlighterPromise = null
        throw error
      })
  }
  return cachedHighlighterPromise
}

/**
 * Framework-agnostic core.
 * HTML 中の <pre><code> ブロックを Shiki でハイライトする。
 * Astro のビルド時描画から呼ばれる。
 */
export async function highlightContentCore(html: string): Promise<string> {
  if (!html) return ''

  const highlighter = await getHighlighter()

  const codeBlockRegex =
    /<pre><code(?:\s+class="language-([a-zA-Z0-9_+-]+)")?>([\s\S]*?)<\/code><\/pre>/g
  let result = html
  const matches = Array.from(html.matchAll(codeBlockRegex))

  for (const match of matches) {
    const [fullMatch, language = '', code] = match
    const decodedCode = decodeHtmlEntities(code)

    const resolvedLang = language ? resolveLanguage(language) : null
    const detectedLang: SupportedLang =
      resolvedLang ?? (language ? 'shell' : detectLanguage(decodedCode))

    try {
      const highlighted = highlighter.codeToHtml(decodedCode, {
        lang: detectedLang,
        theme: 'github-dark-default',
      })
      result = result.replace(fullMatch, () => highlighted)
    } catch {
      // Fallback: keep original content if highlighting fails
    }
  }

  return result
}

function decodeHtmlEntities(text: string): string {
  const entities: Record<string, string> = {
    '&lt;': '<',
    '&gt;': '>',
    '&amp;': '&',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
    '&copy;': '©',
    '&reg;': '®',
    '&trade;': '™',
    '&euro;': '€',
    '&pound;': '£',
    '&yen;': '¥',
    '&hellip;': '…',
    '&mdash;': '—',
    '&ndash;': '–',
    '&laquo;': '«',
    '&raquo;': '»',
    '&ldquo;': '“',
    '&rdquo;': '”',
    '&lsquo;': '‘',
    '&rsquo;': '’',
  }

  return text.replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|(\w+));/g, (entity, hex, dec, named) => {
    if (hex || dec) {
      const codePoint = Number.parseInt(hex ?? dec, hex ? 16 : 10)
      return codePoint >= 0x10000 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : String.fromCharCode(codePoint)
    }
    if (named) return entities[`&${named};`] || entity
    return entity
  })
}
