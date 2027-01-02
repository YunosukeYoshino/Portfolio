export const SITE_URL = 'https://yunosukeyoshino.com'
export const AUTHOR_NAME = 'Yunosuke Yoshino'
export const AUTHOR_TAGLINE = 'Full-stack engineer building AI apps & workflows'
export const AUTHOR_JOB_TITLE = 'フルスタックエンジニア'
export const SITE_NAME = `${AUTHOR_NAME} Portfolio`
export const DEFAULT_SITE_DESCRIPTION =
  'フルスタックエンジニア Yunosuke Yoshinoのポートフォリオサイト。React、Astro、TypeScript、Cloudflareを用いたWebアプリ開発に加え、Claude Code、Codex、GrokBot、T3 Code、Devin、MCPを活用したAIアプリ開発・ワークフロー自動化に取り組んでいます。'
export const WRITING_TAGLINE = 'Notes on web engineering, AI apps, and automated workflows.'
export const WRITING_DESCRIPTION =
  'Web開発、AIアプリ、ワークフロー自動化についての技術記事をまとめています。'
export const DEFAULT_OG_IMAGE_URL = `${SITE_URL}/assets/og-image.png`
export const GA_TRACKING_ID = 'G-7C1W0FTJR6'
export const GOOGLE_SITE_VERIFICATION = 'eP52H3GTHVunNESnXhZ0XTxke4SSzgyVgyCbOQFCFcc'

export const SOCIAL_LINKS = {
  github: 'https://github.com/YunosukeYoshino',
  linkedin: 'https://www.linkedin.com/in/yunosukeyoshino',
  twitter: 'https://twitter.com/YunosukeYoshino',
  email: 'hello@yunosukeyoshino.com',
} as const

export const SITE_WORKS = [
  {
    title: 'Building AI Agents & MCP Servers',
    year: '2026',
  },
  {
    title: 'Building Agent Skill Management App',
    year: '2025',
  },
  {
    title: 'WebGL & Astro Personal Portfolio Site',
    year: '2025',
  },
  {
    title: 'Internal Business Application with React & Next.js',
    year: '2024',
  },
  {
    title: 'Custom E-Commerce Storefront with Shopify',
    year: '2023',
  },
] as const

export const ARTICLES_PER_PAGE = 12

export const articlePath = (id: string): string => `/article/${encodeURIComponent(id)}/`

export const articleListPath = (page: number): string => `/article/page/${page}/`

export function toCanonicalUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const pathname = normalizedPath.endsWith('/') ? normalizedPath : `${normalizedPath}/`
  return `${SITE_URL}${pathname}`
}

export function toArticleOgImageUrl(slug: string): string {
  return `${SITE_URL}/og/${encodeURIComponent(slug)}.png`
}
