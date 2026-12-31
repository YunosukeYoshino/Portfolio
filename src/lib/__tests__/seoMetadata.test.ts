import { describe, expect, it } from 'vite-plus/test'
import { getSeoDescription } from '../seoMetadata'

describe('getSeoDescription', () => {
  it('strips HTML tags and decodes common entities in fallback content', () => {
    const html = '<p>A &amp; B &lt;tag&gt; &quot;quoted&quot; &#39;ok&#39;&nbsp;done</p>'
    const description = getSeoDescription('non-existent-article-id', html)

    expect(description).toBe('A & B <tag> "quoted" \'ok\' done')
  })
})
