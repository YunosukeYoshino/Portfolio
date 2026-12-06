import { describe, expect, it } from 'vite-plus/test'
import { renderArticleContent } from '../render'

function javascriptBlock(code: string): string {
  return `<pre><code class="language-javascript">${code}</code></pre>`
}

function codeTexts(html: string): string[] {
  return Array.from(html.matchAll(/<code>([\s\S]*?)<\/code>/g), ([, code]) =>
    code
      .replace(/<[^>]+>/g, '')
      .replace(/&#x(26|3C);/g, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))
  )
}

describe('renderArticleContent', () => {
  it.each(['&#x20000;', '&#131072;'])('補助平面の数値文字参照 %s を保持する', async (reference) => {
    const html = await renderArticleContent(javascriptBlock(`// ${reference}`))

    expect(codeTexts(html)).toEqual(['// \u{20000}'])
  })

  it('BMPの数値文字参照と直接記述した補助平面文字を保持する', async () => {
    const html = await renderArticleContent(javascriptBlock('// &#x65E5; &#26085; 𠀀'))

    expect(codeTexts(html)).toEqual(['// 日 日 \u{20000}'])
  })

  it.each([
    ['&#x10000; &#65536;', '// \u{10000} \u{10000}'],
    ['&#x10FFFF; &#1114111;', '// \u{10FFFF} \u{10FFFF}'],
  ])('補助平面の境界値 %s を保持する', async (references, expected) => {
    const html = await renderArticleContent(javascriptBlock(`// ${references}`))

    expect(codeTexts(html)).toEqual([expected])
  })

  it('範囲外の値と不正な数値文字参照の既存の扱いを維持する', async () => {
    const html = await renderArticleContent(
      javascriptBlock('// &#x110041; &#1114177; &#xG; &#X20000; &#131072')
    )

    expect(codeTexts(html)).toEqual(['// A A &#xG; &#X20000; &#131072'])
  })

  it('名前付き参照、ASCII、改行と複数ブロックのハイライトを維持する', async () => {
    const html = await renderArticleContent(
      `${javascriptBlock('// &lt;&gt; &amp; &copy; &unknown;\nconst answer = 42;')}
${javascriptBlock('// second block')}`
    )

    expect(html.match(/class="shiki github-dark-default"/g)).toHaveLength(2)
    expect(codeTexts(html)).toEqual(['// <> & © &unknown;\nconst answer = 42;', '// second block'])
  })

  it('Markdownのコードブロックをハイライトする', async () => {
    const html = await renderArticleContent('<p># 見出し<br>```javascript<br>// 𠀀<br>```</p>')

    expect(codeTexts(html)).toEqual(['// \u{20000}\n'])
  })

  it('空の本文は空文字列を返す', async () => {
    expect(await renderArticleContent('')).toBe('')
  })
})
