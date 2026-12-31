import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import type { Level } from '../game/ai'
import { keyAction } from '../game/controls'
import type { MatchEvent } from '../game/match'
import type { Side, StyleId } from '../game/physics'
import { type Hud, Session } from '../game/session'
import { unlockSound } from '../game/sound'
import type { Team } from '../game/teams'
import type { ThemeId } from '../game/themes'
import { SlimeIcon } from './SlimeIcon'
import { TouchPads } from './TouchPads'
import { useReducedMotion, useTouchLayout } from './useMedia'

export interface Fixture {
  title: string
  players: 1 | 2
  level: Level
  style: StyleId
  seconds: number
  left: Team
  right: Team
  needsWinner: boolean
  noCamping: boolean
}

export interface Result {
  left: number
  right: number
  golden: boolean
}

interface Props {
  fixture: Fixture
  theme: ThemeId
  sound: boolean
  onSound: (on: boolean) => void
  onQuit: () => void
  onOver?: (result: Result) => void
  /** Offered when the match ends, in place of Play again and Menu. */
  onContinue?: () => void
}

/** Starts afresh each time `round` changes, so Play again needs no clean-up. */
export function Game(props: Props) {
  const [round, setRound] = useState(0)
  return <Pitch key={round} {...props} onAgain={() => setRound(round + 1)} />
}

function Pitch(props: Props & { onAgain: () => void }) {
  const { fixture, theme, sound, onSound, onQuit, onOver, onContinue, onAgain } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const [hud, setHud] = useState<Hud>({ left: 0, right: 0, clock: '', golden: false, hurry: false })
  const [paused, setPaused] = useState(false)
  const [banner, setBanner] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const reducedMotion = useReducedMotion()
  const touch = useTouchLayout()
  const report = useRef(onOver)
  const live = useRef(hud)
  useEffect(() => {
    report.current = onOver
  }, [onOver])

  const { players, level, style, seconds, left, right, needsWinner, noCamping } = fixture
  // Read once: changing these mid-match must not restart it.
  const [initial] = useState({ theme, sound, reducedMotion })

  useEffect(() => {
    if (!canvas.current) return
    const names = { left: left.name, right: right.name }
    let hide = 0
    const say = (text: string, ms: number) => {
      window.clearTimeout(hide)
      setBanner(text)
      hide = window.setTimeout(() => setBanner(''), ms)
    }
    const onEvent = (event: MatchEvent) => {
      if (event.type === 'goal') {
        const text = event.reason === 'goal' ? `${names[event.side]} scored!` : `Goal camping! ${names[event.side]} score.`
        say(text, 1600)
      } else if (event.type === 'golden') {
        say('Next goal wins!', 1500)
      } else if (event.type === 'over') {
        window.clearTimeout(hide)
        setBanner('')
        const { left: l, right: r, golden } = live.current
        setResult({ left: l, right: r, golden })
        report.current?.({ left: l, right: r, golden })
      }
    }
    const current = new Session(canvas.current, {
      rules: { style, seconds, needsWinner, noCamping },
      controllers: { left: 'human', right: players === 2 ? 'human' : level },
      teams: { left, right },
      ...initial,
      onHud: (next) => {
        live.current = next
        setHud(next)
      },
      onEvent,
    })
    session.current = current
    page.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    return () => {
      window.clearTimeout(hide)
      current.destroy()
      session.current = null
    }
  }, [players, level, style, seconds, left, right, needsWinner, noCamping, initial])

  const over = result !== null
  const pause = useCallback(
    (on: boolean) => {
      if (over) return
      session.current?.setPaused(on)
      setPaused(on)
      if (!on) page.current?.focus({ preventScroll: true })
    },
    [over],
  )

  useEffect(() => {
    if (session.current) session.current.sound = sound
  }, [sound])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if ((event.code === 'Escape' || event.code === 'KeyP') && !event.repeat) {
        pause(!paused)
        return
      }
      if (paused || over) return
      const key = keyAction(event.code, players)
      if (!key || (event.code === 'Space' && event.target instanceof HTMLButtonElement)) return
      event.preventDefault()
      unlockSound()
      session.current?.pads[key.side].press(event.code, key.action)
    }
    const up = (event: KeyboardEvent) => {
      session.current?.pads.left.release(event.code)
      session.current?.pads.right.release(event.code)
    }
    const away = () => pause(true)
    const hidden = () => {
      if (document.hidden) pause(true)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', away)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', away)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [pause, paused, over, players])

  const busy = paused || over
  return (
    <main className={`game${touch ? ' touch' : ''}`} ref={page} tabIndex={-1} aria-label={fixture.title}>
      <header className="scoreboard">
        <Score team={left} side="left" goals={hud.left} theme={theme} />
        <div className={`clock${hud.hurry ? ' hurry' : ''}${hud.golden ? ' golden' : ''}`}>
          <span role="timer">{hud.clock}</span>
        </div>
        <Score team={right} side="right" goals={hud.right} theme={theme} />
        <button type="button" className="button pause" onClick={() => pause(true)} disabled={busy}>
          Pause
        </button>
      </header>
      <div className="stage">
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Soccer pitch. ${left.name} on the left, ${right.name} on the right.`}
        />
        <p className="banner" role="status">
          {banner && <span>{banner}</span>}
        </p>
      </div>
      {touch ? (
        <TouchPads
          players={players}
          onPress={(side, source, action) => {
            if (busy) return
            unlockSound()
            session.current?.pads[side].press(source, action)
          }}
          onRelease={(side, source) => session.current?.pads[side].release(source)}
        />
      ) : (
        <p className="keys">
          {players === 1 ? (
            <>
              <kbd>A</kbd> <kbd>D</kbd> or <kbd>←</kbd> <kbd>→</kbd> to move, <kbd>W</kbd> <kbd>↑</kbd> or <kbd>Space</kbd> to
              jump, <kbd>P</kbd> to pause
            </>
          ) : (
            <>
              <span>
                {left.name}: <kbd>A</kbd> <kbd>D</kbd> <kbd>W</kbd>
              </span>
              <span>
                {right.name}: <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> or <kbd>J</kbd> <kbd>L</kbd> <kbd>I</kbd>
              </span>
            </>
          )}
        </p>
      )}
      {paused && !over && (
        <Panel title="Paused" detail={fixture.title}>
          <button type="button" className="button primary" autoFocus onClick={() => pause(false)}>
            Resume
          </button>
          <button type="button" className="button" onClick={() => onSound(!sound)}>
            Sound: {sound ? 'on' : 'off'}
          </button>
          {!onContinue && (
            <button type="button" className="button" onClick={onAgain}>
              Restart
            </button>
          )}
          <button type="button" className="button" onClick={onQuit}>
            {onContinue ? 'Leave match' : 'Menu'}
          </button>
        </Panel>
      )}
      {result && (
        <Panel title={verdict(fixture, result)} detail={result.golden ? 'Golden goal' : 'Full time'}>
          <p className="final-score">
            <SlimeIcon team={left} theme={theme} />
            <span>
              {result.left} <span aria-hidden="true">:</span>
              <span className="sr-only"> to </span> {result.right}
            </span>
            <SlimeIcon team={right} theme={theme} flip />
          </p>
          {onContinue ? (
            <button type="button" className="button primary" autoFocus onClick={onContinue}>
              Continue
            </button>
          ) : (
            <>
              <button type="button" className="button primary" autoFocus onClick={onAgain}>
                Play again
              </button>
              <button type="button" className="button" onClick={onQuit}>
                Menu
              </button>
            </>
          )}
        </Panel>
      )}
    </main>
  )
}

function verdict({ players, left, right }: Fixture, result: Result): string {
  if (result.left === result.right) return 'It’s a draw!'
  if (players === 1) return result.left > result.right ? 'You win!' : `${right.name} win`
  return `${(result.left > result.right ? left : right).name} win!`
}

function Score({ team, side, goals, theme }: { team: Team; side: Side; goals: number; theme: ThemeId }) {
  return (
    <div className={`score score-${side}`}>
      <SlimeIcon team={team} theme={theme} flip={side === 'right'} />
      <span className="team-name">{team.name}</span>
      <abbr className="team-short" title={team.name}>
        {team.short}
      </abbr>
      <strong key={goals}>{goals}</strong>
    </div>
  )
}

function Panel({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <div className="veil">
      <div className="panel" role="dialog" aria-modal="true" aria-label={title}>
        <p className="panel-detail">{detail}</p>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}
