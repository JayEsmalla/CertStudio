import { useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Move,
  AlignHorizontalJustifyCenter,
  Type,
  Users,
} from 'lucide-react'
import { fonts } from '../data/fonts'
import { positionName } from '../services/uploadTemplate'
import type { CertificateTemplate, CertificateTextElement } from '../types/certificate'
import type { RecipientDataset } from '../types/recipients'
import CertificatePreview from './CertificatePreview'

type Props = {
  template: CertificateTemplate
  field: CertificateTextElement
  dataset: RecipientDataset
  onChange: (template: CertificateTemplate) => void
  onRecipients: () => void
}

export default function NamePlacementPanel({ template, field, dataset, onChange, onRecipients }: Props) {
  const recipients = useMemo(
    () => dataset.rows.filter((row) => row.enabled && row.values.name?.trim()),
    [dataset.rows],
  )
  const [recipientId, setRecipientId] = useState('')
  const preview = recipients.find((row) => row.id === recipientId) ?? recipients[0]
  const lineWidth = field.preferredWidth ?? field.width
  const [sizeDraft, setSizeDraft] = useState<string | null>(null)
  const drag = useRef<{ pointer: number; offsetX: number; offsetY: number; resize: boolean } | null>(null)
  const handle = useRef<HTMLButtonElement>(null)
  const { width, height } = template
  const centerX = field.x + field.width / 2
  const centerY = field.y + field.height / 2

  function update(patch: Partial<CertificateTextElement>) {
    onChange({
      ...template,
      elements: template.elements.map((e) => (e.id === field.id ? { ...field, ...patch } : e)),
    })
  }
  function place(x: number, y: number, preferred = lineWidth) {
    update(positionName(template, field, x, y, preferred))
  }
  function changeSize(value: number) {
    if (!value) return
    const fontSize = Math.max(6, Math.min(180, Math.floor(height / 1.65), value))
    const resized = {
      ...field,
      fontSize,
      minFontSize: Math.min(fontSize, 12),
      height: Math.round(fontSize * 1.65),
    }
    update(positionName(template, resized, centerX, centerY, lineWidth))
  }
  function point(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * width) / rect.width,
      y: ((e.clientY - rect.top) * height) / rect.height,
    }
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return
    const { x, y } = point(e)
    const hit = e.target === handle.current
    const resize = e.target instanceof HTMLElement && e.target.hasAttribute('data-resize')
    handle.current?.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { pointer: e.pointerId, offsetX: hit ? x - centerX : 0, offsetY: hit ? y - centerY : 0, resize }
    if (!hit && !resize) place(x, y)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (!active || active.pointer !== e.pointerId) return
    const { x, y } = point(e)
    if (active.resize) {
      const limit = Math.min(centerX, width - centerX) * 2
      const nextWidth = Math.round(Math.min(limit, Math.max(24, width * 0.08, Math.abs(x - centerX) * 2)))
      place(centerX, centerY, nextWidth)
    } else place(x - active.offsetX, y - active.offsetY)
  }
  const alignments = [
    ['left', AlignLeft],
    ['center', AlignCenter],
    ['right', AlignRight],
  ] as const

  return (
    <section className="placement-layout" aria-label="Name placement">
      <div className="quick-preview-column">
        <div className="quick-preview-heading placement-toolbar">
          <strong>
            <Move size={18} />
            Position names
          </strong>
          {preview ? (
            <select
              aria-label="Preview recipient"
              value={preview.id}
              onChange={(e) => setRecipientId(e.target.value)}
            >
              {recipients.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.values.name}
                </option>
              ))}
            </select>
          ) : (
            <button onClick={onRecipients}>
              <Users size={16} />
              Import names
            </button>
          )}
        </div>
        <div className="quick-canvas-wrap placement-workspace">
          <div
            className="placement-canvas"
            style={{ maxWidth: `${Math.min(115, (67 * width) / height)}vh` }}
            onPointerDown={start}
            onPointerMove={move}
            onLostPointerCapture={() => {
              drag.current = null
            }}
          >
            <CertificatePreview template={template} data={preview?.values} />
            <button
              ref={handle}
              className="name-handle"
              aria-label="Move recipient name"
              aria-describedby="placement-help"
              style={{
                left: (field.x / width) * 100 + '%',
                top: (field.y / height) * 100 + '%',
                width: (field.width / width) * 100 + '%',
                height: (field.height / height) * 100 + '%',
                transform: 'rotate(' + (field.rotation ?? 0) + 'deg)',
              }}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 10 : 1
                if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
                e.preventDefault()
                place(
                  centerX + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0),
                  centerY + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0),
                )
              }}
            >
              <span data-resize="" aria-hidden="true" />
              <span data-resize="" aria-hidden="true" />
            </button>
          </div>
          <p id="placement-help">Drag the name or tap the page to place it. Use arrow keys to fine-tune.</p>
        </div>
      </div>
      <aside className="quick-form-card">
        <div className="quick-section">
          <div className="quick-section-heading">
            <Type size={18} />
            <strong>Recipient name</strong>
          </div>
          <div className="quick-field-grid">
            <div className="name-type-row">
              <label className="quick-field">
                Font
                <select
                  aria-label="Font"
                  value={field.fontFamily}
                  onChange={(e) =>
                    update({
                      fontFamily: e.target.value,
                      fontWeight: (field.fontWeight ?? 400) >= 700 ? 700 : 400,
                    })
                  }
                >
                  {fonts.map((font) => (
                    <option key={font} value={font}>
                      {font.split(',')[0].replaceAll('"', '')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="quick-field">
                Size
                <input
                  aria-label="Size"
                  type="number"
                  min={6}
                  max={Math.min(180, Math.floor(height / 1.65))}
                  value={sizeDraft ?? field.fontSize}
                  onChange={(e) => {
                    setSizeDraft(e.target.value)
                    changeSize(e.target.valueAsNumber)
                  }}
                  onBlur={() => setSizeDraft(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                />
              </label>
            </div>
            <div className="name-style">
              <input
                aria-label="Name color"
                type="color"
                value={field.color}
                onChange={(e) => update({ color: e.target.value })}
              />
              <button
                aria-label="Bold"
                aria-pressed={(field.fontWeight ?? 400) >= 700}
                onClick={() => update({ fontWeight: (field.fontWeight ?? 400) >= 700 ? 400 : 700 })}
              >
                <Bold size={17} />
              </button>
              <button
                aria-label="Italic"
                aria-pressed={field.fontStyle === 'italic'}
                onClick={() => update({ fontStyle: field.fontStyle === 'italic' ? 'normal' : 'italic' })}
              >
                <Italic size={17} />
              </button>
              {alignments.map(([align, Icon]) => (
                <button
                  key={align}
                  aria-label={'Align ' + align}
                  aria-pressed={field.textAlign === align}
                  onClick={() => update({ textAlign: align })}
                >
                  <Icon size={17} />
                </button>
              ))}
            </div>
            <label className="quick-field range-field">
              Maximum line width <span>{Math.round((lineWidth / width) * 100)}%</span>
              <input
                type="range"
                min={Math.min(width, Math.max(24, Math.round(width * 0.08)))}
                max={width}
                value={lineWidth}
                onChange={(e) => {
                  const w = e.target.valueAsNumber
                  place(centerX, centerY, w)
                }}
              />
            </label>
            <label className="toggle-row fit-toggle">
              <input
                type="checkbox"
                checked={field.autoFit ?? false}
                onChange={(e) => update({ autoFit: e.target.checked })}
              />
              Fit long names automatically
            </label>
          </div>
        </div>
        <div className="quick-section">
          <div className="quick-section-heading">
            <Move size={18} />
            <strong>Position</strong>
          </div>
          <div className="quick-field-grid">
            <label className="quick-field range-field">
              Horizontal <span>{Math.round((centerX / width) * 100)}%</span>
              <input
                type="range"
                min={0}
                max={width}
                value={centerX}
                step={0.5}
                onChange={(e) => place(e.target.valueAsNumber, centerY)}
              />
            </label>
            <label className="quick-field range-field">
              Vertical <span>{Math.round((centerY / height) * 100)}%</span>
              <input
                type="range"
                min={0}
                max={height}
                value={centerY}
                step={0.5}
                onChange={(e) => place(centerX, e.target.valueAsNumber)}
              />
            </label>
            <button onClick={() => place(width / 2, centerY)}>
              <AlignHorizontalJustifyCenter size={17} />
              Center horizontally
            </button>
            <small>This position applies to every recipient.</small>
          </div>
        </div>
      </aside>
    </section>
  )
}
