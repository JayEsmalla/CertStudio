import CanvasViewport from './CanvasViewport'
import { useAlignment } from './AlignmentGuides'
import { createCsvField, fieldKey, placementFields } from '../services/fieldPlacement'
import { getMergeFieldLabel } from '../utils/mergeFields'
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
  Trash2,
  Plus,
  Users,
} from 'lucide-react'
import { fonts } from '../data/fonts'
import { positionName } from '../services/uploadTemplate'
import type { CertificateTemplate, CertificateTextElement } from '../types/certificate'
import type { RecipientDataset } from '../types/recipients'
import CertificatePreview from './CertificatePreview'

type Props = {
  template: CertificateTemplate
  dataset: RecipientDataset
  onChange: (template: CertificateTemplate) => void
  onRecipients: () => void
}

export default function NamePlacementPanel({ template, dataset, onChange, onRecipients }: Props) {
  const alignment = useAlignment(template)
  const [activeId, select] = useState('')
  const fields = placementFields(template)
  const field = fields.find((e) => e.id === activeId) ?? fields.find((e) => fieldKey(e) === 'name') ?? fields[0]
  const available = dataset.fields.filter((key) => !fields.some((e) => fieldKey(e) === key))
  function add(key: string) {
    if (!available.includes(key)) return
    const next = createCsvField(template, key)
    onChange({ ...template, elements: [...template.elements, next] })
    select(next.id)
  }
  const picker = (
    <div className="field-picker">
      {available.length ? (
        <label>
          <Plus size={16} />
          <select aria-label="Add CSV field" value="" onChange={(e) => add(e.target.value)}>
            <option value="" disabled>
              Add CSV field
            </option>
            {available.map((key) => (
              <option key={key} value={key}>
                {getMergeFieldLabel(key)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <button onClick={onRecipients}>
          <Users size={16} />
          {dataset.rows.length ? 'Manage recipient columns' : 'Import CSV or paste names'}
        </button>
      )}
    </div>
  )
  const recipients = useMemo(() => dataset.rows.filter((row) => row.enabled), [dataset.rows])
  const [recipientId, setRecipientId] = useState('')
  const preview = recipients.find((row) => row.id === recipientId) ?? recipients[0]
  const [sizeDraft, setSizeDraft] = useState<string | null>(null)
  const drag = useRef<{ pointer: number; offsetX: number; offsetY: number; resize: boolean } | null>(null)
  if (!field)
    return (
      <section className="generate-empty">
        <strong>Add a field to position it</strong>
        {picker}
      </section>
    )
  const lineWidth = field.preferredWidth ?? field.width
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
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-field]')
    const hit = fields.find((item) => item.id === button?.dataset.field)
    const resize = (e.target as HTMLElement).hasAttribute('data-resize')
    if (hit) select(hit.id)
    ;(button ?? e.currentTarget.querySelector<HTMLButtonElement>('.name-handle'))?.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      pointer: e.pointerId,
      offsetX: hit ? x - hit.x - hit.width / 2 : 0,
      offsetY: hit ? y - hit.y - hit.height / 2 : 0,
      resize,
    }
    if (!hit) place(x, y)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (!active || active.pointer !== e.pointerId) return
    const { x, y } = point(e)
    if (active.resize) {
      const limit = Math.min(centerX, width - centerX) * 2
      const nextWidth = Math.round(Math.min(limit, Math.max(24, width * 0.08, Math.abs(x - centerX) * 2)))
      place(centerX, centerY, nextWidth)
    } else {
      const moved = positionName(template, field, x - active.offsetX, y - active.offsetY, lineWidth)
      update({ ...moved, ...alignment.align(moved, e.currentTarget.getBoundingClientRect().width, e.altKey) })
    }
  }
  const alignments = [
    ['left', AlignLeft],
    ['center', AlignCenter],
    ['right', AlignRight],
  ] as const

  return (
    <section className="placement-layout" aria-label="Field placement">
      <div className="quick-preview-column">
        <div className="quick-preview-heading placement-toolbar">
          <strong>
            <Move size={18} />
            Position fields
          </strong>
          {preview && (
            <select
              aria-label="Preview recipient"
              value={preview.id}
              onChange={(e) => setRecipientId(e.target.value)}
            >
              {recipients.map((row, index) => (
                <option key={row.id} value={row.id}>
                  {row.values.name || 'Recipient ' + (index + 1)}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="quick-canvas-wrap placement-workspace">
          <CanvasViewport template={template}>
            {' '}
            <div
              className="placement-canvas"

              onPointerDown={start}
              onPointerMove={move}
              onLostPointerCapture={() => {
                alignment.clear()
                drag.current = null
              }}
            >
              <CertificatePreview template={template} data={preview?.values} />
              {fields.map((item) => (
                <button
                  key={item.id}
                  data-field={item.id}
                  aria-pressed={item === field}
                  onFocus={() => select(item.id)}
                  onClick={() => select(item.id)}
                  className={item === field ? 'name-handle' : 'other-field'}
                  aria-label={'Move ' + item.name}
                  aria-describedby="placement-help"
                  style={{
                    left: (item.x / width) * 100 + '%',
                    top: (item.y / height) * 100 + '%',
                    width: (item.width / width) * 100 + '%',
                    height: (item.height / height) * 100 + '%',
                    transform: 'rotate(' + (item.rotation ?? 0) + 'deg)',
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
                  {item === field && (
                    <>
                      <span data-resize="" aria-hidden="true" />
                      <span data-resize="" aria-hidden="true" />
                    </>
                  )}
                </button>
              ))}
              {alignment.lines}
            </div>
          </CanvasViewport>
          <p id="placement-help">
            Drag or tap to place. Hold Alt to bypass snapping, or use the arrow keys to fine-tune.
          </p>
        </div>
      </div>
      <aside className="quick-form-card">
        <div className="quick-section field-list">
          <div className="quick-section-heading">
            <strong>Certificate fields</strong>
          </div>
          <div className="field-chips">
            {fields.map((item) => (
              <button key={item.id} aria-pressed={field === item} onClick={() => select(item.id)}>
                {item.name}
              </button>
            ))}
          </div>
          {picker}
        </div>
        <div className="quick-section">
          <div className="quick-section-heading">
            <Type size={18} />
            <strong>{field.name}</strong>
            {field.id.startsWith('csv-field-') && (
              <button
                className="remove-field"
                aria-label={'Remove ' + field.name}
                onClick={() => {
                  onChange({ ...template, elements: template.elements.filter((e) => e.id !== field.id) })
                  select('')
                }}
              >
                <Trash2 size={16} />
                Remove
              </button>
            )}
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
              Fit long values automatically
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
