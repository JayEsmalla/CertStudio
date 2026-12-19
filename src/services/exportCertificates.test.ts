import { describe, expect, it } from 'vitest'
import { collection } from '../data/collection'
import { batchLabel, recipientLabel } from './exportCertificates'
import { __exportTestUtils } from './exportCertificates'
import type { RecipientRow } from '../types/recipients'

function row(name: string): RecipientRow {
  return { id: name, enabled: true, values: { name } }
}

describe('export planning helpers', () => {
  it('uses the printed name, including customized fields and capitalization', () => {
    const template = structuredClone(collection[0])
    const name = template.elements.find((e) => e.id === 'name')
    if (name?.type !== 'text') throw new Error('Missing name layer')
    name.text = '{{first}} {{last}}'
    name.uppercase = true
    template.defaults = { last: 'Santos' }
    expect(
      recipientLabel(template, { ...row('Ignored'), values: { first: 'María', last: '', name: 'Ignored' } }, 0),
    ).toBe('MARÍA SANTOS')
  })

  it('uses recipient names for single and multi-person downloads', () => {
    expect(batchLabel(collection[0], [row('李明')])).toBe('李明')
    expect(batchLabel(collection[0], [row('María Santos'), row('Kai')])).toBe('María Santos and 1 more')
  })

  it('keeps duplicate and reserved names safe for extraction', () => {
    const used = new Set<string>()
    const file = (name: string) => __exportTestUtils.uniquePdfName(__exportTestUtils.sanitizeFilename(name), used)
    expect(file('Kai')).toBe('Kai.pdf')
    expect(file('kai')).toBe('kai (2).pdf')
    expect(file('Kai (2)')).toBe('Kai (2) (2).pdf')
    expect(file('CON')).toBe('_CON.pdf')
    expect(new TextEncoder().encode(file('李'.repeat(300))).length).toBeLessThan(256)
  })

  it('sanitizes filenames for cross-platform downloads', () => {
    expect(__exportTestUtils.sanitizeFilename('  A/B:C*?  ')).toBe('A-B-C-')
  })

  it('chunks large recipient batches deterministically', () => {
    const rows = Array.from({ length: 251 }, (_, index) => row(`Recipient ${index + 1}`))
    const chunks = __exportTestUtils.chunk(rows, 250)
    expect(chunks.map((part) => part.length)).toEqual([250, 1])
  })

  it('plans the 5,000-recipient ceiling into bounded export parts', () => {
    const rows = Array.from({ length: 5_000 }, (_, index) => row(`Recipient ${index + 1}`))
    const chunks = __exportTestUtils.chunk(rows, 250)
    expect(chunks).toHaveLength(20)
    expect(chunks.every((part) => part.length === 250)).toBe(true)
    expect(__exportTestUtils.partSuffix(19, chunks.length)).toBe('-part-20-of-20')
  })

  it('adds stable multi-part suffixes only when needed', () => {
    expect(__exportTestUtils.partSuffix(0, 1)).toBe('')
    expect(__exportTestUtils.partSuffix(0, 3)).toBe('-part-01-of-03')
    expect(__exportTestUtils.partSuffix(2, 3)).toBe('-part-03-of-03')
  })
})
