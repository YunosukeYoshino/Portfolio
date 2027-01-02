const MAX_LENGTH = 160
const MIN_SENTENCE_LENGTH = 60

const ENTITIES: Readonly<Record<string, string>> = {
  '&nbsp;': ' ',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&amp;': '&',
}

export function toExcerpt(html: string): string {
  const text = html
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:nbsp|lt|gt|quot|#39|amp);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= MAX_LENGTH) return text

  const head = text.slice(0, MAX_LENGTH)
  const sentenceEnd = head.lastIndexOf('。') + 1
  return sentenceEnd >= MIN_SENTENCE_LENGTH
    ? head.slice(0, sentenceEnd)
    : `${head.slice(0, MAX_LENGTH - 1)}…`
}
