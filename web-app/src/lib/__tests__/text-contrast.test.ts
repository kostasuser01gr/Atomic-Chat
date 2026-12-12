import { describe, expect, it } from 'vitest'
import { textContrast } from '../text-contrast'

describe('textContrast', () => {
  it('calculates identical and maximum-contrast pairs', () => {
    expect(textContrast('#fff', '#FFFFFF')?.ratio).toBe(1)
    expect(textContrast('#000', '#fff')?.ratio).toBeCloseTo(21)
    expect(textContrast('#FFF', '#000000')?.ratio).toBeCloseTo(21)
  })
  it('uses the unrounded ratio and distinguishes large from normal text', () => {
    expect(textContrast('#777', '#fff')).toMatchObject({ normalAA: false, largeAA: true })
    expect(textContrast('#767676', '#fff')).toMatchObject({ normalAA: true, largeAA: true })
    expect(textContrast('#bbb', '#fff')).toMatchObject({ normalAA: false, largeAA: false })
  })
  it('refuses invalid or transparent colors', () => {
    expect(textContrast('#ffff', '#fff')).toBeNull()
    expect(textContrast('white', '#000')).toBeNull()
    expect(textContrast('#ffq', '#000')).toBeNull()
  })
})
