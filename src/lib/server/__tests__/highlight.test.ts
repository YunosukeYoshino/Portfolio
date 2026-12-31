import { describe, expect, it } from 'vite-plus/test'
import { detectLanguage, highlightContentCore, resolveLanguage } from '../highlight'

describe('highlightContentCore', () => {
  it('maps common language aliases (ts, js, sh, md) to their full Shiki grammars', async () => {
    expect(resolveLanguage('ts')).toBe('typescript')
    expect(resolveLanguage('JS')).toBe('javascript')
    expect(resolveLanguage('sh')).toBe('bash')
    expect(resolveLanguage('md')).toBe('markdown')

    const tsCode = 'export interface User { id: string }'
    const fromAlias = await highlightContentCore(
      `<pre><code class="language-ts">${tsCode}</code></pre>`
    )
    const fromFull = await highlightContentCore(
      `<pre><code class="language-typescript">${tsCode}</code></pre>`
    )
    expect(fromAlias).toBe(fromFull)

    const jsCode = 'const add = (a, b) => a + b'
    expect(
      await highlightContentCore(`<pre><code class="language-js">${jsCode}</code></pre>`)
    ).toBe(
      await highlightContentCore(`<pre><code class="language-javascript">${jsCode}</code></pre>`)
    )

    const shCode = 'bun run build'
    expect(
      await highlightContentCore(`<pre><code class="language-sh">${shCode}</code></pre>`)
    ).toBe(await highlightContentCore(`<pre><code class="language-bash">${shCode}</code></pre>`))

    const mdCode = '# Title'
    expect(
      await highlightContentCore(`<pre><code class="language-md">${mdCode}</code></pre>`)
    ).toBe(
      await highlightContentCore(`<pre><code class="language-markdown">${mdCode}</code></pre>`)
    )
  })

  it('detects TypeScript before JavaScript when language is omitted', async () => {
    expect(detectLanguage('export interface Greeting { message: string }')).toBe('typescript')
    expect(detectLanguage('export type UserId = string')).toBe('typescript')
    expect(detectLanguage('class Child extends Base {}')).toBe('typescript')
    expect(detectLanguage('const x = () => 1')).toBe('javascript')
    expect(detectLanguage('bun run build')).toBe('bash')

    const tsCode = 'export interface Greeting { message: string }'
    const detected = await highlightContentCore(`<pre><code>${tsCode}</code></pre>`)
    const explicitTs = await highlightContentCore(
      `<pre><code class="language-typescript">${tsCode}</code></pre>`
    )
    expect(detected).toBe(explicitTs)
  })
})
