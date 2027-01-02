import { DEFAULT_SITE_DESCRIPTION, SITE_NAME, SITE_URL, toCanonicalUrl } from '@/lib/siteMetadata'
import { escapeXml } from '@/lib/xml'

export const RSS_PATH = '/rss.xml'

export interface RssArticle {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly publishedAt: string
}

function toRssItem(article: RssArticle): string {
  const url = escapeXml(toCanonicalUrl(`/article/${encodeURIComponent(article.id)}`))
  return `    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${url}</link>
      <guid>${url}</guid>
      <pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>
      <description>${escapeXml(article.description)}</description>
    </item>`
}

export function buildRssFeed(articles: readonly RssArticle[]): string {
  const items = articles
    .toSorted((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .map(toRssItem)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${SITE_URL}/</link>
    <description>${escapeXml(DEFAULT_SITE_DESCRIPTION)}</description>
    <language>ja</language>
    <atom:link href="${SITE_URL}${RSS_PATH}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`
}
