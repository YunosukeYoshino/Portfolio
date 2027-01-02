import { describe, expect, it } from 'vite-plus/test'
import { renderArticleContent } from '../render'

describe('renderArticleContent URL links', () => {
  it('wraps a bare URL in a span that may break at any character', async () => {
    const url = 'https://github.com/ggml-org/llama.cpp'
    const html = await renderArticleContent(`<p><a href="${url}">${url}</a></p>`)

    expect(html).toContain(`><span class="bare-url">${url}</span></a>`)
  })

  it('does not touch links with descriptive text', async () => {
    const html = await renderArticleContent('<p><a href="https://example.com/a">the PR</a></p>')

    expect(html).toContain('>the PR</a>')
  })
})
