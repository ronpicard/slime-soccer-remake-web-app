/** One palette per look, shared by the canvas and the page around it. */
export type ThemeId = 'normal' | 'night' | 'inverted' | 'gold'

export interface Palette {
  sky: string
  /** Darker sky for panels and the crowd. */
  deep: string
  crowd: [string, string, string]
  crowdEye: string
  ink: string
  ground: string
  groundInk: string
  line: string
  stripe: string
  net: string
  ball: string
  ballMark: string
  eye: string
  pupil: string
  accent: string
  accentInk: string
}

const NORMAL: Palette = {
  sky: '#0000ff',
  deep: '#0000b4',
  crowd: ['#0000d8', '#0000b8', '#0000c8'],
  crowdEye: '#5a5aff',
  ink: '#ffffff',
  ground: '#8a8a8a',
  groundInk: '#000000',
  line: '#ffffff',
  stripe: '#1b2fff',
  net: '#a9a9ff',
  ball: '#ffeb3b',
  ballMark: '#c79a00',
  eye: '#ffffff',
  pupil: '#0a0a0a',
  accent: '#ffeb3b',
  accentInk: '#000000',
}

function invertHex(hex: string): string {
  return `#${(0xffffff - parseInt(hex.slice(1), 16)).toString(16).padStart(6, '0')}`
}

const INVERTED = Object.fromEntries(
  Object.entries(NORMAL).map(([key, value]) => [
    key,
    Array.isArray(value) ? value.map(invertHex) : invertHex(value as string),
  ]),
) as unknown as Palette

const PALETTES: Record<ThemeId, Palette> = {
  normal: NORMAL,
  inverted: INVERTED,
  night: {
    sky: '#0c1929',
    deep: '#060e19',
    crowd: ['#152a42', '#0f1f32', '#122439'],
    crowdEye: '#3f5d7d',
    ink: '#f1f5f9',
    ground: '#33424f',
    groundInk: '#f1f5f9',
    line: '#cbd5e1',
    stripe: '#1a3d6b',
    net: '#4a627c',
    ball: '#fde047',
    ballMark: '#b58a00',
    eye: '#f8fafc',
    pupil: '#0f172a',
    accent: '#22d3ee',
    accentInk: '#04121a',
  },
  gold: {
    sky: '#2d2418',
    deep: '#1c150c',
    crowd: ['#41341f', '#231b11', '#382d1c'],
    crowdEye: '#7a6540',
    ink: '#fffbeb',
    ground: '#6b5638',
    groundInk: '#fffbeb',
    line: '#fff3cd',
    stripe: '#c9a227',
    net: '#8d7748',
    ball: '#fbbf24',
    ballMark: '#9a6700',
    eye: '#fffbeb',
    pupil: '#422006',
    accent: '#fbbf24',
    accentInk: '#1c150c',
  },
}

export function paletteFor(theme: ThemeId): Palette {
  return PALETTES[theme]
}

/** Team colours follow the look, so Inverted really is a photo negative. */
export function teamColour(theme: ThemeId, hex: string): string {
  return theme === 'inverted' ? invertHex(hex) : hex
}

export function themeVars(theme: ThemeId): Record<string, string> {
  const p = PALETTES[theme]
  return {
    '--sky': p.sky,
    '--deep': p.deep,
    '--ink': p.ink,
    '--ground': p.ground,
    '--ground-ink': p.groundInk,
    '--line': p.line,
    '--accent': p.accent,
    '--accent-ink': p.accentInk,
  }
}
