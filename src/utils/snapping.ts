import type { CertificateElement, CertificateTemplate } from '../types/certificate'
import { imageSource, visibleElements, isBackground } from './imageLayers'

export type Guides = { x?: number; y?: number }

function extent(element: CertificateElement, axis: 'x' | 'y') {
  const radians = ((element.rotation ?? 0) * Math.PI) / 180
  const cos = Math.abs(Math.cos(radians))
  const sin = Math.abs(Math.sin(radians))
  return axis === 'x' ? element.width * cos + element.height * sin : element.height * cos + element.width * sin
}

function snapAxis(
  axis: 'x' | 'y',
  point: number,
  limit: number,
  moving: CertificateElement,
  others: CertificateElement[],
  threshold: number,
) {
  const dimension = axis === 'x' ? 'width' : 'height'
  const half = moving[dimension] / 2
  const radius = extent(moving, axis) / 2
  const center = point + half
  let distance = threshold
  let position = point
  let guide: number | undefined
  function tryMatch(anchor: number, target: number) {
    const delta = target - anchor
    const next = point + delta
    if (Math.abs(delta) > distance || next < 0 || next + moving[dimension] > limit || target < 0 || target > limit)
      return
    if (guide !== undefined && Math.abs(delta) >= distance) return
    distance = Math.abs(delta)
    position = next
    guide = target
  }
  // Prefer the page center even when nearby layers have slightly different centers.
  tryMatch(center, limit / 2)
  if (guide === undefined) {
    tryMatch(center - radius, 0)
    tryMatch(center + radius, limit)
    for (const other of others) {
      const mid = other[axis] + other[dimension] / 2
      const size = extent(other, axis) / 2
      tryMatch(center, mid)
      for (const edge of [mid - size, mid + size]) {
        tryMatch(center - radius, edge)
        tryMatch(center + radius, edge)
      }
    }
  }
  return { position, guide }
}

export function snapPosition(template: CertificateTemplate, moving: CertificateElement, screenWidth: number) {
  const others = visibleElements(template).filter(
    (e) =>
      e.id !== moving.id && (e.opacity ?? 1) > 0 && (e.type !== 'image' || (!isBackground(e) && !!imageSource(e))),
  )
  // Keep the attraction distance consistent as the preview scales.
  const threshold = Math.min((5 * template.width) / screenWidth, Math.min(template.width, template.height) * 0.018)
  const x = snapAxis('x', moving.x, template.width, moving, others, threshold)
  const y = snapAxis('y', moving.y, template.height, moving, others, threshold)
  return { x: x.position, y: y.position, guides: { x: x.guide, y: y.guide } }
}
