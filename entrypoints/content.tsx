import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { labels, type Task } from '../ai'
import '../panel.css'
import { record } from '../speech'

type Cue = { text: string; at: number; context?: string[] }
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
      el.pause()
      setRecording(false)
      const text = await send('transcribe', { data })
      const cue = { text, at }
      setLines((prev) => [...prev.slice(-7), cue])
      freeze(cue)
    } catch (e) {
      report((e as Error).message)
    } finally {
      wait(false)
      setRecording(false)
    }
  }
  const [lines, setLines] = useState<Cue[]>([])
  const [selected, select] = useState<Cue>()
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
      setLines((prev) =>
        prev.at(-1)?.text === text
          ? prev
          : [
              ...prev.slice(-7),
              { text, at, context: prev.slice(-5).map((l) => l.text) },
            ],
      )
    }, 250)
    return () => clearInterval(timer)
  }, [])
  function freeze(cue: Cue) {
    player()?.pause()
    select(cue)
    edit('')
    report('')
  }
  async function run(action: Task) {
    if (!text || busy) return
    const cue = {
      text,
      context: current?.context || [],
      at: current?.at ?? player()?.currentTime ?? 0,
    }
    freeze(cue)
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
  const rows =
    tab === 'Vocabulário'
      ? words
      : [...history]
          .reverse()
          .filter((r) => tab === 'Histórico' || r.text === text)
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
          <div className="line">
            {current?.text ||
              'Ative as legendas em inglês no player ou digite um trecho abaixo.'}
          </div>
          <div className="bar">
            {selected ? (
              <button
                onClick={() => {
                  select(undefined)
                  edit('')
                  void player()?.play()
                }}
              >
                Continuar vídeo
              </button>
            ) : (
              <button
                disabled={!current}
                onClick={() => current && freeze(current)}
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
          <details>
            <summary>Legendas recentes</summary>
            {lines.map((l, i) => (
              <button key={i} onClick={() => freeze(l)}>
                {l.text}
              </button>
            ))}
          </details>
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
