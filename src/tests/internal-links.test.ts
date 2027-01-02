import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vite-plus/test'

const SRC = fileURLToPath(new URL('..', import.meta.url))
const UNSLASHED_PAGE_LINK = /(?:href|backUrl)=(?:"|\{`)\/(?:[^"`.#?]*[^/"`.#?])(?:"|`\})/g

describe('internal page links', () => {
  it('end with a slash so they match canonical URLs (use articlePath / articleListPath)', () => {
    const offenders = globSync('**/*.astro', { cwd: SRC }).flatMap((file) =>
      Array.from(
        readFileSync(`${SRC}${file}`, 'utf8').matchAll(UNSLASHED_PAGE_LINK),
        ([link]) => `${file}: ${link}`
      )
    )
    expect(offenders).toEqual([])
  })
})
