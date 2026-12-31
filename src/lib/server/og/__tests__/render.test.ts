import { describe, expect, it } from 'vite-plus/test'
import { toArticleOgImageUrl } from '@/lib/siteMetadata'
import { selectTitleFontSize, splitTitleTokens } from '../render'

describe('OGP title tokenization and sizing', () => {
  it('splits Japanese titles into phrase tokens without losing characters', () => {
    const title = 'freee MCPで確定申告を自然言語で完結させた話'
    const tokens = splitTitleTokens(title)

    expect(tokens.length).toBeGreaterThan(1)
    expect(tokens.join('')).toBe(title)
  })

  it('truncates overly long titles with an ellipsis', () => {
    const longTitle = 'あ'.repeat(90)
    const result = splitTitleTokens(longTitle).join('')

    expect(result.length).toBeLessThanOrEqual(72)
    expect(result.endsWith('…')).toBe(true)
  })

  it('returns empty tokens for blank input', () => {
    expect(splitTitleTokens('   ')).toEqual([])
  })

  it('scales font size down for longer titles', () => {
    expect(selectTitleFontSize('短いタイトル')).toBe(54)
    expect(selectTitleFontSize('あ'.repeat(35))).toBe(46)
    expect(selectTitleFontSize('あ'.repeat(55))).toBe(40)
  })
})

describe('toArticleOgImageUrl', () => {
  it('builds absolute /og/[slug].png URLs and encodes slug segments', () => {
    expect(toArticleOgImageUrl('9y4rfku8i')).toBe('https://yunosukeyoshino.com/og/9y4rfku8i.png')
    expect(toArticleOgImageUrl('a b')).toBe('https://yunosukeyoshino.com/og/a%20b.png')
  })
})
