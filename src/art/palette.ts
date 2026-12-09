import type { Color } from '#/game/board'

// One place for player colors: jewel tones with matched depth so no color shouts over the others.
// `base` main fill, `light` soft tint, `dark` outlines and text on light surfaces,
// `ink` text drawn on top of `base` (dark on marigold, where white would be unreadable).
export const PALETTE: Record<Color, { base: string; light: string; dark: string; ink: string; label: string }> = {
  red: { base: '#d93f4c', light: '#f9dfe1', dark: '#9b1f2b', ink: '#ffffff', label: 'Red' },
  green: { base: '#1a9462', light: '#d3eee1', dark: '#0e6a43', ink: '#ffffff', label: 'Green' },
  yellow: { base: '#f5b02a', light: '#fcecc8', dark: '#8a5300', ink: '#3d2300', label: 'Yellow' },
  blue: { base: '#2f66d6', light: '#dbe5f8', dark: '#1c449c', ink: '#ffffff', label: 'Blue' },
}

/** Brand neutrals and the gold accent, for SVG art that can't read CSS variables. */
export const INK = '#2e1f16'
export const GOLD = '#d4a23a'
export const SURFACE = '#fffcf7'
export const LINE = '#ece2d1'
