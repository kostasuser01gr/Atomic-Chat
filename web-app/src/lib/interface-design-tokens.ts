/**
 * Export only the two supported appearance settings, as one DTCG-style set.
 * Do not enumerate CSS properties, localStorage, or the user's environment.
 */
export function serializeInterfaceTokens(fontSize: string, sidebarHex: string): string | null {
  const size = /^(12|13|16|20)px$/.exec(fontSize)
  if (!size || size[0] !== fontSize || sidebarHex.length !== 7 || !/^#[\da-f]{6}$/i.test(sidebarHex)) return null

  const component = (start: number) => Number.parseInt(sidebarHex.slice(start, start + 2), 16) / 255
  return JSON.stringify({
    atomic: {
      typography: {
        baseSize: { $type: 'dimension', $value: { value: Number(size[1]), unit: 'px' } },
      },
      color: {
        sidebar: {
          $type: 'color',
          $value: { colorSpace: 'srgb', components: [component(1), component(3), component(5)] },
        },
      },
    },
    $metadata: { tokenSetOrder: ['atomic'] },
  }, null, 2) + '\n'
}
