/** Runs one match on a canvas: fixed-step simulation, smooth drawing, controls and sound. */
import { type Brain, type Level, decide, newBrain, speedFor } from './ai'
import { Pad } from './controls'
import { type Effects, newEffects, reactTo, stepEffects } from './effects'
import { type Match, type MatchEvent, type MatchRules, formatClock, newMatch, stepMatch } from './match'
import { type Ball, type Input, type Side, type Slime, STEP } from './physics'
import { randomSeed, seededRandom } from './random'
import { drawScene } from './render'
import { playSound } from './sound'
import type { Team } from './teams'
import { type ThemeId, paletteFor, teamColour } from './themes'

export type Controller = 'human' | Level

export interface SessionOptions {
  rules: Omit<MatchRules, 'speed'>
  controllers: Record<Side, Controller>
  teams: Record<Side, Team>
  theme: ThemeId
  reducedMotion: boolean
  sound: boolean
  /** A demo starts again by itself. */
  loop?: boolean
  onHud?: (hud: Hud) => void
  onEvent?: (event: MatchEvent) => void
}

export interface Hud {
  left: number
  right: number
  clock: string
  golden: boolean
  hurry: boolean
}

/** Never simulate more than this per frame, so a slow device slows down instead of freezing. */
const MAX_FRAME = 0.1

export class Session {
  readonly pads: Record<Side, Pad> = { left: new Pad(), right: new Pad() }
  theme: ThemeId
  sound: boolean
  private paused = false
  private readonly random = seededRandom(randomSeed())
  private match: Match
  private brains: Record<Side, Brain | null>
  private fx: Effects
  private before: { ball: Ball; slimes: Record<Side, Slime> }
  private raf = 0
  private last = 0
  private owed = 0
  private hudKey = ''
  private readonly ctx: CanvasRenderingContext2D
  private readonly resize: ResizeObserver

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: SessionOptions,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('This browser cannot draw the game')
    this.ctx = ctx
    this.theme = options.theme
    this.sound = options.sound
    this.match = this.createMatch()
    this.brains = this.createBrains()
    this.fx = newEffects(options.reducedMotion)
    this.before = this.snapshot()
    this.resize = new ResizeObserver(() => this.fit())
    this.resize.observe(canvas)
    this.fit()
    this.reportHud()
    this.raf = requestAnimationFrame(this.frame)
  }

  destroy(): void {
    cancelAnimationFrame(this.raf)
    this.resize.disconnect()
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    if (paused) {
      this.pads.left.clear()
      this.pads.right.clear()
    }
  }

  private createMatch(): Match {
    const { rules, controllers } = this.options
    const speed = (c: Controller) => (c === 'human' ? 1 : speedFor(c))
    return newMatch({ ...rules, speed: { left: speed(controllers.left), right: speed(controllers.right) } }, this.random)
  }

  private createBrains(): Record<Side, Brain | null> {
    const brain = (c: Controller) => (c === 'human' ? null : newBrain(c))
    return { left: brain(this.options.controllers.left), right: brain(this.options.controllers.right) }
  }

  private snapshot() {
    const { ball, slimes } = this.match
    return { ball: { ...ball }, slimes: { left: { ...slimes.left }, right: { ...slimes.right } } }
  }

  private fit(): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5)
    const width = Math.max(1, Math.round(this.canvas.clientWidth * ratio))
    const height = Math.max(1, Math.round(this.canvas.clientHeight * ratio))
    if (this.canvas.width === width && this.canvas.height === height) return
    this.canvas.width = width
    this.canvas.height = height
    this.draw(1)
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame)
    const dt = this.last ? Math.min(MAX_FRAME, (now - this.last) / 1000) : 0
    this.last = now
    if (this.paused) {
      this.draw(1)
      return
    }
    this.owed += dt
    while (this.owed >= STEP) {
      this.owed -= STEP
      this.before = this.snapshot()
      const phase = this.match.phase
      const events = stepMatch(this.match, { left: this.input('left'), right: this.input('right') }, this.random)
      for (const event of events) this.handle(event)
      // Do not slide everyone back across the pitch when they line up again.
      if (this.match.phase === 'kickoff' && phase !== 'kickoff') this.before = this.snapshot()
    }
    stepEffects(this.fx, this.match, dt)
    this.reportHud()
    this.draw(this.owed / STEP)
  }

  private input(side: Side): Readonly<Input> {
    const brain = this.brains[side]
    if (brain) return decide(brain, this.match, side, this.random)
    return this.pads[side].read(this.match.slimes[side].grounded && this.match.phase !== 'kickoff')
  }

  private handle(event: MatchEvent): void {
    const { teams, onEvent, loop } = this.options
    const colours = {
      left: teamColour(this.theme, teams.left.body),
      right: teamColour(this.theme, teams.right.body),
    }
    reactTo(this.fx, event, this.match, colours, paletteFor(this.theme).line)
    if (this.sound) playSound(event)
    if (event.type === 'over' && loop) {
      this.match = this.createMatch()
      this.brains = this.createBrains()
    }
    onEvent?.(event)
  }

  private reportHud(): void {
    const { onHud } = this.options
    if (!onHud) return
    const { score, timeLeft, golden } = this.match
    const hud: Hud = {
      left: score.left,
      right: score.right,
      clock: golden ? 'Golden goal' : formatClock(timeLeft),
      golden,
      hurry: !golden && timeLeft <= 10,
    }
    const key = JSON.stringify(hud)
    if (key === this.hudKey) return
    this.hudKey = key
    onHud(hud)
  }

  private draw(blend: number): void {
    const { ball, slimes } = this.match
    const mix = <T extends { x: number; y: number }>(from: T, to: T): T => ({
      ...to,
      x: from.x + (to.x - from.x) * blend,
      y: from.y + (to.y - from.y) * blend,
    })
    drawScene(this.ctx, {
      match: this.match,
      ball: mix(this.before.ball, ball),
      slimes: {
        left: mix(this.before.slimes.left, slimes.left),
        right: mix(this.before.slimes.right, slimes.right),
      },
      teams: this.options.teams,
      theme: this.theme,
      fx: this.fx,
    })
  }
}
