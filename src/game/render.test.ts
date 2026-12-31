import { expect, it } from 'vitest'
import { FIELD_H, FIELD_W } from './physics'
import { viewFor } from './render'

it('always fits the whole pitch, turning spare room into sky or ground', () => {
  expect(viewFor(FIELD_W, FIELD_H)).toEqual({ scale: 1, side: 0, above: 0 })
  const tall = viewFor(FIELD_W, FIELD_H * 2)
  expect(tall).toEqual({ scale: 1, side: 0, above: FIELD_H })
  const wide = viewFor(FIELD_W * 2, FIELD_H)
  expect(wide).toEqual({ scale: 1, side: FIELD_W / 2, above: 0 })
})
