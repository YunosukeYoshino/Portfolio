import { describe, expect, it } from 'vite-plus/test'

import { buildRssFeed } from '../rss'

const feed = buildRssFeed([
  {
    id: 'older',
    title: 'Older',
    description: 'first',
    publishedAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'newer',
    title: 'A & <B>',
    description: 'second',
    publishedAt: '2026-03-04T05:06:07.000Z',
  },
])

describe('buildRssFeed', () => {
  it('lists newest articles first with canonical links and RFC 822 dates', () => {
    expect(feed.indexOf('/article/newer')).toBeLessThan(feed.indexOf('/article/older'))
    expect(feed).toContain('<link>https://yunosukeyoshino.com/article/newer/</link>')
    expect(feed).toContain('<pubDate>Wed, 04 Mar 2026 05:06:07 GMT</pubDate>')
  })

  it('escapes XML in titles', () => {
    expect(feed).toContain('<title>A &amp; &lt;B&gt;</title>')
  })
})
