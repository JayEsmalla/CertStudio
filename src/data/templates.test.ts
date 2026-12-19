import { describe, expect, it } from 'vitest'
import { starterTemplates } from './templates'
import { collection } from './collection'
import { getTemplateMergeFields } from '../utils/mergeFields'
import { analyzeRecipientIntegrity } from '../services/recipientValidation'

describe('certificate library', () => {
  it('uses stable, distinct IDs for favorites and saved projects', () => {
    const ids = starterTemplates.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(starterTemplates.map((t) => t.category)).toEqual(
      expect.arrayContaining(['Cute', 'Modern', 'Professional', 'Academic', 'Elegant']),
    )
  })

  it.each(starterTemplates)('$name links quick fields to real elements and has sample data', (template) => {
    const ids = template.elements.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const field of [...(template.quickFields ?? []), ...(template.imageSlots ?? [])]) {
      if (field.elementId) expect(ids).toContain(field.elementId)
    }
    const fields = getTemplateMergeFields(template)
    expect(fields).toContain('name')
    for (const field of fields) expect(template.sampleData?.[field]).toBeTruthy()
  })

  it.each(collection)('$name can be issued from quick setup and a list of names', (template) => {
    const artwork = template.elements.find((e) => e.type === 'image')
    expect(artwork?.fallbackSrc).toMatch(/^data:image\/svg\+xml;base64,/)
    const defaults = Object.fromEntries(
      (template.quickFields ?? [])
        .filter((f) => f.source !== 'element')
        .map((f) => [f.key, template.sampleData![f.key]]),
    )
    const dataset = { fields: ['name'], rows: [{ id: '1', enabled: true, values: { name: 'Ada Lovelace' } }] }
    expect(analyzeRecipientIntegrity({ ...template, defaults }, dataset).canGenerate).toBe(true)
    expect(analyzeRecipientIntegrity(template, dataset).canGenerate).toBe(false)
  })
})
