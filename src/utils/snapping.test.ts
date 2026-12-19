import { describe, expect, it } from 'vitest'
import { snapPosition } from './snapping'
import { collection } from '../data/collection'
import type { CertificateImageElement } from '../types/certificate'

const image: CertificateImageElement = {
  id: 'logo',
  type: 'image',
  name: 'Logo',
  src: 'logo',
  objectFit: 'contain',
  x: 100,
  y: 150,
  width: 100,
  height: 60,
}
const peer = { ...image, id: 'peer', x: 300, y: 200, width: 140, height: 100 }
const page = { ...collection[0], elements: [image, peer] }

describe('drag alignment', () => {
  it('snaps both centers and preserves fractional coordinates', () => {
    expect(snapPosition(page, { ...image, width: 101, x: 552, y: 391 }, 1200)).toEqual({
      x: 549.5,
      y: 394,
      guides: { x: 600, y: 424 },
    })
  })
  it('aligns adjacent edges and matching edges independently', () => {
    expect(snapPosition(page, { ...image, x: 203, y: 198 }, 1200)).toEqual({
      x: 200,
      y: 200,
      guides: { x: 300, y: 200 },
    })
  })
  it('uses layer centers even with different sizes', () => {
    expect(snapPosition(page, { ...image, x: 318, y: 223 }, 1200)).toMatchObject({
      x: 320,
      y: 220,
      guides: { x: 370, y: 250 },
    })
  })
  it('does not snap to itself, empty slots or hidden images', () => {
    const template = {
      ...page,
      elements: [image, { ...image, id: 'a', hidden: true }, { ...image, id: 'b', src: undefined }],
    }
    expect(snapPosition(template, { ...image, x: 102, y: 149 }, 1200)).toMatchObject({ x: 102, y: 149 })
  })
  it('scales the activation distance with the displayed page', () => {
    const moved = { ...image, x: 8, y: 780 }
    expect(snapPosition(page, moved, 1200)).toMatchObject({ x: 8, y: 780 })
    expect(snapPosition(page, moved, 600)).toMatchObject({ x: 0, y: 788, guides: { x: 0, y: 848 } })
  })
})
