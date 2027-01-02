import { jaModel, Parser } from 'budoux'

export interface TitlePhrase {
  readonly spaceBefore: boolean
  readonly text: string
}

const parser = new Parser(jaModel)

export function splitTitlePhrases(title: string): TitlePhrase[] {
  return parser.parse(title).map((chunk) => ({
    spaceBefore: /^\s/.test(chunk),
    text: chunk.trim(),
  }))
}
