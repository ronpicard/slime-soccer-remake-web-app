import { useEffect, useRef } from 'react'
import { type Cup, ROUND_NAMES, type Tie, champion, levelForRound, nextTie, tieWinner } from '../game/cup'
import { LEVEL_NAMES } from '../game/settings'
import { teamById } from '../game/teams'
import type { ThemeId } from '../game/themes'
import { SlimeIcon } from './SlimeIcon'

interface Props {
  cup: Cup
  theme: ThemeId
  onPlay: () => void
  onNewCup: () => void
  onMenu: () => void
}

const SIZES = [4, 2, 1]

export function CupBoard({ cup, theme, onPlay, onNewCup, onMenu }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  const next = nextTie(cup)
  const winner = champion(cup)
  const won = winner === cup.team
  const title = won ? 'You won the Slime Cup!' : next ? 'Slime Cup' : 'Knocked out'

  return (
    <main className="cup">
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {winner && (
        <div className="champion">
          <Trophy />
          <SlimeIcon team={teamById(winner)} theme={theme} />
          <p>{won ? `${teamById(winner).name} are the champions.` : `${teamById(winner).name} went on to win it.`}</p>
        </div>
      )}
      {next && (
        <p className="cup-next">
          {ROUND_NAMES[next.round]}: {teamById(cup.team).name} v {teamById(next.opponent).name}.{' '}
          <span>{LEVEL_NAMES[levelForRound(cup.level, next.round)]} rival.</span>
        </p>
      )}
      <div className="cup-actions">
        {next ? (
          <button type="button" className="button primary" onClick={onPlay}>
            Play {ROUND_NAMES[next.round].toLowerCase()}
          </button>
        ) : (
          <button type="button" className="button primary" onClick={onNewCup}>
            New cup
          </button>
        )}
        <button type="button" className="button" onClick={onMenu}>
          Menu
        </button>
      </div>
      <div className="bracket">
        {ROUND_NAMES.map((name, round) => (
          <section key={name} className={`round round-${round}`}>
            <h2>{name}{round < 2 ? 's' : ''}</h2>
            <ol>
              {Array.from({ length: SIZES[round] }, (_, i) => (
                <li key={i}>
                  <TieCard tie={cup.rounds[round]?.[i]} you={cup.team} theme={theme} />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </main>
  )
}

function TieCard({ tie, you, theme }: { tie: Tie | undefined; you: string; theme: ThemeId }) {
  if (!tie) return <div className="tie empty">To be decided</div>
  const winner = tieWinner(tie)
  return (
    <div className={`tie${tie.home === you || tie.away === you ? ' yours' : ''}`}>
      {[tie.home, tie.away].map((id, i) => (
        <div key={id} className={winner && winner !== id ? 'lost' : undefined}>
          <SlimeIcon team={teamById(id)} theme={theme} />
          <span>
            {teamById(id).name}
            {id === you && <small> you</small>}
          </span>
          <strong>
            {tie.score?.[i] ?? ''}
            {tie.golden && winner === id && <small> golden goal</small>}
          </strong>
        </div>
      ))}
    </div>
  )
}

function Trophy() {
  return (
    <svg className="trophy" viewBox="0 0 48 52" aria-hidden="true">
      <path d="M12 4h24v14a12 12 0 0 1-24 0zM21 29h6v9h-6zM13 38h22v8H13z" fill="currentColor" />
      <path d="M12 8H4v5a9 9 0 0 0 9 9M36 8h8v5a9 9 0 0 1-9 9" fill="none" stroke="currentColor" strokeWidth="4" />
    </svg>
  )
}
