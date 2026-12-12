function luminance(value: string): number | null {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())
  if (!match) return null
  const hex = match[1].length === 3
    ? match[1].split('').map((digit) => digit + digit).join('')
    : match[1]
  const linear = (start: number) => {
    const s = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear(0) + 0.7152 * linear(2) + 0.0722 * linear(4)
}

export function textContrast(foreground: string, background: string) {
  const a = luminance(foreground)
  const b = luminance(background)
  if (a === null || b === null) return null
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  return { ratio, normalAA: ratio >= 4.5, largeAA: ratio >= 3 }
}
