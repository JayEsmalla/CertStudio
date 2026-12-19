import { describe, expect, it } from 'vitest'
import { collection, upgradeStudioArtwork } from '../data/collection'
import { heritage } from '../data/artwork'
import { starterTemplates } from '../data/templates'
import { createUploadedTemplate, uploadedNameField } from '../services/uploadTemplate'
import { getTemplateMergeFields } from './mergeFields'
import { imageSource, newImageLayer, patchImage, removeImage, visibleElements } from './imageLayers'

const source = { src: 'data:image/png;base64,AA==', assetId: 'asset-logo' }
const classic = collection[0]

describe('editable artwork', () => {
  it.each(starterTemplates)('$name has independent logo and signature slots', (template) => {
    for (const key of ['logo', 'signature']) {
      const slot = template.imageSlots?.find((s) => s.key === key)
      const original = template.elements.find((e) => e.id === slot?.elementId)
      expect(original).toMatchObject({ type: 'image', slotKey: key })
      if (original?.type !== 'image') throw new Error('Missing artwork')
      const updated = patchImage(template, original.id, source)
      const image = updated.elements.find((e) => e.id === original.id)
      expect(image).toMatchObject({ ...original, ...source })
      if (image?.type !== 'image') throw new Error('Missing artwork')
      expect(imageSource(image)).toBe(source.src)
      expect(updated.elements.filter((e) => e !== image)).toEqual(template.elements.filter((e) => e !== original))
      const removed = removeImage(updated, image)
      expect(visibleElements(removed).some((e) => e.id === image.id)).toBe(false)
      expect(getTemplateMergeFields(removed)).toContain('name')
    }
  })
  it('substitutes a signature image and restores the typed signer on removal', () => {
    const signed = patchImage(classic, 'signature-image', source)
    expect(visibleElements(signed).some((e) => e.id === 'signature')).toBe(false)
    expect(getTemplateMergeFields(signed)).not.toContain('signatory')
    const signature = signed.elements.find((e) => e.id === 'signature-image')
    if (signature?.type !== 'image') throw new Error('Missing signature')
    const restored = removeImage(signed, signature)
    expect(getTemplateMergeFields(restored)).toContain('signatory')
    expect(visibleElements(restored).some((e) => e.id === 'signature')).toBe(true)
  })
  it('upgrades the original single-layer artwork without replacing customized designs', () => {
    const src =
      'data:image/svg+xml;base64,' +
      btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="848" viewBox="0 0 1200 848">' +
          heritage.original +
          '</svg>',
      )
    const old = {
      ...classic,
      id: 'custom-321',
      elements: classic.elements.filter((e) => e.type !== 'image' || e.id === 'art'),
      defaults: { organization: 'River College' },
    }
    const legacy = patchImage(old, 'art', { slotKey: undefined, src, fallbackSrc: undefined })
    const upgraded = upgradeStudioArtwork(legacy)
    expect(upgraded.defaults).toEqual(old.defaults)
    expect(upgraded.elements.find((e) => e.id === 'art-logo')).toBeDefined()
    expect(upgradeStudioArtwork(upgraded)).toBe(upgraded)
    const personalized = patchImage(legacy, 'art', source)
    expect(upgradeStudioArtwork(personalized)).toBe(personalized)
  })
  it('preserves placement and page size when replacing an uploaded background', () => {
    const page = { width: 816, height: 1056 }
    const template = createUploadedTemplate('Letter.pdf', { ...page, printSize: page, total: 1, src: 'initial' })
    const layer = newImageLayer(template, 'Brand', source, 3, true)
    const changed = patchImage({ ...template, elements: [...template.elements, layer] }, 'template-artwork', {
      src: 'next',
    })
    expect(changed.printSize).toEqual(page)
    expect(uploadedNameField(changed)).toEqual(uploadedNameField(template))
    expect(changed.elements.at(-1)).toEqual(layer)
    expect(layer.width / layer.height).toBeCloseTo(3, 1)
    expect(layer.x + layer.width / 2).toBeCloseTo(template.width / 2, 0)
  })
})
