/**
 * サイト共通のデフォルト OGP 画像 (public/assets/og-image.png) を生成する。
 * 記事用 OGP (/og/[slug].png) と同一のレンダラーを共有する。
 */
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { renderDefaultOgPng } from '../src/lib/server/og/render'

const OUTPUT_PATH = resolve(import.meta.dir, '..', 'public', 'assets', 'og-image.png')

const png = await renderDefaultOgPng()
await writeFile(OUTPUT_PATH, png)
process.stdout.write(`Generated ${OUTPUT_PATH} (${png.byteLength} bytes)\n`)
