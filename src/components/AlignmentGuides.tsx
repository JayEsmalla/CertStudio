import { createContext, useContext, useState } from 'react'
import type { CertificateElement, CertificateTemplate } from '../types/certificate'
import { snapPosition, type Guides } from '../utils/snapping'

export const SnapEnabled = createContext(true)

export function useAlignment(template: CertificateTemplate) {
  const enabled = useContext(SnapEnabled)
  const [guides, setGuides] = useState<Guides | null>(null)
  const clear = () => setGuides(null)
  function align(element: CertificateElement, screenWidth: number, bypass: boolean) {
    if (!enabled || bypass) {
      clear()
      return { x: element.x, y: element.y }
    }
    const { x, y, guides } = snapPosition(template, element, screenWidth)
    setGuides(guides)
    return { x, y }
  }
  const lines = enabled && guides && (
    <div aria-hidden="true" className="alignment-guides">
      {guides.x != null && (
        <i className="vertical-guide" style={{ left: (100 * guides.x) / template.width + '%' }} />
      )}
      {guides.y != null && (
        <i className="horizontal-guide" style={{ top: (100 * guides.y) / template.height + '%' }} />
      )}
    </div>
  )
  return { align, lines, clear }
}
