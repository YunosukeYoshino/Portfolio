/**
 * Link utilities for handling internal/external navigation
 */

/**
 * Determine if a URL is external (different origin)
 */
export function isExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url, 'https://placeholder.internal')
    return parsed.origin !== 'https://placeholder.internal'
  } catch {
    return false
  }
}
