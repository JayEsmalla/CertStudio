import { IMAGE_LIMITS } from '../config/limits'
import type { CertificateTemplate, CertificateTextElement } from '../types/certificate'
import { prepareImageUpload } from './imageUpload'

export const pdfLimitMB = 20
const canvasEdge = 1200
export type TemplatePage = {
  src: string
  width: number
  height: number
  printSize?: CertificateTemplate['printSize']
  total: number
}

function toDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the template.'))
    reader.readAsDataURL(blob)
  })
}

async function readPdf(file: File, pageNumber: number): Promise<TemplatePage> {
  if (file.size > pdfLimitMB * 1024 * 1024) throw new Error('Choose a PDF under ' + pdfLimitMB + ' MB.')
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWasm: false,
    useSystemFonts: true,
    maxImageSize: IMAGE_LIMITS.maxPixels,
    stopAtErrors: true,
  })
  const canvas = document.createElement('canvas')
  try {
    const pdf = await task.promise
    const page = await pdf.getPage(pageNumber)
    const { width, height } = page.getViewport({ scale: 4 / 3 })
    const viewport = page.getViewport({ scale: ((4 / 3) * canvasEdge * 2) / Math.max(width, height) })
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    await page.render({ canvas, viewport, background: '#ffffff' }).promise
    const src = canvas.toDataURL('image/webp', 0.97)
    return { src, width, height, printSize: { width, height }, total: pdf.numPages }
  } catch (error) {
    if (error instanceof Error && error.name === 'PasswordException')
      throw new Error('Choose a PDF without a password.')
    throw new Error('Could not render this page. Try an unprotected PDF or a PNG image.')
  } finally {
    canvas.width = canvas.height = 0
    await task.destroy()
  }
}

export async function readTemplatePage(file: File, pageNumber = 1): Promise<TemplatePage> {
  if (!file.size) throw new Error('The selected file is empty.')
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return readPdf(file, pageNumber)
  const { blob, width, height } = await prepareImageUpload(file)
  return { src: await toDataUrl(blob), width, height, total: 1 }
}

export function createUploadedTemplate(fileName: string, page: TemplatePage): CertificateTemplate {
  const scale = canvasEdge / Math.max(page.width, page.height)
  const width = Math.round(page.width * scale)
  const height = Math.round(page.height * scale)
  if (!Number.isFinite(width + height) || Math.min(width, height) < 60)
    throw new Error('Choose a certificate with a less extreme aspect ratio.')
  const size = Math.max(6, Math.round(Math.min(width * 0.065, height * 0.09)))
  const boxWidth = Math.round(width * 0.64)
  const boxHeight = Math.round(size * 1.65)
  const name: CertificateTextElement = {
    id: 'recipient-name',
    name: 'Recipient name',
    type: 'text',
    text: '{{name}}',
    x: (width - boxWidth) / 2,
    y: (height - boxHeight) / 2,
    width: boxWidth,
    height: boxHeight,
    fontSize: size,
    fontFamily: 'Cormorant Garamond, serif',
    fontWeight: 600,
    textAlign: 'center',
    color: '#182742',
    lineHeight: 1.15,
    autoFit: true,
    minFontSize: Math.min(12, size),
  }
  return {
    id: 'upload-' + crypto.randomUUID(),
    name: fileName.replace(/\.[^.]+$/, '').trim() || 'My certificate',
    category: 'Uploaded',
    description: 'Uploaded certificate',
    width,
    height,
    printSize: page.printSize,
    orientation: width >= height ? 'landscape' : 'portrait',
    background: '#ffffff',
    accent: '#5b46e7',
    sampleData: { name: 'Avery Morgan' },
    placeholderData: { name: 'Recipient Name' },
    nameElementId: name.id,
    elements: [
      {
        id: 'template-artwork',
        name: 'Certificate background',
        slotKey: 'background',
        type: 'image',
        src: page.src,
        x: 0,
        y: 0,
        width,
        height,
        locked: true,
        objectFit: 'fill',
      },
      name,
    ],
  }
}

export function uploadedNameField(template: CertificateTemplate) {
  return template.elements.find(
    (e): e is CertificateTextElement =>
      e.id === template.nameElementId && e.type === 'text' && !e.locked && /{{\s*name\s*}}/.test(e.text),
  )
}

// Keep the center under the pointer, narrowing the available line near the edges.
export function positionName(
  template: CertificateTemplate,
  field: CertificateTextElement,
  centerX: number,
  centerY: number,
  preferredWidth: number,
) {
  const minWidth = Math.min(template.width, Math.max(24, Math.round(template.width * 0.08)))
  const cx = Math.max(minWidth / 2, Math.min(template.width - minWidth / 2, centerX))
  const height = Math.min(template.height, field.height)
  const width = Math.round(Math.min(Math.max(minWidth, preferredWidth), 2 * cx, 2 * (template.width - cx)))
  return {
    ...field,
    preferredWidth,
    width,
    height,
    x: Math.round(cx * 2 - width) / 2,
    y: Math.round(Math.max(0, Math.min(template.height - height, centerY - height / 2)) * 2) / 2,
  }
}
