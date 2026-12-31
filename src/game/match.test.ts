import { describe, expect, it } from 'vitest'
import {
  CAMP_SECONDS,
  GOAL_SECONDS,
  KICKOFF_SECONDS,
  type Match,
  type MatchEvent,
  type MatchRules,
  formatClock,
  newMatch,
  stepMatch,
  winnerOf,
} from './match'
import { BALL_R, FIELD_W, GROUND_Y, NO_INPUT, STEP } from './physics'
import { seededRandom } from './random'

const RULES: MatchRules = {
  style: 'classic',
  seconds: 60,
  needsWinner: false,
  noCamping: true,
  speed: { left: 1, right: 1 },
}
const IDLE = { left: NO_INPUT, right: NO_INPUT }

function run(match: Match, seconds: number): MatchEvent[] {
  const random = seededRandom(1)
  const events: MatchEvent[] = []
  for (let i = 0; i < Math.round(seconds / STEP); i++) events.push(...stepMatch(match, IDLE, random))
  return events
}

function playing(rules: Partial<MatchRules> = {}): Match {
  const match = newMatch({ ...RULES, ...rules }, seededRandom(1))
  match.phase = 'play'
  return match
}

const inRightGoal = { x: FIELD_W - 20, y: GROUND_Y - BALL_R, vx: 0, vy: 0 }
const inLeftGoal = { x: 20, y: GROUND_Y - BALL_R, vx: 0, vy: 0 }

describe('kick-off', () => {
  it('holds the ball, then serves, without using match time', () => {
    const match = newMatch(RULES, seededRandom(1))
    expect(run(match, KICKOFF_SECONDS - 0.1)).toEqual([])
    expect(match.timeLeft).toBe(60)
    expect(run(match, 0.2)).toContainEqual({ type: 'serve' })
    expect(match.phase).toBe('play')
  })
})

describe('scoring', () => {
  it('counts a goal once, stops the clock, then serves to the side that conceded', () => {
    const match = playing()
    match.ball = { ...inRightGoal }
    const events = run(match, GOAL_SECONDS - 0.1)
    expect(events.filter((e) => e.type === 'goal')).toEqual([{ type: 'goal', side: 'left', reason: 'goal' }])
    expect(match.score).toEqual({ left: 1, right: 0 })
    expect(match.timeLeft).toBe(60)
    run(match, 0.2)
    expect(match.phase).toBe('kickoff')
    expect(match.serveTo).toBe('right')
    expect(match.ball.x).toBe(FIELD_W / 2)
  })

  it('credits the right side for a ball in the left goal', () => {
    const match = playing()
    match.ball = { ...inLeftGoal }
    run(match, 0.1)
    expect(match.score).toEqual({ left: 0, right: 1 })
  })
})

describe('no goal camping', () => {
  it('gives a goal away after three seconds in your own goal', () => {
    const match = playing()
    match.slimes.left.x = 70
    expect(run(match, CAMP_SECONDS - 0.1).some((e) => e.type === 'goal')).toBe(false)
    expect(run(match, 0.2)).toContainEqual({ type: 'goal', side: 'right', reason: 'camping' })
  })

  it('can be turned off, and does not punish the other goal', () => {
    const relaxed = playing({ noCamping: false })
    relaxed.slimes.left.x = 70
    expect(run(relaxed, 5).some((e) => e.type === 'goal')).toBe(false)
    const visiting = playing()
    visiting.slimes.left.x = FIELD_W - 70
    expect(run(visiting, 5).some((e) => e.type === 'goal')).toBe(false)
  })
})

describe('full time', () => {
  it('ends a friendly as a draw', () => {
    const match = playing({ seconds: 1 })
    expect(run(match, 1.1)).toContainEqual({ type: 'over', winner: null })
    expect(run(match, 1)).toEqual([])
  })

  it('names the side in front', () => {
    const match = playing({ seconds: 1 })
    match.score.right = 2
    expect(run(match, 1.1)).toContainEqual({ type: 'over', winner: 'right' })
    expect(winnerOf(match)).toBe('right')
  })

  it('plays a golden goal when a winner is needed', () => {
    const match = playing({ seconds: 1, needsWinner: true })
    expect(run(match, 1.1)).toContainEqual({ type: 'golden' })
    expect(match.phase).toBe('kickoff')
    match.phase = 'play'
    match.ball = { ...inLeftGoal }
    expect(run(match, GOAL_SECONDS + 0.1)).toContainEqual({ type: 'over', winner: 'right' })
  })
})

it('formats the clock', () => {
  expect(formatClock(60)).toBe('1:00')
  expect(formatClock(59.2)).toBe('1:00')
  expect(formatClock(480)).toBe('8:00')
  expect(formatClock(12)).toBe('0:12')
  expect(formatClock(9.41)).toBe('9.5')
  expect(formatClock(0)).toBe('0.0')
})
