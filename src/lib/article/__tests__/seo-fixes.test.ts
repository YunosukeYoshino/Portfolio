import { describe, expect, it } from 'vite-plus/test'

import { toExcerpt } from '../excerpt'
import { renderArticleContent } from '../render'
import { pickRelatedArticles } from '../related'
import { splitTitlePhrases } from '../title'

describe('toExcerpt', () => {
  it('ends on a sentence boundary instead of mid-sentence', () => {
    const first = `${'あ'.repeat(100)}。`
    expect(toExcerpt(`<p>${first}${'い'.repeat(100)}。</p>`)).toBe(first)
  })

  it('marks truncation when there is no usable boundary', () => {
    const excerpt = toExcerpt('あ'.repeat(300))
    expect(excerpt).toHaveLength(160)
    expect(excerpt.endsWith('…')).toBe(true)
  })
})

describe('article body rendering', () => {
  it('demotes body h1 so the page keeps a single h1', async () => {
    const html = await renderArticleContent('<h1>Title</h1>')
    expect(html).not.toContain('<h1')
    expect(html).toContain('<h2')
  })

  it('drops empty headings', async () => {
    expect(await renderArticleContent('<h3 id="a"><br></h3><p>x</p>')).toBe('<p>x</p>')
  })

  it('turns Zenn message blocks into callouts', async () => {
    const html = await renderArticleContent('<p>:::message<br>注意<br>:::</p>')
    expect(html).toBe('<aside class="message-callout"><p>注意</p></aside>')
  })

  it('adds size, lazy loading and responsive sources to CMS images', async () => {
    const url = 'https://images.microcms-assets.io/assets/a/b/c.png'
    const html = await renderArticleContent(`<p><img src="${url}" alt=""></p>`, {
      [url]: { width: 2000, height: 1000 },
    })
    expect(html).toContain('width="2000" height="1000"')
    expect(html).toContain('loading="lazy"')
    expect(html).toContain(`src="${url}?w=1200&amp;fm=webp"`)
    expect(html).toContain(`${url}?w=600&amp;fm=webp 600w`)
    expect(html).toContain('alt=""')
  })

  it('leaves images from other hosts untouched apart from lazy loading', async () => {
    const html = await renderArticleContent('<img src="https://example.com/a.png">')
    expect(html).toBe('<img loading="lazy" decoding="async" src="https://example.com/a.png">')
  })
})

describe('pickRelatedArticles', () => {
  const article = (id: string, title: string) => ({ id, title, content: '' })

  it('ranks by shared terms and never returns the current article', () => {
    const current = article('a', 'Astro と Cloudflare でブログ構築')
    const related = pickRelatedArticles(current, [
      current,
      article('b', 'WordPress ローカル環境'),
      article('c', 'Cloudflare Pages に Astro をデプロイ'),
    ])
    expect(related.map((item) => item.id)).toEqual(['c'])
  })
})

describe('splitTitlePhrases long phrases', () => {
  it('offers a break inside long katakana runs', () => {
    const texts = splitTitlePhrases('シンタックスハイライト済みの').map((phrase) => phrase.text)
    expect(texts.length).toBeGreaterThan(1)
    expect(texts.join('')).toBe('シンタックスハイライト済みの')
  })
})
