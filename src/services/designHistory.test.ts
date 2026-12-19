import { describe, expect, it } from 'vitest'
import { collection } from '../data/collection'
import { historyReducer as reduce, initialHistory } from './designHistory'

const original = collection[0]
const start = initialHistory(original)
describe('design history', () => {
  it('groups a complete drag into a single reversible step', () => {
    let state = start
    for (let x = 1; x <= 80; x++) {
      state = reduce(state, {
        type: 'edit',
        group: 1,
        change: (t) => ({ ...t, elements: t.elements.map((e) => (e.id === 'name' ? { ...e, x } : e)) }),
      })
    }
    expect(state.past).toHaveLength(1)
    const undone = reduce(state, { type: 'undo' })
    expect(undone.present).toBe(original)
    expect(reduce(undone, { type: 'redo' }).present).toBe(state.present)
  })
  it('discards redo when a new edit is made and clears both stacks for another design', () => {
    const edited = reduce(start, { type: 'edit', change: { ...original, name: 'First' } })
    const undone = reduce(edited, { type: 'undo' })
    const changed = reduce(undone, { type: 'edit', change: { ...original, name: 'Second' } })
    expect(reduce(changed, { type: 'redo' })).toBe(changed)
    expect(reduce(changed, { type: 'reset', template: collection[1] })).toEqual(initialHistory(collection[1]))
  })
  it('keeps history attached to the saved template without overwriting more recent edits', () => {
    const edited = reduce(start, { type: 'edit', change: { ...original, name: 'Changed' } })
    const saved = reduce(edited, { type: 'saved', previousId: original.id, id: 'custom-1' })
    expect(saved.present.name).toBe('Changed')
    expect(reduce(saved, { type: 'undo' }).present).toEqual({ ...original, id: 'custom-1' })
    expect(reduce(saved, { type: 'saved', previousId: original.id, id: 'other' })).toBe(saved)
  })
  it('bounds memory and preserves distinct actions', () => {
    let state = start
    for (let i = 0; i < 60; i++)
      state = reduce(state, { type: 'edit', change: (t) => ({ ...t, name: String(i) }) })
    expect(state.past).toHaveLength(50)
    expect(reduce(state, { type: 'undo' }).present.name).toBe('58')
  })
})
