import {
  AUTHOR_JOB_TITLE,
  AUTHOR_NAME,
  DEFAULT_SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  SOCIAL_LINKS,
  WRITING_DESCRIPTION,
  articleListPath,
  articlePath,
  toArticleOgImageUrl,
  toCanonicalUrl,
} from '@/lib/siteMetadata'

// Structured data generators
const createPersonReference = () => ({
  '@type': 'Person',
  '@id': `${toCanonicalUrl('/about/')}#person`,
  name: AUTHOR_NAME,
  url: toCanonicalUrl('/about/'),
})

export const createPersonSchema = () => ({
  '@context': 'https://schema.org',
  ...createPersonReference(),
  description:
    'フルスタックエンジニア。React、Astro、TypeScript、CloudflareによるWebアプリ開発と、Claude Code、Codex、GrokBot、T3 Code、Devin、MCPを用いたAIアプリ・ワークフロー自動化を専門としています。',
  sameAs: [SOCIAL_LINKS.github, SOCIAL_LINKS.linkedin, SOCIAL_LINKS.twitter],
  jobTitle: AUTHOR_JOB_TITLE,
  worksFor: {
    '@type': 'Organization',
    name: 'フリーランス',
  },
  knowsAbout: [
    'React',
    'Next.js',
    'Astro',
    'TypeScript',
    'JavaScript',
    'Cloudflare',
    'フルスタック開発',
    'AI アプリ開発',
    'AI エージェント',
    'Claude Code',
    'Codex',
    'GrokBot',
    'T3 Code',
    'Devin',
    'MCP (Model Context Protocol)',
    '自動化ワークフロー',
  ],
})

export const createProfilePageSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  url: toCanonicalUrl('/about'),
  name: `About ${AUTHOR_NAME}`,
  description: `${AUTHOR_JOB_TITLE} ${AUTHOR_NAME} のプロフィール、経歴、専門分野、FAQ。`,
  inLanguage: 'ja-JP',
  mainEntity: createPersonSchema(),
})

export const createFAQSchema = (faqs: Array<{ question: string; answer: string }>) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
})

export const createWebsiteSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
  description: DEFAULT_SITE_DESCRIPTION,
  inLanguage: 'ja-JP',
  author: createPersonReference(),
  publisher: createPersonReference(),
})

export const createBlogSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'Blog',
  name: `${AUTHOR_NAME}の技術ブログ`,
  description: WRITING_DESCRIPTION,
  url: toCanonicalUrl(articleListPath(1)),
  inLanguage: 'ja-JP',
  author: createPersonReference(),
  publisher: createPersonReference(),
})

export const createBreadcrumbSchema = (items: Array<{ name: string; url: string }>) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: item.url,
  })),
})

export const createArticleSchema = (
  article: {
    id: string
    title: string
    publishedAt: string
    revisedAt: string
    eyecatch?: { url: string }
    category?: { name: string }
  },
  description: string
) => {
  const url = toCanonicalUrl(articlePath(article.id))
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description,
    url,
    datePublished: article.publishedAt,
    dateModified: article.revisedAt,
    inLanguage: 'ja-JP',
    author: createPersonReference(),
    publisher: createPersonReference(),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    image: [toArticleOgImageUrl(article.id), ...(article.eyecatch ? [article.eyecatch.url] : [])],
    ...(article.category && { articleSection: article.category.name }),
  }
}
