export interface Team {
  id: string
  name: string
  short: string
  body: string
  fin: string
}

/** The first two are the original pairing. */
export const TEAMS: readonly Team[] = [
  { id: 'arg', name: 'Argentina', short: 'ARG', body: '#00e8ff', fin: '#d0d0d0' },
  { id: 'esp', name: 'Spain', short: 'ESP', body: '#ff2a2a', fin: '#0b2a9b' },
  { id: 'bra', name: 'Brazil', short: 'BRA', body: '#22d65b', fin: '#ffe14a' },
  { id: 'ned', name: 'Netherlands', short: 'NED', body: '#ff9416', fin: '#ffffff' },
  { id: 'ger', name: 'Germany', short: 'GER', body: '#f4f4f4', fin: '#1c1c1c' },
  { id: 'jpn', name: 'Japan', short: 'JPN', body: '#ff93d2', fin: '#c4123f' },
  { id: 'sco', name: 'Scotland', short: 'SCO', body: '#b69bff', fin: '#23285e' },
  { id: 'cmr', name: 'Cameroon', short: 'CMR', body: '#c0ef2f', fin: '#0f7a43' },
]

export function teamById(id: string): Team {
  return TEAMS.find((team) => team.id === id) ?? TEAMS[0]
}
