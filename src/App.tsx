import { useConfirmation } from './components/Confirmation'
import { upgradeStudioArtwork } from './data/collection'
import {
  ArrowRight,
  Check,
  Download,
  Images,
  LayoutGrid,
  PencilRuler,
  PenTool,
  Plus,
  Save,
  Settings2,
  SlidersHorizontal,
  Users,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import StorageManager from './components/StorageManager'
import TemplateGallery, { favoritesKey } from './components/TemplateGallery'
import { uploadedNameField } from './services/uploadTemplate'
import { defaultTemplate, starterTemplates } from './data/templates'
import {
  clearProject,
  deleteCustomTemplate,
  loadCustomTemplates,
  loadProject,
  saveCustomTemplate,
  saveProject,
  type PersistedWorkflowStep,
  type ProjectBackup,
} from './services/projectStorage'
import { emptyRecipientDataset } from './types/recipients'
import type { CertificateTemplate } from './types/certificate'
import type { RecipientDataset } from './types/recipients'

const ImagesPanel = lazy(() => import('./components/ImagesPanel'))
const NamePlacementPanel = lazy(() => import('./components/NamePlacementPanel'))
const CertificateEditor = lazy(() => import('./components/CertificateEditor'))
const GeneratePanel = lazy(() => import('./components/GeneratePanel'))
const QuickCustomizePanel = lazy(() => import('./components/QuickCustomizePanel'))
const RecipientsPanel = lazy(() => import('./components/RecipientsPanel'))

type WorkflowStep = PersistedWorkflowStep

type SaveState = 'loading' | 'saving' | 'saved' | 'error'

const steps = [
  { id: 'templates', label: 'Templates', icon: LayoutGrid },
  { id: 'editor', label: 'Editor', icon: PencilRuler },
  { id: 'recipients', label: 'Recipients', icon: Users },
  { id: 'generate', label: 'Export', icon: Download },
] as const

// IndexedDB adds asset IDs on hydration. Compare the rendered images themselves.
const designSnapshot = (template: CertificateTemplate) =>
  JSON.stringify(template, (key, value) => (key === 'assetId' ? undefined : value))

const cloneTemplate = (template: CertificateTemplate): CertificateTemplate => structuredClone(template)

export default function App() {
  const confirmAction = useConfirmation()
  const [activeStep, setActiveStep] = useState<WorkflowStep>('templates')
  const [editorMode, setEditorMode] = useState<'quick' | 'images' | 'advanced'>('quick')
  const [selectedTemplate, setSelectedTemplate] = useState<CertificateTemplate>(() =>
    cloneTemplate(defaultTemplate),
  )
  const [recipients, setRecipients] = useState<RecipientDataset>(emptyRecipientDataset)
  const [customTemplates, setCustomTemplates] = useState<CertificateTemplate[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('loading')
  const [templateNotice, setTemplateNotice] = useState('')
  const [galleryKey, setGalleryKey] = useState(0)
  const [storageOpen, setStorageOpen] = useState(false)
  const [autosaveEnabled, setAutosaveEnabled] = useState(true)
  const [externalUpdate, setExternalUpdate] = useState(false)
  const tabId = useRef(
    typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  )
  const channelRef = useRef<BroadcastChannel | null>(null)

  const availableTemplates = useMemo(() => [...starterTemplates, ...customTemplates], [customTemplates])
  const customTemplateIds = useMemo(() => customTemplates.map((template) => template.id), [customTemplates])
  const currentProject = useMemo<ProjectBackup['project']>(
    () => ({ activeStep, template: selectedTemplate, recipients }),
    [activeStep, recipients, selectedTemplate],
  )

  useEffect(() => {
    let cancelled = false
    void Promise.all([loadProject(), loadCustomTemplates()])
      .then(([project, templates]) => {
        if (cancelled) return
        setCustomTemplates(templates.map(upgradeStudioArtwork))
        if (project) {
          setActiveStep(project.activeStep)
          setSelectedTemplate(upgradeStudioArtwork(project.template))
          setRecipients(project.recipients)
        }
        setSaveState('saved')
      })
      .catch(() => {
        if (!cancelled) setSaveState('error')
      })
      .finally(() => {
        if (!cancelled) setHydrated(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel('certstudio-project')
    channelRef.current = channel
    channel.onmessage = (event) => {
      const message = event.data as { type?: string; tabId?: string }
      if (message?.type === 'saved' && message.tabId !== tabId.current) {
        setExternalUpdate(true)
        setAutosaveEnabled(false)
      }
    }
    return () => {
      channel.close()
      channelRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!hydrated || !autosaveEnabled || externalUpdate) return
    setSaveState('saving')
    const timeout = window.setTimeout(() => {
      void saveProject(currentProject)
        .then((receipt) => {
          setSaveState('saved')
          channelRef.current?.postMessage({
            type: 'saved',
            tabId: tabId.current,
            revision: receipt.revision,
            updatedAt: receipt.updatedAt,
          })
        })
        .catch(() => setSaveState('error'))
    }, 750)
    return () => window.clearTimeout(timeout)
  }, [autosaveEnabled, currentProject, externalUpdate, hydrated])

  useEffect(() => {
    if (!hydrated || !autosaveEnabled || externalUpdate) return
    const flush = () => {
      if (document.visibilityState === 'hidden') void saveProject(currentProject).catch(() => undefined)
    }
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', flush)
    }
  }, [autosaveEnabled, currentProject, externalUpdate, hydrated])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [activeStep, editorMode])

  const useTemplate = async (template: CertificateTemplate) => {
    const original = availableTemplates.find((item) => item.id === selectedTemplate.id)
    if (
      (!original || designSnapshot(original) !== designSnapshot(selectedTemplate)) &&
      !(await confirmAction(
        'Replace current design?',
        'Unsaved design changes will be lost. Your recipient list will stay.',
        'Replace design',
      ))
    )
      return
    setSelectedTemplate(cloneTemplate(template))
    setEditorMode('quick')
    setActiveStep('editor')
  }

  const restoreProject = (project: ProjectBackup['project']) => {
    setActiveStep(project.activeStep)
    setEditorMode('quick')
    setSelectedTemplate(upgradeStudioArtwork(cloneTemplate(project.template)))
    setRecipients(structuredClone(project.recipients))
    setExternalUpdate(false)
    setAutosaveEnabled(true)
  }

  const resetInMemoryProject = () => {
    setSelectedTemplate(cloneTemplate(defaultTemplate))
    setRecipients(structuredClone(emptyRecipientDataset))
    setEditorMode('quick')
    setActiveStep('templates')
    setTemplateNotice('')
    setExternalUpdate(false)
  }

  const startNewProject = async () => {
    if (
      (recipients.rows.length || designSnapshot(defaultTemplate) !== designSnapshot(selectedTemplate)) &&
      !(await confirmAction(
        'Start a new project?',
        'This clears the current design and recipients. Saved templates will stay.',
        'Start new project',
      ))
    )
      return
    void clearProject().catch(() => setSaveState('error'))
    resetInMemoryProject()
    setGalleryKey((k) => k + 1)
  }

  const saveDesignToLibrary = async () => {
    const isExistingCustom = customTemplateIds.includes(selectedTemplate.id)
    const template: CertificateTemplate = {
      ...cloneTemplate(selectedTemplate),
      id: isExistingCustom ? selectedTemplate.id : `custom-${Date.now()}`,
      description: selectedTemplate.description || 'Custom certificate template saved in CertStudio.',
    }
    try {
      await saveCustomTemplate(template)
      setCustomTemplates((current) =>
        [...current.filter((item) => item.id !== template.id), template].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      )
      setSelectedTemplate(template)
      setTemplateNotice(isExistingCustom ? 'Template updated.' : 'Template saved to your library.')
      window.setTimeout(() => setTemplateNotice(''), 2500)
    } catch {
      setTemplateNotice('Could not save this template locally.')
    }
  }

  const removeCustomTemplate = async (template: CertificateTemplate) => {
    if (
      !(await confirmAction(
        'Delete template?',
        '“' + template.name + '” will be removed from your library.',
        'Delete template',
      ))
    )
      return
    try {
      await deleteCustomTemplate(template.id)
      setCustomTemplates((current) => current.filter((item) => item.id !== template.id))
    } catch {
      setTemplateNotice('Could not delete this template.')
    }
  }

  if (!hydrated)
    return (
      <div className="storage-loading">
        <div className="brand-mark">C</div>
        <strong>Restoring your CertStudio workspace…</strong>
      </div>
    )

  const previewRecipient = recipients.rows.find((row) => row.enabled)?.values
  const placementField = uploadedNameField(selectedTemplate)
  const hasQuickMode = Boolean(placementField || selectedTemplate.quickFields?.length)
  const mode = !hasQuickMode && editorMode === 'quick' ? 'advanced' : editorMode
  const saveLabel = saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Storage issue' : 'Saved locally'
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <button className="brand" onClick={() => setActiveStep('templates')}>
            <img src="/mark.svg" alt="" />
            CertStudio
          </button>
          <nav className="workflow-nav" aria-label="Certificate workflow">
            {steps.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                onClick={() => setActiveStep(id)}
                aria-current={activeStep === id ? 'step' : undefined}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
          <div className="header-actions">
            <button
              className={`save-state ${saveState}`}
              onClick={() => setStorageOpen(true)}
              title="Storage & recovery"
            >
              <span>
                {autosaveEnabled && saveState === 'saved' && <Check size={14} />}{' '}
                {autosaveEnabled ? saveLabel : 'Autosave off'}
              </span>
              <Settings2 size={19} />
              <span className="sr-only">Storage & recovery</span>
            </button>
            <button className="primary-action" onClick={startNewProject}>
              <Plus size={18} />
              New project
            </button>
          </div>
        </div>
      </header>
      {templateNotice && (
        <div role="status" className="template-notice">
          {templateNotice}
        </div>
      )}
      {externalUpdate && (
        <div className="external-update-banner" role="alert">
          Another tab saved this project.{' '}
          <button type="button" onClick={() => window.location.reload()}>
            Reload latest
          </button>
          <button
            type="button"
            onClick={() => {
              setExternalUpdate(false)
              setAutosaveEnabled(true)
            }}
          >
            Keep this tab
          </button>
        </div>
      )}

      <main className="app-main">
        {activeStep === 'editor' && (
          <div className="stage-header">
            <h2>{selectedTemplate.name || 'Untitled'}</h2>
            <div className="editor-modes" role="group" aria-label="Editor mode">
              {hasQuickMode && (
                <button aria-pressed={mode === 'quick'} onClick={() => setEditorMode('quick')}>
                  <SlidersHorizontal size={16} />
                  {placementField ? 'Position names' : 'Quick setup'}
                </button>
              )}
              <button aria-pressed={mode === 'images'} onClick={() => setEditorMode('images')}>
                <Images size={16} />
                Logos &amp; images
              </button>
              <button aria-pressed={mode === 'advanced'} onClick={() => setEditorMode('advanced')}>
                <PenTool size={16} />
                Advanced editor
              </button>
            </div>
            <div className="stage-actions">
              <button onClick={() => void saveDesignToLibrary()}>
                <Save size={16} />
                Save template
              </button>

              <button className="primary-action" onClick={() => setActiveStep('recipients')}>
                Recipients <ArrowRight size={17} />
              </button>
            </div>
          </div>
        )}
        <Suspense
          fallback={
            <div className="workflow-loading" role="status">
              Loading workspace…
            </div>
          }
        >
          {activeStep === 'templates' && (
            <TemplateGallery
              key={galleryKey}
              templates={availableTemplates}
              customTemplateIds={customTemplateIds}
              onUseTemplate={useTemplate}
              onDeleteTemplate={(template) => void removeCustomTemplate(template)}
            />
          )}
          {activeStep === 'editor' && editorMode === 'quick' && placementField && (
            <NamePlacementPanel
              template={selectedTemplate}
              field={placementField}
              dataset={recipients}
              onChange={setSelectedTemplate}
              onRecipients={() => setActiveStep('recipients')}
            />
          )}
          {activeStep === 'editor' &&
          !placementField &&
          editorMode === 'quick' &&
          selectedTemplate.quickFields?.length ? (
            <QuickCustomizePanel
              recipient={previewRecipient}
              template={selectedTemplate}
              onChange={setSelectedTemplate}
            />
          ) : null}
          {activeStep === 'editor' && mode === 'images' && (
            <ImagesPanel template={selectedTemplate} onChange={setSelectedTemplate} recipient={previewRecipient} />
          )}
          {activeStep === 'editor' && mode === 'advanced' && (
            <CertificateEditor template={selectedTemplate} onChange={setSelectedTemplate} />
          )}
          {activeStep === 'recipients' && (
            <RecipientsPanel
              template={selectedTemplate}
              dataset={recipients}
              onChange={setRecipients}
              onEditor={() => {
                setEditorMode('quick')
                setActiveStep('editor')
              }}
              onContinue={() => setActiveStep('generate')}
            />
          )}
          {activeStep === 'generate' && (
            <GeneratePanel
              template={selectedTemplate}
              dataset={recipients}
              onBack={() => setActiveStep('recipients')}
            />
          )}
        </Suspense>
      </main>

      <StorageManager
        open={storageOpen}
        onClose={() => setStorageOpen(false)}
        project={currentProject}
        autosaveEnabled={autosaveEnabled}
        onAutosaveChange={(enabled) => {
          setAutosaveEnabled(enabled)
          if (enabled) setExternalUpdate(false)
        }}
        onRestore={restoreProject}
        onClear={() => {
          resetInMemoryProject()
          setCustomTemplates([])
          setGalleryKey((k) => k + 1)
          try {
            localStorage.removeItem(favoritesKey)
          } catch {
            /* Storage unavailable */
          }
          setAutosaveEnabled(false)
        }}
      />
    </div>
  )
}
