export type Cue = {
  text: string
  at: number
  context?: string[]
  source?: string
}
export type Mode = 'immersion' | 'live'

export function appendCue(lines: Cue[], text: string, at: number) {
  const last = lines.at(-1)
  if (last?.text === text && at >= last.at && at - last.at < 30) return lines
  const growing =
    last &&
    at >= last.at &&
    at - last.at < 5 &&
    text.startsWith(last.text + ' ')
  const previous = growing ? lines.slice(0, -1) : lines
  return [
    ...previous.slice(-299),
    {
      text,
      at: growing ? last.at : at,
      context: previous.slice(-5).map((line) => line.text),
    },
  ]
}

export function excerpt(
  lines: Cue[],
  start: number,
  end: number,
): Cue | undefined {
  const all = lines.map((line) => line.text).join('\n')
  const raw = all.slice(start, end)
  const text = raw.trim().replace(/\s+/g, ' ')
  if (!text) return
  const first = all.slice(0, start + raw.search(/\S/)).split('\n').length - 1
  const last = all.slice(0, start + raw.trimEnd().length).split('\n').length - 1
  const line = lines[first]
  if (!line) return
  return {
    text,
    at: line.at,
    context: line.context,
    source: lines
      .slice(first, last + 1)
      .map((l) => l.text)
      .join(' '),
  }
}
