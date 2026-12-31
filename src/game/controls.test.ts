import { describe, expect, it } from 'vitest'
import { Pad, keyAction } from './controls'

describe('keys', () => {
  it('sends the arrows to the left slime alone and to the right slime with two players', () => {
    expect(keyAction('ArrowLeft', 1)).toEqual({ side: 'left', action: 'left' })
    expect(keyAction('ArrowLeft', 2)).toEqual({ side: 'right', action: 'left' })
    expect(keyAction('KeyI', 2)).toEqual({ side: 'right', action: 'jump' })
    expect(keyAction('KeyI', 1)).toBeNull()
    expect(keyAction('KeyW', 2)).toEqual({ side: 'left', action: 'jump' })
    expect(keyAction('constructor', 2)).toBeNull()
  })
})

describe('pad', () => {
  it('keeps moving while either of two keys for the same way is held', () => {
    const pad = new Pad()
    pad.press('KeyA', 'left')
    pad.press('ArrowLeft', 'left')
    pad.release('KeyA')
    expect(pad.read(true).left).toBe(true)
    pad.release('ArrowLeft')
    expect(pad.read(true).left).toBe(false)
  })

  it('does not lose a jump tapped between two steps or just before landing', () => {
    const pad = new Pad()
    pad.press('KeyW', 'jump')
    pad.release('KeyW')
    expect(pad.read(false).jump).toBe(true)
    expect(pad.read(true).jump).toBe(true)
    expect(pad.read(true).jump).toBe(false)
  })

  it('forgets a jump tapped too early', () => {
    const pad = new Pad()
    pad.press('KeyW', 'jump')
    pad.release('KeyW')
    for (let i = 0; i < 20; i++) pad.read(false)
    expect(pad.read(true).jump).toBe(false)
  })

  it('lets go of everything on clear', () => {
    const pad = new Pad()
    pad.press('KeyD', 'right')
    pad.clear()
    expect(pad.read(true)).toEqual({ left: false, right: false, jump: false })
  })
})
