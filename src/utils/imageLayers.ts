import type { CertificateTemplate, CertificateImageElement } from '../types/certificate'

export function imageSource(image: CertificateImageElement, sample = false) {
  if (image.hidden) return undefined
  return image.src ?? image.fallbackSrc ?? (sample ? image.sampleSrc : undefined)
}

// Optional signature artwork takes the place of its text, including in field validation.
export function visibleElements(template: CertificateTemplate) {
  const replaced = new Set(
    template.elements.flatMap((e) =>
      e.type === 'image' && e.replacesTextId && imageSource(e) ? [e.replacesTextId] : [],
    ),
  )
  return template.elements.filter((e) => !replaced.has(e.id) && (e.type !== 'image' || !e.hidden))
}

export function isBackground(image: CertificateImageElement) {
  return image.slotKey === 'background' || image.id === 'template-artwork' || image.id === 'art'
}

export function patchImage(template: CertificateTemplate, id: string, changes: Partial<CertificateImageElement>) {
  return {
    ...template,
    elements: template.elements.map((e) => (e.id === id && e.type === 'image' ? { ...e, ...changes } : e)),
  }
}

export function newImageLayer(
  template: CertificateTemplate,
  name: string,
  source: { src: string; assetId: string },
  ratio: number,
  logo = false,
): CertificateImageElement {
  const maxHeight = template.height * (logo ? 0.095 : 0.28)
  const width = Math.max(1, Math.round(Math.min(template.width * (logo ? 0.21 : 0.28), maxHeight * ratio)))
  const height = Math.max(1, Math.round(Math.min(maxHeight, width / ratio)))
  return {
    id: 'image-' + crypto.randomUUID(),
    name: logo ? 'Organization logo' : name,
    type: 'image',
    slotKey: logo ? 'logo' : undefined,
    ...source,
    x: Math.round((template.width - width) / 2),
    y: Math.round((template.height - height) * (logo ? 0.075 : 0.5)),
    width,
    height,
    objectFit: 'contain',
  }
}

export function removeImage(template: CertificateTemplate, image: CertificateImageElement) {
  if (image.slotKey || image.fallbackSrc) {
    return patchImage(template, image.id, {
      src: undefined,
      assetId: undefined,
      hidden: true,
      backingColor: undefined,
    })
  }
  return { ...template, elements: template.elements.filter((e) => e.id !== image.id) }
}
