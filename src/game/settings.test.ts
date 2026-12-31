import { describe, expect, it } from 'vitest'
import { newCup, recordResult } from './cup'
import { seededRandom } from './random'
import { DEFAULTS, readCup, readSettings } from './settings'

describe('saved settings', () => {
  it('fall back to defaults for missing or nonsense values', () => {
    expect(readSettings(null)).toEqual(DEFAULTS)
    expect(readSettings({ mode: 'x', seconds: 61, left: 5, sound: 'yes' })).toEqual(DEFAULTS)
  })
  it('keep good values and never pair a team with itself', () => {
    const s = readSettings({ level: 'pro', left: 'esp', right: 'esp', sound: false })
    expect(s.level).toBe('pro')
    expect(s.sound).toBe(false)
    expect(s.right).not.toBe('esp')
  })
})

describe('saved cup', () => {
  const cup = recordResult(newCup('bra', 'hard', 'ice', 120, seededRandom(4)), 2, 0, false, seededRandom(5))
  it('survives a round trip', () => {
    expect(readCup(JSON.parse(JSON.stringify(cup)))).toEqual(cup)
  })
  it('is dropped when damaged', () => {
    expect(readCup(null)).toBeNull()
    expect(readCup({ ...cup, team: 'nope' })).toBeNull()
    expect(readCup({ ...cup, rounds: [cup.rounds[1]] })).toBeNull()
    expect(readCup({ ...cup, rounds: [[...cup.rounds[0].slice(1), { ...cup.rounds[0][0], score: [1, 1] }]] })).toBeNull()
  })
})
