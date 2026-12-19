import { visibleElements } from './imageLayers'
import type { CertificateTemplate } from '../types/certificate'
import type { RecipientValues } from '../types/recipients'

const mergePattern = /{{\s*([a-zA-Z0-9_.-]+)\s*}}/g

const fieldLabels: Record<string, string> = {
  name: 'Recipient name',
  organization: 'Organization',
  organization_tagline: 'Organization tagline',
  event: 'Event',
  award: 'Award',
  role: 'Role',
  date: 'Date',
  academic_year: 'Academic year',
  certificate_number: 'Certificate number',
  signatory: 'Signatory',
  signatory_title: 'Signatory title',
  secondary_signatory: 'Second signatory',
  secondary_signatory_title: 'Second signatory title',
}

const fieldEditorTokens: Record<string, string> = {
  name: 'Name',
  organization: 'Organization',
  organization_tagline: 'OrganizationTagline',
  event: 'Event',
  award: 'Award',
  role: 'Role',
  date: 'Date',
  academic_year: 'AcademicYear',
  certificate_number: 'CertificateNumber',
  signatory: 'Signatory',
  signatory_title: 'SignatoryTitle',
  secondary_signatory: 'SecondSignatory',
  secondary_signatory_title: 'SecondSignatoryTitle',
}

const tokenToField = Object.fromEntries(
  Object.entries(fieldEditorTokens).map(([field, token]) => [token.toLowerCase(), field]),
)

function humanizeField(field: string) {
  return field
    .replace(/[_.-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function getMergeFieldLabel(field: string) {
  return fieldLabels[field] ?? humanizeField(field)
}

export function getMergeFieldEditorToken(field: string) {
  return fieldEditorTokens[field] ?? field
}

export function toEditorMergeText(text: string) {
  return text.replace(mergePattern, (_match, field: string) => `@${getMergeFieldEditorToken(field)}`)
}

export function fromEditorMergeText(text: string) {
  return text.replace(/@([a-zA-Z][a-zA-Z0-9_.-]*)/g, (_match, token: string) => {
    const field = tokenToField[token.toLowerCase()] ?? token
    return `{{${field}}}`
  })
}

export type MergeTextPart = {
  type: 'text' | 'field'
  value: string
  field?: string
  resolved?: boolean
}

export function getTemplateMergeValues(template: CertificateTemplate, values?: RecipientValues, useSample = false): RecipientValues | undefined {
  const defaults = Object.fromEntries(
    Object.entries(template.defaults ?? {}).filter(([, value]) => value !== undefined && value.trim() !== ''),
  )
  const presentationValues = useSample
    ? (template.sampleData ?? template.placeholderData ?? {})
    : values === undefined
      ? (template.placeholderData ?? {})
      : {}
  // Blank optional cells use the same shared values accepted by recipient validation.
  const overrides = Object.fromEntries(Object.entries(values ?? {}).filter(([, value]) => value?.trim()))
  const merged = { ...presentationValues, ...defaults, ...overrides }
  return Object.keys(merged).length ? merged : undefined
}

export function splitMergeText(text: string, values?: RecipientValues): MergeTextPart[] {
  const parts: MergeTextPart[] = []
  let lastIndex = 0

  for (const match of text.matchAll(mergePattern)) {
    const index = match.index ?? 0
    if (index > lastIndex) parts.push({ type: 'text', value: text.slice(lastIndex, index) })

    const field = match[1]
    const resolvedValue = values?.[field]
    parts.push({
      type: 'field',
      field,
      value: resolvedValue || getMergeFieldLabel(field),
      resolved: Boolean(resolvedValue),
    })
    lastIndex = index + match[0].length
  }

  if (lastIndex < text.length) parts.push({ type: 'text', value: text.slice(lastIndex) })
  return parts.length ? parts : [{ type: 'text', value: text }]
}

export function resolveMergeFields(text: string, values?: RecipientValues, keepUnknown = true) {
  if (!values) return text
  return text.replace(mergePattern, (match, field: string) => {
    const value = values[field]
    return value === undefined || value === '' ? (keepUnknown ? match : '') : value
  })
}

export function getTemplateMergeFields(template: CertificateTemplate) {
  const fields = new Set<string>()
  visibleElements(template).forEach((element) => {
    if (element.type !== 'text') return
    for (const match of element.text.matchAll(mergePattern)) fields.add(match[1])
  })
  return [...fields]
}
