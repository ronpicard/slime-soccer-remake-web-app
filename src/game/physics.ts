/**
 * Pure ball and slime physics. Units are field pixels and seconds, y grows downward.
 * Nothing here reads the clock, the DOM or Math.random, so it can be tested and
 * replayed, and the computer player can look ahead with the very same rules.
 */

export const FIELD_W = 920
export const FIELD_H = 506
export const GROUND_Y = 408
export const SLIME_R = 60
export const BALL_R = 13
/** Top of the crossbar. */
export const GOAL_TOP = 286
/** Goals reach this far in from each side of the field. */
export const GOAL_DEPTH = 64
export const BAR_THICKNESS = 6
/** Fixed simulation step. */
export const STEP = 1 / 120

const SLIME_MIN_X = SLIME_R + 4
const SLIME_MAX_X = FIELD_W - SLIME_R - 4
const JUMP_HEIGHT = 170
/** Leave the ground, peak and land again, in seconds (classic gravity). */
const JUMP_TIME = 0.6
const SLIME_G = (8 * JUMP_HEIGHT) / (JUMP_TIME * JUMP_TIME)
/** How fast a ball shoots out when a slime lands on top of it. */
const SQUIRT_SPEED = 640

export type Side = 'left' | 'right'
export type StyleId = 'classic' | 'moon' | 'fast' | 'ice'

export interface Ball {
  x: number
  y: number
  vx: number
  vy: number
}

export interface Slime {
  x: number
  y: number
  vx: number
  vy: number
  grounded: boolean
}

export interface Input {
  left: boolean
  right: boolean
  jump: boolean
}

export const NO_INPUT: Readonly<Input> = { left: false, right: false, jump: false }

export interface Physics {
  ballG: number
  slimeG: number
  jumpV: number
  runSpeed: number
  /** Speed gained per second while a direction is held. */
  accel: number
  /** Speed lost per second with no direction held. */
  brake: number
  /** Share of closing speed returned by a slime. */
  slimeBounce: number
  /** Share of a slime's rising or falling speed that reaches the ball. */
  lift: number
  groundBounce: number
  wallBounce: number
  /** Exponential slowdown per second, rolling and in the air. */
  rollDrag: number
  airDrag: number
  maxBallSpeed: number
  serve: number
}

const CLASSIC: Physics = {
  ballG: 1300,
  slimeG: SLIME_G,
  jumpV: jumpSpeed(SLIME_G),
  runSpeed: 335,
  accel: 7000,
  brake: 9000,
  slimeBounce: 0.4,
  lift: 0.35,
  groundBounce: 0.74,
  wallBounce: 0.86,
  rollDrag: 0.7,
  airDrag: 0.1,
  maxBallSpeed: 800,
  serve: 1,
}

const STYLES: Record<StyleId, Physics> = {
  classic: CLASSIC,
  moon: {
    ...CLASSIC,
    ballG: CLASSIC.ballG * 0.24,
    slimeG: SLIME_G * 0.24,
    jumpV: jumpSpeed(SLIME_G * 0.24),
    rollDrag: 0.3,
    airDrag: 0.05,
    maxBallSpeed: 560,
    serve: 0.52,
  },
  fast: {
    ...CLASSIC,
    ballG: CLASSIC.ballG * 1.5,
    slimeG: SLIME_G * 1.4,
    jumpV: jumpSpeed(SLIME_G * 1.4),
    runSpeed: 600,
    accel: 14000,
    brake: 16000,
    groundBounce: 0.8,
    maxBallSpeed: 1200,
    serve: 1.35,
  },
  ice: {
    ...CLASSIC,
    accel: 1150,
    brake: 260,
    groundBounce: 0.84,
    wallBounce: 0.97,
    rollDrag: 0.05,
    airDrag: 0.03,
  },
}

export function physicsFor(style: StyleId): Physics {
  return STYLES[style]
}

function jumpSpeed(gravity: number): number {
  return Math.sqrt(2 * gravity * JUMP_HEIGHT)
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function newSlime(side: Side): Slime {
  return {
    x: side === 'left' ? FIELD_W * 0.22 : FIELD_W * 0.78,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    grounded: true,
  }
}

function approach(value: number, target: number, amount: number): number {
  return value < target ? Math.min(value + amount, target) : Math.max(value - amount, target)
}

/** Move one slime. Returns true on the step it lands. */
export function stepSlime(s: Slime, input: Readonly<Input>, p: Physics, dt: number, speed = 1): boolean {
  const dir = Number(input.right) - Number(input.left)
  s.vx = approach(s.vx, dir * p.runSpeed * speed, (dir ? p.accel : p.brake) * dt)
  s.x += s.vx * dt
  if (s.x < SLIME_MIN_X || s.x > SLIME_MAX_X) {
    s.x = clamp(s.x, SLIME_MIN_X, SLIME_MAX_X)
    s.vx = 0
  }

  if (s.grounded) {
    if (!input.jump) return false
    s.vy = -p.jumpV
    s.grounded = false
  }
  // Average of old and new speed, so jump height does not depend on the step size.
  s.y += s.vy * dt + 0.5 * p.slimeG * dt * dt
  s.vy += p.slimeG * dt
  if (s.y < GROUND_Y) return false
  s.y = GROUND_Y
  s.vy = 0
  s.grounded = true
  return true
}

export type Bounce = 'ground' | 'wall' | 'bar' | null

/** Move the ball and bounce it off the ground, walls and goal frames. */
export function stepBall(b: Ball, p: Physics, dt: number): Bounce {
  b.x += b.vx * dt
  b.y += b.vy * dt + 0.5 * p.ballG * dt * dt
  b.vy += p.ballG * dt
  b.vx *= Math.exp(-p.airDrag * dt)

  let hit: Bounce = null
  if (hitCrossbar(b, p, 'left') || hitCrossbar(b, p, 'right')) hit = 'bar'

  if (b.x < BALL_R) {
    b.x = BALL_R
    if (b.vx < 0) {
      // The net swallows most of the pace; the wall above it does not.
      b.vx *= -(b.y > GOAL_TOP ? 0.15 : p.wallBounce)
      hit = 'wall'
    }
  } else if (b.x > FIELD_W - BALL_R) {
    b.x = FIELD_W - BALL_R
    if (b.vx > 0) {
      b.vx *= -(b.y > GOAL_TOP ? 0.15 : p.wallBounce)
      hit = 'wall'
    }
  }

  if (b.y >= GROUND_Y - BALL_R) {
    b.y = GROUND_Y - BALL_R
    if (b.vy > 0) {
      const settle = b.vy < p.ballG * 0.03
      if (!settle) hit = 'ground'
      b.vy = settle ? 0 : -b.vy * p.groundBounce
    }
    b.vx *= Math.exp(-p.rollDrag * dt)
  }
  limitSpeed(b, p.maxBallSpeed)
  return hit
}

/** The crossbar is a solid bar with a rounded front end. */
function hitCrossbar(b: Ball, p: Physics, side: Side): boolean {
  const r = BAR_THICKNESS / 2
  const y = GOAL_TOP + r
  const px = side === 'left' ? clamp(b.x, 0, GOAL_DEPTH - r) : clamp(b.x, FIELD_W - GOAL_DEPTH + r, FIELD_W)
  const dx = b.x - px
  const dy = b.y - y
  const reach = r + BALL_R
  const dist = Math.hypot(dx, dy)
  if (dist >= reach) return false
  const nx = dist > 1e-6 ? dx / dist : 0
  const ny = dist > 1e-6 ? dy / dist : -1
  b.x = px + nx * reach
  b.y = y + ny * reach
  const vn = b.vx * nx + b.vy * ny
  if (vn < 0) {
    b.vx -= (1 + p.wallBounce * 0.8) * vn * nx
    b.vy -= (1 + p.wallBounce * 0.8) * vn * ny
  }
  // Tip a ball resting on the roof back into play so it can never get stuck there.
  if (ny < -0.7) {
    const inward = side === 'left' ? 1 : -1
    if (b.vx * inward < 90) b.vx += inward * 12
  }
  return vn < -60
}

function limitSpeed(b: Ball, max: number): void {
  const speed = Math.hypot(b.vx, b.vy)
  if (speed > max) {
    b.vx *= max / speed
    b.vy *= max / speed
  }
}

/**
 * Bounce the ball off one slime: a solid half circle, round on top and flat below.
 * Returns the closing speed of the hit, or 0 when they do not touch.
 */
export function hitSlime(b: Ball, s: Slime, p: Physics): number {
  const dx = b.x - s.x
  const dy = b.y - s.y

  if (dy > 0) {
    if (s.grounded) return 0
    return hitUnderside(b, s, p, dx, dy)
  }

  const reach = SLIME_R + BALL_R
  const dist = Math.hypot(dx, dy)
  if (dist >= reach) return 0
  const nx = dist > 1e-6 ? dx / dist : 0
  const ny = dist > 1e-6 ? dy / dist : -1
  b.x = s.x + nx * reach
  b.y = s.y + ny * reach
  return reflect(b, s, p, nx, ny)
}

function hitUnderside(b: Ball, s: Slime, p: Physics, dx: number, dy: number): number {
  const px = clamp(dx, -SLIME_R, SLIME_R)
  const gx = dx - px
  const dist = Math.hypot(gx, dy)
  if (dist >= BALL_R) return 0

  const floor = GROUND_Y - BALL_R
  if (Math.abs(gx) < 1e-6 && s.y + BALL_R > floor) {
    // Landed on the ball: the slime rests on it while it squirts out sideways.
    const closing = Math.max(0, s.vy)
    // A ball already on the move keeps going, so a second slime can knock it through
    // underneath instead of trapping it there.
    const lead = Math.abs(b.vx) > 40 ? b.vx : dx
    const away = lead === 0 ? (s.x < FIELD_W / 2 ? 1 : -1) : Math.sign(lead)
    b.y = floor
    b.vy = 0
    b.vx = away * Math.max(Math.abs(b.vx), Math.min(SQUIRT_SPEED, p.maxBallSpeed))
    s.y = floor - BALL_R
    s.vy = 0
    return closing
  }
  const nx = gx / dist
  const ny = dy / dist
  b.x = s.x + px + nx * BALL_R
  b.y = Math.min(s.y + ny * BALL_R, floor)
  return reflect(b, s, p, nx, ny)
}

function reflect(b: Ball, s: Slime, p: Physics, nx: number, ny: number): number {
  const vn = (b.vx - s.vx) * nx + (b.vy - s.vy * p.lift) * ny
  if (vn >= 0) return 0
  b.vx -= (1 + p.slimeBounce) * vn * nx
  b.vy -= (1 + p.slimeBounce) * vn * ny
  limitSpeed(b, p.maxBallSpeed)
  return -vn
}

/** Keep the ball inside the field after a slime has pushed it. */
export function containBall(b: Ball): void {
  b.x = clamp(b.x, BALL_R, FIELD_W - BALL_R)
  b.y = Math.min(b.y, GROUND_Y - BALL_R)
}

/** Which side has scored: the whole ball must cross the line, under the bar. */
export function goalFor(b: Ball): Side | null {
  if (b.y <= GOAL_TOP + BAR_THICKNESS) return null
  if (b.x + BALL_R <= GOAL_DEPTH) return 'right'
  if (b.x - BALL_R >= FIELD_W - GOAL_DEPTH) return 'left'
  return null
}
