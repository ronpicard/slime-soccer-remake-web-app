import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import './SlimeSoccerApp.css'

const LOGICAL_W = 920
const LOGICAL_H = 506

// Match the reference screenshot proportions (thick ground)
/** Horizon: larger = taller sky, shorter gray ground (y grows downward). */
const GROUND_Y = 408
const GOAL_TOP = 270
const GOAL_BOTTOM = GROUND_Y

const SLIME_R = 60
const SLIME_HIT_R = SLIME_R
const BALL_R = 13
const GOAL_DEPTH = 60

const TEAM_LEFT = 'Argentina'
const TEAM_RIGHT = 'Spain'
const TITLE = 'Slime Soccer! (Remake)'
const CREDIT_1 = "Remake of Quin Pendragon's Slime Soccer Game."
const MATCH_LENGTH_PRESETS = [
  { label: '1 Minute', sec: 60 },
  { label: '2 Minutes', sec: 120 },
  { label: '4 Minutes', sec: 240 },
  { label: '8 Minutes', sec: 480 },
]

/** Match rules flavour (separate from 1P/2P `mode`). */
const GAMEPLAY_PRESETS = [
  { id: 'classic', label: 'Classic' },
  { id: 'moon', label: 'Moon gravity' },
  { id: 'fast', label: 'Fast mode' },
  { id: 'ice', label: 'Ice hockey' },
]

const THEME_PRESETS = [
  { id: 'normal', label: 'Normal' },
  { id: 'night', label: 'Night mode' },
  { id: 'inverted', label: 'Inverted' },
  { id: 'gold', label: 'Gold mode' },
]

/** Canvas draw colors (inverted theme reuses normal + CSS filter). */
const DRAW_PALETTES = {
  normal: {
    sky: '#0000ff',
    ground: '#8a8a8a',
    groundDark: '#6f6f6f',
    stripeBlue: '#1b2fff',
    goalNetFill: 'rgba(255,255,255,0.06)',
    goalNetStroke: 'rgba(255,255,255,0.85)',
    post: '#ffffff',
    lineWhite: '#ffffff',
    hud: '#ffffff',
    menuStroke: 'rgba(0,0,0,0.78)',
    menuFill: '#ffffff',
    goalBannerStroke: 'rgba(0,0,0,0.55)',
    goalBannerFill: '#ffffff',
    pauseOverlay: 'rgba(0,0,0,0.38)',
    pauseText: '#ffffff',
    ball: '#ffeb3b',
    slimeLeft: '#00e8ff',
    slimeRight: '#ff2a2a',
    redTri: '#0b2a9b',
    backGray: '#d0d0d0',
    eyeWhite: '#ffffff',
    pupil: '#0a0a0a',
    smile: '#000000',
  },
  night: {
    sky: '#0c1929',
    ground: '#3d4f5f',
    groundDark: '#2a3844',
    stripeBlue: '#1a3d6b',
    goalNetFill: 'rgba(180,200,255,0.04)',
    goalNetStroke: 'rgba(200,220,255,0.45)',
    post: '#e2e8f0',
    lineWhite: '#cbd5e1',
    hud: '#f1f5f9',
    menuStroke: 'rgba(0,0,0,0.85)',
    menuFill: '#f8fafc',
    goalBannerStroke: 'rgba(0,0,0,0.65)',
    goalBannerFill: '#ffffff',
    pauseOverlay: 'rgba(0,0,0,0.55)',
    pauseText: '#f8fafc',
    ball: '#fde047',
    slimeLeft: '#22d3ee',
    slimeRight: '#f87171',
    redTri: '#1e3a8a',
    backGray: '#94a3b8',
    eyeWhite: '#f8fafc',
    pupil: '#0f172a',
    smile: '#0f172a',
  },
  gold: {
    sky: '#2d2418',
    ground: '#7a6548',
    groundDark: '#5c4a32',
    stripeBlue: '#c9a227',
    goalNetFill: 'rgba(255,220,150,0.08)',
    goalNetStroke: 'rgba(255,215,120,0.7)',
    post: '#fff8e7',
    lineWhite: '#fff3cd',
    hud: '#fffbeb',
    menuStroke: 'rgba(40,30,10,0.85)',
    menuFill: '#fffbeb',
    goalBannerStroke: 'rgba(40,30,10,0.6)',
    goalBannerFill: '#fffbeb',
    pauseOverlay: 'rgba(30,24,16,0.5)',
    pauseText: '#fef3c7',
    ball: '#fbbf24',
    slimeLeft: '#5eead4',
    slimeRight: '#fb7185',
    redTri: '#78350f',
    backGray: '#d4c4a8',
    eyeWhite: '#fffbeb',
    pupil: '#422006',
    smile: '#422006',
  },
}

function getDrawPalette(themeId) {
  if (themeId === 'inverted') return DRAW_PALETTES.normal
  return DRAW_PALETTES[themeId] || DRAW_PALETTES.normal
}

function getCanvasThemeFilter(themeId) {
  if (themeId === 'inverted') return 'invert(1)'
  return 'none'
}

// Physics (tuned toward classic feel)
const BALL_GRAVITY = 4140
const SLIME_MAX_VX = 414
/**
 * Full jump (leave ground → apex → land) duration; tunes g and v0 together.
 * T = 2*sqrt(2*dy/g) => g = 8*dy/T², v0 = -sqrt(2*g*dy).
 */
const SLIME_JUMP_DURATION_S = 0.5
const SLIME_HEAD_APEX_Y = GROUND_Y / 2 - 38
const SLIME_MIN_Y = SLIME_HEAD_APEX_Y + SLIME_R
const SLIME_JUMP_DY = GROUND_Y - SLIME_MIN_Y
const SLIME_GRAVITY =
  (8 * SLIME_JUMP_DY) / (SLIME_JUMP_DURATION_S * SLIME_JUMP_DURATION_S)
const SLIME_JUMP_V0 = -Math.sqrt(2 * SLIME_GRAVITY * SLIME_JUMP_DY)

/** Fixed physics sub-steps per rAF frame (smoother than one variable dt). */
const PHYS_STEP_S = 1 / 120
const MAX_PHYS_STEPS = 12

function jumpV0ForGravity(slimeG) {
  return -Math.sqrt(2 * slimeG * SLIME_JUMP_DY)
}

/**
 * Per gameplay preset: ball/slime gravity, movement, ice sliding, serve strength.
 */
function getGameplayPhysics(gameplayVariant) {
  const base = {
    ballG: BALL_GRAVITY,
    slimeG: SLIME_GRAVITY,
    slimeJumpV0: SLIME_JUMP_V0,
    slimeMaxVx: SLIME_MAX_VX,
    slimeIceAccel: 0,
    slimeIceDrag: 2.4,
    ballBounce: 0.72,
    ballWall: 0.9,
    ballGroundVxFriction: 0.992,
    ballAirDragVx: 0.9992,
    ballAirDragVy: 0.999,
    ballServeMult: 1,
  }

  switch (gameplayVariant) {
    case 'moon': {
      const sg = SLIME_GRAVITY * 0.17
      const bg = BALL_GRAVITY * 0.17
      return {
        ...base,
        slimeG: sg,
        slimeJumpV0: jumpV0ForGravity(sg),
        ballG: bg,
        ballServeMult: 0.52,
        ballGroundVxFriction: 0.9978,
        ballAirDragVx: 0.99965,
        ballAirDragVy: 0.99935,
      }
    }
    case 'fast': {
      const sg = SLIME_GRAVITY * 1.42
      const bg = BALL_GRAVITY * 1.58
      return {
        ...base,
        slimeG: sg,
        slimeJumpV0: jumpV0ForGravity(sg),
        ballG: bg,
        slimeMaxVx: SLIME_MAX_VX * 2.15,
        ballServeMult: 1.58,
        ballGroundVxFriction: 0.968,
        ballAirDragVx: 0.9972,
        ballAirDragVy: 0.9984,
        ballBounce: 0.82,
      }
    }
    case 'ice': {
      return {
        ...base,
        slimeIceAccel: 1400,
        slimeIceDrag: 0.72,
        ballGroundVxFriction: 0.99965,
        ballBounce: 0.9,
        ballAirDragVx: 0.99975,
        ballWall: 0.98,
      }
    }
    default:
      return base
  }
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v))
}

function formatClock(t) {
  const s = Math.max(0, t)
  const mm = Math.floor(s / 60)
  const ss = Math.floor(s % 60)
  const cs = Math.floor((s % 1) * 100)
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(cs).padStart(2, '0')}`
}

function createInitialState(mode, durationSec, gameplayVariant = 'classic') {
  const midX = LOGICAL_W / 2
  return {
    mode,
    gameplayVariant,
    durationSec,
    timeLeft: durationSec,
    running: false,
    paused: false,
    ball: { x: midX, y: GROUND_Y - BALL_R - 2, vx: 0, vy: 0 },
    left: {
      x: LOGICAL_W * 0.22,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      onGround: true,
      color: '#00e8ff',
    },
    right: {
      x: LOGICAL_W * 0.78,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      onGround: true,
      color: '#ff2a2a',
    },
    scoreLeft: 0,
    scoreRight: 0,
    goalFreezeUntilMs: 0,
    pendingKickTowardRight: true,
    goalBannerText: '',
  }
}

function resetBall(state, towardRight, phys) {
  const midX = LOGICAL_W / 2
  const m = phys.ballServeMult
  state.ball.x = midX
  state.ball.y = GROUND_Y - BALL_R - 2
  const s = towardRight ? 1 : -1
  state.ball.vx = s * (81 + Math.random() * 52) * m
  state.ball.vy = (-219 - Math.random() * 109) * m
}

function resetSlimePositions(state) {
  state.left.x = LOGICAL_W * 0.22
  state.left.y = GROUND_Y
  state.left.vx = 0
  state.left.vy = 0
  state.left.onGround = true
  state.right.x = LOGICAL_W * 0.78
  state.right.y = GROUND_Y
  state.right.vx = 0
  state.right.vy = 0
  state.right.onGround = true
}

function clearAiOnlyKeys(keysRef) {
  keysRef.current.rLeft = false
  keysRef.current.rRight = false
  keysRef.current.rJump = false
}

function stepSlime(s, left, right, jump, dt, phys) {
  if (phys.slimeIceAccel > 0) {
    let targetVx = 0
    if (left && !right) targetVx = -phys.slimeMaxVx
    else if (right && !left) targetVx = phys.slimeMaxVx
    const maxStep = phys.slimeIceAccel * dt
    const diff = targetVx - s.vx
    if (diff > maxStep) s.vx += maxStep
    else if (diff < -maxStep) s.vx -= maxStep
    else s.vx = targetVx
    if (!left && !right) {
      s.vx *= Math.exp(-phys.slimeIceDrag * dt)
      if (Math.abs(s.vx) < 8) s.vx = 0
    }
  } else {
    if (!left && !right) s.vx = 0
    else if (left && !right) s.vx = -phys.slimeMaxVx
    else if (right && !left) s.vx = phys.slimeMaxVx
    else s.vx = 0
  }

  s.x += s.vx * dt
  s.x = clamp(s.x, SLIME_R + 4, LOGICAL_W - SLIME_R - 4)

  if (s.onGround && jump) {
    s.vy = phys.slimeJumpV0
    s.onGround = false
  }

  s.vy += phys.slimeG * dt
  s.y += s.vy * dt
  if (s.y < SLIME_MIN_Y) {
    s.y = SLIME_MIN_Y
    if (s.vy < 0) s.vy = 0
  }
  if (s.y >= GROUND_Y) {
    s.y = GROUND_Y
    s.vy = 0
    s.onGround = true
  }
}

function circleResolve(ax, ay, ar, bx, by, br) {
  const dx = bx - ax
  const dy = by - ay
  const dist = Math.hypot(dx, dy)
  const minD = ar + br
  if (dist >= minD || dist < 1e-4) return
  const nx = dx / dist
  const ny = dy / dist
  const push = minD - dist
  return { nx, ny, push }
}

function slimeBall(slime, ball) {
  const r = circleResolve(slime.x, slime.y, SLIME_HIT_R, ball.x, ball.y, BALL_R)
  if (!r) return
  const { nx, ny, push } = r
  const relVx = ball.vx - slime.vx
  const relVy = ball.vy - slime.vy
  const dot = relVx * nx + relVy * ny
  if (dot < 0) {
    const rest = 1.28
    const impulse = -(1 + rest) * dot * 0.22
    ball.vx += impulse * nx + slime.vx * 0.12
    ball.vy += impulse * ny + slime.vy * 0.09
  }
  ball.x += nx * push * 0.65
  ball.y += ny * push * 0.65
}

function stepBall(ball, dt, phys) {
  ball.vy += phys.ballG * dt
  ball.x += ball.vx * dt
  ball.y += ball.vy * dt

  const bounce = phys.ballBounce
  const wall = phys.ballWall

  if (ball.y + BALL_R >= GROUND_Y) {
    ball.y = GROUND_Y - BALL_R
    ball.vy *= -bounce
    ball.vx *= phys.ballGroundVxFriction
  }
  // No ceiling collision: ball can go off-screen vertically (classic feel)

  if (ball.x - BALL_R < 0) {
    const inGoal = ball.y >= GOAL_TOP && ball.y <= GOAL_BOTTOM
    if (!inGoal) {
      ball.x = BALL_R
      ball.vx *= -wall
    }
  }
  if (ball.x + BALL_R > LOGICAL_W) {
    const inGoal = ball.y >= GOAL_TOP && ball.y <= GOAL_BOTTOM
    if (!inGoal) {
      ball.x = LOGICAL_W - BALL_R
      ball.vx *= -wall
    }
  }

  ball.vx *= phys.ballAirDragVx
  ball.vy *= phys.ballAirDragVy
}

function aiThink(right, ball, keysRef) {
  const target = ball.x + ball.vx * 0.1
  const dx = target - right.x
  const dead = 7
  if (dx < -dead) {
    keysRef.current.rLeft = true
    keysRef.current.rRight = false
  } else if (dx > dead) {
    keysRef.current.rRight = true
    keysRef.current.rLeft = false
  } else {
    keysRef.current.rLeft = false
    keysRef.current.rRight = false
  }
  const ballHigh = ball.y < GROUND_Y - 81
  const dist = Math.hypot(ball.x - right.x, ball.y - right.y)
  if (right.onGround && ballHigh && dist < 127 && Math.random() < 0.35) {
    keysRef.current.rJump = true
  }
}

function drawGoalNet(ctx, x, y, w, h, pal) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = pal.goalNetFill
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = pal.goalNetStroke
  ctx.lineWidth = 1
  const step = 10
  for (let gx = x; gx <= x + w + 0.5; gx += step) {
    ctx.beginPath()
    ctx.moveTo(gx, y)
    ctx.lineTo(gx, y + h)
    ctx.stroke()
  }
  for (let gy = y; gy <= y + h + 0.5; gy += step) {
    ctx.beginPath()
    ctx.moveTo(x, gy)
    ctx.lineTo(x + w, gy)
    ctx.stroke()
  }
  ctx.restore()
}

function drawField(ctx, pal) {
  ctx.fillStyle = pal.sky
  ctx.fillRect(0, 0, LOGICAL_W, GROUND_Y)

  const gh = GOAL_BOTTOM - GOAL_TOP
  drawGoalNet(ctx, 0, GOAL_TOP, GOAL_DEPTH, gh, pal)
  drawGoalNet(ctx, LOGICAL_W - GOAL_DEPTH, GOAL_TOP, GOAL_DEPTH, gh, pal)

  // White goal-mouth bars in front of the nets
  ctx.fillStyle = pal.post
  const postW = 6
  const postH = GROUND_Y - GOAL_TOP
  const leftPostX = GOAL_DEPTH + 4
  const rightPostX = LOGICAL_W - GOAL_DEPTH - 4 - postW
  ctx.fillRect(leftPostX, GOAL_TOP, postW, postH)
  ctx.fillRect(rightPostX, GOAL_TOP, postW, postH)

  // Ground before slimes so the flat slime base sits on the white line, not under grey
  ctx.fillStyle = pal.ground
  ctx.fillRect(0, GROUND_Y, LOGICAL_W, LOGICAL_H - GROUND_Y)
  ctx.fillStyle = pal.lineWhite
  ctx.fillRect(0, GROUND_Y, LOGICAL_W, 3)
  ctx.fillStyle = pal.groundDark
  ctx.fillRect(0, GROUND_Y + 3, LOGICAL_W, 2)
  ctx.fillStyle = pal.stripeBlue
  ctx.fillRect(0, LOGICAL_H - 7, LOGICAL_W, 3)

  const lipH = 3
  const lipW = 70
  ctx.fillRect(0, GROUND_Y - lipH, lipW, lipH)
  ctx.fillRect(LOGICAL_W - lipW, GROUND_Y - lipH, lipW, lipH)
}

function drawHud(ctx, state, pal) {
  ctx.save()
  ctx.fillStyle = pal.hud
  ctx.font = '18px Arial, sans-serif'
  ctx.textBaseline = 'top'
  ctx.fillText(`${TEAM_LEFT} : ${state.scoreLeft}`, 16, 10)

  const rightText = `${TEAM_RIGHT} : ${state.scoreRight}`
  const w = ctx.measureText(rightText).width
  ctx.fillText(rightText, LOGICAL_W - 16 - w, 10)

  if (state.running) {
    ctx.font = '16px Arial, sans-serif'
    const t = formatClock(state.timeLeft)
    const tw = ctx.measureText(t).width
    ctx.fillText(t, (LOGICAL_W - tw) / 2, 34)
  }
  ctx.restore()
}

function drawGoalBanner(ctx, state, nowMs, pal) {
  if (!state.goalBannerText || state.goalFreezeUntilMs <= nowMs) return
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 28px Arial, sans-serif'
  const msg = state.goalBannerText
  const x = LOGICAL_W / 2
  const y = GROUND_Y * 0.42
  ctx.strokeStyle = pal.goalBannerStroke
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  ctx.strokeText(msg, x, y)
  ctx.fillStyle = pal.goalBannerFill
  ctx.fillText(msg, x, y)
  ctx.restore()
}

function drawMenu(ctx, pal) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const cx = LOGICAL_W / 2
  const outlineStroke = (lw) => {
    ctx.strokeStyle = pal.menuStroke
    ctx.lineWidth = lw
    ctx.lineJoin = 'round'
    ctx.miterLimit = 2
  }

  ctx.font = '24px Arial, sans-serif'
  outlineStroke(5)
  ctx.strokeText(TITLE, cx, 130)
  ctx.fillStyle = pal.menuFill
  ctx.fillText(TITLE, cx, 130)

  ctx.font = '18px Arial, sans-serif'
  outlineStroke(4)
  ctx.strokeText(CREDIT_1, cx, 200)
  ctx.fillText(CREDIT_1, cx, 200)

  ctx.font = '20px Arial, sans-serif'
  outlineStroke(4)
  ctx.strokeText('Click to play.', cx, GROUND_Y + 40)
  ctx.fillText('Click to play.', cx, GROUND_Y + 40)
  ctx.restore()
}

/** Solid back-of-body triangle (classic slime mark). */
function drawBackTriangle(ctx, facingRight, r, pal) {
  ctx.beginPath()
  if (facingRight) {
    ctx.fillStyle = pal.backGray
    ctx.moveTo(-r * 0.93, -r * 0.06)
    ctx.lineTo(-r * 0.3, -r * 0.58)
    ctx.lineTo(-r * 0.3, -r * 0.1)
  } else {
    ctx.fillStyle = pal.redTri
    ctx.moveTo(r * 0.93, -r * 0.06)
    ctx.lineTo(r * 0.3, -r * 0.58)
    ctx.lineTo(r * 0.3, -r * 0.1)
  }
  ctx.closePath()
  ctx.fill()
}

function drawSlime(ctx, slime, ball, smiling, facesRight, isLeft, pal) {
  const { x, y } = slime
  const facingRight = facesRight // fixed per team, never from position on field
  const r = SLIME_R
  const bodyColor = isLeft ? pal.slimeLeft : pal.slimeRight

  ctx.save()
  ctx.translate(x, y)

  ctx.fillStyle = bodyColor
  // Body: upper semicircle (flat base at y=0 local)
  ctx.beginPath()
  ctx.arc(0, 0, r, Math.PI, 0, false)
  ctx.closePath()
  ctx.fill()

  drawBackTriangle(ctx, facingRight, r, pal)

  ctx.restore()

  // Eye on rim: central angle 45° from horizontal (center → front along base) into the dome.
  const edge = Math.PI / 4
  const lx = facingRight ? r * Math.cos(edge) : -r * Math.cos(edge)
  const ly = -r * Math.sin(edge)
  const rimX = x + lx
  const rimY = y + ly
  const vX = rimX - x
  const vY = rimY - y
  const vLen = Math.hypot(vX, vY) || 1
  const eyeR = 13
  const inset = Math.max(0, eyeR - 0.5)
  const k = Math.max(0, (vLen - inset) / vLen)
  const eyeX = x + vX * k
  const eyeY = y + vY * k
  const pupilR = 4.8
  const blx = ball.x - eyeX
  const bly = ball.y - eyeY
  let px = blx
  let py = bly
  const len = Math.hypot(px, py) || 1
  const maxOff = eyeR - pupilR - 1.5
  px = (px / len) * Math.min(maxOff, 7)
  py = (py / len) * Math.min(maxOff, 7)

  ctx.save()
  ctx.fillStyle = pal.eyeWhite
  ctx.beginPath()
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = pal.pupil
  ctx.beginPath()
  ctx.arc(eyeX + px, eyeY + py, pupilR, 0, Math.PI * 2)
  ctx.fill()

  if (smiling) {
    const myL = -r * 0.28
    const xRim = Math.sqrt(Math.max(0, r * r - myL * myL))
    /** Inset so 6px round cap’s outer edge meets the dome rim */
    const lip = 3
    const arcBulge = r * 0.26
    const innerX = r * 0.2
    ctx.fillStyle = pal.smile
    ctx.strokeStyle = pal.smile
    ctx.lineWidth = 6
    ctx.lineJoin = 'miter'
    ctx.miterLimit = 1.6

    if (facingRight) {
      const xEnd = xRim - lip
      const xStart = -innerX
      const tipX = xStart - r * 0.07
      const tw = 2.1
      ctx.beginPath()
      ctx.moveTo(x + tipX, y + myL)
      ctx.lineTo(x + xStart, y + myL - tw)
      ctx.lineTo(x + xStart, y + myL + tw)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x + xStart, y + myL)
      ctx.quadraticCurveTo(
        x + (xStart + xEnd) * 0.38,
        y + myL + arcBulge,
        x + xEnd,
        y + myL,
      )
      ctx.lineCap = 'round'
      ctx.stroke()
    } else {
      const xEnd = -xRim + lip
      const xStart = innerX
      const tipX = xStart + r * 0.07
      const tw = 2.1
      ctx.beginPath()
      ctx.moveTo(x + tipX, y + myL)
      ctx.lineTo(x + xStart, y + myL - tw)
      ctx.lineTo(x + xStart, y + myL + tw)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x + xEnd, y + myL)
      ctx.quadraticCurveTo(
        x + (xEnd + xStart) * 0.62,
        y + myL + arcBulge,
        x + xStart,
        y + myL,
      )
      ctx.lineCap = 'round'
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawBall(ctx, ball, pal) {
  ctx.fillStyle = pal.ball
  ctx.beginPath()
  ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2)
  ctx.fill()
}

export default function SlimeSoccerApp() {
  const canvasRef = useRef(null)
  const [durationSec, setDurationSec] = useState(60)
  const [gameplayVariant, setGameplayVariant] = useState('classic')
  const gameplayVariantRef = useRef('classic')
  gameplayVariantRef.current = gameplayVariant
  const stateRef = useRef(createInitialState('1p', 60, 'classic'))
  const [mode, setMode] = useState('1p')
  const modeRef = useRef(mode)
  modeRef.current = mode
  const durationSecRef = useRef(durationSec)
  durationSecRef.current = durationSec
  const keysRef = useRef({
    lLeft: false,
    lRight: false,
    lJump: false,
    rLeft: false,
    rRight: false,
    rJump: false,
  })
  const rafRef = useRef(0)
  const lastRef = useRef(0)
  const physicsAccRef = useRef(0)
  const [matchLive, setMatchLive] = useState(false)
  const setMatchLiveRef = useRef(setMatchLive)
  setMatchLiveRef.current = setMatchLive
  const matchWasLiveRef = useRef(false)
  const [matchPaused, setMatchPaused] = useState(false)
  const setMatchPausedRef = useRef(setMatchPaused)
  setMatchPausedRef.current = setMatchPaused

  const [uiTheme, setUiTheme] = useState('normal')
  const themeRef = useRef('normal')
  themeRef.current = uiTheme

  const [showMobileControls, setShowMobileControls] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px), (pointer: coarse)')
    const apply = () => setShowMobileControls(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (!showMobileControls || mode !== '2p') return
    clearAiOnlyKeys(keysRef)
    modeRef.current = '1p'
    setMode('1p')
    setMatchLive(false)
    setMatchPaused(false)
    stateRef.current = createInitialState(
      '1p',
      durationSecRef.current,
      gameplayVariantRef.current,
    )
  }, [showMobileControls, mode])

  const startMatch = useCallback(() => {
    const playMode = stateRef.current.mode
    const sec = durationSecRef.current
    const gv = gameplayVariantRef.current
    const s = createInitialState(playMode, sec, gv)
    s.running = true
    s.paused = false
    resetBall(s, Math.random() < 0.5, getGameplayPhysics(gv))
    stateRef.current = s
    if (playMode === '2p') clearAiOnlyKeys(keysRef)
    setMatchPaused(false)
    setMatchLive(true)
  }, [])

  const resetToMenu = useCallback(() => {
    clearAiOnlyKeys(keysRef)
    const playMode = stateRef.current.mode
    const sec = durationSecRef.current
    stateRef.current = createInitialState(
      playMode,
      sec,
      stateRef.current.gameplayVariant,
    )
    setMatchLive(false)
    setMatchPaused(false)
    matchWasLiveRef.current = false
    physicsAccRef.current = 0
  }, [])

  const togglePause = useCallback(() => {
    const s = stateRef.current
    if (!s.running) return
    s.paused = !s.paused
    setMatchPaused(s.paused)
  }, [])

  useEffect(() => {
    const kd = (e) => {
      const k = e.code
      if (
        k === 'ArrowLeft' ||
        k === 'ArrowRight' ||
        k === 'ArrowUp' ||
        k === 'KeyA' ||
        k === 'KeyD' ||
        k === 'KeyW'
      ) {
        e.preventDefault()
      }

      if (k === 'ArrowLeft' || k === 'KeyA') keysRef.current.lLeft = true
      if (k === 'ArrowRight' || k === 'KeyD') keysRef.current.lRight = true
      if (k === 'ArrowUp' || k === 'KeyW') keysRef.current.lJump = true

      if (modeRef.current === '2p') {
        if (k === 'KeyJ') keysRef.current.rLeft = true
        if (k === 'KeyL') keysRef.current.rRight = true
        if (k === 'KeyI') keysRef.current.rJump = true
      }
    }
    const ku = (e) => {
      const k = e.code
      if (k === 'ArrowLeft' || k === 'KeyA') keysRef.current.lLeft = false
      if (k === 'ArrowRight' || k === 'KeyD') keysRef.current.lRight = false
      if (k === 'ArrowUp' || k === 'KeyW') keysRef.current.lJump = false

      if (k === 'KeyJ') keysRef.current.rLeft = false
      if (k === 'KeyL') keysRef.current.rRight = false
      if (k === 'KeyI') keysRef.current.rJump = false
    }
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
    }
  }, [])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const syncCanvasPixels = () => {
      const wrap = canvas.parentElement
      if (!wrap) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const rect = wrap.getBoundingClientRect()
      let aw = rect.width
      let ah = rect.height
      if (aw < 2 || ah < 2) {
        aw = wrap.clientWidth
        ah = wrap.clientHeight
      }
      if (aw <= 0 || ah <= 0) return
      // Fit the whole 920×506 field in the wrap (correct aspect, no clipping). Scale is
      // the smaller of “fill width” vs “fill height” so slimes and ground stay visible.
      const ar = LOGICAL_W / LOGICAL_H
      let dw = aw
      let dh = dw / ar
      if (dh > ah) {
        dh = ah
        dw = dh * ar
      }
      canvas.width = Math.round(dw * dpr)
      canvas.height = Math.round(dh * dpr)
      canvas.style.width = `${dw}px`
      canvas.style.height = `${dh}px`
    }

    const scheduleSync = () => requestAnimationFrame(() => syncCanvasPixels())

    scheduleSync()
    const ro = new ResizeObserver(() => scheduleSync())
    const wrap = canvas.parentElement
    if (wrap) {
      ro.observe(wrap)
      const viewport = wrap.parentElement
      if (viewport) ro.observe(viewport)
    }
    window.addEventListener('resize', scheduleSync)
    const vv = window.visualViewport
    if (vv) {
      vv.addEventListener('resize', scheduleSync)
      vv.addEventListener('scroll', scheduleSync)
    }

    const frame = (t) => {
      const last = lastRef.current || t
      let frameDt = (t - last) / 1000
      lastRef.current = t
      frameDt = clamp(frameDt, 0, 0.2)

      const state = stateRef.current
      const keys = keysRef.current

      const now = performance.now()

      if (state.goalFreezeUntilMs > 0 && now >= state.goalFreezeUntilMs) {
        resetSlimePositions(state)
        resetBall(
          state,
          state.pendingKickTowardRight,
          getGameplayPhysics(state.gameplayVariant),
        )
        state.goalFreezeUntilMs = 0
        state.goalBannerText = ''
      }

      if (state.running) {
        const goalFrozen = state.goalFreezeUntilMs > now
        const simActive = !state.paused

        if (simActive) {
          state.timeLeft -= frameDt
          if (state.timeLeft <= 0) {
            state.timeLeft = 0
            state.running = false
          }
        }

        if (goalFrozen) {
          physicsAccRef.current = 0
        } else if (state.running && simActive) {
          physicsAccRef.current += frameDt
          physicsAccRef.current = Math.min(
            physicsAccRef.current,
            PHYS_STEP_S * MAX_PHYS_STEPS,
          )
          const phys = getGameplayPhysics(state.gameplayVariant)
          let steps = 0
          while (
            physicsAccRef.current >= PHYS_STEP_S &&
            steps < MAX_PHYS_STEPS
          ) {
            const sdt = PHYS_STEP_S
            if (state.mode === '1p') aiThink(state.right, state.ball, keysRef)

            stepSlime(
              state.left,
              keys.lLeft,
              keys.lRight,
              keys.lJump,
              sdt,
              phys,
            )
            stepSlime(
              state.right,
              keys.rLeft,
              keys.rRight,
              keys.rJump,
              sdt,
              phys,
            )

            stepBall(state.ball, sdt, phys)
            slimeBall(state.left, state.ball)
            slimeBall(state.right, state.ball)

            physicsAccRef.current -= PHYS_STEP_S
            steps += 1
          }
        }

        keys.lJump = false
        keys.rJump = false

        if (state.running && !goalFrozen && simActive) {
          const b = state.ball
          if (b.x - BALL_R < -2 && b.y > GOAL_TOP && b.y < GOAL_BOTTOM) {
            state.scoreRight += 1
            state.pendingKickTowardRight = false
            state.goalBannerText = `${TEAM_RIGHT} scored!`
            state.goalFreezeUntilMs = now + 1000
          } else if (
            b.x + BALL_R > LOGICAL_W + 2 &&
            b.y > GOAL_TOP &&
            b.y < GOAL_BOTTOM
          ) {
            state.scoreLeft += 1
            state.pendingKickTowardRight = true
            state.goalBannerText = `${TEAM_LEFT} scored!`
            state.goalFreezeUntilMs = now + 1000
          }
        }
      }

      const pal = getDrawPalette(themeRef.current)
      const themeFilter = getCanvasThemeFilter(themeRef.current)

      ctx.save()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sx = canvas.width / LOGICAL_W
      const sy = canvas.height / LOGICAL_H
      ctx.scale(sx, sy)
      ctx.filter = themeFilter
      drawField(ctx, pal)
      const leadL = state.scoreLeft - state.scoreRight
      const leadR = state.scoreRight - state.scoreLeft
      drawSlime(ctx, state.left, state.ball, leadL >= 3, true, true, pal)
      drawSlime(ctx, state.right, state.ball, leadR >= 3, false, false, pal)
      drawBall(ctx, state.ball, pal)
      drawHud(ctx, state, pal)
      drawGoalBanner(ctx, state, now, pal)
      if (state.running && state.paused) {
        ctx.save()
        ctx.fillStyle = pal.pauseOverlay
        ctx.fillRect(0, 0, LOGICAL_W, GROUND_Y)
        ctx.fillStyle = pal.pauseText
        ctx.font = 'bold 34px Arial, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('PAUSED', LOGICAL_W / 2, GROUND_Y * 0.45)
        ctx.restore()
      }
      if (!state.running) {
        drawMenu(ctx, pal)
      }
      ctx.restore()

      const st = stateRef.current
      if (matchWasLiveRef.current && !st.running) {
        setMatchLiveRef.current(false)
        setMatchPausedRef.current(false)
      }
      matchWasLiveRef.current = st.running

      rafRef.current = requestAnimationFrame(frame)
    }

    rafRef.current = requestAnimationFrame(frame)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', scheduleSync)
      if (vv) {
        vv.removeEventListener('resize', scheduleSync)
        vv.removeEventListener('scroll', scheduleSync)
      }
      cancelAnimationFrame(rafRef.current)
      physicsAccRef.current = 0
    }
  }, [])

  const touchLeft = (key, down) => (e) => {
    e.preventDefault()
    if (key === 'left') keysRef.current.lLeft = down
    if (key === 'right') keysRef.current.lRight = down
    if (key === 'jump') keysRef.current.lJump = down
  }

  return (
    <div className="slime-page" data-ui-theme={uiTheme}>
      <div className="slime-column">
        <div className="slime-viewport">
          <div className="slime-canvas-wrap">
            <canvas
              ref={canvasRef}
              className="slime-canvas"
              role="button"
              tabIndex={0}
              aria-label="Playing field — click to start when the menu is open"
              onClick={() => {
                if (!stateRef.current.running) startMatch()
              }}
              onKeyDown={(e) => {
                if (
                  (e.key === 'Enter' || e.key === ' ') &&
                  !stateRef.current.running
                ) {
                  e.preventDefault()
                  startMatch()
                }
              }}
            />
            <div
              className={
                matchLive
                  ? 'slime-canvas-overlays slime-canvas-overlays--hidden'
                  : 'slime-canvas-overlays'
              }
              aria-hidden={matchLive}
            >
              <div className="slime-overlay-stack">
                <div className="slime-topbar" role="group" aria-label="Match length">
                  {MATCH_LENGTH_PRESETS.map((p) => (
                    <button
                      key={p.sec}
                      type="button"
                      disabled={matchLive}
                      className={durationSec === p.sec ? 'active' : ''}
                      onClick={() => {
                        setDurationSec(p.sec)
                        if (!stateRef.current.running) {
                          const playMode = stateRef.current.mode
                          stateRef.current = createInitialState(
                            playMode,
                            p.sec,
                            stateRef.current.gameplayVariant,
                          )
                        }
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div
                  className="slime-gameplay-bar"
                  role="group"
                  aria-label="Gameplay mode"
                >
                  {GAMEPLAY_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={matchLive}
                      className={gameplayVariant === p.id ? 'active' : ''}
                      onClick={() => {
                        gameplayVariantRef.current = p.id
                        setGameplayVariant(p.id)
                        if (!stateRef.current.running) {
                          const playMode = stateRef.current.mode
                          stateRef.current = createInitialState(
                            playMode,
                            durationSecRef.current,
                            p.id,
                          )
                        }
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div
                  className="slime-theme-bar"
                  role="group"
                  aria-label="Color theme"
                >
                  {THEME_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={uiTheme === p.id ? 'active' : ''}
                      onClick={() => setUiTheme(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="slime-mode">
          {showMobileControls && (
            <div
              className="slime-mode-dpad"
              role="group"
              aria-label="Left slime: move and jump"
            >
              <button
                type="button"
                className="slime-dpad-btn"
                aria-label="Move left"
                onPointerDown={touchLeft('left', true)}
                onPointerUp={touchLeft('left', false)}
                onPointerLeave={touchLeft('left', false)}
                onPointerCancel={touchLeft('left', false)}
              >
                ◀
              </button>
              <button
                type="button"
                className="slime-dpad-btn"
                aria-label="Jump"
                onPointerDown={touchLeft('jump', true)}
                onPointerUp={touchLeft('jump', false)}
                onPointerLeave={touchLeft('jump', false)}
                onPointerCancel={touchLeft('jump', false)}
              >
                ↑
              </button>
              <button
                type="button"
                className="slime-dpad-btn"
                aria-label="Move right"
                onPointerDown={touchLeft('right', true)}
                onPointerUp={touchLeft('right', false)}
                onPointerLeave={touchLeft('right', false)}
                onPointerCancel={touchLeft('right', false)}
              >
                ▶
              </button>
            </div>
          )}
          <button
            type="button"
            className={mode === '1p' ? 'active' : ''}
            onClick={() => {
              clearAiOnlyKeys(keysRef)
              modeRef.current = '1p'
              setMode('1p')
              setMatchLive(false)
              setMatchPaused(false)
              stateRef.current = createInitialState(
                '1p',
                durationSecRef.current,
                gameplayVariantRef.current,
              )
            }}
          >
            1P
          </button>
          <button
            type="button"
            disabled={showMobileControls}
            className={mode === '2p' ? 'active' : ''}
            onClick={() => {
              if (showMobileControls) return
              clearAiOnlyKeys(keysRef)
              modeRef.current = '2p'
              setMode('2p')
              setMatchLive(false)
              setMatchPaused(false)
              stateRef.current = createInitialState(
                '2p',
                durationSecRef.current,
                gameplayVariantRef.current,
              )
            }}
          >
            2P
          </button>
          <button
            type="button"
            className="slime-restart"
            disabled={matchLive}
            onClick={() => startMatch()}
          >
            Start game
          </button>
          <button
            type="button"
            className="slime-restart"
            disabled={!matchLive}
            onClick={() => togglePause()}
          >
            {matchPaused ? 'Resume game' : 'Pause game'}
          </button>
          <button
            type="button"
            className="slime-restart"
            disabled={!matchLive}
            onClick={() => resetToMenu()}
          >
            New game
          </button>
          <span className="slime-input-mode-hint" aria-live="polite">
            {showMobileControls ? 'Mobile Mode' : 'Desktop Mode'}
          </span>
        </div>
        <footer className="slime-footer">
          <p className="slime-credits-line">
            <strong>Credits:</strong> {CREDIT_1}
          </p>
          <p className="slime-history-heading">
            <strong>History:</strong>
          </p>
          <p className="slime-history">
            Slime Soccer is part of the Flash-era “slime sports” wave of the early 2000s, alongside
            titles like Slime Volleyball. Creator Quin Pendragon’s games spread through browser arcade
            portals and became staples in school computer labs—shared by URL, played in short bursts
            between classes, and passed around as a low-fi competitive ritual.
          </p>
          <p className="slime-history">
            The appeal was the recipe: two rubbery slimes, simple keyboard controls, and physics-heavy
            aerial duels that felt instantly fair and endlessly replayable. That minimalist sports
            template influenced countless clones and spiritual successors long before indie sports games
            were mainstream. When browsers retired Flash, slime games lived on through archives,
            emulators such as Ruffle, and remakes like this one—aiming to keep the same pickup pace in a
            modern web build.
          </p>
          <p className="slime-instructions-heading">
            <strong>Instructions & controls</strong>
          </p>
          <p className="slime-instructions">
            The play area scales as large as it can while keeping the full field visible (920:506). On very
            wide windows you may see black bars on the sides. The match clock appears only after you start a
            game and hides again on the menu. Pick <strong>Classic</strong>,{' '}
            <strong>Moon gravity</strong>, <strong>Fast mode</strong>, or <strong>Ice hockey</strong>. Below
            that, choose a color theme: <strong>Normal</strong>, <strong>Night mode</strong>,{' '}
            <strong>Inverted</strong>, or <strong>Gold mode</strong>. Then pick match length and{' '}
            <strong>1P</strong> or <strong>2P</strong> (2P is desktop only), and <strong>Start game</strong> or
            tap the field (<strong>Enter</strong> / <strong>Space</strong> when focused). On phones and
            tablets, <strong>◀ ↑ ▶</strong> next to <strong>1P</strong> move and jump the left slime. While a
            match is live, time and gameplay presets are locked;{' '}
            <strong>New game</strong> returns to the menu after a match has started.
          </p>
          <p className="slime-instructions">
            <strong>Left slime (cyan):</strong> <strong>A</strong> / <strong>D</strong> or arrows{' '}
            <strong>←</strong> <strong>→</strong>; jump <strong>W</strong> or <strong>↑</strong>.{' '}
            <strong>Right slime (2P):</strong> <strong>J</strong> / <strong>L</strong>, jump{' '}
            <strong>I</strong>. In <strong>1P</strong>, the AI controls the right slime.
          </p>
        </footer>
      </div>
    </div>
  )
}
