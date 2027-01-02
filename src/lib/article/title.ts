import { jaModel, Parser } from 'budoux'

export interface TitlePhrase {
  readonly spaceBefore: boolean
  readonly text: string
}

const parser = new Parser(jaModel)

const MAX_UNBROKEN_LENGTH = 10
const words = new Intl.Segmenter('ja', { granularity: 'word' })

function splitLongChunk(chunk: string): string[] {
  if (chunk.trim().length <= MAX_UNBROKEN_LENGTH || !/^[^ -~]+$/.test(chunk.trim())) return [chunk]
  const parts: string[] = []
  for (const { segment } of words.segment(chunk)) {
    if (parts.length > 0 && /^[ぁ-ん。、！？）」』】]+$/.test(segment)) {
      parts[parts.length - 1] += segment
    } else {
      parts.push(segment)
    }
  }
  return parts
}

export function splitTitlePhrases(title: string): TitlePhrase[] {
  return parser
    .parse(title)
    .flatMap(splitLongChunk)
    .map((chunk) => ({
      spaceBefore: /^\s/.test(chunk),
      text: chunk.trim(),
    }))
}
