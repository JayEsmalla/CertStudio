import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { Undo2, Redo2, Hand, Minus, Plus, Scan } from 'lucide-react'
import type { CertificateTemplate } from '../types/certificate'

type Controls = {
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  zoom: number
  setZoom: (value: number) => void
}
export const EditorControls = createContext<Controls | null>(null)
const levels = [50, 75, 100, 125, 150, 175, 200, 250, 300, 400]

export default function CanvasViewport({
  template,
  children,
}: {
  template: CertificateTemplate
  children: ReactNode
}) {
  const { undo, redo, canUndo, canRedo, zoom, setZoom } = useContext(EditorControls)!
  const index = levels.indexOf(zoom)
  const viewport = useRef<HTMLDivElement>(null)
  const [pan, setPan] = useState(false)
  const start = useRef<{ id: number; x: number; y: number } | null>(null)
  const center = useRef({ x: 0.5, y: 0.5 })
  const canPan = zoom > 100
  const panning = canPan && pan
  function zoomTo(next: number) {
    const node = viewport.current!
    center.current = {
      x: (node.scrollLeft + node.clientWidth / 2) / node.scrollWidth,
      y: (node.scrollTop + node.clientHeight / 2) / node.scrollHeight,
    }
    if (next <= 100) setPan(false)
    setZoom(next)
  }
  useLayoutEffect(() => {
    const node = viewport.current!
    node.scrollLeft = node.scrollWidth * center.current.x - node.clientWidth / 2
    node.scrollTop = node.scrollHeight * center.current.y - node.clientHeight / 2
  }, [zoom])
  return (
    <div
      className="canvas-view"
      style={{ '--sheet-ratio': template.width / template.height, '--sheet-scale': zoom + '%' } as CSSProperties}
    >
      <div className="view-tools" role="group" aria-label="Canvas controls">
        <button aria-label="Undo" title="Undo (Ctrl or ⌘ Z)" disabled={!canUndo} onClick={undo}>
          <Undo2 />
        </button>
        <button aria-label="Redo" title="Redo (Ctrl or ⌘ Shift Z)" disabled={!canRedo} onClick={redo}>
          <Redo2 />
        </button>
        <span className="view-divider" />
        <button aria-label="Zoom out" title="Zoom out" disabled={!index} onClick={() => zoomTo(levels[index - 1])}>
          <Minus />
        </button>
        <output aria-label="Canvas zoom">{zoom}%</output>
        <button
          aria-label="Zoom in"
          title="Zoom in"
          disabled={index === levels.length - 1}
          onClick={() => zoomTo(levels[index + 1])}
        >
          <Plus />
        </button>
        <button aria-label="Fit to view" title="Fit to view" onClick={() => zoomTo(100)}>
          <Scan />
        </button>
        <span className="view-divider" />
        <button
          aria-label="Pan canvas"
          title={canPan ? 'Drag to pan' : 'Zoom in to pan'}
          aria-pressed={panning}
          disabled={!canPan}
          onClick={() => setPan(!pan)}
        >
          <Hand />
        </button>
      </div>
      <div
        ref={viewport}
        className={'canvas-window' + (panning ? ' panning' : '') + (canPan ? ' magnified' : '')}
        onPointerDownCapture={(e) => {
          if (!panning || !e.isPrimary || e.button !== 0) return
          e.preventDefault()
          e.stopPropagation()
          const node = e.currentTarget
          node.setPointerCapture(e.pointerId)
          start.current = { id: e.pointerId, x: node.scrollLeft + e.clientX, y: node.scrollTop + e.clientY }
        }}
        onPointerMove={(e) => {
          const origin = start.current
          if (!origin || origin.id !== e.pointerId) return
          e.currentTarget.scrollLeft = origin.x - e.clientX
          e.currentTarget.scrollTop = origin.y - e.clientY
        }}
        onLostPointerCapture={() => {
          start.current = null
        }}
      >
        <div className="canvas-sheet">{children}</div>
      </div>
    </div>
  )
}
