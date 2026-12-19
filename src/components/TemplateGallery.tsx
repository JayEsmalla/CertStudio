import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BriefcaseBusiness,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flower2,
  GraduationCap,
  Heart,
  LayoutGrid,
  Search,
  Shapes,
  Smile,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import TemplateUpload from './TemplateUpload'
import CertificatePreview from './CertificatePreview'
import type { CertificateTemplate } from '../types/certificate'

type TemplateGalleryProps = {
  templates: CertificateTemplate[]
  customTemplateIds: string[]
  onUseTemplate: (template: CertificateTemplate) => void
  onDeleteTemplate: (template: CertificateTemplate) => void
}

const filters = [
  { label: 'All templates', icon: LayoutGrid },
  { label: 'Professional', icon: BriefcaseBusiness },
  { label: 'Modern', icon: Shapes },
  { label: 'Cute', icon: Smile },
  { label: 'Elegant', icon: Flower2 },
  { label: 'Academic', icon: GraduationCap },
]
const pageSize = 6
const all = filters[0].label
const mats: Record<string, string> = {
  Professional: '#f1ede7',
  Modern: '#e4f1ef',
  Cute: '#fcebe9',
  Elegant: '#f3ebef',
  Creative: '#f6efe5',
  Academic: '#efeef9',
  'studio-deco': '#e6eaf4',
  'studio-orbit': '#eeeafb',
  'studio-space': '#e6eaf4',
  'studio-minimal': '#f8eae5',
  Training: '#e7f2ec',
  Healthcare: '#e4f1ef',
  Community: '#f4efe8',
  Event: '#f7e8e9',
}
export const favoritesKey = 'certstudio-favorites'
function readFavorites(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(favoritesKey) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

function Preview({
  template,
  onUseTemplate,
  onClose,
}: {
  template: CertificateTemplate
  onUseTemplate: (template: CertificateTemplate) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="preview-dialog"
      ref={ref}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      aria-labelledby="preview-title"
    >
      <div>
        <header>
          <h2 id="preview-title">{template.name}</h2>
          <button onClick={onClose} aria-label="Close preview">
            <X />
          </button>
        </header>
        <CertificatePreview template={template} compact />
        <footer>
          <span>
            {template.category} · {template.orientation}
          </span>
          <button className="primary-action" onClick={() => onUseTemplate(template)}>
            Use template <ArrowRight size={17} />
          </button>
        </footer>
      </div>
    </dialog>
  )
}

export default function TemplateGallery({
  templates,
  customTemplateIds,
  onUseTemplate,
  onDeleteTemplate,
}: TemplateGalleryProps) {
  const [uploading, setUploading] = useState(false)
  const [query, updateQuery] = useState('')
  const [category, updateCategory] = useState(all)
  const [page, setPage] = useState(0)
  const gallery = useRef<HTMLDivElement>(null)
  function setQuery(value: string) {
    updateQuery(value)
    setPage(0)
  }
  function setCategory(value: string) {
    updateCategory(value)
    setPage(0)
  }
  const [favorites, setFavorites] = useState(readFavorites)
  const [preview, setPreview] = useState<CertificateTemplate | null>(null)
  const others = Array.from(new Set(templates.map((t) => t.category)))
    .filter((c) => !filters.some((item) => item.label === c))
    .sort()
  const more = [...(customTemplateIds.length ? ['My templates'] : []), ...others]
  const search = query.trim().toLowerCase()
  const visible = templates.filter((t) => {
    const matches =
      category === all ||
      category === t.category ||
      (category === 'Favorites' && favorites.includes(t.id)) ||
      (category === 'My templates' && customTemplateIds.includes(t.id))
    return (
      matches &&
      [t.name, t.category, t.description, t.purpose, t.style, ...(t.tags ?? [])]
        .join(' ')
        .toLowerCase()
        .includes(search)
    )
  })

  const pages = Math.ceil(visible.length / pageSize)
  const current = Math.max(0, Math.min(page, pages - 1))
  const start = current * pageSize
  const pageStart = Math.max(0, Math.min(current - 2, pages - 5))
  function goToPage(index: number) {
    setPage(index)
    gallery.current?.focus({ preventScroll: true })
    gallery.current?.scrollIntoView({ block: 'start' })
  }
  function toggleFavorite(id: string) {
    const updated = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id]
    setFavorites(updated)
    try {
      localStorage.setItem(favoritesKey, JSON.stringify(updated))
    } catch {
      /* Keep session favorites when storage is disabled. */
    }
  }

  return (
    <section className="library">
      <div className="library-hero">
        <h1>Certificate templates</h1>
        <div className="library-actions">
          <div className="search-box">
            <Search size={20} />
            <input
              aria-label="Search templates"
              placeholder="Search by style or occasion"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={18} />
              </button>
            )}
          </div>
          <button className="primary-action upload-trigger" onClick={() => setUploading(true)}>
            <Upload size={18} />
            Upload template
          </button>
        </div>
      </div>
      {uploading && <TemplateUpload onUse={onUseTemplate} onClose={() => setUploading(false)} />}
      <div className="filters" role="group" aria-label="Filter templates">
        {filters.map(({ label, icon: Icon }) => (
          <button key={label} aria-pressed={category === label} onClick={() => setCategory(label)}>
            <Icon size={17} />
            {label}
          </button>
        ))}
        <label className={`more-filter ${more.includes(category) ? 'chosen' : ''}`}>
          {more.includes(category) ? category : 'More'} <ChevronDown size={16} />
          <select
            aria-label="More categories"
            value={more.includes(category) ? category : ''}
            onChange={(e) => setCategory(e.target.value || all)}
          >
            <option value="">All categories</option>
            {more.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button
          className="favorites"
          aria-pressed={category === 'Favorites'}
          onClick={() => setCategory(category === 'Favorites' ? all : 'Favorites')}
        >
          <Heart size={17} />
          Favorites
        </button>
      </div>
      <span className="sr-only" role="status">
        {visible.length} templates{pages > 1 && `, page ${current + 1} of ${pages}`}
      </span>
      <div className="template-gallery" ref={gallery} role="group" aria-label="Template results" tabIndex={-1}>
        {visible.slice(start, start + pageSize).map((template) => {
          const custom = customTemplateIds.includes(template.id)
          const saved = favorites.includes(template.id)
          return (
            <article key={template.id} className="template-card">
              <button
                className="thumbnail"
                style={{ backgroundColor: mats[template.id] ?? mats[template.category] }}
                onClick={() => setPreview(template)}
                aria-label={`Preview ${template.name}`}
              >
                <CertificatePreview template={template} compact />
              </button>
              <div className="caption">
                <button
                  className="template-title"
                  onClick={() => onUseTemplate(template)}
                  title="Use template"
                  aria-label={`Use ${template.name}`}
                >
                  <strong>{template.name}</strong>
                  <span>{custom ? 'My templates' : template.category}</span>
                </button>
                {custom && (
                  <button
                    className="delete"
                    onClick={() => onDeleteTemplate(template)}
                    aria-label={`Delete ${template.name}`}
                  >
                    <Trash2 size={18} />
                  </button>
                )}
                <button
                  className="favorite"
                  aria-label={`Favorite ${template.name}`}
                  aria-pressed={saved}
                  onClick={() => toggleFavorite(template.id)}
                >
                  <Heart size={21} fill={saved ? 'currentColor' : 'none'} />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {pages > 1 && (
        <nav className="template-pages" aria-label="Template pages">
          <span>
            {start + 1}–{Math.min(start + pageSize, visible.length)} of {visible.length} templates
          </span>
          <div>
            <button aria-label="Previous page" disabled={current === 0} onClick={() => goToPage(current - 1)}>
              <ChevronLeft size={17} />
            </button>
            {Array.from({ length: Math.min(5, pages) }, (_, i) => pageStart + i).map((index) => (
              <button
                key={index}
                aria-label={'Page ' + (index + 1)}
                aria-current={index === current ? 'page' : undefined}
                onClick={() => goToPage(index)}
              >
                {index + 1}
              </button>
            ))}
            <button aria-label="Next page" disabled={current === pages - 1} onClick={() => goToPage(current + 1)}>
              <ChevronRight size={17} />
            </button>
          </div>
        </nav>
      )}
      {!visible.length && (
        <div className="empty-state">
          <h2>{category === 'Favorites' && !query ? 'No favorites yet' : 'No matching templates'}</h2>
          <p>
            {category === 'Favorites' && !query
              ? 'Select the heart on a design to save it here.'
              : 'Try another style or search term.'}
          </p>
          <button
            onClick={() => {
              setCategory(all)
              setQuery('')
            }}
          >
            View all templates
          </button>
        </div>
      )}
      {preview && <Preview template={preview} onUseTemplate={onUseTemplate} onClose={() => setPreview(null)} />}
    </section>
  )
}
