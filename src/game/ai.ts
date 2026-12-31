/**
 * The computer player. A few times a second it tries each move (left, right or stay,
 * with or without a jump) in a quick look-ahead that uses the real physics, then picks
 * the one that ends best. Levels change how quickly it reacts, how far it looks ahead,
 * how often it slips up and, below Hard, how fast it runs. It never moves faster than
 * a person can.
 */
import { CAMP_SECONDS, type Match, isCamping, other } from './match'
import {
  type Ball,
  type Input,
  type Physics,
  type Side,
  type Slime,
  FIELD_W,
  NO_INPUT,
  STEP,
  containBall,
  goalFor,
  hitSlime,
  physicsFor,
  stepBall,
  stepSlime,
} from './physics'
import type { Random } from './random'

export type Level = 'easy' | 'medium' | 'hard' | 'pro'
export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard', 'pro']

interface Skill {
  /** Seconds between decisions. */
  think: number
  /** Seconds before it notices where the ball has gone. */
  delay: number
  /** Seconds it looks ahead. */
  horizon: number
  /** Chance that a decision is a random one. */
  slip: number
  speed: number
  expectsRival: boolean
}

const SKILLS: Record<Level, Skill> = {
  easy: { think: 0.45, delay: 0.38, horizon: 0.4, slip: 0.25, speed: 0.55, expectsRival: false },
  medium: { think: 0.24, delay: 0.2, horizon: 0.65, slip: 0.12, speed: 0.8, expectsRival: false },
  hard: { think: 0.1, delay: 0.09, horizon: 0.95, slip: 0.03, speed: 1, expectsRival: false },
  pro: { think: 0.06, delay: 0.03, horizon: 1.3, slip: 0, speed: 1, expectsRival: true },
}

export function speedFor(level: Level): number {
  return SKILLS[level].speed
}

const MOVES: readonly Input[] = [
  { left: false, right: false, jump: false },
  { left: true, right: false, jump: false },
  { left: false, right: true, jump: false },
  { left: false, right: false, jump: true },
  { left: true, right: false, jump: true },
  { left: false, right: true, jump: true },
]
const LOOK_STEP = 1 / 60
const HOLD_SECONDS = 0.22

export interface Brain {
  level: Level
  wait: number
  move: Readonly<Input>
  seen: Ball[]
}

export function newBrain(level: Level): Brain {
  return { level, wait: 0, move: NO_INPUT, seen: [] }
}

/** Call once per simulation step. */
export function decide(brain: Brain, match: Match, side: Side, random: Random): Readonly<Input> {
  if (match.phase !== 'play') {
    brain.seen.length = 0
    brain.wait = 0
    brain.move = NO_INPUT
    return NO_INPUT
  }
  const skill = SKILLS[brain.level]
  brain.seen.push({ ...match.ball })
  if (brain.seen.length > Math.round(skill.delay / STEP) + 1) brain.seen.shift()

  brain.wait -= STEP
  if (brain.wait > 0) return brain.move
  brain.wait = skill.think * (0.8 + random() * 0.4)
  brain.move =
    random() < skill.slip
      ? MOVES[Math.floor(random() * MOVES.length)]
      : bestMove(match, side, skill, expectedBall(brain, match))
  return brain.move
}

/** Where the ball should be now, judging only by what it had noticed a moment ago. */
function expectedBall(brain: Brain, match: Match): Ball {
  const ball = { ...brain.seen[0] }
  const p = physicsFor(match.rules.style)
  for (let i = 1; i < brain.seen.length; i++) stepBall(ball, p, STEP)
  return ball
}

function bestMove(match: Match, side: Side, skill: Skill, ball: Ball): Readonly<Input> {
  let best = MOVES[0]
  let bestValue = -Infinity
  for (const move of MOVES) {
    if (move.jump && !match.slimes[side].grounded) continue
    const value = lookAhead(match, side, skill, ball, move)
    if (value > bestValue) {
      best = move
      bestValue = value
    }
  }
  return best
}

function lookAhead(match: Match, side: Side, skill: Skill, start: Ball, move: Readonly<Input>): number {
  const p = physicsFor(match.rules.style)
  const ball = { ...start }
  const me = { ...match.slimes[side] }
  const rival = { ...match.slimes[other(side)] }
  const dir = side === 'left' ? 1 : -1
  const mySpeed = match.rules.speed[side]
  const rivalSpeed = match.rules.speed[other(side)]

  // Only plan around a rival who is actually playing; a parked one is just an obstacle.
  const rivalActive = skill.expectsRival && (Math.abs(rival.vx) > 30 || !rival.grounded)

  for (let t = 0; t < skill.horizon; t += LOOK_STEP) {
    stepSlime(me, t < HOLD_SECONDS ? move : chase(me, ball, dir), p, LOOK_STEP, mySpeed)
    if (rivalActive) stepSlime(rival, chase(rival, ball, -dir), p, LOOK_STEP, rivalSpeed)
    stepBall(ball, p, LOOK_STEP)
    hitSlime(ball, me, p)
    hitSlime(ball, rival, p)
    containBall(ball)
    const scorer = goalFor(ball)
    if (scorer) return scorer === side ? 20 - t : -20 + t
  }
  return judge(match, side, ball, me, dir, p) - (move.jump ? 0.04 : 0)
}

/** Higher is better for `side`. */
function judge(match: Match, side: Side, ball: Ball, me: Slime, dir: number, p: Physics): number {
  const progress = dir > 0 ? ball.x / FIELD_W : 1 - ball.x / FIELD_W
  const pace = (ball.vx * dir) / p.maxBallSpeed
  // Being goal-side of the ball, just behind it, beats being caught ahead of it.
  const gap = (ball.x - me.x) * dir
  const place = gap > 0 ? -Math.abs(gap - 60) / FIELD_W : -0.9 + gap / FIELD_W
  const camping =
    match.rules.noCamping && isCamping(side, me) ? 6 * (1 - match.camp[side] / CAMP_SECONDS) : 0
  return 2.2 * progress + 0.9 * pace + 1.1 * place - camping
}

/** Simple follow-up play used inside the look-ahead. */
function chase(me: Slime, ball: Ball, dir: number): Input {
  const target = ball.x + ball.vx * 0.1 - dir * 48
  const dx = target - me.x
  const above = me.y - ball.y
  return {
    left: dx < -8,
    right: dx > 8,
    jump: me.grounded && Math.abs(ball.x - me.x) < 80 && above > 85 && above < 210 && ball.vy > -150,
  }
}
