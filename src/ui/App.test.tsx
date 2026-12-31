// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newCup, recordResult } from '../game/cup'
import { seededRandom } from '../game/random'
import { saveCup } from '../game/settings'
import App from './App'
import { CupBoard } from './CupBoard'

// jsdom has no canvas, so the match itself is covered by the game tests and by hand.
vi.mock('../game/session', () => ({
  Session: class {
    pads = { left: { press() {}, release() {} }, right: { press() {}, release() {} } }
    sound = true
    setPaused() {}
    destroy() {}
  },
}))

beforeEach(() => {
  localStorage.clear()
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia
})
afterEach(cleanup)

const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name })

it('credits Quin Pendragon on the menu', () => {
  render(<App />)
  expect(screen.getAllByText(/Quin Pendragon/).length).toBeGreaterThan(0)
})

it('remembers menu choices', () => {
  const first = render(<App />)
  fireEvent.click(radio('Hard'))
  fireEvent.click(radio('Moon gravity'))
  first.unmount()
  render(<App />)
  expect(radio('Hard').checked).toBe(true)
  expect(radio('Moon gravity').checked).toBe(true)
})

it('swaps teams instead of letting a team play itself', () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText('Your team'), { target: { value: 'esp' } })
  expect(screen.getByLabelText<HTMLSelectElement>('Rival').value).toBe('arg')
})

it('hides the computer level for two players, then starts, pauses and leaves a match', () => {
  render(<App />)
  fireEvent.click(radio('2 players'))
  expect(screen.queryByRole('radio', { name: 'Hard' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Play' }))
  fireEvent.keyDown(window, { code: 'Escape' })
  expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
  expect(radio('2 players').checked).toBe(true)
})

it('offers to continue a saved cup', () => {
  saveCup(newCup('ger', 'easy', 'classic', 60, seededRandom(1)))
  render(<App />)
  fireEvent.click(radio('Slime Cup'))
  fireEvent.click(screen.getByRole('button', { name: 'Continue cup' }))
  expect(screen.getByRole('button', { name: 'Play quarter-final' })).toBeTruthy()
})

it('celebrates a cup win', () => {
  let cup = newCup('ger', 'easy', 'classic', 60, seededRandom(1))
  for (let i = 0; i < 3; i++) cup = recordResult(cup, 2, 1, false, seededRandom(i))
  const noop = () => {}
  render(<CupBoard cup={cup} theme="normal" onPlay={noop} onNewCup={noop} onMenu={noop} />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('You won the Slime Cup!')
  expect(screen.getByText('Germany are the champions.')).toBeTruthy()
})
