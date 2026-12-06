import { parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import { describe, expect, it } from 'vite-plus/test'
import { renderArticleContent } from '../render'

type ParentNode = DefaultTreeAdapterTypes.ParentNode
type ChildNode = DefaultTreeAdapterTypes.ChildNode
type Element = DefaultTreeAdapterTypes.Element

function elements(node: ParentNode, tagName: string): Element[] {
  return node.childNodes.flatMap((child) => {
    if (!('tagName' in child)) return []
    const descendants = elements(child, tagName)
    return child.tagName === tagName ? [child, ...descendants] : descendants
  })
}

function textContent(node: ChildNode): string {
  if ('value' in node) return node.value
  return 'childNodes' in node ? node.childNodes.map(textContent).join('') : ''
}

function articleWithCodeBlocks(...blocks: string[]): string {
  const fences = blocks.map((code) => `\`\`\`bash\n${code}\n\`\`\``)
  const markdown = ['## Example', 'before', ...fences, 'after']
  return `<p>${markdown.join('\n\n').replaceAll('\n', '<br>')}</p>`
}

describe('renderArticleContent', () => {
  it.each(['echo $$', 'echo $&', "echo $'", 'echo $`', 'echo $1'])(
    'preserves the literal code in %s',
    async (code) => {
      const article = parseFragment(await renderArticleContent(articleWithCodeBlocks(code)))

      expect.soft(elements(article, 'code').map(textContent)).toEqual([`${code}\n`])
      expect.soft(elements(article, 'p').map(textContent)).toEqual(['before', 'after'])
      expect(elements(article, 'pre')).toHaveLength(1)
    }
  )

  it('preserves repeated identical code blocks', async () => {
    const code = 'echo $$'
    const article = parseFragment(await renderArticleContent(articleWithCodeBlocks(code, code)))

    expect(elements(article, 'pre')).toHaveLength(2)
    expect(elements(article, 'code').map(textContent)).toEqual([`${code}\n`, `${code}\n`])
  })

  it('preserves mixed code blocks and internal newlines in order', async () => {
    const blocks = ['echo plain ASCII', 'echo こんにちは\n\necho $&', 'echo plain ASCII']
    const article = parseFragment(await renderArticleContent(articleWithCodeBlocks(...blocks)))

    expect(elements(article, 'pre')).toHaveLength(3)
    expect(elements(article, 'code').map(textContent)).toEqual(blocks.map((code) => `${code}\n`))
    expect(elements(article, 'p').map(textContent)).toEqual(['before', 'after'])
  })

  it('decodes HTML entities in code one level', async () => {
    const article = parseFragment(
      await renderArticleContent('<pre><code>&amp;lt; &lt; &amp; &#39;</code></pre>')
    )

    expect(elements(article, 'pre')).toHaveLength(1)
    expect(elements(article, 'code').map(textContent)).toEqual(["&lt; < & '"])
  })

  it('returns no HTML for empty input', async () => {
    expect(await renderArticleContent('')).toBe('')
  })
})
