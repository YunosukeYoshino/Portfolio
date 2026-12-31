import { getCollection } from 'astro:content'
import type { APIRoute, GetStaticPaths } from 'astro'
import { renderArticleOgPng } from '@/lib/server/og/render'

// ビルド時に全記事分の OGP PNG を静的生成し、dist/client/og/[slug].png として配信する。
export const prerender = true

interface OgRouteProps {
  readonly title: string
}

interface ArticleEntryLike {
  readonly id: string
  readonly data: {
    readonly title: string
  }
}

export const getStaticPaths = (async () => {
  const entries = (await getCollection('articles')) as readonly ArticleEntryLike[]
  return entries.map((entry) => ({
    params: { slug: entry.id },
    props: { title: entry.data.title } satisfies OgRouteProps,
  }))
}) satisfies GetStaticPaths

export const GET: APIRoute = async ({ props }) => {
  const { title } = props as OgRouteProps
  const png = await renderArticleOgPng(title)

  return new Response(Buffer.from(png), {
    headers: {
      'Content-Type': 'image/png',
    },
  })
}
