import { parseUnit, unitInRange } from './units'

describe('units', () => {
  it('parses single units, ranges and text', () => {
    expect(parseUnit('3')).toEqual({ from: 3, to: 3 })
    expect(parseUnit('42-46')).toEqual({ from: 42, to: 46 })
    expect(parseUnit('Unit 5')).toEqual({ from: 5, to: 5 })
    expect(parseUnit(null)).toBeNull()
    expect(parseUnit('Food')).toBeNull()
  })

  it('matches a unit range that overlaps the chosen range', () => {
    expect(unitInRange('42-46', 45, 50)).toBe(true)
    expect(unitInRange('38', 40, 50)).toBe(false)
    expect(unitInRange('61', 61, 61)).toBe(true)
    expect(unitInRange(null, 0, 100)).toBe(false)
  })
})
