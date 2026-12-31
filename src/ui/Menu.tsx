import type { ReactNode } from 'react'
import { LEVELS } from '../game/ai'
import { type Cup, nextTie } from '../game/cup'
import { LENGTHS, LEVEL_NAMES, MODES, STYLES, type Settings, THEMES } from '../game/settings'
import { TEAMS, teamById } from '../game/teams'
import { About } from './About'
import { Choice } from './Choice'
import { Demo } from './Demo'
import { SlimeIcon } from './SlimeIcon'

interface Props {
  settings: Settings
  cup: Cup | null
  onChange: (change: Partial<Settings>) => void
  onPlay: () => void
  onResumeCup: () => void
}

const LEVEL_OPTIONS = LEVELS.map((id) => ({ id, label: LEVEL_NAMES[id] }))

export function Menu({ settings, cup, onChange, onPlay, onResumeCup }: Props) {
  const { mode, level, style, seconds, theme, left, right, noCamping, sound } = settings
  const canResume = mode === 'cup' && cup !== null && nextTie(cup) !== null

  const pickTeam = (side: 'left' | 'right', id: string) => {
    const rival = side === 'left' ? right : left
    // Choosing the other side's team swaps the two.
    if (id === rival) onChange({ left: right, right: left })
    else onChange({ [side]: id })
  }

  return (
    <main className="menu">
      <div className="menu-main">
        <header className="title">
          <h1>
            Slime Soccer! <small>Remake</small>
          </h1>
          <p>A remake of Quin Pendragon’s Slime Soccer.</p>
        </header>
        <div className="demo-frame">
          <Demo left={left} right={right} style={style} level={level} theme={theme} />
        </div>
        <form
          className="options"
          onSubmit={(event) => {
            event.preventDefault()
            onPlay()
          }}
        >
          <Choice label="Game" options={MODES} value={mode} onChange={(id) => onChange({ mode: id })} />
          {mode !== 'duo' && (
            <Choice
              label="Computer level"
              options={LEVEL_OPTIONS}
              value={level}
              onChange={(id) => onChange({ level: id })}
              hint={mode === 'cup' && level !== 'pro' ? 'Rivals get tougher every round.' : undefined}
            />
          )}
          <Choice
            label="Style"
            options={STYLES}
            value={style}
            onChange={(id) => onChange({ style: id })}
            hint={STYLES.find((s) => s.id === style)?.hint}
          />
          <Choice label="Match length" options={LENGTHS} value={seconds} onChange={(id) => onChange({ seconds: id })} />
          <div className="teams">
            <TeamPicker
              label={mode === 'duo' ? 'Left team' : 'Your team'}
              value={left}
              onChange={(id) => pickTeam('left', id)}
              icon={<SlimeIcon team={teamById(left)} theme={theme} />}
            />
            {mode !== 'cup' && (
              <TeamPicker
                label={mode === 'duo' ? 'Right team' : 'Rival'}
                value={right}
                onChange={(id) => pickTeam('right', id)}
                icon={<SlimeIcon team={teamById(right)} theme={theme} flip />}
              />
            )}
          </div>
          <Choice label="Look" options={THEMES} value={theme} onChange={(id) => onChange({ theme: id })} />
          <div className="checks">
            <label>
              <input
                type="checkbox"
                checked={noCamping}
                onChange={(event) => onChange({ noCamping: event.target.checked })}
              />
              No goal camping
            </label>
            <label>
              <input type="checkbox" checked={sound} onChange={(event) => onChange({ sound: event.target.checked })} />
              Sound
            </label>
          </div>
          <div className="play-bar">
            {canResume && (
              <button type="button" className="button" onClick={onResumeCup}>
                Continue cup
              </button>
            )}
            <button type="submit" className="button primary">
              {mode === 'cup' ? (canResume ? 'New cup' : 'Start cup') : 'Play'}
            </button>
          </div>
        </form>
      </div>
      <About />
    </main>
  )
}

interface TeamPickerProps {
  label: string
  value: string
  onChange: (id: string) => void
  icon: ReactNode
}

function TeamPicker({ label, value, onChange, icon }: TeamPickerProps) {
  return (
    <label className="team-picker">
      <span>{label}</span>
      <span className="team-select">
        {icon}
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {TEAMS.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </span>
    </label>
  )
}
