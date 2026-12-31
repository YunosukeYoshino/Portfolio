import { describe, expect, it } from 'vite-plus/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const TEST_DIR = fileURLToPath(new URL('.', import.meta.url))

const viewTransitionCss = () => {
  const css = readFileSync(resolve(TEST_DIR, '../../globals.css'), 'utf8')
  return css.slice(css.indexOf('/* View Transitions'), css.indexOf('/* Component Styles */'))
}

describe('view transition CSS regressions', () => {
  it('does not self-reference the slide offset custom property', () => {
    const css = readFileSync(resolve(TEST_DIR, '../../globals.css'), 'utf8')

    expect(css).not.toContain('--vt-slide-offset: calc(var(--vt-slide-offset) * -1);')
    expect(css).not.toContain('--vt-slide-offset: var(--vt-slide-offset);')
  })

  it('does not globally hide old article title snapshots', () => {
    const css = readFileSync(resolve(TEST_DIR, '../../globals.css'), 'utf8')

    expect(css).not.toContain('::view-transition-old(.article-title-morph)')
  })

  it("keeps view-transition rules unlayered so they win over Astro's per-element @layer astro overrides", () => {
    // transition:animate="none" makes Astro emit `@layer astro { ::view-transition-old(page-shell) { opacity: 0 } }`
    // per page. Cascade layers ignore specificity, so if our rules were inside `@layer base` they would
    // silently lose to that override and the transition would appear to do nothing.
    const css = readFileSync(resolve(TEST_DIR, '../../globals.css'), 'utf8')

    const layerBaseStart = css.indexOf('@layer base {')
    expect(layerBaseStart).toBeGreaterThan(-1)
    const bodyStart = css.indexOf('{', layerBaseStart) + 1
    let depth = 1
    let i = bodyStart
    while (depth > 0 && i < css.length) {
      if (css[i] === '{') depth++
      else if (css[i] === '}') depth--
      i++
    }
    const layerBaseBody = css.slice(bodyStart, i - 1)

    expect(layerBaseBody).not.toContain('--vt-duration-exit')
    expect(css).toContain('--vt-duration-exit')
  })

  it('does not reverse page-shell animations, which would flip ease-out into ease-in', () => {
    expect(viewTransitionCss()).not.toMatch(/\breverse\b/)
  })

  it('fades and slides the page shell within a single keyframe per direction of travel', () => {
    const css = viewTransitionCss()

    for (const name of ['vt-page-exit', 'vt-page-enter']) {
      const body = css.match(new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n\\}`))?.[1]
      expect(body).toContain('opacity: 0')
      expect(body).toContain('translateX(var(--vt-slide-offset))')
    }
  })

  it('declares no view-transition keyframes that nothing uses', () => {
    const css = viewTransitionCss()
    const names = [...css.matchAll(/@keyframes (vt-[\w-]+)/g)].map((match) => match[1])

    expect(names.length).toBeGreaterThan(0)
    for (const name of names) {
      expect(css.split(new RegExp(`\\b${name}\\b`)).length - 1).toBeGreaterThan(1)
    }
  })

  it('restores scroll instantly while a transition is running', () => {
    expect(viewTransitionCss()).toMatch(/html\[data-astro-transition\] \{\s*scroll-behavior: auto;/)
  })

  it('keeps the outgoing page at the scroll position it was left at', () => {
    const layout = readFileSync(resolve(TEST_DIR, '../../layouts/Layout.astro'), 'utf8')

    expect(viewTransitionCss()).toContain('top: var(--vt-scroll-delta, 0px);')
    expect(layout).toMatch(/setProperty\(\s*'--vt-scroll-delta'/)
  })
})
