import { describe, expect, it } from 'vitest'
import {
  type Ball,
  BALL_R,
  FIELD_W,
  GOAL_DEPTH,
  GOAL_TOP,
  GROUND_Y,
  NO_INPUT,
  SLIME_R,
  STEP,
  type StyleId,
  containBall,
  goalFor,
  hitSlime,
  newSlime,
  physicsFor,
  stepBall,
  stepSlime,
} from './physics'

const classic = physicsFor('classic')
const STYLES: StyleId[] = ['classic', 'moon', 'fast', 'ice']
const ball = (over: Partial<Ball> = {}): Ball => ({ x: 460, y: 200, vx: 0, vy: 0, ...over })
const speed = (b: Ball) => Math.hypot(b.vx, b.vy)

describe('slimes', () => {
  it.each(STYLES)('jump to the same height in %s and land on the ground', (style) => {
    const s = newSlime('left')
    let top = s.y
    let steps = 0
    stepSlime(s, { ...NO_INPUT, jump: true }, physicsFor(style), STEP)
    while (!s.grounded && steps++ < 1000) {
      stepSlime(s, NO_INPUT, physicsFor(style), STEP)
      top = Math.min(top, s.y)
    }
    expect(GROUND_Y - top).toBeCloseTo(170, 0)
    expect(s.y).toBe(GROUND_Y)
  })

  it('cannot jump again in mid-air', () => {
    const s = newSlime('left')
    stepSlime(s, { ...NO_INPUT, jump: true }, classic, STEP)
    const rising = s.vy
    stepSlime(s, { ...NO_INPUT, jump: true }, classic, STEP)
    expect(s.vy).toBeGreaterThan(rising)
  })

  it('stop at the edges of the field', () => {
    const s = newSlime('left')
    for (let i = 0; i < 600; i++) stepSlime(s, { ...NO_INPUT, left: true }, classic, STEP)
    expect(s.x).toBe(SLIME_R + 4)
    for (let i = 0; i < 1200; i++) stepSlime(s, { ...NO_INPUT, right: true }, classic, STEP)
    expect(s.x).toBe(FIELD_W - SLIME_R - 4)
  })

  it('glide on ice but stop quickly in classic', () => {
    const glide = (style: StyleId) => {
      const s = newSlime('left')
      s.vx = 400
      const from = s.x
      for (let i = 0; i < 60; i++) stepSlime(s, NO_INPUT, physicsFor(style), STEP)
      return s.x - from
    }
    expect(glide('classic')).toBeLessThan(15)
    expect(glide('ice')).toBeGreaterThan(120)
  })
})

describe('ball', () => {
  it.each(STYLES)('loses height with every bounce in %s', (style) => {
    const b = ball({ y: 150 })
    let peak = GROUND_Y
    let bounced = false
    for (let i = 0; i < 1200; i++) {
      if (stepBall(b, physicsFor(style), STEP) === 'ground') {
        if (bounced) break
        bounced = true
      }
      if (bounced) peak = Math.min(peak, b.y)
    }
    expect(bounced).toBe(true)
    expect(peak).toBeGreaterThan(150)
    expect(peak).toBeLessThan(GROUND_Y - BALL_R)
  })

  it('comes to rest instead of jittering', () => {
    const b = ball()
    for (let i = 0; i < 1500; i++) stepBall(b, classic, STEP)
    expect(b.y).toBe(GROUND_Y - BALL_R)
    expect(b.vy).toBe(0)
  })

  it('bounces back off the wall above a goal', () => {
    const b = ball({ x: 40, y: 120, vx: -600 })
    for (let i = 0; i < 12; i++) stepBall(b, classic, STEP)
    expect(b.vx).toBeGreaterThan(400)
    expect(b.x).toBeGreaterThanOrEqual(BALL_R)
  })

  it('cannot drop through the crossbar, and rolls back into play', () => {
    for (const x of [BALL_R, 20, 40, 60, FIELD_W - 60, FIELD_W - 20]) {
      const b = ball({ x, y: 100 })
      for (let i = 0; i < 900; i++) {
        stepBall(b, classic, STEP)
        expect(goalFor(b)).toBeNull()
        if (b.x > GOAL_DEPTH + BALL_R && b.x < FIELD_W - GOAL_DEPTH - BALL_R) break
      }
      expect(b.x).toBeGreaterThan(GOAL_DEPTH + BALL_R)
      expect(b.x).toBeLessThan(FIELD_W - GOAL_DEPTH - BALL_R)
    }
  })

  it('cannot tunnel through the crossbar at top speed', () => {
    const fast = physicsFor('fast')
    const b = ball({ x: 30, y: 200, vy: fast.maxBallSpeed })
    for (let i = 0; i < 20; i++) stepBall(b, fast, STEP)
    expect(b.y).toBeLessThan(GOAL_TOP)
  })
})

describe('slime and ball', () => {
  it('reflects a falling ball straight up off the top of the dome', () => {
    const s = newSlime('left')
    const b = ball({ x: s.x, y: GROUND_Y - SLIME_R - BALL_R + 3, vy: 500 })
    expect(hitSlime(b, s, classic)).toBeCloseTo(500)
    expect(b.vy).toBeCloseTo(-500 * classic.slimeBounce)
    expect(b.vx).toBeCloseTo(0)
  })

  it('gives a running slime a harder kick than a standing one', () => {
    const kick = (vx: number) => {
      const s = { ...newSlime('left'), vx }
      const b = ball({ x: s.x + SLIME_R + BALL_R - 4, y: GROUND_Y - BALL_R })
      hitSlime(b, s, classic)
      return b.vx
    }
    expect(kick(0)).toBe(0)
    expect(kick(335)).toBeGreaterThan(335 * 1.2)
  })

  it('separates them completely', () => {
    const s = newSlime('left')
    const b = ball({ x: s.x + 20, y: GROUND_Y - 30, vy: 100 })
    hitSlime(b, s, classic)
    expect(Math.hypot(b.x - s.x, b.y - s.y)).toBeCloseTo(SLIME_R + BALL_R)
  })

  it('leaves a ball that is not touching alone', () => {
    const s = newSlime('left')
    const b = ball({ x: s.x + 200 })
    expect(hitSlime(b, s, classic)).toBe(0)
    expect(b).toEqual(ball({ x: s.x + 200 }))
  })

  it('has a flat underside: a ball well below an airborne slime is not touched', () => {
    const s = { ...newSlime('left'), y: 260, grounded: false }
    const b = ball({ x: s.x, y: 260 + 40 })
    expect(hitSlime(b, s, classic)).toBe(0)
  })

  it('squirts the ball out when a slime lands on it', () => {
    const s = { ...newSlime('left'), y: GROUND_Y - 80, vy: 300, grounded: false }
    const b = ball({ x: s.x + 5, y: GROUND_Y - BALL_R })
    for (let i = 0; i < 60; i++) {
      stepSlime(s, NO_INPUT, classic, STEP)
      stepBall(b, classic, STEP)
      hitSlime(b, s, classic)
      containBall(b)
      expect(b.y).toBeLessThanOrEqual(GROUND_Y - BALL_R)
    }
    expect(s.y).toBe(GROUND_Y)
    expect(b.x - s.x).toBeGreaterThanOrEqual(SLIME_R)
  })

  it('cannot be trapped between one slime standing on it and another in the way', () => {
    const top = { ...newSlime('left'), x: 400, y: GROUND_Y - 90, vy: 200, grounded: false }
    const block = { ...newSlime('right'), x: 400 + 55 + SLIME_R }
    const b = ball({ x: 440, y: GROUND_Y - BALL_R })
    let steps = 0
    while (!top.grounded && steps++ < 120) {
      stepSlime(top, { ...NO_INPUT, right: true }, classic, STEP)
      stepSlime(block, { ...NO_INPUT, left: true }, classic, STEP)
      stepBall(b, classic, STEP)
      hitSlime(b, top, classic)
      hitSlime(b, block, classic)
      containBall(b)
    }
    expect(top.grounded).toBe(true)
  })

  it.each(STYLES)('never exceeds the speed limit in %s', (style) => {
    const p = physicsFor(style)
    const s = { ...newSlime('left'), y: 300, vx: p.runSpeed, vy: -p.jumpV, grounded: false }
    const b = ball({ x: s.x + 50, y: 260, vx: -p.maxBallSpeed })
    hitSlime(b, s, p)
    expect(speed(b)).toBeLessThanOrEqual(p.maxBallSpeed + 1e-6)
  })
})

describe('goals', () => {
  const low = GROUND_Y - BALL_R
  it('needs the whole ball over the line', () => {
    expect(goalFor(ball({ x: GOAL_DEPTH, y: low }))).toBeNull()
    expect(goalFor(ball({ x: GOAL_DEPTH - BALL_R, y: low }))).toBe('right')
    expect(goalFor(ball({ x: FIELD_W - GOAL_DEPTH, y: low }))).toBeNull()
    expect(goalFor(ball({ x: FIELD_W - GOAL_DEPTH + BALL_R, y: low }))).toBe('left')
  })
  it('does not count above the bar', () => {
    expect(goalFor(ball({ x: 20, y: GOAL_TOP - 20 }))).toBeNull()
  })
})
