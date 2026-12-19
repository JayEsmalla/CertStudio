import { useEffect, useReducer, useRef, type SetStateAction } from 'react'
import { historyReducer, initialHistory } from '../services/designHistory'
import type { CertificateTemplate } from '../types/certificate'

export function useDesignHistory(template: CertificateTemplate, active: boolean) {
  const [history, dispatch] = useReducer(historyReducer, template, initialHistory)
  const counter = useRef(0)
  const gesture = useRef<number | undefined>(undefined)
  const typing = useRef<{ target: Element; time: number; group: number } | null>(null)
  const undo = () => dispatch({ type: 'undo' })
  const redo = () => dispatch({ type: 'redo' })
  useEffect(() => {
    if (!active) return
    function begin() {
      typing.current = null
      gesture.current = ++counter.current
    }
    function end() {
      gesture.current = undefined
    }
    function key(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || document.querySelector('dialog[open]')) return
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      if (event.target instanceof HTMLInputElement && event.target.type === 'number') return
      event.preventDefault()
      if (gesture.current !== undefined) return
      typing.current = null
      dispatch({ type: key === 'y' || event.shiftKey ? 'redo' : 'undo' })
    }
    window.addEventListener('pointerdown', begin, true)
    window.addEventListener('pointerup', end, true)
    window.addEventListener('pointercancel', end, true)
    window.addEventListener('blur', end)
    window.addEventListener('keydown', key)
    return () => {
      end()
      typing.current = null
      window.removeEventListener('pointerdown', begin, true)
      window.removeEventListener('pointerup', end, true)
      window.removeEventListener('pointercancel', end, true)
      window.removeEventListener('blur', end)
      window.removeEventListener('keydown', key)
    }
  }, [active])
  function edit(change: SetStateAction<CertificateTemplate>) {
    let group = gesture.current
    const target = document.activeElement
    if (
      group === undefined &&
      (target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLInputElement && !['checkbox', 'file'].includes(target.type)))
    ) {
      const now = performance.now()
      const last = typing.current
      group = last && target === last.target && now - last.time < 750 ? last.group : ++counter.current
      typing.current = { target, time: now, group }
    }
    dispatch({ type: 'edit', change, group })
  }
  return {
    template: history.present,
    edit,
    dispatch,
    controls: { undo, redo, canUndo: !!history.past.length, canRedo: !!history.future.length },
  }
}
