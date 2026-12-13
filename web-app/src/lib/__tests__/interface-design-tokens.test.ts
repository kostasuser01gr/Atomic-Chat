import { describe, expect, it } from 'vitest'
import { serializeInterfaceTokens } from '../interface-design-tokens'

describe('appearance token interchange', () => {
  it('exports exactly the documented appearance settings in one deterministic set', () => {
    const result = serializeInterfaceTokens('16px', '#ff0080')
    expect(result).not.toBeNull()
    expect(result).toBe(serializeInterfaceTokens('16px', '#FF0080'))
    expect(JSON.parse(result!)).toEqual({
      atomic: {
        typography: { baseSize: { $type: 'dimension', $value: { value: 16, unit: 'px' } } },
        color: {
          sidebar: {
            $type: 'color',
            $value: { colorSpace: 'srgb', components: [1, 0, 128 / 255] },
          },
        },
      },
      $metadata: { tokenSetOrder: ['atomic'] },
    })
  })

  it.each([['12rem', '#ffffff'], ['13px', 'var(--sidebar)'], ['20px', '#fff'], ['16px\n', '#ffffff']])(
    'rejects unsupported values %s %s',
    (fontSize, color) => expect(serializeInterfaceTokens(fontSize, color)).toBeNull()
  )
})
