/** Menu choices and the current cup, remembered on this device only. */
import { LEVELS, type Level } from './ai'
import type { Cup, Tie } from './cup'
import type { StyleId } from './physics'
import { TEAMS } from './teams'
import type { ThemeId } from './themes'

export type Mode = 'solo' | 'duo' | 'cup'

export interface Settings {
  mode: Mode
  level: Level
  style: StyleId
  seconds: number
  theme: ThemeId
  left: string
  right: string
  noCamping: boolean
  sound: boolean
}

export const MODES: readonly { id: Mode; label: string }[] = [
  { id: 'solo', label: '1 player' },
  { id: 'duo', label: '2 players' },
  { id: 'cup', label: 'Slime Cup' },
]
export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', pro: 'Pro' }
export const STYLES: readonly { id: StyleId; label: string; hint: string }[] = [
  { id: 'classic', label: 'Classic', hint: 'The original feel.' },
  { id: 'moon', label: 'Moon gravity', hint: 'Low gravity: long jumps and a floaty ball.' },
  { id: 'fast', label: 'Fast mode', hint: 'Everything is quicker.' },
  { id: 'ice', label: 'Ice hockey', hint: 'Slimes skid and the ball keeps sliding.' },
]
export const LENGTHS: readonly { id: number; label: string }[] = [60, 120, 240, 480].map((id) => ({
  id,
  label: `${id / 60} min`,
}))
export const THEMES: readonly { id: ThemeId; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'night', label: 'Night' },
  { id: 'inverted', label: 'Inverted' },
  { id: 'gold', label: 'Gold' },
]

export const DEFAULTS: Settings = {
  mode: 'solo',
  level: 'medium',
  style: 'classic',
  seconds: 60,
  theme: 'normal',
  left: 'arg',
  right: 'esp',
  noCamping: true,
  sound: true,
}

const SETTINGS_KEY = 'slime-soccer:settings'
const CUP_KEY = 'slime-soccer:cup'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback
const TEAM_IDS = TEAMS.map((t) => t.id)
const STYLE_IDS = STYLES.map((s) => s.id)
const LENGTH_IDS = LENGTHS.map((l) => l.id)

export function readSettings(raw: unknown): Settings {
  const v = isRecord(raw) ? raw : {}
  const left = oneOf(v.left, TEAM_IDS, DEFAULTS.left)
  const right = oneOf(v.right, TEAM_IDS, DEFAULTS.right)
  return {
    mode: oneOf(v.mode, MODES.map((m) => m.id), DEFAULTS.mode),
    level: oneOf(v.level, LEVELS, DEFAULTS.level),
    style: oneOf(v.style, STYLE_IDS, DEFAULTS.style),
    seconds: oneOf(v.seconds, LENGTH_IDS, DEFAULTS.seconds),
    theme: oneOf(v.theme, THEMES.map((t) => t.id), DEFAULTS.theme),
    left,
    right: right === left ? (TEAM_IDS.find((id) => id !== left) as string) : right,
    noCamping: typeof v.noCamping === 'boolean' ? v.noCamping : DEFAULTS.noCamping,
    sound: typeof v.sound === 'boolean' ? v.sound : DEFAULTS.sound,
  }
}

/** Returns null for anything that is not a complete, sensible cup. */
export function readCup(raw: unknown): Cup | null {
  if (!isRecord(raw) || !Array.isArray(raw.rounds)) return null
  const { team, level, style, seconds, rounds } = raw
  if (!TEAM_IDS.includes(team as string) || !LEVELS.includes(level as Level)) return null
  if (!STYLE_IDS.includes(style as StyleId) || !LENGTH_IDS.includes(seconds as number)) return null
  if (rounds.length < 1 || rounds.length > 3) return null
  const sizes = [4, 2, 1]
  const good = rounds.every((ties, i) => Array.isArray(ties) && ties.length === sizes[i] && ties.every(isTie))
  return good ? (raw as unknown as Cup) : null
}

function isTie(raw: unknown): raw is Tie {
  if (!isRecord(raw) || typeof raw.golden !== 'boolean') return false
  if (!TEAM_IDS.includes(raw.home as string) || !TEAM_IDS.includes(raw.away as string)) return false
  const { score } = raw
  if (score === null) return true
  return (
    Array.isArray(score) &&
    score.length === 2 &&
    score.every((n) => Number.isInteger(n) && n >= 0) &&
    score[0] !== score[1]
  )
}

function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private windows can refuse storage; the game still works, it just forgets.
  }
}

export const loadSettings = (): Settings => readSettings(load(SETTINGS_KEY))
export const saveSettings = (settings: Settings): void => save(SETTINGS_KEY, settings)
export const loadCup = (): Cup | null => readCup(load(CUP_KEY))
export const saveCup = (cup: Cup | null): void => save(CUP_KEY, cup)
