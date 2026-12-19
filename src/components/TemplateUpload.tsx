import { ArrowRight, FileUp, LoaderCircle, Upload, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { IMAGE_ACCEPT, IMAGE_LIMITS } from '../config/limits'
import {
  createUploadedTemplate,
  pdfLimitMB,
  readTemplatePage,
  type TemplatePage,
} from '../services/uploadTemplate'
import type { CertificateTemplate } from '../types/certificate'

type Props = { onUse: (template: CertificateTemplate) => void; onClose: () => void; replace?: boolean }

export default function TemplateUpload({ onUse, onClose, replace }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [source, setSource] = useState<{ file: File; page: TemplatePage; number: number } | null>(null)
  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  async function load(file?: File, number = 1) {
    if (!file || busy) return
    setError('')
    setBusy(true)
    try {
      const page = await readTemplatePage(file, number)
      setSource({ file, page, number })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open this template.')
    } finally {
      setBusy(false)
    }
  }
  function usePage() {
    if (!source) return
    try {
      onUse(createUploadedTemplate(source.file.name, source.page))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not use this template.')
    }
  }
  return (
    <dialog
      className="preview-dialog upload-dialog"
      aria-labelledby="upload-title"
      ref={dialog}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) onClose()
      }}
    >
      <div aria-busy={busy}>
        <header>
          <h2 id="upload-title">{replace ? 'Replace background' : 'Upload template'}</h2>
          <button onClick={onClose} aria-label="Close upload">
            <X size={20} />
          </button>
        </header>
        <input
          hidden
          ref={input}
          aria-label="Certificate template file"
          type="file"
          accept={IMAGE_ACCEPT + ',application/pdf,.pdf'}
          onChange={(e) => {
            void load(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        {source ? (
          <>
            <div className="uploaded-page">
              <img src={source.page.src} alt="Uploaded certificate preview" />
            </div>
            <div className="upload-info">
              <strong>{source.file.name}</strong>
              {source.page.total > 1 && (
                <div className="preview-nav">
                  <button
                    aria-label="Previous PDF page"
                    disabled={busy || source.number === 1}
                    onClick={() => void load(source.file, source.number - 1)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span>
                    Page {source.number} of {source.page.total}
                  </span>
                  <button
                    aria-label="Next PDF page"
                    disabled={busy || source.number === source.page.total}
                    onClick={() => void load(source.file, source.number + 1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <p>
              {replace
                ? 'The page size and all other layers will stay in place.'
                : 'Use a certificate with space for the recipient’s name.'}
            </p>
            <button
              disabled={busy}
              className={'template-dropzone' + (dragging ? ' dragging' : '')}
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                void load(e.dataTransfer.files[0])
              }}
            >
              <FileUp size={34} />
              <strong>Drop a file or click to browse</strong>
              <span>
                PNG, JPEG, WebP up to {IMAGE_LIMITS.maxFileBytes / 1024 / 1024} MB · PDF up to {pdfLimitMB} MB
              </span>
            </button>
          </>
        )}
        {error && (
          <div className="import-error" role="alert">
            {error}
          </div>
        )}
        <footer>
          {busy ? (
            <span role="status">
              <LoaderCircle size={17} />
              Loading template…
            </span>
          ) : source ? (
            <button onClick={() => input.current?.click()}>
              <Upload size={16} />
              Change file
            </button>
          ) : (
            <small>Processed on this device</small>
          )}
          {source && (
            <button className="primary-action" disabled={busy} onClick={usePage}>
              {replace ? 'Use background' : 'Place names'} <ArrowRight size={17} />
            </button>
          )}
        </footer>
      </div>
    </dialog>
  )
}
