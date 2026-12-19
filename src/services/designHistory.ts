import type { SetStateAction } from 'react'
import type { CertificateTemplate } from '../types/certificate'

export type HistoryState = {
  past: CertificateTemplate[]
  present: CertificateTemplate
  future: CertificateTemplate[]
  group?: number
}

type Action =
  | { type: 'reset'; template: CertificateTemplate }
  | { type: 'saved'; id: string; previousId: string }
  | { type: 'undo' | 'redo' }
  | { type: 'edit'; change: SetStateAction<CertificateTemplate>; group?: number }

export function initialHistory(present: CertificateTemplate): HistoryState {
  return { past: [], present, future: [] }
}

// Templates share immutable layers and image sources. Never copy the recipient list into history.
export function historyReducer(state: HistoryState, action: Action): HistoryState {
  const { past, present, future } = state
  switch (action.type) {
    case 'reset':
      return initialHistory(action.template)
    case 'saved': {
      if (present.id !== action.previousId) return state
      const relabel = (template: CertificateTemplate) => ({ ...template, id: action.id })
      return { past: past.map(relabel), present: relabel(present), future: future.map(relabel) }
    }
    case 'undo':
      return past.length
        ? { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] }
        : state
    case 'redo':
      return future.length ? { past: [...past, present], present: future[0], future: future.slice(1) } : state
    case 'edit': {
      const next = typeof action.change === 'function' ? action.change(present) : action.change
      if (next === present || next.id !== present.id) return state
      const grouped = action.group !== undefined && state.group === action.group
      return {
        past: grouped ? past : [...past.slice(-49), present],
        present: next,
        future: [],
        group: action.group,
      }
    }
  }
}
