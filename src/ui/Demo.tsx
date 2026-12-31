import { useEffect, useRef } from 'react'
import type { Level } from '../game/ai'
import type { StyleId } from '../game/physics'
import { Session } from '../game/session'
import { teamById } from '../game/teams'
import type { ThemeId } from '../game/themes'
import { useReducedMotion } from './useMedia'

interface Props {
  left: string
  right: string
  style: StyleId
  level: Level
  theme: ThemeId
}

/** Two computer players warming up behind the menu, in the style that is selected. */
export function Demo({ left, right, style, level, theme }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useReducedMotion()
  useEffect(() => {
    if (!canvas.current) return
    const session = new Session(canvas.current, {
      rules: { style, seconds: 60, needsWinner: false, noCamping: false },
      controllers: { left: level, right: level },
      teams: { left: teamById(left), right: teamById(right) },
      theme,
      reducedMotion,
      sound: false,
      loop: true,
    })
    session.setPaused(reducedMotion)
    return () => session.destroy()
  }, [left, right, style, level, theme, reducedMotion])
  return <canvas ref={canvas} className="demo" aria-hidden="true" />
}
