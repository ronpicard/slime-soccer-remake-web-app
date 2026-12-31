/** Looks only: squash, dust, confetti and crowd. Nothing here affects play. */
import type { MatchEvent } from './match'
import { type Side, type Slime, BALL_R, FIELD_W, GOAL_DEPTH, GROUND_Y, clamp } from './physics'
import type { Match } from './match'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
  colour: string
}

interface Spring {
  value: number
  speed: number
}

export interface Effects {
  reduced: boolean
  particles: Particle[]
  squash: Record<Side, Spring>
  blinkIn: Record<Side, number>
  net: Record<Side, number>
  cheer: number
  shake: number
  spin: number
  trail: { x: number; y: number }[]
  time: number
}

export function newEffects(reduced: boolean): Effects {
  return {
    reduced,
    particles: [],
    squash: { left: { value: 0, speed: 0 }, right: { value: 0, speed: 0 } },
    blinkIn: { left: 2, right: 3.1 },
    net: { left: 0, right: 0 },
    cheer: 0,
    shake: 0,
    spin: 0,
    trail: [],
    time: 0,
  }
}

export function reactTo(fx: Effects, event: MatchEvent, match: Match, colours: Record<Side, string>, line: string): void {
  if (fx.reduced) return
  const { ball, slimes } = match
  switch (event.type) {
    case 'land':
      fx.squash[event.side].speed += 5
      dust(fx, slimes[event.side], line)
      break
    case 'kick':
      if (event.power > 150) fx.squash[event.side].speed += Math.min(3.5, event.power / 260)
      break
    case 'goal': {
      const scoredIn: Side = event.side === 'left' ? 'right' : 'left'
      fx.net[scoredIn] = 1
      fx.cheer = 1
      fx.shake = event.reason === 'goal' ? 1 : 0
      const x = scoredIn === 'left' ? GOAL_DEPTH : FIELD_W - GOAL_DEPTH
      const dir = scoredIn === 'left' ? 1 : -1
      for (let i = 0; i < 60; i++) {
        fx.particles.push({
          x,
          y: ball.y - Math.random() * 40,
          vx: dir * (60 + Math.random() * 520),
          vy: -160 - Math.random() * 560,
          life: 1.1 + Math.random() * 0.6,
          size: 4 + Math.random() * 6,
          colour: i % 3 ? colours[event.side] : line,
        })
      }
      break
    }
  }
}

function dust(fx: Effects, slime: Slime, colour: string): void {
  for (let i = 0; i < 8; i++) {
    const dir = i % 2 ? 1 : -1
    fx.particles.push({
      x: slime.x + dir * 50,
      y: GROUND_Y - 2,
      vx: dir * (50 + Math.random() * 130),
      vy: -30 - Math.random() * 90,
      life: 0.25 + Math.random() * 0.2,
      size: 3 + Math.random() * 3,
      colour,
    })
  }
}

export function stepEffects(fx: Effects, match: Match, dt: number): void {
  // The ball rolls even with reduced motion: it is part of the game.
  fx.spin += (match.ball.vx / BALL_R) * dt * 0.6
  if (fx.reduced) return
  fx.time += dt
  for (const side of ['left', 'right'] as const) {
    const s = fx.squash[side]
    s.speed += (-420 * s.value - 24 * s.speed) * dt
    s.value = clamp(s.value + s.speed * dt, -0.2, 0.3)
    fx.net[side] = Math.max(0, fx.net[side] - dt * 0.8)
    fx.blinkIn[side] -= dt
    if (fx.blinkIn[side] < -0.12) fx.blinkIn[side] = 2 + Math.random() * 3
  }
  fx.cheer = Math.max(0, fx.cheer - dt * 0.5)
  fx.shake = Math.max(0, fx.shake - dt * 3)
  for (const p of fx.particles) {
    p.life -= dt
    p.vy += 1100 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.y > GROUND_Y + 40) p.life = 0
  }
  fx.particles = fx.particles.filter((p) => p.life > 0)

  const { ball } = match
  fx.trail.push({ x: ball.x, y: ball.y })
  if (fx.trail.length > 9 || Math.hypot(ball.vx, ball.vy) < 520) fx.trail.shift()
  if (match.phase === 'kickoff') fx.trail.length = 0
}
