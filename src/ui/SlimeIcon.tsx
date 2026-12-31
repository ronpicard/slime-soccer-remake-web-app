import type { Team } from '../game/teams'
import { type ThemeId, teamColour } from '../game/themes'

export function SlimeIcon({ team, theme, flip }: { team: Team; theme: ThemeId; flip?: boolean }) {
  return (
    <svg className="slime-icon" viewBox="0 0 40 21" aria-hidden="true">
      <g transform={flip ? 'translate(40 0) scale(-1 1)' : undefined}>
        <path d="M1 20.5a19 19 0 0 1 38 0z" fill={teamColour(theme, team.body)} />
        <path d="M3 19 14 9.500v9z" fill={teamColour(theme, team.fin)} />
        <circle cx="30" cy="10.500" r="4.300" fill="#fff" stroke="#111" strokeWidth=".6" />
        <circle cx="31.500" cy="11" r="1.800" fill="#111" />
      </g>
    </svg>
  )
}
