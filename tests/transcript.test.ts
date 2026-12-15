import { expect, it } from 'vitest'
import { appendCue, excerpt } from '../transcript'

const first = appendCue([], 'And so my fellow Americans', 0)
const lines = appendCue(first, 'ask not what your country can do for you', 3)
it('uses the first timestamp and retains surrounding phrases across lines', () => {
  expect(excerpt(lines, 10, 34)).toMatchObject({
    text: 'fellow Americans ask not',
    at: 0,
    source: lines.map((l) => l.text).join(' '),
  })
})
it('preserves previous context for a selection starting after a newline', () => {
  expect(excerpt(lines, 26, 34)).toMatchObject({
    text: 'ask not',
    at: 3,
    context: [first[0]!.text],
  })
})
it('ignores whitespace', () => expect(excerpt(lines, 26, 27)).toBeUndefined())
it('consolidates growing captions without losing the start time', () => {
  const updated = appendCue(first, first[0]!.text + ' ask', 1)
  expect(updated).toHaveLength(1)
  expect(updated[0]!.at).toBe(0)
  expect(appendCue(updated, updated[0]!.text, 2)).toBe(updated)
})
it('preserves the selection when new captions arrive', () => {
  const selection = excerpt(lines, 27, 34)
  const next = appendCue(lines, 'ask what you can do for your country', 7)
  expect(selection?.text).toBe('ask not')
  expect(next).toHaveLength(3)
})
