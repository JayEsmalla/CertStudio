import { describe, expect, it } from 'vitest'
import { IMPORT_LIMITS } from '../config/limits'
import { combineRecipients, importPastedNames, importRecipientFile, __importTestUtils } from './importRecipients'

describe('recipient import limits', () => {
  it('parses quoted CSV cells safely', () => {
    expect(__importTestUtils.parseDelimited('Name,Event\n"Doe, Jane","Workshop, Day 1"', ',')).toEqual([
      ['Name', 'Event'],
      ['Doe, Jane', 'Workshop, Day 1'],
    ])
  })

  it('rejects unterminated quoted cells', () => {
    expect(() => __importTestUtils.parseDelimited('Name\n"Jane', ',')).toThrow(/unterminated/i)
  })

  it('rejects cells that exceed the configured text budget', () => {
    expect(() => __importTestUtils.parseDelimited('a'.repeat(IMPORT_LIMITS.maxCellChars + 1), ',')).toThrow(
      /cell exceeds/i,
    )
  })

  it('rejects recipient tables beyond the supported row budget', () => {
    const rows = Array.from({ length: IMPORT_LIMITS.maxRows + 2 }, () => ['Jane Doe'])
    expect(() => __importTestUtils.assertTableLimits(rows)).toThrow(/recipient rows/i)
  })

  it('imports exactly the supported 5,000-row ceiling', () => {
    const csv = [
      'Name',
      ...Array.from({ length: IMPORT_LIMITS.maxRows }, (_, index) => `Recipient ${index + 1}`),
    ].join('\n')
    const rows = __importTestUtils.parseDelimited(csv, ',')
    const dataset = __importTestUtils.datasetFromTable(rows, 'stress.csv')
    expect(dataset.rows).toHaveLength(IMPORT_LIMITS.maxRows)
    expect(dataset.rows[0]?.values.name).toBe('Recipient 1')
    expect(dataset.rows.at(-1)?.values.name).toBe(`Recipient ${IMPORT_LIMITS.maxRows}`)
  })
})

describe('recipient lists', () => {
  it('preserves commas, accents and duplicates while removing bullets and blank lines', () => {
    const result = importPastedNames('Full Name\r\n1. García, Ana \r\n\n•  Sam  Lee\rGarcía, Ana')
    expect(result.rows.map((r) => r.values.name)).toEqual(['García, Ana', 'Sam Lee', 'García, Ana'])
    expect(new Set(result.rows.map((r) => r.id)).size).toBe(3)
  })
  it('handles comma lists with quoted names', () => {
    expect(importPastedNames('Ava, "Smith, Anne"; Kai\nBo', 'commas').rows.map((r) => r.values.name)).toEqual([
      'Ava',
      'Smith, Anne',
      'Kai',
      'Bo',
    ])
  })
  it('maps pasted spreadsheet cells and CSV column aliases', () => {
    const tsv = importPastedNames('Full Name\tCompany\nZoë Hill\tAcme')
    const csv = importPastedNames('Full_Name,Company\nZoë Hill,Acme', 'table')
    expect(tsv.rows[0].values).toEqual({ name: 'Zoë Hill', organization: 'Acme' })
    expect(tsv.rows[0].values).toEqual(csv.rows[0].values)
  })
  it('reads CSV files with separate first and last names, preserving source fields', async () => {
    const file = new File(['\uFEFFFirst Name;Last Name;School\r\nPat;Rivera;West Academy'], 'class.CSV')
    const result = await importRecipientFile(file)
    expect(result.rows[0].values).toEqual({
      first_name: 'Pat',
      last_name: 'Rivera',
      name: 'Pat Rivera',
      organization: 'West Academy',
    })
  })
  it('appends by field, preserving disabled rows, and supports explicit replacement', () => {
    const initial = importPastedNames('Name,Event\nAna,Gala', 'table')
    initial.rows[0].enabled = false
    const incoming = importPastedNames('School,Name\nNorth,Ana', 'table')
    const merged = combineRecipients(initial, incoming)
    expect(merged.fields).toEqual(['name', 'event', 'organization'])
    expect(merged.rows[0]).toEqual(initial.rows[0])
    expect(merged.rows[1].values).toEqual({ name: 'Ana', organization: 'North' })
    expect(combineRecipients(initial, incoming, true)).toEqual(incoming)
    expect(initial.rows).toHaveLength(1)
  })
  it('rejects empty replacements and oversized lists', () => {
    const initial = importPastedNames('Ada')
    expect(() => combineRecipients(initial, importPastedNames(' \n\t'), true)).toThrow(/no recipients/i)
    const limit = 'Ben\n'.repeat(IMPORT_LIMITS.maxRows)
    expect(() => combineRecipients(initial, importPastedNames(limit))).toThrow(/combined list/i)
    expect(() => importPastedNames(limit + 'Cora')).toThrow(/paste up to/i)
    expect(() => importPastedNames('Ada\0Lee')).toThrow(/plain text/i)
    expect(() => importPastedNames('A'.repeat(IMPORT_LIMITS.maxCellChars + 1))).toThrow(/cell exceeds/i)
  })
})
