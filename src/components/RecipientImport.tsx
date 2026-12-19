import { useConfirmation } from './Confirmation'
import { ClipboardList, Download, FileSpreadsheet, Plus, Upload, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { RecipientDataset } from '../types/recipients'
import {
  combineRecipients,
  importPastedNames,
  importRecipientFile,
  type PasteFormat,
} from '../services/importRecipients'

type Props = {
  dataset: RecipientDataset
  onImport: (dataset: RecipientDataset, append: boolean) => void
}

export default function RecipientImport({ dataset, onImport }: Props) {
  const [text, setText] = useState('')
  const [format, setFormat] = useState<PasteFormat>('lines')
  const [expanded, setExpanded] = useState<'file' | 'paste' | null>(null)
  const [replace, setReplace] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const hasRows = dataset.rows.length > 0
  const append = hasRows && !replace
  const parsed = useMemo(() => {
    if (!text.trim()) return {}
    try {
      const result = importPastedNames(text, format)
      return result.rows.length ? { result } : { message: 'Include a name below the header.' }
    } catch (err) {
      return { message: err instanceof Error ? err.message : 'Check your pasted names.' }
    }
  }, [text, format])
  const count = parsed.result?.rows.length ?? 0
  function switchPanel(next: typeof expanded) {
    setExpanded(next)
    setReplace(false)
    setError('')
  }
  const confirmAction = useConfirmation()
  async function apply(incoming: RecipientDataset) {
    try {
      const result = combineRecipients(dataset, incoming, !append)
      if (
        !append &&
        hasRows &&
        !(await confirmAction(
          'Replace recipient list?',
          `Replace the current list (${dataset.rows.length}) with the imported list (${incoming.rows.length}).`,
          'Replace list',
        ))
      )
        return
      onImport(result, append)
      setText('')
      switchPanel(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add recipients.')
    }
  }
  async function upload(files: FileList | null) {
    if (!files?.length || busy) return
    if (files.length > 1) {
      setError('Choose one file at a time.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await apply(await importRecipientFile(files[0]))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this file.')
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }
  return (
    <div className="recipient-import" aria-busy={busy}>
      {hasRows && (
        <div className="import-controls">
          <button
            disabled={busy}
            aria-expanded={expanded === 'file'}
            onClick={() => switchPanel(expanded === 'file' ? null : 'file')}
          >
            <Upload size={17} />
            Upload CSV
          </button>
          <button
            disabled={busy}
            aria-expanded={expanded === 'paste'}
            onClick={() => switchPanel(expanded === 'paste' ? null : 'paste')}
          >
            <ClipboardList size={17} />
            Paste names
          </button>
          {expanded && (
            <button disabled={busy} aria-label="Close import" onClick={() => switchPanel(null)}>
              <X size={17} />
            </button>
          )}
        </div>
      )}
      {hasRows && expanded && (
        <div className="import-mode">
          <label>
            <input
              disabled={busy}
              type="radio"
              name="import-mode"
              checked={!replace}
              onChange={() => setReplace(false)}
            />
            Add to list
          </label>
          <label>
            <input
              disabled={busy}
              type="radio"
              name="import-mode"
              checked={replace}
              onChange={() => setReplace(true)}
            />
            Replace list
          </label>
        </div>
      )}
      {(!hasRows || expanded === 'file') && (
        <div
          className={'import-zone' + (dragging ? ' dragging' : '')}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
          }}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            void upload(e.dataTransfer.files)
          }}
        >
          <span className="file-symbol">
            <FileSpreadsheet size={26} />
          </span>
          <div>
            <strong>{busy ? 'Reading file…' : 'Drop a CSV file here'}</strong>
            <p>Also accepts DOCX and TXT</p>
          </div>
          <button onClick={() => fileInput.current?.click()} disabled={busy}>
            <Upload size={16} />
            {hasRows ? 'Choose file' : 'Upload CSV'}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,.txt,.docx"
            hidden
            onChange={(e) => void upload(e.target.files)}
          />
        </div>
      )}
      {(!hasRows || expanded === 'file') && (
        <a href="./recipients.csv" download className="sample-csv">
          <Download size={14} />
          Download sample CSV
        </a>
      )}
      {!hasRows && <div className="import-divider">or</div>}
      {(!hasRows || expanded === 'paste') && (
        <div className="paste-panel">
          <div className="paste-heading">
            <label htmlFor="pasted-names">
              <ClipboardList size={19} />
              Paste names
            </label>
            <select
              aria-label="Paste format"
              value={format}
              onChange={(e) => {
                setFormat(e.target.value as PasteFormat)
                setError('')
              }}
            >
              <option value="lines">One per line</option>
              <option value="commas">Comma separated</option>
              <option value="table">CSV or spreadsheet</option>
            </select>
          </div>
          <textarea
            id="pasted-names"
            spellCheck={false}
            rows={5}
            value={text}
            disabled={busy}
            placeholder={
              format === 'lines'
                ? 'Avery Chen\nSam Rivera\nJordan Lee'
                : format === 'commas'
                  ? 'Avery Chen, Sam Rivera, Jordan Lee'
                  : 'Name,Organization\nAvery Chen,Westbridge Academy'
            }
            onChange={(e) => {
              setText(e.target.value)
              setError('')
            }}
          />
          {parsed.message && (
            <div className="import-error" role="alert">
              {parsed.message}
            </div>
          )}
          <div className="paste-actions">
            <span aria-live="polite">
              {count} {count === 1 ? 'recipient' : 'recipients'}
            </span>
            {text && (
              <button
                disabled={busy}
                onClick={() => {
                  setText('')
                  setError('')
                }}
              >
                Clear
              </button>
            )}
            <button
              className="primary-action"
              disabled={busy || !parsed.result}
              onClick={() => parsed.result && apply(parsed.result)}
            >
              {replace && hasRows ? (
                'Replace list'
              ) : (
                <>
                  <Plus size={17} />
                  Add names
                </>
              )}
            </button>
          </div>
        </div>
      )}
      {error && (
        <div role="alert" className="import-error">
          {error}
        </div>
      )}
    </div>
  )
}
