import type { Input, Side } from './physics'

export type Action = keyof Input

const LEFT_KEYS: Record<string, Action> = { KeyA: 'left', KeyD: 'right', KeyW: 'jump' }
const ARROWS: Record<string, Action> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump' }
const RIGHT_KEYS: Record<string, Action> = { ...ARROWS, KeyJ: 'left', KeyL: 'right', KeyI: 'jump' }

/** With one player, every key set drives the left slime. With two, the arrows go right. */
export function keyAction(code: string, players: 1 | 2): { side: Side; action: Action } | null {
  if (Object.hasOwn(LEFT_KEYS, code)) return { side: 'left', action: LEFT_KEYS[code] }
  if (players === 1) {
    if (Object.hasOwn(ARROWS, code)) return { side: 'left', action: ARROWS[code] }
    return code === 'Space' ? { side: 'left', action: 'jump' } : null
  }
  return Object.hasOwn(RIGHT_KEYS, code) ? { side: 'right', action: RIGHT_KEYS[code] } : null
}

/** Steps a jump press is remembered for, so a tap just before landing still counts. */
const JUMP_MEMORY = 12

/** Everything held down for one slime, from any number of keys and fingers. */
export class Pad {
  private held = new Map<string, Action>()
  private jumpMemory = 0

  press(source: string, action: Action): void {
    if (this.held.get(source) === action) return
    this.held.set(source, action)
    if (action === 'jump') this.jumpMemory = JUMP_MEMORY
  }

  release(source: string): void {
    this.held.delete(source)
  }

  clear(): void {
    this.held.clear()
    this.jumpMemory = 0
  }

  /** Read once per simulation step. */
  read(grounded: boolean): Input {
    const down = new Set(this.held.values())
    const jump = down.has('jump') || this.jumpMemory > 0
    this.jumpMemory = jump && grounded ? 0 : Math.max(0, this.jumpMemory - 1)
    return { left: down.has('left'), right: down.has('right'), jump }
  }
}
