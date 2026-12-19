import type { CertificateTemplate, CertificateTextElement } from '../types/certificate'
import { visibleElements, imageSource, isBackground } from '../utils/imageLayers'
import { getMergeFieldLabel } from '../utils/mergeFields'

export function fieldKey(element: CertificateTextElement) {
  return /^\s*{{\s*([a-zA-Z0-9_.-]+)\s*}}\s*$/.exec(element.text)?.[1]
}

export function placementFields(template: CertificateTemplate) {
  return visibleElements(template).filter(
    (el): el is CertificateTextElement =>
      el.type === 'text' &&
      !el.locked &&
      (!!fieldKey(el) || el.id === template.nameElementId || el.id.startsWith('csv-field-')),
  )
}

export function createCsvField(template: CertificateTemplate, key: string): CertificateTextElement {
  const { width, height } = template
  const elements = visibleElements(template)
  const reference = elements.find((e): e is CertificateTextElement => e.type === 'text' && fieldKey(e) === 'name')
  const obstacles = elements.filter(
    (e) => e.type === 'text' || (e.type === 'image' && !isBackground(e) && imageSource(e)),
  )
  // Look for a clear row near the name, keeping the frame and seals unobstructed.
  const start = height * 0.62
  const base = Math.max(6, Math.round(Math.min(width * 0.035, height * 0.04)))
  function findRoom() {
    for (const scale of [1, 0.78, 0.64]) {
      const fontSize = Math.max(6, Math.round(base * scale))
      const boxHeight = Math.round(fontSize * 1.65)
      for (const [cx, span] of [
        [0.5, 0.58],
        [0.3, 0.31],
        [0.7, 0.31],
        [0.31, 0.21],
        [0.69, 0.21],
      ]) {
        const boxWidth = Math.round(width * span)
        const x = width * cx - boxWidth / 2
        const nearby = obstacles.filter((e) => e.x < x + boxWidth + 4 && e.x + e.width > x - 4)
        const candidates = [start, ...nearby.flatMap((e) => [e.y + e.height + 4, e.y - boxHeight - 4])]
        const y = candidates
          .filter((y) => y >= height * 0.09 && y + boxHeight <= height * 0.91)
          .sort((a, b) => Math.abs(a - start) - Math.abs(b - start))
          .find((y) => nearby.every((e) => y >= e.y + e.height + 3 || y + boxHeight <= e.y - 3))
        if (y !== undefined) return { x, y, boxWidth, boxHeight, fontSize }
      }
    }
    return {
      x: width * 0.21,
      y: start,
      boxWidth: Math.round(width * 0.58),
      boxHeight: Math.round(base * 1.65),
      fontSize: base,
    }
  }
  const { x, y, boxWidth, boxHeight, fontSize } = findRoom()
  return {
    id: 'csv-field-' + crypto.randomUUID(),
    type: 'text',
    name: getMergeFieldLabel(key),
    text: '{{' + key + '}}',
    x,
    y: Math.round(y),
    width: boxWidth,
    height: boxHeight,
    fontFamily: 'DM Sans, sans-serif',
    fontSize,
    fontWeight: 500,
    color: reference?.color ?? '#182742',
    textAlign: 'center',
    autoFit: true,
    minFontSize: Math.min(fontSize, 10),
    lineHeight: 1.15,
  }
}
