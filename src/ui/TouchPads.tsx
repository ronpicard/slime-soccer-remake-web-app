import { type PointerEvent, useRef } from 'react'
import type { Action } from '../game/controls'
import type { Side } from '../game/physics'

interface Props {
  players: 1 | 2
  onPress: (side: Side, source: string, action: Action) => void
  onRelease: (side: Side, source: string) => void
}

const LABELS: Record<Action, string> = { left: 'Move left', right: 'Move right', jump: 'Jump' }

/**
 * On-screen buttons. Fingers are followed individually, so you can run and jump at
 * once, slide from one arrow to the other, and share the screen with someone else.
 */
export function TouchPads({ players, onPress, onRelease }: Props) {
  const fingers = useRef(new Map<number, HTMLElement>())

  const moveTo = (id: number, button: HTMLElement | null) => {
    const before = fingers.current.get(id)
    if (before === button) return
    if (before) {
      onRelease(before.dataset.side as Side, `touch-${id}`)
      fingers.current.delete(id)
      if (![...fingers.current.values()].includes(before)) before.classList.remove('down')
    }
    if (button) {
      fingers.current.set(id, button)
      button.classList.add('down')
      onPress(button.dataset.side as Side, `touch-${id}`, button.dataset.action as Action)
    }
  }
  const under = (event: PointerEvent) =>
    (document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-action]') ?? null) as HTMLElement | null

  const button = (side: Side, action: Action) => (
    <button type="button" tabIndex={-1} aria-label={LABELS[action]} data-side={side} data-action={action}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={action === 'left' ? 'M17 4v16L5 12z' : action === 'right' ? 'M7 4v16l12-8z' : 'M4 17h16L12 5z'} />
      </svg>
    </button>
  )
  const sides: Side[] = players === 2 ? ['left', 'right'] : ['left']

  return (
    <div
      className={`pads pads-${players}`}
      onPointerDown={(event) => {
        event.preventDefault()
        moveTo(event.pointerId, under(event))
        // Follow the finger from here, not from the button it first touched.
        if (event.target instanceof Element && event.target.hasPointerCapture(event.pointerId)) {
          event.target.releasePointerCapture(event.pointerId)
        }
      }}
      onPointerMove={(event) => {
        if (fingers.current.has(event.pointerId)) moveTo(event.pointerId, under(event) ?? null)
        else if (event.buttons) moveTo(event.pointerId, under(event))
      }}
      onPointerUp={(event) => moveTo(event.pointerId, null)}
      onPointerCancel={(event) => moveTo(event.pointerId, null)}
      onPointerLeave={(event) => moveTo(event.pointerId, null)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {sides.map((side) => (
        <div key={side} className="pad" role="group" aria-label={players === 1 ? 'Your slime' : `The ${side} slime`}>
          {button(side, 'left')}
          {button(side, 'right')}
          {button(side, 'jump')}
        </div>
      ))}
    </div>
  )
}
