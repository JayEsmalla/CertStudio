import { ArrowRight, Upload, Plus, UserRoundPlus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import CertificatePreview from './CertificatePreview'
import { importRecipientFile } from '../services/importRecipients'
import { analyzeRecipientIntegrity } from '../services/recipientValidation'
import { getMergeFieldLabel } from '../utils/mergeFields'
import type { CertificateTemplate } from '../types/certificate'
import type { RecipientDataset, RecipientRow } from '../types/recipients'

type RecipientsPanelProps = {
  template: CertificateTemplate
  dataset: RecipientDataset
  onChange: (dataset: RecipientDataset) => void
  onContinue: () => void
}

function safeFieldName(value: string, fallback: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return normalized || fallback
}

export default function RecipientsPanel({ template, dataset, onChange, onContinue }: RecipientsPanelProps) {
  const newRowRef = useRef<HTMLInputElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [error, setError] = useState('')
  const [previewIndex, setPreviewIndex] = useState(0)
  const [page, setPage] = useState(0)
  const pageSize = 100

  const enabledRows = useMemo(() => dataset.rows.filter((row) => row.enabled), [dataset.rows])
  const currentIndex = Math.min(previewIndex, Math.max(enabledRows.length - 1, 0))
  const previewRow = enabledRows[currentIndex]
  const integrity = useMemo(() => analyzeRecipientIntegrity(template, dataset), [dataset, template])
  const missingFields = integrity.missingDatasetFields
  const pageCount = Math.max(1, Math.ceil(dataset.rows.length / pageSize))
  const safePage = Math.min(page, pageCount - 1)
  const pageStart = safePage * pageSize
  const visibleRows = dataset.rows.slice(pageStart, pageStart + pageSize)

  const handleFile = async (file?: File) => {
    if (!file) return
    setIsImporting(true)
    setError('')
    try {
      const imported = await importRecipientFile(file)
      onChange(imported)
      setPreviewIndex(0)
      setPage(0)
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : 'Unable to import this file.')
    } finally {
      setIsImporting(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const updateRow = (rowId: string, field: string, value: string) => {
    onChange({
      ...dataset,
      rows: dataset.rows.map((row) =>
        row.id === rowId ? { ...row, values: { ...row.values, [field]: value } } : row,
      ),
    })
  }

  const toggleRow = (rowId: string, enabled: boolean) => {
    onChange({ ...dataset, rows: dataset.rows.map((row) => (row.id === rowId ? { ...row, enabled } : row)) })
  }

  const removeRow = (rowId: string) => {
    onChange({ ...dataset, rows: dataset.rows.filter((row) => row.id !== rowId) })
    setPreviewIndex(0)
    if (pageStart >= Math.max(0, dataset.rows.length - 1)) setPage((current) => Math.max(0, current - 1))
  }

  const addRow = () => {
    const fields = [...dataset.fields, ...missingFields]
    const row: RecipientRow = {
      id: `recipient-manual-${Date.now()}`,
      enabled: true,
      values: Object.fromEntries(fields.map((field) => [field, ''])),
    }
    const nextRows = [...dataset.rows, row]
    onChange({ ...dataset, fields, rows: nextRows })
    setPreviewIndex(enabledRows.length)
    requestAnimationFrame(() => newRowRef.current?.focus())
    setPage(Math.floor((nextRows.length - 1) / pageSize))
  }

  const renameField = (oldField: string, requestedName: string) => {
    const newField = safeFieldName(requestedName, oldField)
    if (newField === oldField) return
    if (dataset.fields.includes(newField)) {
      setError(`The field “${newField}” already exists.`)
      return
    }
    setError('')
    onChange({
      ...dataset,
      fields: dataset.fields.map((field) => (field === oldField ? newField : field)),
      rows: dataset.rows.map((row) => {
        const values = { ...row.values, [newField]: row.values[oldField] ?? '' }
        delete values[oldField]
        return { ...row, values }
      }),
    })
  }

  return (
    <section className="recipients-stage">
      <div className="stage-header">
        <h2>Recipients</h2>
        <div className="stage-actions">
          <span>{enabledRows.length} selected</span>
          {dataset.rows.length > 0 && (
            <button type="button" onClick={addRow}>
              <Plus size={17} />
              Add recipient
            </button>
          )}
          <button className="primary-action" type="button" disabled={!integrity.canGenerate} onClick={onContinue}>
            Export <ArrowRight size={17} />
          </button>
        </div>
      </div>
      <div className="recipient-layout">
        <div className="recipient-data-card">
          <div
            className="import-zone"
            aria-busy={isImporting}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              void handleFile(event.dataTransfer.files[0])
            }}
          >
            <Upload size={24} />
            <div>
              <strong>{isImporting ? 'Reading document…' : 'Drop a recipient list here'}</strong>
              <p>DOCX, CSV, or TXT</p>
            </div>
            <button type="button" onClick={() => inputRef.current?.click()} disabled={isImporting}>
              {dataset.rows.length ? 'Replace file' : 'Choose file'}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".docx,.csv,.txt"
              hidden
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
          </div>

          {dataset.sourceName && (
            <div className="source-strip">
              <span>Source</span>
              <strong>{dataset.sourceName}</strong>
            </div>
          )}
          {error && (
            <div className="import-error" role="alert">
              {error}
            </div>
          )}
          {dataset.warnings?.map((warning) => (
            <div className="import-warning" role="status" key={warning}>
              {warning}
            </div>
          ))}

          {dataset.rows.length > 0 && missingFields.length > 0 && (
            <div className="field-status warning" role="alert">
              <strong>Missing columns</strong>
              <div>
                {missingFields.map((field) => (
                  <span key={field}>{getMergeFieldLabel(field)}</span>
                ))}
              </div>
              <p>
                Rename a column, fill in shared values in the editor, or{' '}
                <button onClick={() => onChange({ ...dataset, fields: [...dataset.fields, ...missingFields] })}>
                  add missing columns
                </button>
                .
              </p>
            </div>
          )}

          {dataset.rows.length ? (
            <>
              {(integrity.invalidCount > 0 || integrity.duplicateGroupCount > 0) && (
                <div className={`integrity-summary ${integrity.invalidCount ? 'blocking' : ''}`}>
                  {integrity.invalidCount > 0 && (
                    <strong>
                      {integrity.invalidCount} enabled recipient{integrity.invalidCount === 1 ? '' : 's'} missing
                      required data.
                    </strong>
                  )}
                  {integrity.duplicateGroupCount > 0 && (
                    <span>
                      {integrity.duplicateGroupCount} possible duplicate-name group
                      {integrity.duplicateGroupCount === 1 ? '' : 's'} detected.
                    </span>
                  )}
                </div>
              )}
              <div className="review-toolbar">Edit column headers to match certificate fields.</div>
              {pageCount > 1 && (
                <div className="recipient-pagination">
                  <span>
                    Showing {pageStart + 1}–{Math.min(pageStart + pageSize, dataset.rows.length)} of{' '}
                    {dataset.rows.length}
                  </span>
                  <div>
                    <button
                      type="button"
                      disabled={safePage === 0}
                      onClick={() => setPage((current) => Math.max(0, current - 1))}
                    >
                      ← Previous
                    </button>
                    <span>
                      Page {safePage + 1} of {pageCount}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= pageCount - 1}
                      onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
                    >
                      Next →
                    </button>
                  </div>
                </div>
              )}
              <div className="recipient-table-wrap">
                <table className="recipient-table">
                  <caption className="sr-only">Recipient data review table</caption>
                  <thead>
                    <tr>
                      <th className="include-column">Use</th>
                      {dataset.fields.map((field) => (
                        <th key={field}>
                          <input
                            key={field}
                            defaultValue={field}
                            title="Edit merge field name"
                            aria-label={`Rename merge field ${getMergeFieldLabel(field)}`}
                            onBlur={(event) => renameField(field, event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') event.currentTarget.blur()
                            }}
                          />
                        </th>
                      ))}
                      <th className="row-action-column" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row, rowIndex) => {
                      const rowNumber = pageStart + rowIndex + 1
                      const recipientLabel = row.values.name?.trim() || `row ${rowNumber}`
                      return (
                        <tr
                          key={row.id}
                          className={`${row.enabled ? '' : 'disabled-row'} ${integrity.invalidRowIds.has(row.id) ? 'invalid-row' : ''} ${integrity.duplicateRowIds.has(row.id) ? 'duplicate-row' : ''}`.trim()}
                        >
                          <td className="include-column">
                            <input
                              type="checkbox"
                              checked={row.enabled}
                              onChange={(event) => toggleRow(row.id, event.target.checked)}
                              aria-label={`Use recipient ${recipientLabel}`}
                            />
                          </td>
                          {dataset.fields.map((field) => {
                            const missingRequired =
                              row.enabled && integrity.requiredFields.includes(field) && !row.values[field]?.trim()
                            return (
                              <td key={field} className={missingRequired ? 'missing-required-cell' : ''}>
                                <input
                                  ref={
                                    rowNumber === dataset.rows.length && field === dataset.fields[0]
                                      ? newRowRef
                                      : undefined
                                  }
                                  aria-label={`${getMergeFieldLabel(field)} for ${recipientLabel}`}
                                  aria-invalid={missingRequired || undefined}
                                  value={row.values[field] ?? ''}
                                  onChange={(event) => updateRow(row.id, field, event.target.value)}
                                />
                              </td>
                            )
                          })}
                          <td className="row-action-column">
                            <button
                              type="button"
                              onClick={() => removeRow(row.id)}
                              aria-label={`Remove recipient ${recipientLabel}`}
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="empty-recipient-state">
              <UserRoundPlus size={29} />
              <strong>Enter names manually</strong>
              <button onClick={addRow}>
                <Plus size={16} />
                Add recipient
              </button>
            </div>
          )}
        </div>

        <aside className="recipient-preview-card">
          <div className="preview-card-heading">
            <div>
              <strong>Preview</strong>
              <span>{previewRow ? `${currentIndex + 1} of ${enabledRows.length}` : 'Sample'}</span>
            </div>
            <div className="preview-nav">
              <button
                type="button"
                aria-label="Previous recipient preview"
                disabled={!previewRow || currentIndex === 0}
                onClick={() => setPreviewIndex(Math.max(0, currentIndex - 1))}
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Next recipient preview"
                disabled={!previewRow || currentIndex >= enabledRows.length - 1}
                onClick={() => setPreviewIndex((index) => Math.min(enabledRows.length - 1, index + 1))}
              >
                →
              </button>
            </div>
          </div>
          <CertificatePreview
            template={template}
            data={previewRow?.values}
            compact={!previewRow}
            className="recipient-certificate-preview"
          />
          {previewRow && (
            <div className="preview-record">
              {dataset.fields.map((field) => (
                <div key={field}>
                  <span>{getMergeFieldLabel(field)}</span>
                  <strong>{previewRow.values[field] || '—'}</strong>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}
