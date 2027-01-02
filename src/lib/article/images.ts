import { z } from 'zod'

const imageInfoSchema = z.object({ PixelWidth: z.number(), PixelHeight: z.number() })

export interface ImageSize {
  readonly width: number
  readonly height: number
}

export type ImageSizes = Readonly<Record<string, ImageSize>>

const CMS_IMAGE_HOST = 'https://images.microcms-assets.io/'
const DISPLAY_WIDTHS = [600, 900, 1200] as const
const SIZES = '(max-width: 768px) 100vw, 720px'
const FETCH_ATTEMPTS = 3

const assetUrl = (src: string): string => src.split('?')[0]

const variant = (url: string, width: number): string => `${url}?w=${width}&fm=webp`

export function cmsImageSources(url: string, naturalWidth: number) {
  const widths = DISPLAY_WIDTHS.filter((width) => width < naturalWidth)
  const largest = Math.min(naturalWidth, DISPLAY_WIDTHS[DISPLAY_WIDTHS.length - 1])
  const srcset = [...widths.filter((width) => width < largest), largest]
    .map((width) => `${variant(url, width)} ${width}w`)
    .join(', ')
  return { src: variant(url, largest), srcset, sizes: SIZES }
}

const escapeAmpersands = (value: string): string => value.replaceAll('&', '&amp;')

export function optimizeImages(html: string, imageSizes: ImageSizes): string {
  return html.replace(/<img\b([^>]*?)\s*\/?>/g, (_match, attrs: string) => {
    const src = attrs.match(/\ssrc="([^"]*)"/)?.[1]
    const url = src && assetUrl(src)
    const size = url ? imageSizes[url] : undefined
    const loading = /\sloading=/.test(attrs) ? '' : ' loading="lazy" decoding="async"'
    if (!url || !size || !url.startsWith(CMS_IMAGE_HOST)) return `<img${loading}${attrs}>`

    const kept = attrs.replace(/\s(?:src|srcset|sizes|width|height)="[^"]*"/g, '')
    const { src: optimized, srcset, sizes } = cmsImageSources(url, size.width)
    const sources = `src="${escapeAmpersands(optimized)}" srcset="${escapeAmpersands(srcset)}" sizes="${sizes}"`
    return `<img${loading} ${sources} width="${size.width}" height="${size.height}"${kept}>`
  })
}

function cmsImageUrls(contents: readonly string[]): readonly string[] {
  const urls = contents.flatMap((content) =>
    Array.from(
      content.matchAll(/https:\/\/images\.microcms-assets\.io\/[^\s"'<>)?]+/g),
      (m) => m[0]
    )
  )
  return [...new Set(urls)]
}

async function fetchImageSize(url: string, attempt = 1): Promise<ImageSize> {
  const response = await fetch(`${url}?fm=json`)
  if (!response.ok) {
    if (attempt < FETCH_ATTEMPTS) return fetchImageSize(url, attempt + 1)
    throw new Error(`Failed to read image size (${response.status}): ${url}`)
  }
  const info = imageInfoSchema.parse(await response.json())
  return { width: info.PixelWidth, height: info.PixelHeight }
}

export async function fetchImageSizes(contents: readonly string[]): Promise<ImageSizes> {
  const entries = await Promise.all(
    cmsImageUrls(contents).map(async (url) => [url, await fetchImageSize(url)] as const)
  )
  return Object.fromEntries(entries)
}
