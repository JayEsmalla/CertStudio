import { it, expect } from 'vitest'
import { collection } from '../data/collection'
import { createCsvField, fieldKey, placementFields } from './fieldPlacement'
import { createUploadedTemplate, positionName } from './uploadTemplate'
import { importRecipientFile } from './importRecipients'
import { analyzeRecipientIntegrity } from './recipientValidation'
import { getTemplateMergeValues, resolveMergeFields } from '../utils/mergeFields'
import { recipientLabel } from './exportCertificates'

it('places custom CSV columns and renders each row without changing the name or filename', async () => {
  const template = createUploadedTemplate('custom.png', { width: 800, height: 1100, src: 'background', total: 1 })
  const data = await importRecipientFile(
    new File(
      ['Name,Course,Date,Award,Student ID\nKai,Design,May,Gold,0007\nAna,Art,June,Silver,0012'],
      'class.csv',
    ),
  )
  for (const key of data.fields.slice(1)) {
    const item = createCsvField(template, key)
    expect(fieldKey(item)).toBe(key)
    template.elements.push(positionName(template, item, 400, template.elements.length * 140, item.width))
  }
  const fields = placementFields(template)
  expect(fields.map(fieldKey)).toEqual(['name', 'course', 'date', 'award', 'student_id'])
  expect(analyzeRecipientIntegrity(template, data).canGenerate).toBe(true)
  data.rows.forEach((row, index) => {
    const values = getTemplateMergeValues(template, row.values)
    expect(fields.map((field) => resolveMergeFields(field.text, values))).toEqual(Object.values(row.values))
    expect(recipientLabel(template, row, index)).toBe(row.values.name)
  })
  data.rows[0].values.award = ''
  expect(analyzeRecipientIntegrity(template, data).rowIssues[0].missingFields).toEqual(['award'])
})
it('uses a clear spot away from the Classic Prestige seal and recognizes its issue date', () => {
  const template = collection[0]
  expect(placementFields(template).map(fieldKey)).toContain('date')
  const item = createCsvField(template, 'course')
  const seal = template.elements.find((e) => e.id === 'art-seal')!
  expect(item.x).toBeGreaterThan(240)
  expect(item.x + item.width).toBeLessThan(template.width - 240)
  expect(
    item.x + item.width <= seal.x ||
      item.x >= seal.x + seal.width ||
      item.y + item.height <= seal.y ||
      item.y >= seal.y + seal.height,
  ).toBe(true)
})
