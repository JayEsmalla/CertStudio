import { Files, FileArchive, FileText, Download } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import CertificatePreview from './CertificatePreview'
import { EXPORT_LIMITS } from '../config/limits'
import {
  batchLabel,
  recipientLabel,
  exportCombinedPdf,
  exportIndividualZip,
  exportSinglePdf,
  type RenderRecipient,
} from '../services/exportCertificates'
import { analyzeRecipientIntegrity } from '../services/recipientValidation'
import type { CertificateTemplate } from '../types/certificate'
import type { RecipientDataset, RecipientRow } from '../types/recipients'

type GeneratePanelProps = {
  template: CertificateTemplate
  dataset: RecipientDataset
  onBack: () => void
}

type ExportMode = 'single' | 'combined' | 'zip' | null

type ProgressState = {
  completed: number
  total: number
  label: string
}

function nextPaint() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
}

export default function GeneratePanel({ template, dataset, onBack }: GeneratePanelProps) {
  const enabledRows = useMemo(() => dataset.rows.filter((row) => row.enabled), [dataset.rows])
  const options = useMemo(
    () =>
      enabledRows.map((row, index) => (
        <option key={row.id} value={row.id}>
          {recipientLabel(template, row, index)}
        </option>
      )),
    [enabledRows, template],
  )
  const integrity = useMemo(() => analyzeRecipientIntegrity(template, dataset), [dataset, template])
  const [selectedId, setSelectedId] = useState(enabledRows[0]?.id ?? '')
  const [activeExport, setActiveExport] = useState<ExportMode>(null)
  const [progress, setProgress] = useState<ProgressState>({ completed: 0, total: 0, label: '' })
  const [error, setError] = useState('')
  const [renderRow, setRenderRow] = useState<RecipientRow | null>(null)
  const renderNode = useRef<HTMLDivElement>(null)
  const abortController = useRef<AbortController | null>(null)

  const selectedRow = enabledRows.find((row) => row.id === selectedId) ?? enabledRows[0]

  const renderRecipient: RenderRecipient = async (row) => {
    setRenderRow(row)
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await nextPaint()
      const node = renderNode.current
      if (node?.dataset.exportRowId === row.id) return node
    }
    throw new Error('The certificate renderer did not become ready. Try the export again.')
  }

  const runExport = async (mode: Exclude<ExportMode, null>) => {
    if (!integrity.canGenerate || !enabledRows.length) return
    const controller = new AbortController()
    abortController.current = controller
    setError('')
    setActiveExport(mode)
    setProgress({
      completed: 0,
      total: mode === 'single' ? 1 : enabledRows.length,
      label: 'Preparing certificate output',
    })

    const onProgress = (completed: number, total: number, label: string) =>
      setProgress({ completed, total, label })

    try {
      if (mode === 'combined') {
        await exportCombinedPdf(template, enabledRows, renderRecipient, onProgress, controller.signal)
      } else if (mode === 'zip') {
        await exportIndividualZip(template, enabledRows, renderRecipient, onProgress, controller.signal)
      } else {
        if (!selectedRow) throw new Error('Select a recipient before exporting a single certificate.')
        const index = enabledRows.findIndex((row) => row.id === selectedRow.id)
        await exportSinglePdf(template, selectedRow, index, renderRecipient, onProgress, controller.signal)
      }
    } catch (exportError) {
      const cancelled = exportError instanceof DOMException && exportError.name === 'AbortError'
      setError(
        cancelled
          ? 'Export cancelled.'
          : exportError instanceof Error
            ? exportError.message
            : 'Certificate export failed.',
      )
    } finally {
      abortController.current = null
      setRenderRow(null)
      setActiveExport(null)
    }
  }

  const cancelExport = () => abortController.current?.abort()
  const percent = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0

  return (
    <section className="generate-stage">
      <div className="stage-header">
        <h2>Export certificates</h2>
        {integrity.canGenerate && <span>{enabledRows.length} ready</span>}
      </div>
      {!integrity.canGenerate ? (
        <div className="generate-empty">
          <strong>{!enabledRows.length ? 'Choose recipients first' : 'Recipient data needs attention.'}</strong>
          <p>
            {!enabledRows.length
              ? 'Enter names or import a list to personalize your design.'
              : `${integrity.invalidCount} enabled recipient${integrity.invalidCount === 1 ? '' : 's'} still have missing required certificate data. Resolve them before exporting.`}
          </p>
          <button type="button" onClick={onBack}>
            ← Review recipients
          </button>
        </div>
      ) : (
        <div className="generate-layout">
          <div className="generate-preview-card">
            <div className="preview-card-heading">
              <div>
                <strong>Final preview</strong>
              </div>
              <select
                aria-label="Preview recipient"
                value={selectedRow?.id ?? ''}
                onChange={(event) => setSelectedId(event.target.value)}
                disabled={Boolean(activeExport)}
              >
                {options}
              </select>
            </div>
            <CertificatePreview
              template={template}
              data={selectedRow?.values}
              className="generate-certificate-preview"
            />
            <div className="generate-preview-meta">
              <span>{template.name}</span>
              <span>{template.orientation}</span>
              <span>
                {template.width} × {template.height}
              </span>
            </div>
          </div>

          <aside className="export-options-card">
            <h3>Download options</h3>

            <button
              className="export-option"
              type="button"
              disabled={Boolean(activeExport)}
              onClick={() => void runExport('combined')}
            >
              <span className="export-option-icon">
                <Files size={21} />
              </span>
              <span>
                <strong>Combined PDF</strong>
                <small>
                  {enabledRows.length > EXPORT_LIMITS.combinedPdfPartSize
                    ? 'Up to 250 certificates per file.'
                    : batchLabel(template, enabledRows) + '.pdf'}
                </small>
              </span>
              <Download size={18} />
            </button>

            <button
              className="export-option"
              type="button"
              disabled={Boolean(activeExport)}
              onClick={() => void runExport('zip')}
            >
              <span className="export-option-icon">
                <FileArchive size={21} />
              </span>
              <span>
                <strong>ZIP of individual PDFs</strong>
                <small>
                  {enabledRows.length > EXPORT_LIMITS.zipPartSize
                    ? 'Up to 100 named PDFs per ZIP.'
                    : batchLabel(template, enabledRows) + '.zip'}
                </small>
              </span>
              <Download size={18} />
            </button>

            <button
              className="export-option"
              type="button"
              disabled={Boolean(activeExport) || !selectedRow}
              onClick={() => void runExport('single')}
            >
              <span className="export-option-icon">
                <FileText size={21} />
              </span>
              <span>
                <strong>Selected recipient PDF</strong>
                <small>
                  {selectedRow && recipientLabel(template, selectedRow, enabledRows.indexOf(selectedRow)) + '.pdf'}
                </small>
              </span>
              <Download size={18} />
            </button>

            {activeExport && (
              <div className="export-progress" aria-live="polite">
                <div>
                  <strong>{progress.label}</strong>
                  <span>{percent}%</span>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label="Certificate export progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <div style={{ width: `${percent}%` }} />
                </div>
                <div className="export-progress-footer">
                  <small>
                    {progress.total
                      ? `${Math.min(progress.completed, progress.total)} of ${progress.total}`
                      : 'Preparing'}
                  </small>
                  <button className="cancel-export" type="button" onClick={cancelExport}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {error && (
              <div className="import-error export-error" role="alert">
                {error}
              </div>
            )}

            <button className="back-to-recipients" type="button" disabled={Boolean(activeExport)} onClick={onBack}>
              ← Review recipients
            </button>
          </aside>
        </div>
      )}

      {integrity.canGenerate && renderRow && (
        <div className="export-render-host" aria-hidden="true">
          <div
            ref={renderNode}
            className="export-render-item"
            data-export-row-id={renderRow.id}
            style={{ width: template.width, height: template.height }}
          >
            <CertificatePreview template={template} data={renderRow.values} />
          </div>
        </div>
      )}
    </section>
  )
}
