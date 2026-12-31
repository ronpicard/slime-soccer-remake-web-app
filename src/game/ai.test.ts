import { describe, expect, it } from 'vitest'
import { type Level, decide, newBrain, speedFor } from './ai'
import { type Match, newMatch, stepMatch } from './match'
import { type StyleId, FIELD_W, GROUND_Y } from './physics'
import { seededRandom } from './random'

function playMatch(left: Level, right: Level, seed: number, style: StyleId = 'classic', seconds = 60): Match {
  const random = seededRandom(seed)
  const match = newMatch(
    {
      style,
      seconds,
      needsWinner: false,
      noCamping: true,
      speed: { left: speedFor(left), right: speedFor(right) },
    },
    random,
  )
  const brains = { left: newBrain(left), right: newBrain(right) }
  for (let i = 0; i < 60_000 && match.phase !== 'over'; i++) {
    stepMatch(
      match,
      { left: decide(brains.left, match, 'left', random), right: decide(brains.right, match, 'right', random) },
      random,
    )
    const { ball, slimes } = match
    if (![ball.x, ball.y, ball.vx, ball.vy, slimes.left.x, slimes.right.x].every(Number.isFinite)) {
      throw new Error('Physics produced a value that is not a number')
    }
    if (ball.x < 0 || ball.x > FIELD_W || ball.y > GROUND_Y) throw new Error('The ball left the field')
  }
  expect(match.phase).toBe('over')
  return match
}

/** Goals for and against `stronger`, over matches played from both ends. */
function series(stronger: Level, weaker: Level): [number, number] {
  let made = 0
  let letIn = 0
  for (let seed = 1; seed <= 4; seed++) {
    const home = playMatch(stronger, weaker, seed)
    const away = playMatch(weaker, stronger, seed + 100)
    made += home.score.left + away.score.right
    letIn += home.score.right + away.score.left
  }
  if (process.env.SHOW_SCORES) console.log(stronger, made, weaker, letIn)
  return [made, letIn]
}

describe('computer players', () => {
  it.each([
    ['medium', 'easy'],
    ['hard', 'medium'],
    ['pro', 'hard'],
  ] as [Level, Level][])('%s outscores %s', (stronger, weaker) => {
    const [made, letIn] = series(stronger, weaker)
    expect(made).toBeGreaterThan(letIn)
  })

  it.each(['classic', 'moon', 'fast', 'ice'] as StyleId[])('finishes a match with goals in %s', (style) => {
    let goals = 0
    for (let seed = 1; seed <= 3; seed++) {
      const { score } = playMatch('hard', 'medium', seed, style)
      if (process.env.SHOW_SCORES) console.log(style, score)
      goals += score.left + score.right
    }
    expect(goals).toBeGreaterThan(0)
  })

  it('gives the same match for the same seed', () => {
    expect(playMatch('easy', 'pro', 9, 'classic', 20)).toEqual(playMatch('easy', 'pro', 9, 'classic', 20))
  })
})
