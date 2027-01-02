import { describe, expect, it } from 'vite-plus/test'
import { renderArticleContent } from '../render'

describe('renderArticleContent tables', () => {
  it('wraps each table in its own horizontal scroll container', async () => {
    const html = await renderArticleContent(
      '<table><tbody><tr><td>a</td></tr></tbody></table><p>x</p><table class="t"><tbody><tr><td>b</td></tr></tbody></table>'
    )

    expect(html.match(/<div class="table-scroll"><table/g)).toHaveLength(2)
    expect(html.match(/<\/table><\/div>/g)).toHaveLength(2)
  })
})
