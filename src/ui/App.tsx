import { type CSSProperties, useEffect, useState } from 'react'
import { type Cup, ROUND_NAMES, levelForRound, newCup, nextTie, recordResult } from '../game/cup'
import { loadCup, loadSettings, saveCup, saveSettings, type Settings } from '../game/settings'
import { unlockSound } from '../game/sound'
import { teamById } from '../game/teams'
import { paletteFor, themeVars } from '../game/themes'
import { CupBoard } from './CupBoard'
import { type Fixture, Game } from './Game'
import { Menu } from './Menu'

type Screen = { name: 'menu' } | { name: 'cup' } | { name: 'game'; fixture: Fixture; inCup: boolean }

export default function App() {
  const [settings, setSettings] = useState(loadSettings)
  const [cup, setCup] = useState(loadCup)
  const [screen, setScreen] = useState<Screen>({ name: 'menu' })
  const { theme } = settings

  useEffect(() => saveSettings(settings), [settings])
  useEffect(() => saveCup(cup), [cup])
  useEffect(() => {
    document.documentElement.style.background = paletteFor(theme).ground
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paletteFor(theme).sky)
  }, [theme])

  const change = (next: Partial<Settings>) => setSettings((now) => ({ ...now, ...next }))
  const toMenu = () => {
    setScreen({ name: 'menu' })
    window.scrollTo(0, 0)
  }

  const startCup = () => {
    setCup(newCup(settings.left, settings.level, settings.style, settings.seconds, Math.random))
    setScreen({ name: 'cup' })
  }

  const play = () => {
    unlockSound()
    if (settings.mode === 'cup') {
      startCup()
      return
    }
    const { mode, level, style, seconds, noCamping } = settings
    setScreen({
      name: 'game',
      inCup: false,
      fixture: {
        title: mode === 'duo' ? 'Two-player match' : 'Match against the computer',
        players: mode === 'duo' ? 2 : 1,
        level,
        style,
        seconds,
        noCamping,
        left: teamById(settings.left),
        right: teamById(settings.right),
        needsWinner: false,
      },
    })
  }

  const playTie = (current: Cup) => {
    const next = nextTie(current)
    if (!next) return
    unlockSound()
    setScreen({
      name: 'game',
      inCup: true,
      fixture: {
        title: `Slime Cup ${ROUND_NAMES[next.round].toLowerCase()}`,
        players: 1,
        level: levelForRound(current.level, next.round),
        style: current.style,
        seconds: current.seconds,
        noCamping: settings.noCamping,
        left: teamById(current.team),
        right: teamById(next.opponent),
        needsWinner: true,
      },
    })
  }

  return (
    <div className="app" style={themeVars(theme) as CSSProperties}>
      {screen.name === 'menu' && (
        <Menu
          settings={settings}
          cup={cup}
          onChange={change}
          onPlay={play}
          onResumeCup={() => setScreen({ name: 'cup' })}
        />
      )}
      {screen.name === 'cup' && cup && (
        <CupBoard cup={cup} theme={theme} onPlay={() => playTie(cup)} onNewCup={startCup} onMenu={toMenu} />
      )}
      {screen.name === 'game' && (
        <Game
          fixture={screen.fixture}
          theme={theme}
          sound={settings.sound}
          onSound={(sound) => change({ sound })}
          onQuit={() => (screen.inCup ? setScreen({ name: 'cup' }) : toMenu())}
          onOver={
            screen.inCup
              ? ({ left, right, golden }) =>
                  setCup((now) => now && recordResult(now, left, right, golden, Math.random))
              : undefined
          }
          onContinue={screen.inCup ? () => setScreen({ name: 'cup' }) : undefined}
        />
      )}
    </div>
  )
}
