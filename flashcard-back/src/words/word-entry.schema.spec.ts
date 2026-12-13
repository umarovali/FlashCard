import { MAX_MEANINGS, normalizeEntry, type WordEntry } from './word-entry.schema'
import { normalizeWord } from './words.service'

const meaning = (t: string) => ({
  translations: [t],
  gloss: 'g',
  example: { en: 'e', translation: 't' },
})

describe('normalizeEntry', () => {
  it('trims extra meanings, empty translations and duplicate forms', () => {
    const entry: WordEntry = {
      word: 'run',
      transcription: '  ',
      parts: [
        { partOfSpeech: 'verb', meanings: Array.from({ length: 8 }, (_, i) => meaning(`m${i}`)) },
        { partOfSpeech: 'noun', meanings: [{ ...meaning(''), translations: [' ', ''] }] },
      ],
      forms: [
        { kind: 'past', form: 'ran' },
        { kind: 'past', form: 'runned' },
        { kind: 'ing', form: ' ' },
      ],
    }
    const result = normalizeEntry(entry)
    expect(result.transcription).toBeNull()
    expect(result.parts).toHaveLength(1)
    expect(result.parts[0].meanings).toHaveLength(MAX_MEANINGS)
    expect(result.forms).toEqual([{ kind: 'past', form: 'ran' }])
  })

  it('orders forms like a textbook', () => {
    const forms = normalizeEntry({
      word: 'type',
      transcription: null,
      parts: [],
      forms: [
        { kind: 'ing', form: 'typing' },
        { kind: 'plural', form: 'types' },
        { kind: 'past', form: 'typed' },
      ],
    }).forms.map((f) => f.kind)
    expect(forms).toEqual(['plural', 'past', 'ing'])
  })

  it('normalizes the cache key', () => {
    expect(normalizeWord('  Take   PART in ')).toBe('take part in')
  })
})
