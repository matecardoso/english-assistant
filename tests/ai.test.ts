import { it, expect } from 'vitest'
import { origin, presets, request } from '../ai'

for (const provider of Object.keys(presets) as (keyof typeof presets)[]) {
  it(provider, () => {
    const base = presets[provider][0] || 'https://example.org/v1'
    const r = request(
      { provider, model: 'test', base, key: 'secret-test' },
      'translate',
      'sample',
    )
    expect(r.url).toBe(
      base + (provider === 'Anthropic' ? '/messages' : '/chat/completions'),
    )
    expect(
      r.headers[provider === 'Anthropic' ? 'x-api-key' : 'Authorization'],
    ).toContain('secret-test')
    expect(r.body).not.toContain('secret-test')
    expect(JSON.parse(r.body).messages.at(-1).content).toBe('sample')
  })
}
it.each([
  'http://example.com',
  'file:///tmp',
  'https://user:pass@example.com',
  'https://example.com/?key=test',
])('rejects %s', (url) => {
  expect(() => origin(url)).toThrow()
})
it('limits local permissions', () =>
  expect(origin('http://localhost:11434/v1')).toBe('http://localhost/*'))
