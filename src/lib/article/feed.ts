import type { Blog } from '@/domain/entities/blog'
import { getTotalPages } from '@/lib/pagination'
import type { ArticleFeedItem, ArticleSource } from '@/types'

export interface ArticleSourceAdapter<TSourceItem> {
  readonly source: ArticleSource
  toFeedItems(items: readonly TSourceItem[]): readonly ArticleFeedItem[]
}

export interface ArticleFeedSource<TSourceItem> {
  readonly adapter: ArticleSourceAdapter<TSourceItem>
  readonly items: readonly TSourceItem[]
}

export interface ArticleFeedPage {
  readonly items: readonly ArticleFeedItem[]
  readonly totalCount: number
  readonly totalPages: number
}

export const microcmsArticleSourceAdapter: ArticleSourceAdapter<Blog> = {
  source: 'microcms',
  toFeedItems: (items) =>
    items.map((blog) => ({
      id: blog.id,
      title: blog.title,
      publishedAt: blog.publishedAt,
      category: blog.category,
      eyecatch: { ...blog.eyecatch, alt: blog.eyecatch.alt || blog.title },
      source: 'microcms',
    })),
}

export function buildArticleFeed<TSourceItem>(
  sources: readonly ArticleFeedSource<TSourceItem>[]
): readonly ArticleFeedItem[] {
  return sources
    .flatMap((source) => source.adapter.toFeedItems(source.items))
    .toSorted((left, right) => {
      return new Date(right.publishedAt).getTime() - new Date(left.publishedAt).getTime()
    })
}

export function getArticleFeedPage(
  articles: readonly ArticleFeedItem[],
  currentPage: number,
  perPage: number
): ArticleFeedPage {
  const totalCount = articles.length
  const totalPages = getTotalPages(totalCount, perPage)
  const offset = (currentPage - 1) * perPage

  return {
    items: articles.slice(offset, offset + perPage),
    totalCount,
    totalPages,
  }
}
