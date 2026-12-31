/** Match rules: kick-offs, the clock, scoring, golden goals and the no-camping rule. */
import {
  type Ball,
  type Input,
  type Physics,
  type Side,
  type Slime,
  type StyleId,
  BALL_R,
  FIELD_W,
  GOAL_DEPTH,
  GROUND_Y,
  STEP,
  containBall,
  goalFor,
  hitSlime,
  newSlime,
  physicsFor,
  stepBall,
  stepSlime,
} from './physics'
import type { Random } from './random'

export const KICKOFF_SECONDS = 0.9
export const GOAL_SECONDS = 1.7
/** How long a slime may stand in its own goal before it gives a goal away. */
export const CAMP_SECONDS = 3
const CAMP_ZONE = GOAL_DEPTH + 26

export interface MatchRules {
  style: StyleId
  seconds: number
  /** A draw goes to a golden goal. */
  needsWinner: boolean
  noCamping: boolean
  /** Share of full running speed for each side. */
  speed: Record<Side, number>
}

export type Phase = 'kickoff' | 'play' | 'goal' | 'over'

export interface Match {
  rules: MatchRules
  phase: Phase
  /** Seconds left in a kick-off or goal celebration. */
  phaseLeft: number
  timeLeft: number
  golden: boolean
  score: Record<Side, number>
  ball: Ball
  slimes: Record<Side, Slime>
  /** Seconds of camping allowance left. */
  camp: Record<Side, number>
  serveTo: Side
}

export type MatchEvent =
  | { type: 'serve' }
  | { type: 'goal'; side: Side; reason: 'goal' | 'camping' }
  | { type: 'kick'; side: Side; power: number }
  | { type: 'bounce'; on: 'ground' | 'wall' | 'bar'; power: number }
  | { type: 'land'; side: Side }
  | { type: 'golden' }
  | { type: 'over'; winner: Side | null }

export const other = (side: Side): Side => (side === 'left' ? 'right' : 'left')
const SIDES: readonly Side[] = ['left', 'right']

export function newMatch(rules: MatchRules, random: Random): Match {
  const match: Match = {
    rules,
    phase: 'kickoff',
    phaseLeft: KICKOFF_SECONDS,
    timeLeft: rules.seconds,
    golden: false,
    score: { left: 0, right: 0 },
    ball: { x: 0, y: 0, vx: 0, vy: 0 },
    slimes: { left: newSlime('left'), right: newSlime('right') },
    camp: { left: CAMP_SECONDS, right: CAMP_SECONDS },
    serveTo: random() < 0.5 ? 'left' : 'right',
  }
  lineUp(match)
  return match
}

function lineUp(m: Match): void {
  m.phase = 'kickoff'
  m.phaseLeft = KICKOFF_SECONDS
  m.ball = { x: FIELD_W / 2, y: GROUND_Y - BALL_R, vx: 0, vy: 0 }
  m.slimes = { left: newSlime('left'), right: newSlime('right') }
  m.camp = { left: CAMP_SECONDS, right: CAMP_SECONDS }
}

function serve(m: Match, p: Physics, random: Random): void {
  const dir = m.serveTo === 'right' ? 1 : -1
  m.ball.vx = dir * (90 + random() * 60) * p.serve
  m.ball.vy = -(560 + random() * 160) * p.serve
  m.phase = 'play'
}

export function winnerOf(m: Match): Side | null {
  if (m.score.left === m.score.right) return null
  return m.score.left > m.score.right ? 'left' : 'right'
}

export function isCamping(side: Side, slime: Slime): boolean {
  return side === 'left' ? slime.x < CAMP_ZONE : slime.x > FIELD_W - CAMP_ZONE
}

/** Advance one fixed step and report what happened. */
export function stepMatch(m: Match, inputs: Record<Side, Readonly<Input>>, random: Random): MatchEvent[] {
  const events: MatchEvent[] = []
  if (m.phase === 'over') return events
  const p = physicsFor(m.rules.style)

  if (m.phase === 'kickoff') {
    m.phaseLeft -= STEP
    if (m.phaseLeft <= 0) {
      serve(m, p, random)
      events.push({ type: 'serve' })
    }
    return events
  }

  moveEverything(m, inputs, p, events)

  if (m.phase === 'goal') {
    // The clock waits while the ball is in the net.
    m.phaseLeft -= STEP
    if (m.phaseLeft <= 0) {
      if (m.golden) finish(m, events)
      else lineUp(m)
    }
    return events
  }

  const scorer = goalFor(m.ball)
  if (scorer) {
    score(m, scorer, 'goal', events)
    return events
  }
  if (m.rules.noCamping) {
    for (const side of SIDES) {
      const change = isCamping(side, m.slimes[side]) ? -STEP : STEP * 1.5
      m.camp[side] = Math.min(CAMP_SECONDS, m.camp[side] + change)
      if (m.camp[side] <= 0) {
        score(m, other(side), 'camping', events)
        return events
      }
    }
  }

  if (m.golden) return events
  m.timeLeft = Math.max(0, m.timeLeft - STEP)
  if (m.timeLeft > 0) return events
  if (m.rules.needsWinner && !winnerOf(m)) {
    m.golden = true
    events.push({ type: 'golden' })
    lineUp(m)
  } else {
    finish(m, events)
  }
  return events
}

function score(m: Match, side: Side, reason: 'goal' | 'camping', events: MatchEvent[]): void {
  m.score[side] += 1
  m.serveTo = other(side)
  m.phase = 'goal'
  m.phaseLeft = GOAL_SECONDS
  events.push({ type: 'goal', side, reason })
}

function finish(m: Match, events: MatchEvent[]): void {
  m.phase = 'over'
  events.push({ type: 'over', winner: winnerOf(m) })
}

function moveEverything(
  m: Match,
  inputs: Record<Side, Readonly<Input>>,
  p: Physics,
  events: MatchEvent[],
): void {
  for (const side of SIDES) {
    if (stepSlime(m.slimes[side], inputs[side], p, STEP, m.rules.speed[side])) events.push({ type: 'land', side })
  }
  const fall = Math.hypot(m.ball.vx, m.ball.vy)
  const bounce = stepBall(m.ball, p, STEP)
  if (bounce) events.push({ type: 'bounce', on: bounce, power: fall })
  for (const side of SIDES) {
    const power = hitSlime(m.ball, m.slimes[side], p)
    if (power > 0) events.push({ type: 'kick', side, power })
  }
  containBall(m.ball)
}

export function formatClock(seconds: number): string {
  if (seconds < 10) return (Math.ceil(Math.max(0, seconds) * 10) / 10).toFixed(1)
  const whole = Math.ceil(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
