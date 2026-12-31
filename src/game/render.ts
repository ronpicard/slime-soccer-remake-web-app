import type { Effects } from './effects'
import { CAMP_SECONDS, type Match } from './match'
import {
  type Ball,
  type Side,
  type Slime,
  BALL_R,
  BAR_THICKNESS,
  FIELD_H,
  FIELD_W,
  GOAL_DEPTH,
  GOAL_TOP,
  GROUND_Y,
  SLIME_R,
  clamp,
} from './physics'
import type { Team } from './teams'
import { type Palette, type ThemeId, paletteFor, teamColour } from './themes'

export interface Scene {
  match: Match
  /** Positions between two simulation steps, for smooth motion on any screen. */
  ball: Ball
  slimes: Record<Side, Slime>
  teams: Record<Side, Team>
  theme: ThemeId
  fx: Effects
}

/**
 * Fit the whole pitch to the canvas and stand it on the bottom edge. Spare height
 * becomes more sky and spare width becomes more ground, in field units.
 */
export function viewFor(width: number, height: number): { scale: number; side: number; above: number } {
  const scale = Math.min(width / FIELD_W, height / FIELD_H)
  return { scale, side: (width / scale - FIELD_W) / 2, above: height / scale - FIELD_H }
}

export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { fx, match, teams, theme, ball, slimes } = scene
  const pal = paletteFor(theme)
  const view = viewFor(ctx.canvas.width, ctx.canvas.height)
  const { scale, side: gutter, above } = view
  ctx.setTransform(scale, 0, 0, scale, gutter * scale, above * scale)
  ctx.fillStyle = pal.sky
  ctx.fillRect(-gutter, -above, FIELD_W + gutter * 2, FIELD_H + above)
  ctx.save()
  if (fx.shake > 0) ctx.translate(Math.sin(fx.time * 70) * 5 * fx.shake, Math.cos(fx.time * 57) * 3 * fx.shake)

  drawCrowd(ctx, pal, fx, ball, gutter)
  drawNet(ctx, pal, fx, 'left')
  drawNet(ctx, pal, fx, 'right')
  drawGround(ctx, pal, match, fx, gutter)
  if (gutter > 4) {
    // The side walls only need drawing when there is something beyond them.
    ctx.fillStyle = pal.line
    ctx.fillRect(-3, -above, 3, GROUND_Y + above)
    ctx.fillRect(FIELD_W, -above, 3, GROUND_Y + above)
  }

  const lead = match.score.left - match.score.right
  for (const side of ['left', 'right'] as const) {
    drawSlime(ctx, {
      slime: slimes[side],
      ball,
      side,
      body: teamColour(theme, teams[side].body),
      fin: teamColour(theme, teams[side].fin),
      smiling: (side === 'left' ? lead : -lead) >= 3,
      squash: fx.squash[side].value,
      blinking: fx.blinkIn[side] < 0,
      pal,
      lively: !fx.reduced,
    })
  }
  drawBall(ctx, ball, fx, pal)
  drawFrame(ctx, pal, 'left')
  drawFrame(ctx, pal, 'right')
  for (const p of fx.particles) {
    ctx.globalAlpha = clamp(p.life * 2.5, 0, 1)
    ctx.fillStyle = p.colour
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
  }
  ctx.globalAlpha = 1
  ctx.restore()
  if (ball.y < -above - BALL_R) drawPointer(ctx, ball, pal, -above)
}

/** Rows of slimes watching from behind the pitch. They hop when someone scores. */
function drawCrowd(ctx: CanvasRenderingContext2D, pal: Palette, fx: Effects, ball: Ball, gutter: number): void {
  const r = 21
  const gap = 50
  for (let row = 0; row < 2; row++) {
    const base = GROUND_Y - 26 + row * 26
    const first = Math.floor(-gutter / gap) - 1
    for (let i = first; i * gap < FIELD_W + gutter + gap; i++) {
      const x = i * gap + row * (gap / 2)
      // Neighbours hop out of step.
      const beat = (i * 7 + row * 3) % 5
      const hop = Math.abs(Math.sin(fx.time * 9 + beat)) * 14 * Math.min(1, fx.cheer * 2)
      const y = base - hop
      ctx.fillStyle = pal.crowd[row === 0 ? 1 : (i & 1) * 2]
      ctx.beginPath()
      ctx.arc(x, y, r, Math.PI, 0)
      ctx.rect(x - r, y - 0.5, r * 2, hop + 27)
      ctx.fill()
      const look = clamp((ball.x - x) / 200, -1, 1)
      ctx.fillStyle = pal.crowdEye
      ctx.beginPath()
      ctx.arc(x - 6 + look * 5, y - 11, 2.6, 0, Math.PI * 2)
      ctx.arc(x + 6 + look * 5, y - 11, 2.6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function drawNet(ctx: CanvasRenderingContext2D, pal: Palette, fx: Effects, side: Side): void {
  const bulge = Math.sin(fx.net[side] * 26) * 7 * fx.net[side]
  const at = (d: number) => (side === 'left' ? d : FIELD_W - d)
  const h = GROUND_Y - GOAL_TOP
  ctx.strokeStyle = pal.net
  ctx.lineWidth = 1.4
  ctx.beginPath()
  for (let d = 4; d < GOAL_DEPTH - 2; d += 10) {
    ctx.moveTo(at(d), GOAL_TOP + BAR_THICKNESS)
    ctx.quadraticCurveTo(at(d - bulge), GOAL_TOP + h / 2, at(d), GROUND_Y)
  }
  for (let y = GOAL_TOP + 14; y < GROUND_Y; y += 10) {
    const pull = bulge * Math.sin(((y - GOAL_TOP) / h) * Math.PI)
    ctx.moveTo(at(0), y)
    ctx.quadraticCurveTo(at(GOAL_DEPTH / 2 - pull), y + bulge * 0.4, at(GOAL_DEPTH - 3), y)
  }
  ctx.stroke()
}

function drawFrame(ctx: CanvasRenderingContext2D, pal: Palette, side: Side): void {
  ctx.fillStyle = pal.line
  const x = side === 'left' ? 0 : FIELD_W - GOAL_DEPTH
  ctx.beginPath()
  ctx.roundRect(x, GOAL_TOP, GOAL_DEPTH, BAR_THICKNESS, 3)
  ctx.fill()
  ctx.fillRect(side === 'left' ? GOAL_DEPTH - 5 : x, GOAL_TOP + 2, 5, GROUND_Y - GOAL_TOP)
}

function drawGround(ctx: CanvasRenderingContext2D, pal: Palette, match: Match, fx: Effects, gutter: number): void {
  const x = -gutter - 10
  const w = FIELD_W + gutter * 2 + 20
  ctx.fillStyle = pal.ground
  ctx.fillRect(x, GROUND_Y, w, FIELD_H - GROUND_Y + 10)
  ctx.fillStyle = pal.line
  ctx.fillRect(x, GROUND_Y, w, 3)
  ctx.fillStyle = pal.stripe
  ctx.fillRect(x, FIELD_H - 7, w, 3)

  if (!match.rules.noCamping) return
  // Time a slime may still spend in its own goal.
  for (const side of ['left', 'right'] as const) {
    const left = match.camp[side] / CAMP_SECONDS
    if (left >= 1) continue
    const bar = 110 * Math.max(0, left)
    const low = left < 0.45
    ctx.fillStyle = pal.deep
    ctx.fillRect(side === 'left' ? 8 : FIELD_W - 122, GROUND_Y + 12, 114, 12)
    ctx.fillStyle = low && (fx.reduced || Math.sin(fx.time * 24) > -0.3) ? '#ff5a4d' : pal.accent
    ctx.fillRect(side === 'left' ? 10 : FIELD_W - 10 - bar, GROUND_Y + 14, bar, 8)
  }
}

interface SlimeLook {
  slime: Slime
  ball: Ball
  side: Side
  body: string
  fin: string
  smiling: boolean
  squash: number
  blinking: boolean
  lively: boolean
  pal: Palette
}

function drawSlime(ctx: CanvasRenderingContext2D, look: SlimeLook): void {
  const { slime, ball, side, body, fin, smiling, squash, blinking, lively, pal } = look
  const r = SLIME_R
  const face = side === 'left' ? 1 : -1
  const stretch = lively ? Math.min(0.1, Math.abs(slime.vy) / 9000) - squash : 0
  const lean = lively ? clamp(slime.vx / 420, -1.4, 1.4) * 0.07 : 0

  ctx.save()
  ctx.translate(slime.x, slime.y)
  ctx.transform(1 - stretch * 0.55, 0, lean, 1 + stretch, 0, 0)
  ctx.scale(face, 1)

  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(0, 0, r, Math.PI, 0)
  ctx.closePath()
  ctx.fill()

  // The classic triangle on its back.
  ctx.fillStyle = fin
  ctx.beginPath()
  ctx.moveTo(-r * 0.93, -r * 0.06)
  ctx.lineTo(-r * 0.3, -r * 0.58)
  ctx.lineTo(-r * 0.3, -r * 0.1)
  ctx.closePath()
  ctx.fill()

  const eyeR = 13
  const ex = (r - eyeR + 0.5) * Math.SQRT1_2
  const ey = -ex
  ctx.fillStyle = pal.eye
  ctx.strokeStyle = pal.pupil
  ctx.beginPath()
  ctx.arc(ex, ey, eyeR, 0, Math.PI * 2)
  ctx.fill()
  // A thin rim keeps the eye visible on pale slimes.
  ctx.lineWidth = 1.2
  ctx.stroke()
  if (blinking) {
    ctx.fillStyle = body
    ctx.fill()
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(ex - 9, ey + 1)
    ctx.lineTo(ex + 9, ey + 1)
    ctx.stroke()
  } else {
    const dx = (ball.x - slime.x) * face - ex
    const dy = ball.y - slime.y - ey
    const d = Math.hypot(dx, dy) || 1
    ctx.fillStyle = pal.pupil
    ctx.beginPath()
    ctx.arc(ex + (dx / d) * 6.7, ey + (dy / d) * 6.7, 4.8, 0, Math.PI * 2)
    ctx.fill()
  }

  if (smiling) {
    ctx.strokeStyle = pal.pupil
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-r * 0.12, -r * 0.3)
    ctx.quadraticCurveTo(r * 0.4, r * 0.06, r * 0.88, -r * 0.3)
    ctx.stroke()
  }
  ctx.restore()
}

function drawBall(ctx: CanvasRenderingContext2D, ball: Ball, fx: Effects, pal: Palette): void {
  ctx.fillStyle = pal.ball
  fx.trail.forEach((dot, i) => {
    ctx.globalAlpha = (i + 1) / 45
    ctx.beginPath()
    ctx.arc(dot.x, dot.y, BALL_R * (0.4 + i / 18), 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.globalAlpha = 1
  ctx.save()
  ctx.translate(ball.x, ball.y)
  ctx.beginPath()
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2)
  ctx.fill()
  ctx.clip()
  ctx.rotate(fx.spin)
  ctx.fillStyle = pal.ballMark
  ctx.beginPath()
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3
    const x = Math.cos(a) * 11.5
    const y = Math.sin(a) * 11.5
    ctx.moveTo(x + 4, y)
    ctx.arc(x, y, 4, 0, Math.PI * 2)
  }
  ctx.fill()
  ctx.restore()
}

/** Shows where the ball is while it is above the screen. */
function drawPointer(ctx: CanvasRenderingContext2D, ball: Ball, pal: Palette, top: number): void {
  const x = clamp(ball.x, 20, FIELD_W - 20)
  ctx.fillStyle = pal.ball
  ctx.beginPath()
  ctx.moveTo(x, top + 6)
  ctx.lineTo(x + 13, top + 26)
  ctx.lineTo(x - 13, top + 26)
  ctx.closePath()
  ctx.fill()
}
