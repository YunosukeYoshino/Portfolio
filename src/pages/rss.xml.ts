import type { APIRoute } from 'astro'

import { fetchAllArticles } from '@/lib/article/fetch'
import { buildRssFeed } from '@/lib/article/rss'
import { getSeoDescription } from '@/lib/seoMetadata'

export const GET: APIRoute = async () => {
  const articles = await fetchAllArticles()
  const feed = buildRssFeed(
    articles.map(({ id, title, content, publishedAt }) => ({
      id,
      title,
      description: getSeoDescription(id, content),
      publishedAt,
    }))
  )

  return new Response(feed, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  })
}
