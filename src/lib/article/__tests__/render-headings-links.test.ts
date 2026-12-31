import { describe, expect, it } from 'vite-plus/test'
import { renderArticleContent } from '../render'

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
})
