import { answerVariants, editDistance, gradeLocally, normalize, scorePercent } from './grade'

describe('grade', () => {
  it('normalizes case, ё, Kyrgyz letters, Uzbek apostrophes and punctuation', () => {
    expect(normalize('  Ёлка! ')).toBe('елка')
    expect(normalize('Өң')).toBe('он')
    expect(normalize('oʻqituvchi')).toBe("o'qituvchi")
    expect(normalize('To  Go', true)).toBe('go')
    expect(normalize('The apple', true)).toBe('apple')
  })

  it('splits translation variants and drops notes in brackets', () => {
    expect(answerVariants('большой, крупный (о размере)')).toEqual([
      'большой',
      'крупный о размере',
      'крупный',
    ])
  })

  it('counts a swap of neighbour letters as one edit', () => {
    expect(editDistance('книга', 'книга')).toBe(0)
    expect(editDistance('книга', 'кинга')).toBe(1)
  })

  it('grades exact, variant, typo, empty and unknown answers', () => {
    expect(gradeLocally('Большой', 'большой, крупный')).toBe('correct')
    expect(gradeLocally('крупный', 'большой, крупный')).toBe('correct')
    expect(gradeLocally('ёлка', 'елка')).toBe('correct')
    expect(gradeLocally('болшой', 'большой, крупный')).toBe('typo')
    expect(gradeLocally('   ', 'большой')).toBe('wrong')
    expect(gradeLocally('огромный', 'большой, крупный')).toBeNull()
    // В коротком слове опечаток не прощаем: «кот» и «кит» — разные слова
    expect(gradeLocally('кит', 'кот')).toBeNull()
  })

  it('accepts one right variant among several typed by the student', () => {
    expect(gradeLocally('огромный, крупный', 'большой, крупный')).toBe('correct')
  })

  it('ignores "to" and articles in English answers', () => {
    expect(gradeLocally('go', 'to go', true)).toBe('correct')
    expect(gradeLocally('to beautifull', 'beautiful', true)).toBe('typo')
  })

  it('scores typos as half a point', () => {
    expect(scorePercent(['correct', 'typo', 'wrong', 'correct'])).toBe(63)
    expect(scorePercent([])).toBe(0)
  })
})
