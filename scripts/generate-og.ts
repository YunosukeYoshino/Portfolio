/**
 * ビルド後に静的 OGP 画像を生成する CLI スクリプト。
 *
 * - デフォルト: microCMS から全記事を取得し dist/client/og/<slug>.png を生成
 * - --default-only: サイト共通の public/assets/og-image.png のみ再生成
 *
 * Astro/Cloudflare Workers の SSR バンドルに @resvg/resvg-js (.node ネイティブバイナリ) を
 * 混入させないため、Astro ルートではなくビルド後スクリプトとして実行する。
 */
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fetchArticleOgTargets, generateArticleOgImages } from '../src/lib/server/og/generate'
import { renderDefaultOgPng } from '../src/lib/server/og/render'

const PROJECT_ROOT = resolve(import.meta.dir, '..')
const defaultOnly = process.argv.includes('--default-only')

if (defaultOnly) {
  const outputPath = resolve(PROJECT_ROOT, 'public', 'assets', 'og-image.png')
  const png = await renderDefaultOgPng()
  await writeFile(outputPath, png)
  process.stdout.write(`Generated ${outputPath} (${png.byteLength} bytes)\n`)
} else {
  const serviceDomain = process.env.MICROCMS_SERVICE_DOMAIN
  const apiKey = process.env.MICROCMS_API_KEY
  if (!serviceDomain || !apiKey) {
    throw new Error(
      'MICROCMS_SERVICE_DOMAIN and MICROCMS_API_KEY are required to generate OG images'
    )
  }

  const targets = await fetchArticleOgTargets({ serviceDomain, apiKey })
  const outputDir = resolve(PROJECT_ROOT, 'dist', 'client', 'og')
  const count = await generateArticleOgImages(targets, outputDir)
  process.stdout.write(`Generated ${count} article OG images in ${outputDir}\n`)
}
