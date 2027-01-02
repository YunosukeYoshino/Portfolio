import { execFileSync } from 'node:child_process'

const PAGE_SOURCES = {
  '/': ['src/pages/index.astro', 'src/lib/siteMetadata.ts'],
  '/about/': ['src/pages/about.astro'],
  '/contact/': ['src/pages/contact.astro', 'src/components/forms/ContactForm.tsx'],
  '/privacy-policy/': ['src/pages/privacy-policy.astro'],
} as const

const git = (args: readonly string[]): string =>
  execFileSync('git', args, { encoding: 'utf8' }).trim()

export function readPageDates(): Record<string, string> {
  if (git(['rev-parse', '--is-shallow-repository']) === 'true') {
    throw new Error('Page dates need full git history: set fetch-depth: 0 on actions/checkout')
  }
  return Object.fromEntries(
    Object.entries(PAGE_SOURCES).map(([path, files]) => [
      path,
      git(['log', '-1', '--format=%cI', '--', ...files]),
    ])
  )
}
