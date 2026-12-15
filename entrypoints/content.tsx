import { createRoot } from 'react-dom/client'
import { useEffect, useState, useRef } from 'react'
import { create } from 'zustand'
import { labels, type Task } from '../ai'
import '../panel.css'
import { record } from '../speech'

import { appendCue, type Cue, type Mode } from '../transcript'
import { Transcript } from '../TranscriptView'
type Row = Cue & {
  video: string
  action: Task
  result: string
  question?: string
}
const usePanel = create<{ open: boolean }>(() => ({ open: false }))
const player = () =>
  document.querySelector<HTMLVideoElement>('#movie_player video')
const videoId = () =>
  location.pathname === '/watch'
    ? new URL(location.href).searchParams.get('v')
    : ''
async function send(action: string, data = {}) {
  const response = await chrome.runtime.sendMessage({ action, ...data })
  if (response.error) throw Error(response.error)
  return response.value
}
function Panel() {
  const open = usePanel((s) => s.open)
  const [video, setVideo] = useState(videoId())
  useEffect(() => {
    const timer = setInterval(() => setVideo(videoId()), 400)
    return () => clearInterval(timer)
  }, [])
  if (!video) return null
  return open ? (
    <Study key={video} video={video} />
  ) : (
    <button
      className="launch"
      onClick={() => usePanel.setState({ open: true })}
    >
      Aa　Estudar inglês
    </button>
  )
}
function Study({ video }: { video: string }) {
  const [controller] = useState(() => new AbortController())
  const [recording, setRecording] = useState(false)
  useEffect(() => () => controller.abort(), [controller])
  async function listen() {
    const el = player()
    if (!el || el.closest('.ad-showing'))
      return report('Abra o vídeo e aguarde o fim do anúncio.')
    const at = el.currentTime
    report('')
    wait(true)
    setRecording(true)
    try {
      await el.play()
      controller.signal.throwIfAborted()
      const data = await record(el, controller.signal)
      if (videoId() !== video || el.closest('.ad-showing')) return

      setRecording(false)
      const text = await send('transcribe', { data })
      const cue = { text, at }
      setLines((prev) => [...prev.slice(-299), cue])
      freeze(cue)
    } catch (e) {
      report((e as Error).message)
    } finally {
      wait(false)
      setRecording(false)
    }
  }
  const [mode, setMode] = useState<Mode>()
  const [translations, store] = useState<Map<Cue, string>>(new Map())
  const [liveError, fail] = useState('')
  const [pending, setPending] = useState(false)
  const queue = useRef<Cue[]>([])
  const inFlight = useRef<Cue | undefined>(undefined)
  const active = useRef(false)
  const completed = useRef(new WeakSet<Cue>())
  const generation = useRef(0)
  const latest = useRef<Cue | undefined>(undefined)
  const [lines, setLines] = useState<Cue[]>([])
  const [selected, select] = useState<Cue & { translation?: string }>()
  const [manual, edit] = useState('')
  const [question, ask] = useState('')
  const [history, update] = useState<Row[]>([])
  const [words, save] = useState<Row[]>([])
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const [tab, show] = useState('Estudar')
  const [term, define] = useState('')
  const current = selected || lines.at(-1)
  const text = manual.trim() || current?.text || ''
  const newest = lines.at(-1)
  useEffect(() => {
    send('mode')
      .then(setMode)
      .catch((e) => report(e.message))
  }, [])
  async function switchMode(next: Mode) {
    generation.current++
    queue.current = []
    latest.current = undefined
    inFlight.current = undefined
    fail('')
    setPending(false)
    setMode(next)
    try {
      await send('mode', { mode: next })
    } catch (e) {
      report((e as Error).message)
    }
  }
  async function drain() {
    if (active.current) return
    active.current = true
    while (queue.current.length && !controller.signal.aborted) {
      const cue = queue.current.shift()!
      inFlight.current = cue
      const id = generation.current
      setPending(true)
      try {
        const result = await send('translate', {
          ...cue,
          video,
          automatic: true,
        })
        if (id !== generation.current || controller.signal.aborted) continue
        completed.current.add(cue)
        store(
          (prev) => new Map([...Array.from(prev).slice(-299), [cue, result]]),
        )
      } catch (e) {
        if (id !== generation.current) continue
        queue.current = []
        fail((e as Error).message)
      }
    }
    inFlight.current = undefined
    active.current = false
    setPending(false)
  }
  useEffect(() => {
    if (mode !== 'live' || !newest || liveError) return
    const prior = latest.current
    latest.current = newest
    if (
      prior &&
      prior !== newest &&
      prior.at !== newest.at &&
      !completed.current.has(prior) &&
      !queue.current.includes(prior) &&
      prior !== inFlight.current
    ) {
      queue.current.push(prior)
      void drain()
    }
    const timer = setTimeout(() => {
      if (
        completed.current.has(newest) ||
        queue.current.includes(newest) ||
        inFlight.current === newest
      )
        return
      queue.current.push(newest)
      void drain()
    }, 800)
    return () => clearTimeout(timer)
  }, [mode, newest, liveError])
  async function refresh() {
    update(await send('history', { video }))
    save(await send('words'))
  }
  useEffect(() => {
    refresh().catch((e) => report(e.message))
    const timer = setInterval(() => {
      const el = player()
      if (!el || videoId() !== video || el.closest('.ad-showing')) return
      const text = Array.from(
        document.querySelectorAll('#movie_player .ytp-caption-segment'),
        (s) => s.textContent,
      )
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      if (!text) return
      const at = el.currentTime
      setLines((prev) => appendCue(prev, text, at))
    }, 250)
    return () => clearInterval(timer)
  }, [])
  function freeze(cue: Cue) {
    if (selected?.text !== cue.text || selected?.at !== cue.at) ask('')
    select(cue)
    edit('')
    report('')
  }
  async function run(action: Task) {
    if (!text || busy) return
    const cue = {
      text,
      source: manual.trim() ? undefined : current?.source,
      translation:
        current && !manual.trim()
          ? (selected?.translation ?? translations.get(current))
          : undefined,
      context: current?.context || [],
      at: current?.at ?? player()?.currentTime ?? 0,
    }
    select(cue)
    edit('')
    report('')
    wait(true)
    try {
      await send(action, {
        video,
        ...cue,
        question: action === 'chat' ? question.trim() : undefined,
      })
      if (action === 'chat') ask('')
      await refresh()
    } catch (e) {
      report((e as Error).message)
    } finally {
      wait(false)
    }
  }
  function jump(at: number) {
    const el = player()
    if (el) {
      el.currentTime = at
      void el.play()
    }
    select(undefined)
    edit('')
    show('Estudar')
  }
  const liveLines = lines.filter((l) => translations.has(l))
  const rows =
    tab === 'Vocabulário'
      ? words
      : [...history]
          .reverse()
          .filter(
            (r) =>
              tab === 'Histórico' || (r.text === text && r.at === current?.at),
          )
  return (
    <aside>
      <header>
        <strong>English Assistant</strong>
        <button onClick={() => send('options')}>Configurar</button>
        <button
          aria-label="Recolher"
          onClick={() => usePanel.setState({ open: false })}
        >
          −
        </button>
      </header>
      <nav>
        {['Estudar', 'Histórico', 'Vocabulário'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => show(t)}>
            {t}
          </button>
        ))}
      </nav>
      {tab === 'Estudar' && (
        <>
          <div className="bar" aria-label="Modo de estudo">
            <button
              disabled={!mode || mode === 'immersion'}
              aria-pressed={mode === 'immersion'}
              onClick={() => switchMode('immersion')}
            >
              Imersão
            </button>
            <button
              disabled={!mode || mode === 'live'}
              aria-pressed={mode === 'live'}
              onClick={() => switchMode('live')}
            >
              Tradução ao vivo
            </button>
          </div>
          <small>
            {mode === 'live'
              ? 'O provedor recebe as legendas automaticamente. Pode haver cobrança por uso.'
              : 'Selecione um trecho e clique em Traduzir. O modo ao vivo envia legendas ao provedor e pode gerar custos.'}
          </small>
          <Transcript lines={lines} onPick={freeze} />
          {mode === 'live' && (
            <>
              <section className="live" aria-live="polite">
                {liveLines.slice(-3).map((l, i) => (
                  <div key={i}>
                    <small>{l.text}</small>
                    <div>{translations.get(l)}</div>
                  </div>
                ))}
                {pending && <small>Traduzindo…</small>}
              </section>
              {liveError && (
                <div role="alert">
                  {liveError}{' '}
                  <button
                    onClick={() => {
                      latest.current = undefined
                      fail('')
                    }}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
            </>
          )}
          {selected && (
            <div className="line">
              <small>Trecho selecionado</small>
              <div>{selected.text}</div>
            </div>
          )}
          <div className="bar">
            {selected ? (
              <button
                onClick={() => {
                  select(undefined)
                  edit('')
                  ask('')
                }}
              >
                Limpar seleção
              </button>
            ) : (
              <button
                disabled={!current}
                onClick={() => {
                  player()?.pause()
                  if (current) freeze(current)
                }}
              >
                Pausar e fixar
              </button>
            )}
            {current && (
              <button onClick={() => jump(current.at)}>Repetir</button>
            )}
          </div>
          <button disabled={busy} onClick={listen}>
            {recording
              ? 'Gravando… pause para encerrar'
              : 'Transcrever 10 s com Whisper local'}
          </button>
          <input
            placeholder="Trecho ou expressão específica"
            value={manual}
            onChange={(e) => edit(e.target.value)}
          />
          <div className="bar">
            {(['translate', 'explain'] as const).map((t, i) => (
              <button
                className="primary"
                key={t}
                disabled={!text || busy}
                onClick={() => run(t)}
              >
                {i ? 'Explicar expressões' : 'Traduzir'}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (question.trim()) run('chat')
            }}
          >
            <input
              disabled={busy}
              placeholder="Pergunte ao tutor…"
              value={question}
              onChange={(e) => ask(e.target.value)}
            />
            <button disabled={!text || !question.trim() || busy}>Enviar</button>
          </form>
          {busy && (
            <p>{recording ? 'Capturando áudio…' : 'Consultando o modelo…'}</p>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
      {tab === 'Histórico' && rows.length > 0 && (
        <button
          disabled={busy}
          onClick={async () => {
            await send('clear', { video })
            await refresh()
          }}
        >
          Limpar histórico deste vídeo
        </button>
      )}
      {tab === 'Vocabulário' && (
        <input
          placeholder="Buscar no vocabulário"
          value={term}
          onChange={(e) => define(e.target.value)}
        />
      )}
      {!rows.length && tab !== 'Estudar' && <p>Nenhum registro ainda.</p>}
      {rows
        .filter(
          (r) =>
            tab !== 'Vocabulário' ||
            r.text.toLowerCase().includes(term.toLowerCase()),
        )
        .map((r, i) => (
          <article key={i}>
            <small>{labels[r.action]}</small>
            <strong>{r.text}</strong>
            {r.question && <p>{r.question}</p>}
            <p>{r.result}</p>
            <div className="bar">
              {r.video === video ? (
                <button onClick={() => jump(r.at)}>Rever trecho</button>
              ) : (
                <a
                  href={
                    'https://www.youtube.com/watch?v=' +
                    encodeURIComponent(r.video) +
                    '&t=' +
                    Math.floor(r.at)
                  }
                >
                  Abrir vídeo
                </a>
              )}
              {tab === 'Vocabulário' ? (
                <button
                  onClick={async () => {
                    await send('remove', { text: r.text })
                    await refresh()
                  }}
                >
                  Remover
                </button>
              ) : (
                <button
                  onClick={async () => {
                    await send('save', { item: r })
                    await refresh()
                  }}
                >
                  {words.some((w) => w.text === r.text) ? 'Salvo' : 'Salvar'}
                </button>
              )}
            </div>
          </article>
        ))}
    </aside>
  )
}

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    const ui = await createShadowRootUi(ctx, {
      name: 'english-assistant',
      position: 'inline',
      anchor: 'body',
      onMount(container) {
        for (const type of ['keydown', 'keyup', 'keypress'])
          container.addEventListener(type, (e) => e.stopPropagation())
        const root = createRoot(container)
        root.render(<Panel />)
        return root
      },
      onRemove: (root) => root?.unmount(),
    })
    ui.mount()
  },
})
