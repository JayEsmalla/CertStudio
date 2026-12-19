import { getTemplateMergeValues, resolveMergeFields } from '../utils/mergeFields'
import { visibleElements } from '../utils/imageLayers'
import type JSZipInstance from 'jszip'
import { EXPORT_LIMITS } from '../config/limits'
import type { CertificateTemplate } from '../types/certificate'
import type { RecipientRow } from '../types/recipients'

type ProgressCallback = (completed: number, total: number, label: string) => void
type RenderRecipient = (row: RecipientRow, index: number) => Promise<HTMLElement>
type PdfConstructor = (typeof import('jspdf'))['jsPDF']
type PdfInstance = InstanceType<PdfConstructor>

type Html2Canvas = (typeof import('html2canvas'))['default']
type ZipConstructor = new () => JSZipInstance

let html2CanvasPromise: Promise<Html2Canvas> | null = null
let pdfConstructorPromise: Promise<PdfConstructor> | null = null
let zipConstructorPromise: Promise<ZipConstructor> | null = null

function loadHtml2Canvas() {
  html2CanvasPromise ??= import('html2canvas').then((module) => module.default)
  return html2CanvasPromise
}

function loadPdfConstructor() {
  pdfConstructorPromise ??= import('jspdf').then((module) => module.jsPDF)
  return pdfConstructorPromise
}

function loadZipConstructor() {
  zipConstructorPromise ??= import('jszip').then((module) => {
    const compatible = module as unknown as { default?: ZipConstructor }
    return compatible.default ?? (module as unknown as ZipConstructor)
  })
  return zipConstructorPromise
}

function abortError() {
  return new DOMException('Export cancelled.', 'AbortError')
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw abortError()
}

function sanitizeFilename(value: string) {
  const cleaned = value
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
  const safe = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(cleaned) ? '_' + cleaned : cleaned
  let bytes = 0
  const encoder = new TextEncoder()
  let result = ''
  for (const character of safe) {
    bytes += encoder.encode(character).length
    if (bytes > 190) break
    result += character
  }
  return result.replace(/[. ]+$/g, '') || 'certificate'
}

export function recipientLabel(template: CertificateTemplate, row: RecipientRow, index: number) {
  const values = getTemplateMergeValues(template, row.values) ?? {}
  const texts = visibleElements(template).filter((e) => e.type === 'text')
  const field =
    texts.find((e) => e.id === template.nameElementId) ??
    texts.find((e) => e.id === 'name' || e.id.endsWith('-name') || e.name === 'Recipient name') ??
    texts.find((e) => /^{{\s*name\s*}}$/.test(e.text.trim()))
  const rendered = field && resolveMergeFields(field.text, values, false).trim()
  const name =
    rendered ||
    values.name ||
    values.full_name ||
    values.recipient ||
    values.participant ||
    `recipient-${index + 1}`
  return sanitizeFilename(field?.uppercase ? name.toUpperCase() : name)
}

export function batchLabel(template: CertificateTemplate, rows: RecipientRow[], offset = 0) {
  const first = recipientLabel(template, rows[0], offset)
  return rows.length === 1 ? first : first + ' and ' + (rows.length - 1) + ' more'
}

function uniquePdfName(label: string, used: Set<string>) {
  let candidate = label
  let suffix = 2
  while (used.has(candidate.toLowerCase())) candidate = label + ' (' + suffix++ + ')'
  used.add(candidate.toLowerCase())
  return candidate + '.pdf'
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2_000)
}

function nextTask() {
  return new Promise<void>((resolve) => window.setTimeout(resolve, 0))
}

async function waitForAssets(element: HTMLElement, signal?: AbortSignal) {
  throwIfAborted(signal)
  if (document.fonts?.ready) await document.fonts.ready
  throwIfAborted(signal)

  const images = [...element.querySelectorAll('img')]
  await Promise.all(
    images.map((image) => {
      if (image.complete) return Promise.resolve()
      return new Promise<void>((resolve) => {
        const done = () => resolve()
        image.addEventListener('load', done, { once: true })
        image.addEventListener('error', done, { once: true })
        signal?.addEventListener('abort', done, { once: true })
      })
    }),
  )
  throwIfAborted(signal)
}

async function captureCertificate(element: HTMLElement, signal?: AbortSignal) {
  await waitForAssets(element, signal)
  throwIfAborted(signal)
  const html2canvas = await loadHtml2Canvas()
  throwIfAborted(signal)
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: null,
    useCORS: true,
    // html2canvas ignores object-fit. Size the cloned image inside its clipped frame.
    onclone: (_, root) => {
      for (const image of root.querySelectorAll<HTMLImageElement>('img.image-render')) {
        const fit = image.style.objectFit
        if (fit === 'fill' || !image.naturalWidth || !image.naturalHeight) continue
        const frame = image.parentElement!
        const scale = (fit === 'cover' ? Math.max : Math.min)(
          frame.clientWidth / image.naturalWidth,
          frame.clientHeight / image.naturalHeight,
        )
        const width = image.naturalWidth * scale
        const height = image.naturalHeight * scale
        Object.assign(image.style, {
          position: 'absolute',
          width: width + 'px',
          height: height + 'px',
          left: (frame.clientWidth - width) / 2 + 'px',
          top: (frame.clientHeight - height) / 2 + 'px',
        })
      }
    },
    logging: false,
    imageTimeout: 15_000,
  })
  throwIfAborted(signal)
  return canvas
}

function pdfOrientation(template: CertificateTemplate) {
  return template.width >= template.height ? ('landscape' as const) : ('portrait' as const)
}

function pageSize(template: CertificateTemplate): [number, number] {
  const { width, height } = template.printSize ?? template
  return [width, height]
}

async function createPdf(template: CertificateTemplate) {
  const Pdf = await loadPdfConstructor()
  return new Pdf({
    orientation: pdfOrientation(template),
    unit: 'px',
    format: pageSize(template),
    hotfixes: ['px_scaling'],
    compress: true,
  })
}

function addCanvasToCurrentPage(pdf: PdfInstance, canvas: HTMLCanvasElement, template: CertificateTemplate) {
  const imageData = canvas.toDataURL('image/jpeg', 0.94)
  pdf.addImage(imageData, 'JPEG', 0, 0, ...pageSize(template), undefined, 'FAST')
  canvas.width = 1
  canvas.height = 1
}

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = []
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size))
  return chunks
}

function partSuffix(partIndex: number, partCount: number) {
  return partCount > 1
    ? `-part-${String(partIndex + 1).padStart(2, '0')}-of-${String(partCount).padStart(2, '0')}`
    : ''
}

export async function exportSinglePdf(
  template: CertificateTemplate,
  row: RecipientRow,
  index: number,
  renderRecipient: RenderRecipient,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
) {
  throwIfAborted(signal)
  const label = recipientLabel(template, row, index)
  onProgress?.(0, 1, `Rendering ${label}`)
  const element = await renderRecipient(row, index)
  const canvas = await captureCertificate(element, signal)
  const pdf = await createPdf(template)
  addCanvasToCurrentPage(pdf, canvas, template)
  throwIfAborted(signal)
  downloadBlob(pdf.output('blob'), `${label}.pdf`)
  onProgress?.(1, 1, 'PDF ready')
}

export async function exportCombinedPdf(
  template: CertificateTemplate,
  rows: RecipientRow[],
  renderRecipient: RenderRecipient,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
) {
  if (!rows.length) throw new Error('There are no enabled recipients to export.')
  const parts = chunk(rows, EXPORT_LIMITS.combinedPdfPartSize)
  let completed = 0

  for (let partIndex = 0; partIndex < parts.length; partIndex += 1) {
    throwIfAborted(signal)
    const pdf = await createPdf(template)
    const part = parts[partIndex]
    const globalOffset = partIndex * EXPORT_LIMITS.combinedPdfPartSize

    for (let localIndex = 0; localIndex < part.length; localIndex += 1) {
      const row = part[localIndex]
      const globalIndex = globalOffset + localIndex
      const label = recipientLabel(template, row, globalIndex)
      onProgress?.(completed, rows.length, `Rendering ${label}`)
      const element = await renderRecipient(row, globalIndex)
      const canvas = await captureCertificate(element, signal)
      if (localIndex > 0) pdf.addPage(pageSize(template), pdfOrientation(template))
      addCanvasToCurrentPage(pdf, canvas, template)
      completed += 1
      await nextTask()
    }

    throwIfAborted(signal)
    const suffix = partSuffix(partIndex, parts.length)
    downloadBlob(pdf.output('blob'), `${batchLabel(template, part, globalOffset)}${suffix}.pdf`)
    await nextTask()
  }

  onProgress?.(
    rows.length,
    rows.length,
    parts.length > 1 ? `${parts.length} PDF parts ready` : 'Combined PDF ready',
  )
}

export async function exportIndividualZip(
  template: CertificateTemplate,
  rows: RecipientRow[],
  renderRecipient: RenderRecipient,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
) {
  if (!rows.length) throw new Error('There are no enabled recipients to export.')
  const parts = chunk(rows, EXPORT_LIMITS.zipPartSize)
  const Zip = await loadZipConstructor()
  const used = new Set<string>()
  let completed = 0

  for (let partIndex = 0; partIndex < parts.length; partIndex += 1) {
    throwIfAborted(signal)
    const zip = new Zip()
    const folder = zip.folder('certificates') ?? zip
    const part = parts[partIndex]
    const globalOffset = partIndex * EXPORT_LIMITS.zipPartSize

    for (let localIndex = 0; localIndex < part.length; localIndex += 1) {
      const row = part[localIndex]
      const globalIndex = globalOffset + localIndex
      const label = recipientLabel(template, row, globalIndex)
      onProgress?.(completed, rows.length, `Creating PDF for ${label}`)
      const element = await renderRecipient(row, globalIndex)
      const canvas = await captureCertificate(element, signal)
      const pdf = await createPdf(template)
      addCanvasToCurrentPage(pdf, canvas, template)
      folder.file(uniquePdfName(label, used), pdf.output('arraybuffer'))
      completed += 1
      await nextTask()
    }

    throwIfAborted(signal)
    onProgress?.(completed, rows.length, `Packaging archive ${partIndex + 1} of ${parts.length}`)
    const blob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })
    throwIfAborted(signal)
    const suffix = partSuffix(partIndex, parts.length)
    downloadBlob(blob, `${batchLabel(template, part, globalOffset)}${suffix}.zip`)
    await nextTask()
  }

  onProgress?.(rows.length, rows.length, parts.length > 1 ? `${parts.length} ZIP parts ready` : 'ZIP ready')
}

export const __exportTestUtils = { sanitizeFilename, recipientLabel, uniquePdfName, chunk, partSuffix }
export type { ProgressCallback, RenderRecipient }
