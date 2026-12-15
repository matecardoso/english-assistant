import { useLayoutEffect, useRef, useState } from 'react'
import { excerpt, type Cue } from './transcript'

export function Transcript({
  lines,
  onPick,
}: {
  lines: Cue[]
  onPick: (cue: Cue) => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [snapshot, hold] = useState<Cue[]>()
  const visible = snapshot || lines
  useLayoutEffect(() => {
    const el = ref.current
    if (!snapshot && el) el.scrollTop = el.scrollHeight
  }, [visible, snapshot])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    function pick() {
      if (!el) return
      const cue = excerpt(visible, el.selectionStart, el.selectionEnd)
      if (cue) onPick(cue)
    }
    el.addEventListener('select', pick)
    return () => el.removeEventListener('select', pick)
  }, [visible, onPick])
  return (
    <>
      <textarea
        ref={ref}
        aria-label="Transcrição em inglês"
        readOnly
        rows={6}
        placeholder="Ative as legendas em inglês no YouTube. Selecione uma palavra ou frase aqui para estudar."
        value={visible.map((l) => l.text).join('\n')}
        onPointerDown={() => hold(visible)}
        onWheel={() => hold(visible)}
        onFocus={() => hold(visible)}
        onBlur={() => hold(undefined)}
        onPointerUp={(e) => {
          if (e.currentTarget.selectionStart === e.currentTarget.selectionEnd)
            hold(undefined)
        }}
      />
      {snapshot && (
        <button
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => hold(undefined)}
        >
          Acompanhar ao vivo
        </button>
      )}
    </>
  )
}
