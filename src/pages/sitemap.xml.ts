import type { APIRoute } from 'astro'

import { fetchAllArticles } from '@/lib/article/fetch'
import { PAGE_DATES } from '@/lib/pageDates'
import { getTotalPages } from '@/lib/pagination'
import { ARTICLES_PER_PAGE, SITE_URL, articlePath, articleListPath } from '@/lib/siteMetadata'
import { escapeXml } from '@/lib/xml'

interface SitemapEntry {
  readonly path: string
  readonly lastmod: string | undefined
}

const latest = (dates: ReadonlyArray<string | undefined>): string | undefined =>
  dates
    .filter((date) => date !== undefined)
    .toSorted((a, b) => Date.parse(b) - Date.parse(a))
    .at(0)

function toUrlElement({ path, lastmod }: SitemapEntry): string {
  const lastmodElement = lastmod
    ? `\n    <lastmod>${new Date(lastmod).toISOString()}</lastmod>`
    : ''
  return `  <url>
    <loc>${escapeXml(`${SITE_URL}${path}`)}</loc>${lastmodElement}
  </url>`
}

// /privacy-policy/ は robots="noindex, follow" のためサイトマップに含めない。
export const GET: APIRoute = async () => {
  const articles = await fetchAllArticles()
  const latestArticle = latest(articles.map((article) => article.revisedAt))
  const listPages = Array.from(
    { length: getTotalPages(articles.length, ARTICLES_PER_PAGE) },
    (_, index) => ({ path: articleListPath(index + 1), lastmod: latestArticle })
  )

  const entries: readonly SitemapEntry[] = [
    { path: '/', lastmod: latest([PAGE_DATES['/'], latestArticle]) },
    { path: '/about/', lastmod: PAGE_DATES['/about/'] },
    { path: '/contact/', lastmod: PAGE_DATES['/contact/'] },
    ...listPages,
    ...articles.map((article) => ({
      path: articlePath(article.id),
      lastmod: article.revisedAt,
    })),
  ]

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(toUrlElement).join('\n')}
</urlset>`

  return new Response(sitemap, {
    headers: {
      'Content-Type': 'application/xml',
    },
  })
}
