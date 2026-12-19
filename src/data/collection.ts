import type {
  CertificateTemplate,
  CertificateTextElement,
  CertificateElement,
  CertificateImageElement,
} from '../types/certificate'
import * as art from './artwork'

const serif = 'Cormorant Garamond, serif'
const script = 'Great Vibes, cursive'
const round = '"Baloo 2", sans-serif'
const sans = 'DM Sans, sans-serif'
const hand = 'Caveat, cursive'
const width = 1200
const height = 848

function svgImage(svg: string, x = 0, y = 0, w = width, h = height) {
  return (
    'data:image/svg+xml;base64,' +
    btoa(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${svg}</svg>`,
    )
  )
}

type Design = {
  id: keyof typeof art
  name: string
  category: CertificateTemplate['category']
  paper: string
  ink: string
  accent: string
  title: string
  subtitle: string
  recipient: string
  statement: string
  org: string
  signer: string
  purpose: string
  tags: string[]
  left?: boolean
  playful?: boolean
}

function design(d: Design): CertificateTemplate {
  const {
    id,
    name,
    category,
    paper,
    ink,
    accent,
    title,
    subtitle,
    recipient,
    statement,
    org,
    signer,
    purpose,
    tags,
    left,
    playful,
  } = d
  const modern = id === 'pop' || left
  const cute = id === 'sunshine'
  const font = playful ? round : modern ? sans : serif
  const labelFont = playful ? round : sans
  const x = left ? 90 : playful ? 254 : 196
  const w = id === 'minimal' || id === 'orbit' ? 602 : left ? 680 : width - x * 2
  const text = (
    id: string,
    name: string,
    value: string,
    cy: number,
    size: number,
    color = ink,
    fontFamily = labelFont,
    fontWeight = 500,
    letterSpacing = 0,
    offset = x,
    span = w,
  ): CertificateTextElement => ({
    id,
    name,
    type: 'text',
    text: value,
    x: offset,
    y: cy - size * (fontFamily === round ? 0.82 : 0.68),
    width: span,
    height: size * (fontFamily === round ? 1.64 : 1.36),
    fontSize: size,
    fontFamily,
    fontWeight,
    color,
    letterSpacing,
    textAlign: left ? 'left' : 'center',
    lineHeight: 1.18,
    autoFit: true,
    minFontSize: id === 'name' ? 16 : undefined,
  })
  const layers: CertificateImageElement[] = art[id].pieces.map(({ key, svg, name, x, y, width, height }) => ({
    id: 'art-' + key,
    name,
    type: 'image',
    slotKey: key,
    objectFit: 'contain',
    fallbackSrc: svgImage(svg, x, y, width, height),
    x,
    y,
    width,
    height,
  }))
  if (!layers.some((layer) => layer.slotKey === 'logo')) {
    layers.push({
      id: 'art-logo',
      name: 'Organization logo',
      slotKey: 'logo',
      type: 'image',
      objectFit: 'contain',
      x: 510,
      y: 72,
      width: 180,
      height: 115,
    })
  }
  const dateX = left ? 90 : cute ? 306 : id === 'heritage' ? 200 : id === 'garden' || id === 'space' ? 304 : 254
  const signX = left ? 412 : width - dateX - 240
  const footer = left ? 678 : cute ? 686 : 660
  const elements: CertificateElement[] = [
    {
      id: 'art',
      name: 'Decorative artwork',
      type: 'image',
      fallbackSrc: svgImage(art[id].background),
      slotKey: 'background',
      x: 0,
      y: 0,
      width,
      height,
      locked: true,
      objectFit: 'fill',
    },
    ...layers,
    text(
      'title',
      'Title',
      title,
      left ? 243 : cute ? 269 : 247,
      left ? 90 : playful ? 80 : 88,
      playful ? accent : ink,
      font,
      playful ? 800 : modern ? 700 : 600,
      modern ? -3 : playful ? 0 : 5,
    ),
    text(
      'subtitle',
      'Subtitle',
      subtitle,
      left ? 320 : cute ? 337 : 320,
      left ? 38 : playful ? 36 : 30,
      cute ? ink : accent,
      labelFont,
      700,
      playful ? 2 : modern ? 3 : 7,
      id === 'heritage' ? 370 : x,
      id === 'heritage' ? 460 : w,
    ),
    text(
      'presentation',
      'Presentation',
      playful ? 'Proudly presented to' : 'This certificate is proudly presented to',
      left ? 427 : cute ? 396 : 374,
      playful ? 25 : 21,
      ink,
      labelFont,
      playful ? 700 : 400,
      1,
    ),
    text(
      'name',
      'Recipient name',
      '{{name}}',
      left ? 506 : cute ? 460 : 452,
      left ? 71 : playful ? 69 : 81,
      left || cute ? accent : ink,
      playful ? round : modern ? sans : script,
      playful || modern ? 700 : 400,
      modern ? -1 : 0,
    ),
    text(
      'message',
      'Recognition',
      statement,
      left ? 583 : playful ? 558 : 544,
      playful ? 26 : 23,
      ink,
      labelFont,
      playful ? 700 : 400,
    ),
    text(
      'org',
      'Organization',
      '{{organization}}',
      left ? 115 : playful ? 602 : 586,
      left ? 24 : 19,
      left ? ink : accent,
      labelFont,
      700,
      2,
      left ? 194 : x,
      left ? 565 : w,
    ),
    text('date', 'Issue date', '{{date}}', footer, 22, ink, labelFont, 600, 0, dateX, 240),
    text('signature', 'Signatory', '{{signatory}}', footer - 3, 42, ink, hand, 500, 0, signX, 240),
    {
      id: 'signature-image',
      name: 'Signature image',
      type: 'image',
      slotKey: 'signature',
      replacesTextId: 'signature',
      x: signX,
      y: footer - 38,
      width: 240,
      height: 68,
      objectFit: 'contain',
    },
    text('date-label', 'Date label', 'DATE', footer + 64, 16, ink, labelFont, 600, 3, dateX, 240),
    text('auth-label', 'Signature label', 'AUTHORIZED BY', footer + 64, 16, ink, labelFont, 600, 3, signX, 240),
  ]
  return {
    id: 'studio-' + id,
    name,
    category,
    description: statement,
    purpose,
    tags,
    width,
    height,
    orientation: 'landscape',
    background: paper,
    accent,
    elements,
    sampleData: { name: recipient, organization: org, date: 'June 14, 2026', signatory: signer },
    placeholderData: {
      name: 'Recipient Name',
      organization: 'Your Organization',
      date: 'Issue date',
      signatory: 'Signatory',
    },
    imageSlots: [
      { key: 'logo', label: 'Organization logo', group: 'organization', elementId: 'art-logo' },
      {
        key: 'signature',
        label: 'Signature image',
        group: 'signatories',
        elementId: 'signature-image',
        helper: 'Use instead of the typed signature.',
      },
    ],
    quickFields: [
      { key: 'organization', label: 'Issuer name', group: 'organization', required: true, placeholder: org },
      ...['title', 'subtitle', 'presentation', 'message'].map((elementId) => ({
        key: elementId,
        elementId,
        source: 'element' as const,
        group: 'certificate' as const,
        label: elements.find((el) => el.id === elementId)!.name,
      })),
      { key: 'date', label: 'Issue date', group: 'certificate', required: true, placeholder: 'June 14, 2026' },
      { key: 'signatory', label: 'Signatory', group: 'signatories', required: true, placeholder: signer },
    ],
  }
}

export const collection: CertificateTemplate[] = [
  design({
    id: 'heritage',
    name: 'Classic Prestige',
    category: 'Professional',
    paper: '#fffdf5',
    ink: '#182e4c',
    accent: '#a36d21',
    title: 'CERTIFICATE',
    subtitle: 'OF ACHIEVEMENT',
    recipient: 'Alexander Morgan',
    statement: 'In recognition of exceptional performance and dedication.',
    org: 'WESTBRIDGE INSTITUTE',
    signer: 'Amelia Clarke',
    purpose: 'Achievement',
    tags: ['gold', 'navy', 'traditional', 'formal', 'award', 'corporate'],
  }),
  design({
    id: 'tide',
    name: 'Emerald Flow',
    category: 'Modern',
    paper: '#fafff9',
    ink: '#062e36',
    accent: '#007f72',
    left: true,
    title: 'Certificate',
    subtitle: 'OF COMPLETION',
    recipient: 'Olivia Bennett',
    statement: 'For completing the Creative Leadership Program.',
    org: 'FORMA ACADEMY',
    signer: 'Sam Harper',
    purpose: 'Course completion',
    tags: ['teal', 'green', 'waves', 'training', 'business'],
  }),
  design({
    id: 'sunshine',
    name: 'Rainbow Friends',
    category: 'Cute',
    paper: '#ffe0ce',
    ink: '#6e453b',
    accent: '#cc485e',
    playful: true,
    title: 'Certificate',
    subtitle: 'OF ACHIEVEMENT',
    recipient: 'Lily Thompson',
    statement: 'For being a superstar and always doing your best!',
    org: 'SUNNY DAYS PRESCHOOL',
    signer: 'Miss Hannah',
    purpose: 'Student achievement',
    tags: ['kids', 'pastel', 'rainbow', 'children', 'school', 'bear', 'bunny'],
  }),
  design({
    id: 'garden',
    name: 'Botanical Grace',
    category: 'Elegant',
    paper: '#fff9f1',
    ink: '#39584b',
    accent: '#a35b46',
    title: 'Certificate',
    subtitle: 'OF APPRECIATION',
    recipient: 'Isabella Rose',
    statement: 'With gratitude for your generous service to our community.',
    org: 'THE WILLOW FOUNDATION',
    signer: 'Caroline Hayes',
    purpose: 'Volunteer appreciation',
    tags: ['floral', 'botanical', 'flowers', 'rose', 'pink', 'community'],
  }),
  design({
    id: 'deco',
    name: 'Midnight Distinction',
    category: 'Professional',
    paper: '#0c2036',
    ink: '#fff8eb',
    accent: '#f2ca87',
    title: 'CERTIFICATE',
    subtitle: 'OF EXCELLENCE',
    recipient: 'Ethan Parker',
    statement: 'For outstanding leadership and contributions to our team.',
    org: 'NORTHSTAR GROUP',
    signer: 'Daniel Kim',
    purpose: 'Employee excellence',
    tags: ['gold', 'navy', 'deco', 'corporate', 'leadership', 'award'],
  }),
  design({
    id: 'pop',
    name: 'Color Playground',
    category: 'Creative',
    paper: '#fff9e9',
    ink: '#25318a',
    accent: '#ce412f',
    title: 'Certificate',
    subtitle: 'OF PARTICIPATION',
    recipient: 'Maya Davis',
    statement: 'For taking part in the Young Makers Design Festival.',
    org: 'STUDIO CLUB',
    signer: 'Louis Young',
    purpose: 'Participation',
    tags: ['geometric', 'fun', 'colorful', 'school', 'event'],
  }),
  design({
    id: 'orbit',
    name: 'Violet Orbit',
    category: 'Modern',
    paper: '#faf8ff',
    ink: '#201841',
    accent: '#6240d2',
    left: true,
    title: 'Certificate',
    subtitle: 'OF ACHIEVEMENT',
    recipient: 'Harper Carter',
    statement: 'For excellence in product design and innovation.',
    org: 'ORBIT STUDIO',
    signer: 'Jasmine Stone',
    purpose: 'Design award',
    tags: ['purple', 'creative', 'design', 'technology'],
  }),
  design({
    id: 'space',
    name: 'Little Stargazer',
    category: 'Cute',
    paper: '#272157',
    ink: '#fffaff',
    accent: '#ffdf83',
    playful: true,
    title: 'Superstar Award',
    subtitle: 'FOR CURIOSITY',
    recipient: 'Ava Brooks',
    statement: 'For asking big questions and exploring the universe.',
    org: 'COSMIC KIDS CLUB',
    signer: 'Mr. James',
    purpose: 'Science award',
    tags: ['space', 'stars', 'kids', 'children', 'school', 'dark'],
  }),
  design({
    id: 'minimal',
    name: 'Studio Lines',
    category: 'Minimal',
    paper: '#fffdf9',
    ink: '#22201d',
    accent: '#b63615',
    left: true,
    title: 'Certificate',
    subtitle: 'OF ATTENDANCE',
    recipient: 'Julian Shaw',
    statement: 'For attending the Annual Architecture Symposium.',
    org: 'MASON INSTITUTE',
    signer: 'Lucas King',
    purpose: 'Attendance',
    tags: ['minimalist', 'simple', 'red', 'architecture', 'event'],
  }),
]

// Only upgrade exact matches. A user-supplied background must never be replaced.
export function upgradeStudioArtwork(template: CertificateTemplate): CertificateTemplate {
  const old = template.elements.find((e) => e.id === 'art')
  if (
    old?.type !== 'image' ||
    !old.src ||
    old.slotKey ||
    old.x ||
    old.y ||
    old.width !== width ||
    old.height !== height ||
    old.rotation ||
    (old.opacity != null && old.opacity !== 1)
  )
    return template
  const original = collection.find(
    (t) => svgImage(art[t.id.slice('studio-'.length) as keyof typeof art].original) === old.src,
  )
  if (!original) return template
  const images = original.elements.filter((e) => e.type === 'image')
  if (images.some((i) => i.id !== old.id && template.elements.some((e) => e.id === i.id))) return template
  return {
    ...template,
    imageSlots: original.imageSlots,
    elements: template.elements.flatMap((e) => (e === old ? images : [e])),
  }
}
