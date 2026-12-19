import CanvasViewport from './CanvasViewport'
import { imageSource, patchImage } from '../utils/imageLayers'
import { getTemplateMergeFields } from '../utils/mergeFields'
import { Building2, FileText, PenLine, ImagePlus } from 'lucide-react'
import { type Dispatch, type SetStateAction, useState, useRef } from 'react'
import CertificatePreview from './CertificatePreview'
import { IMAGE_ACCEPT } from '../config/limits'
import { prepareImageUpload } from '../services/imageUpload'
import { storeImageAsset } from '../services/projectStorage'
import type {
  CertificateQuickField,
  CertificateQuickFieldGroup,
  CertificateTemplate,
  CertificateTextElement,
} from '../types/certificate'

import type { RecipientValues } from '../types/recipients'

type QuickCustomizePanelProps = {
  recipient?: RecipientValues
  template: CertificateTemplate
  onChange: Dispatch<SetStateAction<CertificateTemplate>>
}
const groupMeta = {
  organization: { title: 'Organization', icon: Building2 },
  certificate: { title: 'Certificate details', icon: FileText },
  signatories: { title: 'Signatories', icon: PenLine },
}

function fieldValue(template: CertificateTemplate, field: CertificateQuickField) {
  if (field.source === 'element' && field.elementId) {
    const element = template.elements.find((item) => item.id === field.elementId)
    return element?.type === 'text' ? element.text : ''
  }
  return template.defaults?.[field.key] ?? ''
}

export default function QuickCustomizePanel({ template, onChange, recipient }: QuickCustomizePanelProps) {
  const panel = useRef<HTMLElement>(null)
  const [imageError, setImageError] = useState('')
  const fieldsInUse = getTemplateMergeFields(template)
  const quickFields =
    template.quickFields?.filter((field) =>
      field.elementId
        ? template.elements.some((element) => element.id === field.elementId)
        : fieldsInUse.includes(field.key),
    ) ?? []
  const imageSlots =
    template.imageSlots?.filter((slot) => template.elements.some((element) => element.id === slot.elementId)) ?? []
  const patchField = (field: CertificateQuickField, value: string) => {
    if (field.source === 'element' && field.elementId) {
      onChange({
        ...template,
        elements: template.elements.map((element) =>
          element.id === field.elementId && element.type === 'text'
            ? ({ ...element, text: value } as CertificateTextElement)
            : element,
        ),
      })
      return
    }

    onChange({ ...template, defaults: { ...(template.defaults ?? {}), [field.key]: value } })
  }

  const patchImageSlot = (elementId: string, src?: string, assetId?: string) => {
    if (panel.current)
      onChange((current) =>
        patchImage(current, elementId, {
          src,
          assetId,
          hidden: false,
          ...(src ? {} : { backingColor: undefined }),
        }),
      )
  }

  const handleImage = async (elementId: string, file?: File) => {
    if (!file) return
    setImageError('')
    try {
      const prepared = await prepareImageUpload(file)
      const stored = await storeImageAsset(prepared.blob)
      patchImageSlot(elementId, stored.src, stored.assetId)
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'Could not use this image.')
    }
  }

  return (
    <section ref={panel} className="quick-customize-stage">
      <div className="quick-customize-layout">
        <aside className="quick-form-card">
          {imageError && (
            <div className="inline-upload-error" role="alert">
              {imageError}
            </div>
          )}
          {(Object.keys(groupMeta) as CertificateQuickFieldGroup[]).map((group) => {
            const fields = quickFields.filter((field) => field.group === group)
            const slots = imageSlots.filter((slot) => slot.group === group)
            if (!fields.length && !slots.length) return null
            const meta = groupMeta[group]

            return (
              <section className="quick-section" key={group}>
                <div className="quick-section-heading">
                  <meta.icon size={18} />
                  <strong>{meta.title}</strong>
                </div>

                <div className="quick-field-grid">
                  {fields.map((field) => {
                    const value = fieldValue(template, field)
                    const incomplete = field.required && !value.trim()
                    return (
                      <label
                        className={`quick-field ${field.kind === 'textarea' ? 'wide' : ''} ${incomplete ? 'incomplete' : ''}`}
                        key={field.key}
                      >
                        <span>
                          {field.label}
                          {field.required && <em title="Required for export">*</em>}
                        </span>
                        {field.kind === 'textarea' ? (
                          <textarea
                            rows={3}
                            value={value}
                            placeholder={field.placeholder}
                            onChange={(event) => patchField(field, event.target.value)}
                          />
                        ) : (
                          <input
                            type={field.kind === 'date' ? 'date' : 'text'}
                            value={value}
                            placeholder={field.placeholder}
                            onChange={(event) => patchField(field, event.target.value)}
                          />
                        )}
                        {field.helper && <small>{field.helper}</small>}
                      </label>
                    )
                  })}
                </div>

                {slots.length > 0 && (
                  <div className="quick-image-slots">
                    {slots.map((slot) => {
                      const element = template.elements.find((item) => item.id === slot.elementId)
                      const image = element?.type === 'image' ? element : null
                      const src = image && imageSource(image)
                      return (
                        <div className="quick-image-slot" key={slot.key}>
                          <div className="quick-image-thumb">
                            {src ? <img src={src} alt={slot.label} /> : <ImagePlus size={18} />}
                          </div>
                          <div className="quick-image-info">
                            <strong>{slot.label}</strong>
                            <small>{slot.helper ?? 'PNG, JPEG, or WebP · up to 8 MB'}</small>
                          </div>
                          <label className="quick-upload-action">
                            {src ? 'Replace' : 'Upload'}
                            <input
                              className="sr-only"
                              aria-label={slot.label}
                              type="file"
                              accept={IMAGE_ACCEPT}
                              onChange={(event) => {
                                void handleImage(slot.elementId, event.target.files?.[0])
                                event.currentTarget.value = ''
                              }}
                            />
                          </label>
                          {image?.src && (
                            <button
                              className="quick-remove-image"
                              type="button"
                              onClick={() => patchImageSlot(slot.elementId)}
                            >
                              {image.fallbackSrc ? 'Reset' : 'Remove'}
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )
          })}
        </aside>

        <div className="quick-preview-column">
          <div className="quick-preview-heading">
            <strong>Live preview</strong>
            {!recipient && <span>Names are added in Recipients</span>}
          </div>
          <div className="quick-canvas-wrap">
            <CanvasViewport template={template}>
              <CertificatePreview template={template} data={recipient} className="quick-certificate-preview" />
            </CanvasViewport>
          </div>
        </div>
      </div>
    </section>
  )
}
