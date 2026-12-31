import { describe, expect, it } from 'vite-plus/test'
import { renderArticleContent, renderArticleWithToc } from '../render'

describe('renderArticleContent headings and external links', () => {
  it('generates non-empty unique Unicode IDs for Japanese h2 headings', async () => {
    const html = await renderArticleContent('<h2>はじめに</h2><h2>まとめ</h2><h2>まとめ</h2>')

    expect(html).toContain('id="はじめに"')
    expect(html).toContain('id="まとめ"')
    expect(html).toContain('id="まとめ-2"')
    expect(html).not.toContain('id=""')
  })

  it('omits id attribute for punctuation-only headings instead of emitting id=""', async () => {
    const html = await renderArticleContent('<h2>!!!</h2>')

    expect(html).not.toContain('id=""')
    expect(html).toContain('<h2 class="')
  })

  it('merges noopener noreferrer into existing rel without creating duplicate rel attributes', async () => {
    const html = await renderArticleContent(
      '<p><a href="https://example.com" rel="nofollow">External</a></p>'
    )

    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="nofollow noopener noreferrer"')
    expect(html.match(/\brel=/g)).toHaveLength(1)
  })

  it('adds rel="noopener noreferrer" when external link already specifies target="_blank"', async () => {
    const html = await renderArticleContent(
      '<p><a href="https://example.com" target="_blank">External</a></p>'
    )

    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html.match(/\btarget=/g)).toHaveLength(1)
  })

  it('handles single-quoted href on external links', async () => {
    const html = await renderArticleContent("<p><a href='https://example.com'>Single</a></p>")

    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it('leaves internal links untouched', async () => {
    const html = await renderArticleContent('<p><a href="/about">About</a></p>')

    expect(html).toBe('<p><a href="/about">About</a></p>')
  })

  it('extracts h2 and h3 headings in order with deduplicated IDs and tabindex="-1"', async () => {
    const { html, headings } = await renderArticleWithToc(
      '<h2>2026年前半 | 2026</h2><h3 id="random-id">詳細 &amp; 検証</h3><h3>詳細 &amp; 検証</h3><h2>まとめ</h2>'
    )

    expect(headings).toEqual([
      { id: '2026年前半', text: '2026年前半', level: 2 },
      { id: '詳細-検証', text: '詳細 & 検証', level: 3 },
      { id: '詳細-検証-2', text: '詳細 & 検証', level: 3 },
      { id: 'まとめ', text: 'まとめ', level: 2 },
    ])
    expect(html).toContain('id="2026年前半"')
    expect(html).toContain('id="詳細-検証" class="scroll-mt-10" tabindex="-1"')
    expect(html).toContain('id="詳細-検証-2" class="scroll-mt-10" tabindex="-1"')
    expect(html).not.toContain('id="random-id"')
  })

  it('returns empty headings for empty content', async () => {
    expect(await renderArticleWithToc('')).toEqual({ html: '', headings: [] })
  })
})
