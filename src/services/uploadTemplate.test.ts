import { describe, expect, it } from 'vitest'
import { createUploadedTemplate, positionName, readTemplatePage, uploadedNameField } from './uploadTemplate'
import { getTemplateMergeFields, getTemplateMergeValues, resolveMergeFields } from '../utils/mergeFields'
import { importPastedNames, importRecipientFile } from './importRecipients'
import { analyzeRecipientIntegrity } from './recipientValidation'

const source = { src: 'data:image/png;base64,AA==', total: 1, width: 3000, height: 2000 }

describe('personalized uploads', () => {
  it('keeps artwork full bleed and separate from the name', () => {
    const template = createUploadedTemplate('My award.v2.png', source)
    expect(template.name).toBe('My award.v2')
    expect(template.orientation).toBe('landscape')
    expect(template.width / template.height).toBe(1.5)
    expect(template.elements[0]).toMatchObject({
      type: 'image',
      src: source.src,
      width: template.width,
      height: template.height,
      x: 0,
      y: 0,
      locked: true,
    })
    expect(getTemplateMergeFields(template)).toEqual(['name'])
    expect(uploadedNameField(template)).toMatchObject({ text: '{{name}}', autoFit: true, textAlign: 'center' })
  })
  it('preserves portrait print dimensions separately from the canvas', () => {
    const printSize = { width: 816, height: 1056 }
    const template = createUploadedTemplate('Letter.pdf', { ...source, ...printSize, printSize })
    expect(template.orientation).toBe('portrait')
    expect(template.printSize).toEqual(printSize)
    expect(template.width / template.height).toBeCloseTo(816 / 1056, 3)
  })
  it('uses the same name placement for CSV and pasted recipients', async () => {
    const template = createUploadedTemplate('Test.jpg', source)
    const field = uploadedNameField(template)!
    const moved = positionName(template, field, 455, 612, 700)
    template.elements[1] = moved
    const csv = await importRecipientFile(new File(['Name\nPat Miller'], 'roster.csv'))
    const list = importPastedNames('Alex Morgan\nLee Green')
    for (const dataset of [list, csv]) {
      expect(analyzeRecipientIntegrity(template, dataset).canGenerate).toBe(true)
      for (const row of dataset.rows) {
        expect(resolveMergeFields(moved.text, getTemplateMergeValues(template, row.values))).toBe(row.values.name)
        expect(moved.x + moved.width / 2).toBe(455)
        expect(moved.y + moved.height / 2).toBe(612)
      }
    }
  })
  it('keeps the field on the page and restores the chosen width away from edges', () => {
    const template = createUploadedTemplate('Test.jpg', source)
    const field = uploadedNameField(template)!
    for (const [x, y] of [
      [-30, -20],
      [1200, 980],
      [1125, 480],
      [74, 794],
    ]) {
      const moved = positionName(template, field, x, y, 600)
      expect(moved.x).toBeGreaterThanOrEqual(0)
      expect(moved.y).toBeGreaterThanOrEqual(0)
      expect(moved.x + moved.width).toBeLessThanOrEqual(template.width)
      expect(moved.y + moved.height).toBeLessThanOrEqual(template.height)
      expect(moved.width).toBeLessThan(600)
      expect(positionName(template, moved, 600, 400, moved.preferredWidth!).width).toBe(600)
    }
  })
  it('rejects missing and malformed images', async () => {
    await expect(readTemplatePage(new File([], 'empty.png'))).rejects.toThrow(/empty/)
    await expect(readTemplatePage(new File(['invalid'], 'test.png'))).rejects.toThrow(/PNG/)
    expect(() => createUploadedTemplate('bad.png', { ...source, width: 0 })).toThrow(/aspect ratio/)
  })
})
