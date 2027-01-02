import { describe, expect, it } from 'vite-plus/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createPersonSchema } from '@/components/seo/JsonLd'

const readRepoFile = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8')

const layoutSource = readRepoFile('src/layouts/Layout.astro')
const manifestSource = readRepoFile('public/manifest.json')
const paperColor = readRepoFile('src/globals.css').match(/--color-paper:\s*(#[0-9a-f]{6})/i)?.[1]

describe('site metadata', () => {
  it('matches browser chrome colors to the paper background', () => {
    expect(paperColor).toBeDefined()
    expect(layoutSource).toContain(`<meta name="theme-color" content="${paperColor}" />`)
    expect(JSON.parse(manifestSource)).toMatchObject({
      background_color: paperColor,
      theme_color: paperColor,
    })
  })

  it('separates the about title from the author name like the other pages', () => {
    expect(readRepoFile('src/pages/about.astro')).toContain('title={`About | ${AUTHOR_NAME}`}')
  })

  it('does not describe freelancing as an employer organization', () => {
    expect(createPersonSchema()).not.toHaveProperty('worksFor')
  })
})
