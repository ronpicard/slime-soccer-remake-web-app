/** The Slime Cup: eight teams, three knockout rounds. */
import { LEVELS, type Level } from './ai'
import type { StyleId } from './physics'
import type { Random } from './random'
import { TEAMS } from './teams'

export interface Tie {
  home: string
  away: string
  score: [number, number] | null
  golden: boolean
}

export interface Cup {
  team: string
  level: Level
  style: StyleId
  seconds: number
  rounds: Tie[][]
}

export const ROUND_NAMES = ['Quarter-final', 'Semi-final', 'Final'] as const

export function newCup(team: string, level: Level, style: StyleId, seconds: number, random: Random): Cup {
  const draw = TEAMS.map((t) => t.id)
  for (let i = draw.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[draw[i], draw[j]] = [draw[j], draw[i]]
  }
  return { team, level, style, seconds, rounds: [pairUp(draw)] }
}

function pairUp(teams: string[]): Tie[] {
  const ties: Tie[] = []
  for (let i = 0; i < teams.length; i += 2) {
    ties.push({ home: teams[i], away: teams[i + 1], score: null, golden: false })
  }
  return ties
}

export function tieWinner(tie: Tie): string | null {
  if (!tie.score) return null
  return tie.score[0] > tie.score[1] ? tie.home : tie.away
}

/** The player's next match, or null once they are out or have won. */
export function nextTie(cup: Cup): { round: number; tie: Tie; opponent: string } | null {
  const round = cup.rounds.length - 1
  const tie = cup.rounds[round].find((t) => !t.score && (t.home === cup.team || t.away === cup.team))
  if (!tie) return null
  return { round, tie, opponent: tie.home === cup.team ? tie.away : tie.home }
}

export function champion(cup: Cup): string | null {
  const last = cup.rounds[cup.rounds.length - 1]
  return last.length === 1 ? tieWinner(last[0]) : null
}

/** Opponents start one level below the chosen one and finish one above it. */
export function levelForRound(level: Level, round: number): Level {
  const index = LEVELS.indexOf(level) + (level === 'pro' ? 0 : round - 1)
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))]
}

/** Record the player's result, play the other ties and draw the next round. */
export function recordResult(cup: Cup, mine: number, theirs: number, golden: boolean, random: Random): Cup {
  const next = nextTie(cup)
  if (!next) return cup
  if (mine === theirs) throw new Error('A cup match needs a winner')
  const rounds = cup.rounds.map((ties) => ties.map((tie) => ({ ...tie })))
  const mineTie = rounds[next.round].find((t) => t.home === cup.team || t.away === cup.team)
  if (mineTie) {
    mineTie.score = mineTie.home === cup.team ? [mine, theirs] : [theirs, mine]
    mineTie.golden = golden
  }
  const inCup = mine > theirs

  for (;;) {
    const current = rounds[rounds.length - 1]
    for (const tie of current) {
      if (!tie.score) playOut(tie, random)
    }
    if (current.length === 1) break
    rounds.push(pairUp(current.map((tie) => tieWinner(tie) as string)))
    if (inCup) break
  }
  return { ...cup, rounds }
}

function playOut(tie: Tie, random: Random): void {
  const home = Math.floor(random() * 5)
  const away = Math.floor(random() * 5)
  tie.golden = home === away
  tie.score = home === away ? (random() < 0.5 ? [home + 1, away] : [home, away + 1]) : [home, away]
}
