// Looks for the board and the dice, chosen in Settings and saved on the device.
// Player colors stay the same in every theme, so tokens and yards are always easy to tell apart.
import { useSyncExternalStore } from 'react'

export type BoardTheme = {
  label: string
  /** Board surface, and the panel inside each yard where the tokens wait. */
  surface: string
  yard: string
  /** Plain track squares, their outlines, the safe-square stars and the shortcut arrows. */
  square: string
  line: string
  star: string
  arrow: string
  /** The raised rim: its main color, the color of its pattern, and the pattern. */
  rim: string
  rimMark: string
  rimStyle: 'stripes' | 'grain' | 'pinstripe' | 'gold' | 'bunting' | 'rope'
  /** Corners of the rim take the color of the yard beside them. */
  colorCorners: boolean
  /** A thin inlaid line where the rim meets the board (a dark seam, or brass and ivory inlays). */
  bead: string
  /** Raised, glossy squares and yards that catch the light. */
  gloss?: boolean
  /** What marks a safe square: a star, a cut gem, or a pearl (in the `star` color). */
  starStyle?: 'star' | 'gem' | 'pearl'
  /** A soft glow around the home in the middle. */
  glow?: string
  /** Background of the game screen behind the board (CSS). Kept light so names stay readable. */
  page?: string
}

export type DiceTheme = {
  label: string
  /** Face color at the lit top-left corner and at the shaded bottom-right. */
  face: string
  shade: string
  edge: string
  /** Pips are drawn sunk into the face: darker at the top edge, lighter at the bottom. */
  pip: string
  pipDeep: string
  /** Strength of the white sheen along the top edge, 0–1. */
  gloss: number
}

export const BOARD_THEMES = {
  classic: {
    label: 'Classic',
    surface: '#fffcf7', yard: '#fffcf7', square: '#ffffff', line: '#ece2d1', star: '#d4a23a', arrow: '#c9b99f',
    rim: '#f1e5d0', rimMark: '#c9b38f', rimStyle: 'stripes', colorCorners: true, bead: '#00000040',
  },
  walnut: {
    label: 'Walnut',
    surface: '#f4e6cc', yard: '#fdf6e8', square: '#fdf6e8', line: '#e2cba5', star: '#a86b2a', arrow: '#b89568',
    rim: '#6e4126', rimMark: '#8b5634', rimStyle: 'grain', colorCorners: false, bead: '#e9c98f',
  },
  midnight: {
    label: 'Midnight',
    surface: '#1c2242', yard: '#262d52', square: '#262d52', line: '#343d6a', star: '#e8b949', arrow: '#5a669c',
    rim: '#111530', rimMark: '#1f2547', rimStyle: 'pinstripe', colorCorners: false, bead: '#c9a14a',
  },
  porcelain: {
    label: 'Porcelain',
    surface: '#f5f8fc', yard: '#ffffff', square: '#ffffff', line: '#dde5ef', star: '#c49a42', arrow: '#a6b5ca',
    rim: '#e4ebf4', rimMark: '#b4c3d7', rimStyle: 'stripes', colorCorners: true, bead: '#1c2b4540',
  },
  royal: {
    label: 'Royal',
    surface: '#fbf3e3', yard: '#fffaf0', square: '#fffaf0', line: '#ead6b3', star: '#e9b949', arrow: '#c9a46c',
    rim: '#d9a845', rimMark: '#8a5a14', rimStyle: 'gold', colorCorners: false, bead: '#7a4a12',
    gloss: true, starStyle: 'gem', glow: '#ffd76a',
    page: 'radial-gradient(#ecd3b0 1.2px, transparent 1.5px) 0 0 / 22px 22px, radial-gradient(120% 90% at 50% 20%, #fff8ec 0%, #f6e3c9 65%, #efd5b5 100%)',
  },
  festival: {
    label: 'Festival',
    surface: '#fff7ea', yard: '#fffdf7', square: '#ffffff', line: '#f0dcc2', star: '#ff7a45', arrow: '#e0a774',
    rim: '#127a78', rimMark: '#0b5856', rimStyle: 'bunting', colorCorners: false, bead: '#fff3d6',
    gloss: true, starStyle: 'star', glow: '#ffbe55',
    page: `radial-gradient(circle at 12% 18%, #ff8fa3 0 3px, transparent 4px) 0 0 / 130px 130px,
      radial-gradient(circle at 62% 46%, #ffd166 0 2.5px, transparent 3.5px) 0 0 / 130px 130px,
      radial-gradient(circle at 34% 78%, #5ec2b7 0 3px, transparent 4px) 0 0 / 130px 130px,
      radial-gradient(circle at 86% 70%, #7aa7ff 0 2px, transparent 3px) 0 0 / 130px 130px,
      #fff4e2`,
  },
  ocean: {
    label: 'Ocean',
    surface: '#eaf7f6', yard: '#f8fdfd', square: '#ffffff', line: '#cde8e5', star: '#efe4d6', arrow: '#86bcb7',
    rim: '#a8835a', rimMark: '#86653f', rimStyle: 'rope', colorCorners: false, bead: '#f3e3c3',
    gloss: true, starStyle: 'pearl', glow: '#a6efe6',
    page: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='24'%3E%3Cpath d='M0 12 Q20 2 40 12 T80 12' fill='none' stroke='%23bfe3df' stroke-width='2'/%3E%3C/svg%3E") 0 0 / 80px 24px, linear-gradient(#f2fbfa, #d9f1ee)`,
  },
} satisfies Record<string, BoardTheme>

export const DICE_THEMES = {
  classic: { label: 'Ivory', face: '#ffffff', shade: '#efe5d5', edge: '#dccbb0', pip: '#2e1f16', pipDeep: '#120b07', gloss: 0.9 },
  onyx: { label: 'Onyx', face: '#454b58', shade: '#1d2028', edge: '#0d0f13', pip: '#f6f1e7', pipDeep: '#bdb5a6', gloss: 0.35 },
  ruby: { label: 'Ruby', face: '#e85863', shade: '#b0222f', edge: '#7f1520', pip: '#ffffff', pipDeep: '#f1c9cc', gloss: 0.5 },
  sapphire: { label: 'Sapphire', face: '#4f84ea', shade: '#1f4cae', edge: '#14357c', pip: '#ffffff', pipDeep: '#c9d7f5', gloss: 0.5 },
  honey: { label: 'Honey', face: '#fbd775', shade: '#e3a427', edge: '#a9730c', pip: '#4a2c00', pipDeep: '#2a1800', gloss: 0.7 },
} satisfies Record<string, DiceTheme>

export type Theme = { board: keyof typeof BOARD_THEMES; dice: keyof typeof DICE_THEMES }
const KEY = 'ludo-mela:theme'
const DEFAULTS: Theme = { board: 'classic', dice: 'classic' }

function load(): Theme {
  try {
    const t = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    // a theme removed in a later version falls back to classic
    return { board: t.board in BOARD_THEMES ? t.board : 'classic', dice: t.dice in DICE_THEMES ? t.dice : 'classic' }
  } catch {
    return DEFAULTS
  }
}

let theme = typeof localStorage === 'undefined' ? DEFAULTS : load()
const listeners = new Set<() => void>()

export function updateTheme(patch: Partial<Theme>) {
  theme = { ...theme, ...patch }
  localStorage.setItem(KEY, JSON.stringify(theme))
  listeners.forEach((l) => l())
}

export function useTheme() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => theme,
    () => DEFAULTS,
  )
}

export const useBoardTheme = (): BoardTheme => BOARD_THEMES[useTheme().board]
export const useDiceTheme = () => DICE_THEMES[useTheme().dice]
