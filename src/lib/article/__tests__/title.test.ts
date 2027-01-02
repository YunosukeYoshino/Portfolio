import { describe, expect, it } from 'vite-plus/test'

import { splitTitlePhrases } from '../title'

describe('splitTitlePhrases', () => {
  it('keeps Latin tokens whole and separates inter-phrase spaces', () => {
    expect(splitTitlePhrases('M2 Pro Mac Mini で Qwen3.5-35B-A3B を llama.cpp で動かす')).toEqual([
      { spaceBefore: false, text: 'M2 Pro Mac Mini で' },
      { spaceBefore: true, text: 'Qwen3.5-35B-A3B を' },
      { spaceBefore: true, text: 'llama.cpp で' },
      { spaceBefore: false, text: '動かす' },
    ])
  })

  it('reassembles to the original title', () => {
    const title = '【Shopify】Color Picker を JS で実装したい'
    const joined = splitTitlePhrases(title)
      .map((phrase) => `${phrase.spaceBefore ? ' ' : ''}${phrase.text}`)
      .join('')
    expect(joined).toBe(title)
  })
})
