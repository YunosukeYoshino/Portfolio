export interface RelatableArticle {
  readonly id: string
  readonly title: string
  readonly content: string
}

const RELATED_LIMIT = 3
const TITLE_WEIGHT = 3
const TERM_PATTERN = /[a-z][a-z0-9.+#-]{2,}|[ァ-ヴー]{3,}|[一-龠]{2,}/g

const terms = (text: string): ReadonlySet<string> =>
  new Set(text.toLowerCase().match(TERM_PATTERN) ?? [])

const plainText = (html: string): string => html.replace(/<[^>]*>|https?:\/\/[^\s"<]+/g, ' ')

export function pickRelatedArticles<T extends RelatableArticle>(
  current: RelatableArticle,
  articles: readonly T[]
): readonly T[] {
  const documents = articles.map((article) => ({
    article,
    title: terms(article.title),
    all: terms(`${article.title} ${plainText(article.content)}`),
  }))
  const frequency = new Map<string, number>()
  for (const { all } of documents) {
    for (const term of all) frequency.set(term, (frequency.get(term) ?? 0) + 1)
  }
  const currentTitle = terms(current.title)
  const currentAll = terms(`${current.title} ${plainText(current.content)}`)

  return documents
    .filter(({ article }) => article.id !== current.id)
    .map(({ article, title }) => ({
      article,
      score: [...currentAll]
        .filter((term) => title.has(term))
        .reduce(
          (sum, term) =>
            sum +
            (currentTitle.has(term) ? TITLE_WEIGHT : 1) *
              Math.log(1 + documents.length / (frequency.get(term) ?? 1)),
          0
        ),
    }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, RELATED_LIMIT)
    .map(({ article }) => article)
}
