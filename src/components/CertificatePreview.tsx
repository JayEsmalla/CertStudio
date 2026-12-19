import { useAlignment } from './AlignmentGuides'
import { imageSource, visibleElements } from '../utils/imageLayers'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import type { CertificateElement, CertificateTemplate, CertificateTextElement } from '../types/certificate'
import type { RecipientValues } from '../types/recipients'
import { getTemplateMergeValues, splitMergeText } from '../utils/mergeFields'

type ElementPatch = Partial<Pick<CertificateElement, 'x' | 'y' | 'width' | 'height'>>

type DragState = {
  mode: 'move' | 'resize'
  element: CertificateElement
  startClientX: number
  startClientY: number
}

function baseStyle(element: CertificateElement, template: CertificateTemplate): CSSProperties {
  return {
    position: 'absolute',
    left: `${(element.x / template.width) * 100}%`,
    top: `${(element.y / template.height) * 100}%`,
    width: `${(element.width / template.width) * 100}%`,
    height: `${(element.height / template.height) * 100}%`,
    opacity: element.opacity ?? 1,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
    transformOrigin: 'center',
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function estimatedTextUnits(value: string) {
  return [...value].reduce((total, character) => {
    if (/\s/.test(character)) return total + 0.28
    if (/[MW@#%&]/.test(character)) return total + 0.82
    if (/[A-Z0-9]/.test(character)) return total + 0.62
    if (/[ilI1|.,'`]/.test(character)) return total + 0.28
    return total + 0.52
  }, 0)
}

function fittedFontSize(element: CertificateTextElement, mergeValues?: RecipientValues) {
  if (!element.autoFit) return element.fontSize

  const renderedText = splitMergeText(element.text, mergeValues)
    .map((part) => part.value)
    .join('')
  const longestLine = renderedText
    .split('\n')
    .reduce((longest, line) => (line.length > longest.length ? line : longest), '')
  const estimatedWidth = estimatedTextUnits(longestLine) * element.fontSize
  const availableWidth = element.width * 0.94
  if (!estimatedWidth || estimatedWidth <= availableWidth) return element.fontSize

  const minimum =
    element.minFontSize ?? Math.min(element.fontSize, Math.max(8, Math.round(element.fontSize * 0.42)))
  return Math.max(minimum, Math.floor(element.fontSize * (availableWidth / estimatedWidth)))
}

type CertificateTextRenderProps = {
  element: CertificateTextElement
  template: CertificateTemplate
  mergeValues?: RecipientValues
}

function CertificateTextRender({ element, template, mergeValues }: CertificateTextRenderProps) {
  const parts = useMemo(() => splitMergeText(element.text, mergeValues), [element.text, mergeValues])
  const renderedText = useMemo(() => parts.map((part) => part.value).join(''), [parts])
  const initialFontSize = fittedFontSize(element, mergeValues)
  const [fitScale, setFitScale] = useState(() => initialFontSize / element.fontSize)
  const contentRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (!element.autoFit) {
      setFitScale(1)
      return
    }

    const content = contentRef.current
    const container = content?.parentElement
    if (!content || !container) return

    const minimumFontSize =
      element.minFontSize ?? Math.min(element.fontSize, Math.max(8, Math.round(element.fontSize * 0.42)))
    const minimumScale = minimumFontSize / element.fontSize

    const fit = () => {
      const availableWidth = container.clientWidth * 0.94
      if (!availableWidth) return
      const currentScale = Math.max(fitScale, 0.01)
      const range = document.createRange()
      range.selectNodeContents(content)
      const renderedWidth = range.getBoundingClientRect().width
      range.detach()
      const intrinsicWidth = renderedWidth / currentScale
      if (!intrinsicWidth) return
      const nextScale = clamp(availableWidth / intrinsicWidth, minimumScale, 1)
      setFitScale((current) => (Math.abs(current - nextScale) < 0.005 ? current : nextScale))
    }

    fit()
    let disposed = false
    void document.fonts.ready.then(() => {
      if (!disposed) fit()
    })
    const observer = new ResizeObserver(fit)
    observer.observe(container)
    return () => {
      disposed = true
      observer.disconnect()
    }
  }, [
    element.autoFit,
    element.fontSize,
    element.minFontSize,
    element.fontFamily,
    element.fontWeight,
    element.letterSpacing,
    element.width,
    fitScale,
    renderedText,
  ])

  const fontSize = `${((element.fontSize * fitScale) / template.width) * 100}cqw`

  return (
    <div
      className="text-render"
      style={{
        color: element.color,
        fontFamily: element.fontFamily,
        fontSize,
        fontWeight: element.fontWeight,
        fontStyle: element.fontStyle,
        letterSpacing: `${(((element.letterSpacing ?? 0) * fitScale) / template.width) * 100}cqw`,
        lineHeight: element.lineHeight,
        textAlign: element.textAlign,
        textTransform: element.uppercase ? 'uppercase' : undefined,
      }}
    >
      <span
        ref={contentRef}
        className="text-content"
        style={{ whiteSpace: element.autoFit ? 'nowrap' : undefined }}
      >
        {parts.map((part, index) =>
          part.type === 'field' && !part.resolved ? (
            <span className="merge-placeholder" key={`${part.field}-${index}`}>
              {part.value}
            </span>
          ) : (
            <span key={`${part.type}-${index}`}>{part.value}</span>
          ),
        )}
      </span>
    </div>
  )
}

type CertificatePreviewProps = {
  template: CertificateTemplate
  compact?: boolean
  className?: string
  interactive?: boolean | 'images'
  selectedElementId?: string | null
  onSelectElement?: (id: string | null) => void
  onTransformElement?: (id: string, patch: ElementPatch) => void
  data?: RecipientValues
  ariaDescribedBy?: string
}

export default function CertificatePreview({
  template,
  compact = false,
  className = '',
  interactive = false,
  selectedElementId,
  onSelectElement,
  onTransformElement,
  data,
  ariaDescribedBy,
}: CertificatePreviewProps) {
  const alignment = useAlignment(template)
  const canvasRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const units = (value?: number) => (value === undefined ? undefined : `${(value / template.width) * 100}cqw`)
  const mergeValues = getTemplateMergeValues(template, data, compact)

  const startDrag = (
    mode: DragState['mode'],
    element: CertificateElement,
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (!interactive || !event.isPrimary || event.button !== 0) return
    event.stopPropagation()
    onSelectElement?.(element.id)
    if (element.locked || !onTransformElement) return

    dragRef.current = {
      mode,
      element: { ...element },
      startClientX: event.clientX,
      startClientY: event.clientY,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const continueDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const canvas = canvasRef.current
    if (!drag || !canvas || !onTransformElement) return

    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return

    const dx = ((event.clientX - drag.startClientX) / rect.width) * template.width
    const dy = ((event.clientY - drag.startClientY) / rect.height) * template.height

    if (drag.mode === 'move') {
      onTransformElement(
        drag.element.id,
        alignment.align(
          {
            ...drag.element,
            x: Math.round(clamp(drag.element.x + dx, 0, template.width - drag.element.width)),
            y: Math.round(clamp(drag.element.y + dy, 0, template.height - drag.element.height)),
          },
          rect.width,
          event.altKey,
        ),
      )
      return
    }

    onTransformElement(drag.element.id, {
      width: Math.round(clamp(drag.element.width + dx, 20, template.width - drag.element.x)),
      height: Math.round(clamp(drag.element.height + dy, 12, template.height - drag.element.y)),
    })
  }

  const stopDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    alignment.clear()
    if (dragRef.current) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId)
      } catch {
        // Pointer capture may already be released by the browser.
      }
    }
    dragRef.current = null
  }

  const handleElementKeyDown = (element: CertificateElement, event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelectElement?.(element.id)
      return
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return

    event.preventDefault()
    onSelectElement?.(element.id)
    if (element.locked || !onTransformElement) return

    const step = event.shiftKey ? 10 : 1
    const horizontal = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
    const vertical = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0

    if (event.altKey) {
      onTransformElement(element.id, {
        width: Math.round(clamp(element.width + horizontal, 20, template.width - element.x)),
        height: Math.round(clamp(element.height + vertical, 12, template.height - element.y)),
      })
      return
    }

    onTransformElement(element.id, {
      x: Math.round(clamp(element.x + horizontal, 0, template.width - element.width)),
      y: Math.round(clamp(element.y + vertical, 0, template.height - element.height)),
    })
  }

  return (
    <div
      ref={canvasRef}
      className={`template-canvas ${template.orientation} ${compact ? 'compact' : ''} ${interactive ? 'interactive' : ''} ${className}`.trim()}
      style={
        {
          background: template.background,
          aspectRatio: `${template.width} / ${template.height}`,
          containerType: 'inline-size',
          '--page-ratio': template.width / template.height,
        } as CSSProperties
      }
      aria-label={`${template.name} certificate preview`}
      aria-describedby={ariaDescribedBy}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onSelectElement?.(null)
      }}
      onPointerMove={continueDrag}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onLostPointerCapture={stopDrag}
    >
      {visibleElements(template).map((element) => {
        const editable =
          interactive === 'images' ? element.type === 'image' && !!imageSource(element) : interactive
        const image =
          element.type === 'image'
            ? imageSource(element, compact && !template.id.startsWith('custom-'))
            : undefined
        if (element.type === 'image' && !image && (element.replacesTextId || interactive !== true)) return null
        const selected = selectedElementId === element.id
        const elementStyle = baseStyle(element, template)

        return (
          <div
            key={element.id}
            className={`canvas-element ${selected ? 'selected' : ''} ${element.locked ? 'locked' : ''}`.trim()}
            style={{ ...elementStyle, pointerEvents: interactive && !editable ? 'none' : undefined }}
            data-element-id={element.id}
            role={editable ? 'button' : undefined}
            tabIndex={editable ? 0 : undefined}
            aria-pressed={editable ? selected : undefined}
            aria-label={
              editable ? `${element.name}, ${element.type} element${element.locked ? ', locked' : ''}` : undefined
            }
            onFocus={() => {
              if (editable) onSelectElement?.(element.id)
            }}
            onKeyDown={(event) => handleElementKeyDown(element, event)}
            onPointerDown={(event) => startDrag('move', element, event)}
          >
            {element.type === 'shape' && (
              <div
                className="shape-render"
                style={{
                  background: element.fill,
                  border: element.stroke
                    ? `${units(element.strokeWidth ?? 1)} solid ${element.stroke}`
                    : undefined,
                  borderRadius: units(element.borderRadius),
                }}
              />
            )}

            {element.type === 'line' && (
              <div
                className="line-render"
                style={{ background: element.color, height: units(element.thickness) }}
              />
            )}

            {element.type === 'image' &&
              (image ? (
                <div
                  className="image-frame"
                  style={{ backgroundColor: element.backingColor, borderRadius: units(element.borderRadius) }}
                >
                  <img
                    className="image-render"
                    src={image}
                    alt={compact && !element.src ? `${element.name} sample` : element.name}
                    draggable={false}
                    style={{ objectFit: element.objectFit }}
                  />
                </div>
              ) : (
                <div className="image-slot-placeholder" style={{ borderRadius: units(element.borderRadius) }}>
                  <span>{element.placeholderLabel ?? element.name}</span>
                </div>
              ))}

            {element.type === 'text' && (
              <CertificateTextRender element={element} template={template} mergeValues={mergeValues} />
            )}

            {editable && selected && !element.locked && (
              <div
                className="resize-handle"
                aria-hidden="true"
                onPointerDown={(event) => startDrag('resize', element, event)}
              />
            )}
            {editable && selected && element.locked && <span className="locked-chip">Locked</span>}
          </div>
        )
      })}
      {alignment.lines}
    </div>
  )
}
