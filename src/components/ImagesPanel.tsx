import CanvasViewport from './CanvasViewport'
import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import {
  ImagePlus,
  Images,
  Lock,
  LockOpen,
  RotateCcw,
  Trash2,
  Upload,
  AlignHorizontalJustifyCenter,
  Image as Picture,
} from 'lucide-react'
import { IMAGE_ACCEPT } from '../config/limits'
import { prepareImageUpload } from '../services/imageUpload'
import { storeImageAsset } from '../services/projectStorage'
import type { CertificateTemplate, CertificateImageElement } from '../types/certificate'
import type { RecipientValues } from '../types/recipients'
import { imageSource, isBackground, newImageLayer, patchImage, removeImage } from '../utils/imageLayers'
import CertificatePreview from './CertificatePreview'
import TemplateUpload from './TemplateUpload'

type Props = {
  template: CertificateTemplate
  onChange: Dispatch<SetStateAction<CertificateTemplate>>
  recipient?: RecipientValues
}

type UploadTarget = { kind: 'new' | 'logo' } | { kind: 'replace'; id: string }

export default function ImagesPanel({ template, onChange, recipient }: Props) {
  const images = template.elements.filter((e): e is CertificateImageElement => e.type === 'image')
  const logo = images.find((e) => e.slotKey === 'logo')
  const [selectedId, select] = useState<string | undefined>(
    logo?.id ?? images.find((e) => !isBackground(e))?.id ?? images[0]?.id,
  )
  const selected = images.find((e) => e.id === selectedId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [background, setBackground] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const target = useRef<UploadTarget>({ kind: 'new' })
  const hasSource = selected && imageSource(selected)
  const patch = (changes: Partial<CertificateImageElement>) => {
    if (selected) onChange((current) => patchImage(current, selected.id, changes))
  }
  function browse(next: UploadTarget) {
    setError('')
    target.current = next
    input.current?.click()
  }
  async function upload(file: File) {
    const action = target.current
    setBusy(true)
    try {
      const prepared = await prepareImageUpload(file)
      const source = await storeImageAsset(prepared.blob)
      // Ignore late file reads if the user has moved to another project.
      if (!input.current) return
      if (action.kind === 'replace') {
        onChange((current) => patchImage(current, action.id, { ...source, hidden: false }))
        select(action.id)
      } else {
        const layer = newImageLayer(
          template,
          file.name.replace(/\.[^.]+$/, '') || 'Image',
          source,
          prepared.width / prepared.height,
          action.kind === 'logo',
        )
        onChange((current) => ({ ...current, elements: [...current.elements, layer] }))
        select(layer.id)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open this image.')
    } finally {
      setBusy(false)
    }
  }
  function useBackground(page: CertificateTemplate) {
    const art = page.elements[0]
    if (art.type !== 'image' || !selected) return
    patch({
      src: art.src,
      assetId: undefined,
      hidden: false,
      objectFit:
        Math.abs(page.width / page.height - template.width / template.height) < 0.001 ? 'fill' : 'contain',
    })
    setBackground(false)
  }
  const sorted = [...images].sort(
    (a, b) => Number(isBackground(a)) - Number(isBackground(b)) || Number(b === logo) - Number(a === logo),
  )
  return (
    <section className="placement-layout images-panel" aria-label="Logos and images">
      <div className="quick-preview-column">
        <div className="quick-preview-heading placement-toolbar">
          <strong>
            <Images size={18} />
            Live preview
          </strong>
          <div className="image-buttons">
            {!logo && (
              <button disabled={busy} onClick={() => browse({ kind: 'logo' })}>
                Add logo
              </button>
            )}
            <button className="primary-action" disabled={busy} onClick={() => browse({ kind: 'new' })}>
              <ImagePlus size={16} />
              Add image
            </button>
          </div>
          <input
            type="file"
            accept={IMAGE_ACCEPT}
            hidden
            aria-label="Upload layer image"
            ref={input}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void upload(file)
              e.target.value = ''
            }}
          />
        </div>
        <div className="quick-canvas-wrap placement-workspace">
          <CanvasViewport template={template}>
            <CertificatePreview
              className="images-canvas"
              template={template}
              data={recipient}
              interactive="images"
              selectedElementId={selected?.id}
              onSelectElement={(id) => select(id ?? undefined)}
              onTransformElement={(id, changes) => onChange((current) => patchImage(current, id, changes))}
            />
          </CanvasViewport>
          <p className="image-hint">Drag an image to move it. Drag its corner to resize.</p>
        </div>
      </div>
      <aside className="quick-form-card">
        {error && (
          <div className="import-error" role="alert">
            {error}
          </div>
        )}
        {busy && (
          <div className="image-hint" role="status">
            Preparing image…
          </div>
        )}
        <section className="quick-section">
          <h3>Image layers</h3>
          <div className="image-list">
            {sorted.map((layer) => {
              const src = imageSource(layer)
              return (
                <button key={layer.id} aria-pressed={selected === layer} onClick={() => select(layer.id)}>
                  <span className="quick-image-thumb">
                    {src ? <img src={src} alt="" /> : <Picture size={17} />}
                  </span>
                  <span>{layer.name}</span>
                  {!src ? (
                    <small>{layer.hidden ? 'Hidden' : 'Empty'}</small>
                  ) : layer.locked ? (
                    <Lock size={14} aria-label="Locked" />
                  ) : null}
                </button>
              )
            })}
            {!images.length && <small>Add a logo or image to get started.</small>}
          </div>
        </section>
        {selected && (
          <section className="quick-section quick-field-grid" aria-label="Selected image">
            <div className="layer-heading">
              <strong>{selected.name}</strong>
              {hasSource && (
                <button
                  title={selected.locked ? 'Unlock position' : 'Lock position'}
                  aria-label={selected.locked ? 'Unlock position' : 'Lock position'}
                  onClick={() => patch({ locked: !selected.locked })}
                >
                  {selected.locked ? <Lock size={16} /> : <LockOpen size={16} />}
                </button>
              )}
            </div>
            <div className="image-buttons">
              <button
                className="layer-replace"
                disabled={busy}
                onClick={() =>
                  isBackground(selected) ? setBackground(true) : browse({ kind: 'replace', id: selected.id })
                }
              >
                <Upload size={15} />
                {hasSource ? 'Replace' : 'Upload'}{' '}
                {isBackground(selected) ? 'background' : selected.slotKey === 'logo' ? 'logo' : 'image'}
              </button>
              {selected.fallbackSrc && (selected.src || selected.hidden) && (
                <button
                  title="Restore original image"
                  aria-label="Restore original image"
                  onClick={() =>
                    patch({
                      src: undefined,
                      assetId: undefined,
                      hidden: false,
                      backingColor: undefined,
                      objectFit: isBackground(selected) ? 'fill' : 'contain',
                    })
                  }
                >
                  <RotateCcw size={16} />
                </button>
              )}
              {hasSource && !isBackground(selected) && (
                <button
                  title="Remove image"
                  aria-label="Remove image"
                  onClick={() => {
                    onChange((current) => removeImage(current, selected))
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
              {isBackground(selected) && (
                <button onClick={() => patch({ hidden: !selected.hidden })}>
                  {selected.hidden ? 'Show' : 'Hide'}
                </button>
              )}
            </div>
            {hasSource && (
              <>
                <div className="fit-options" role="group" aria-label="Image fit">
                  {(['contain', 'cover', 'fill'] as const).map((fit, i) => (
                    <button
                      key={fit}
                      aria-pressed={selected.objectFit === fit}
                      onClick={() => patch({ objectFit: fit })}
                    >
                      {['Fit', 'Crop', 'Stretch'][i]}
                    </button>
                  ))}
                </div>
                {!selected.locked && (
                  <>
                    <div className="layer-dimensions">
                      {(['width', 'height'] as const).map((axis, i) => (
                        <label className="quick-field" key={axis}>
                          {i === 0 ? 'Width' : 'Height'}
                          <input
                            type="number"
                            min={1}
                            max={template[axis]}
                            key={selected.id + axis + selected[axis]}
                            defaultValue={Math.round(selected[axis])}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                            }}
                            onBlur={(e) => {
                              const val = Math.round(
                                Math.min(template[axis], Math.max(1, e.target.valueAsNumber || selected[axis])),
                              )
                              e.currentTarget.value = String(val)
                              const position = i === 0 ? 'x' : 'y'
                              patch({
                                [axis]: val,
                                [position]: Math.max(
                                  0,
                                  Math.min(template[axis] - val, selected[position] + (selected[axis] - val) / 2),
                                ),
                              })
                            }}
                          />
                        </label>
                      ))}
                      <button
                        title="Center horizontally"
                        aria-label="Center horizontally"
                        onClick={() => patch({ x: (template.width - selected.width) / 2 })}
                      >
                        <AlignHorizontalJustifyCenter size={16} />
                      </button>
                    </div>
                  </>
                )}
                <label className="quick-field range-field">
                  Opacity<span>{Math.round((selected.opacity ?? 1) * 100)}%</span>
                  <input
                    type="range"
                    min={1}
                    max={100}
                    value={Math.round((selected.opacity ?? 1) * 100)}
                    onChange={(e) => patch({ opacity: e.target.valueAsNumber / 100 })}
                  />
                </label>
                {!isBackground(selected) && (
                  <div className="image-backing">
                    <label className="fit-toggle">
                      <input
                        type="checkbox"
                        checked={!!selected.backingColor}
                        onChange={(e) =>
                          patch({ backingColor: e.target.checked ? template.background : undefined })
                        }
                      />
                      Solid backing
                    </label>
                    {selected.backingColor && (
                      <input
                        type="color"
                        aria-label="Backing color"
                        value={selected.backingColor}
                        onChange={(e) => patch({ backingColor: e.target.value })}
                      />
                    )}
                  </div>
                )}
              </>
            )}
            {template.nameElementId && (
              <small>
                Uploaded artwork is flat. To cover a logo, place a new image over it and enable solid backing.
              </small>
            )}
          </section>
        )}
        <section className="quick-section">
          <label className="image-backing">
            Paper color
            <input
              type="color"
              value={template.background}
              onChange={(e) => onChange({ ...template, background: e.target.value })}
            />
          </label>
        </section>
      </aside>
      {background && <TemplateUpload replace onUse={useBackground} onClose={() => setBackground(false)} />}
    </section>
  )
}
