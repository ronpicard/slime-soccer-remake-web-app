import { describe, expect, it } from 'vitest'
import { type Cup, champion, levelForRound, newCup, nextTie, recordResult, tieWinner } from './cup'
import { seededRandom } from './random'
import { TEAMS } from './teams'

const start = (seed = 1): Cup => newCup('arg', 'medium', 'classic', 60, seededRandom(seed))

describe('Slime Cup', () => {
  it('draws every team exactly once', () => {
    for (let seed = 1; seed < 20; seed++) {
      const teams = start(seed).rounds[0].flatMap((t) => [t.home, t.away])
      expect(teams.sort()).toEqual(TEAMS.map((t) => t.id).sort())
    }
  })

  it('takes three wins to lift the cup', () => {
    let cup = start()
    const beaten = new Set<string>()
    for (let round = 0; round < 3; round++) {
      const next = nextTie(cup)
      expect(next?.round).toBe(round)
      expect(champion(cup)).toBeNull()
      beaten.add(next!.opponent)
      cup = recordResult(cup, 3, 1, false, seededRandom(round))
    }
    expect(beaten.size).toBe(3)
    expect(cup.rounds.map((r) => r.length)).toEqual([4, 2, 1])
    expect(champion(cup)).toBe('arg')
    expect(nextTie(cup)).toBeNull()
  })

  it('stores the score the right way round, home or away', () => {
    for (let seed = 1; seed < 10; seed++) {
      const cup = recordResult(start(seed), 4, 2, true, seededRandom(seed))
      const mine = cup.rounds[0].find((t) => t.home === 'arg' || t.away === 'arg')!
      expect(tieWinner(mine)).toBe('arg')
      expect(mine.golden).toBe(true)
    }
  })

  it('plays on without you after a defeat', () => {
    const cup = recordResult(start(), 0, 1, false, seededRandom(3))
    expect(nextTie(cup)).toBeNull()
    expect(champion(cup)).not.toBeNull()
    expect(champion(cup)).not.toBe('arg')
  })

  it('never leaves a tie drawn and refuses a drawn result', () => {
    for (let seed = 1; seed < 30; seed++) {
      for (const tie of recordResult(start(seed), 0, 2, false, seededRandom(seed)).rounds.flat()) {
        expect(tie.score![0]).not.toBe(tie.score![1])
      }
    }
    expect(() => recordResult(start(), 1, 1, false, seededRandom(1))).toThrow('winner')
  })

  it('steps opponents up each round', () => {
    expect([0, 1, 2].map((r) => levelForRound('medium', r))).toEqual(['easy', 'medium', 'hard'])
    expect([0, 1, 2].map((r) => levelForRound('easy', r))).toEqual(['easy', 'easy', 'medium'])
    expect([0, 1, 2].map((r) => levelForRound('pro', r))).toEqual(['pro', 'pro', 'pro'])
  })
})
