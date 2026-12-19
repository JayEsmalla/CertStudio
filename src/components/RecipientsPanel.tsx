import { ArrowRight, Move, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import CertificatePreview from './CertificatePreview'
import RecipientImport from './RecipientImport'
import { uploadedNameField } from '../services/uploadTemplate'
import { IMPORT_LIMITS } from '../config/limits'
import { analyzeRecipientIntegrity } from '../services/recipientValidation'
import { getMergeFieldLabel } from '../utils/mergeFields'
import type { CertificateTemplate } from '../types/certificate'
import type { RecipientDataset, RecipientRow } from '../types/recipients'

type RecipientsPanelProps = {
  template: CertificateTemplate
  dataset: RecipientDataset
  onChange: (dataset: RecipientDataset) => void
  onEditor: () => void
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

export default function RecipientsPanel({
  template,
  dataset,
  onChange,
  onEditor,
  onContinue,
}: RecipientsPanelProps) {
  const newRowRef = useRef<HTMLInputElement>(null)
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

  const handleImport = (next: RecipientDataset, append: boolean) => {
    setError('')
    setPreviewIndex(append ? enabledRows.length : 0)
    setPage(append ? Math.floor(dataset.rows.length / pageSize) : 0)
    onChange(next)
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
    onChange(
      dataset.rows.length === 1
        ? { fields: ['name'], rows: [] }
        : { ...dataset, rows: dataset.rows.filter((row) => row.id !== rowId) },
    )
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
          <button type="button" disabled={dataset.rows.length >= IMPORT_LIMITS.maxRows} onClick={addRow}>
            <Plus size={17} />
            Add recipient
          </button>
          <button className="primary-action" type="button" disabled={!integrity.canGenerate} onClick={onContinue}>
            Export <ArrowRight size={17} />
          </button>
        </div>
      </div>
      <div className="recipient-layout">
        <div className="recipient-data-card">
          <RecipientImport dataset={dataset} onImport={handleImport} />
          {dataset.rows.length > 0 && dataset.sourceName && (
            <div className="source-strip">
              <strong>{dataset.sourceName}</strong>
              <span>
                {dataset.rows.length} {dataset.rows.length === 1 ? 'row' : 'rows'}
              </span>
            </div>
          )}
          {error && (
            <div className="import-error" role="alert">
              {error}
            </div>
          )}
          {dataset.rows.length > 0 &&
            dataset.warnings?.map((warning) => (
              <div className="import-warning" role="status" key={warning}>
                {warning}
              </div>
            ))}

          {dataset.rows.length > 0 && missingFields.length > 0 && (
            <div className="field-status warning" role="alert">
              <strong>Details needed for export</strong>
              <div>
                {missingFields.map((field) => (
                  <span key={field}>{getMergeFieldLabel(field)}</span>
                ))}
              </div>
              <p>
                <button onClick={onEditor}>Set shared values in the editor</button> or{' '}
                <button onClick={() => onChange({ ...dataset, fields: [...dataset.fields, ...missingFields] })}>
                  add missing columns
                </button>
                .
              </p>
            </div>
          )}

          {dataset.rows.length > 0 && (
            <>
              {((!missingFields.length && integrity.invalidCount > 0) || integrity.duplicateGroupCount > 0) && (
                <div className={`integrity-summary ${integrity.invalidCount ? 'blocking' : ''}`}>
                  {!missingFields.length && integrity.invalidCount > 0 && (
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
              {dataset.fields.length > 1 && (
                <div className="review-toolbar">Edit a column header to map it to a certificate field.</div>
              )}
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
                                  title={row.values[field] || template.defaults?.[field]}
                                  placeholder={template.defaults?.[field]}
                                  value={row.values[field] ?? ''}
                                  onFocus={() => {
                                    if (row.enabled) setPreviewIndex(enabledRows.indexOf(row))
                                  }}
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
          {uploadedNameField(template) && (
            <button className="reposition" onClick={onEditor}>
              <Move size={16} />
              Position names
            </button>
          )}
          {previewRow && (
            <div className="preview-record">
              {dataset.fields.map((field) => (
                <div key={field}>
                  <span>{getMergeFieldLabel(field)}</span>
                  <strong>{previewRow.values[field]?.trim() || template.defaults?.[field] || '—'}</strong>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}
