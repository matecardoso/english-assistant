import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import {
  type Config,
  type Settings,
  labels,
  origin,
  presets,
  tasks,
} from '../../ai'
import './style.css'

function Options({ initial }: { initial: Partial<Settings> }) {
  const [settings, set] = useState(initial)
  const [status, report] = useState('')
  async function save() {
    try {
      const origins = [
        ...new Set(
          Object.values(settings)
            .filter(Boolean)
            .map((c) => origin(c.base)),
        ),
      ]
      if (origins.length && !(await chrome.permissions.request({ origins })))
        throw Error('Permissão recusada.')
      await chrome.storage.local.setAccessLevel({
        accessLevel: 'TRUSTED_CONTEXTS',
      })
      await chrome.storage.local.set({
        settings: Object.fromEntries(
          Object.entries(settings).filter(([, c]) => c),
        ),
      })
      report('Configurações salvas.')
    } catch (e) {
      report((e as Error).message)
    }
  }
  return (
    <main className="max-w-5xl mx-auto p-8">
      <p className="font-bold text-teal-700">English Assistant</p>
      <h1 className="text-3xl font-bold mt-3">Modelos de IA</h1>
      <p className="my-4">
        Escolha um modelo por tarefa. Ao usar um servidor externo, ele recebe o
        trecho e as legendas recentes. O tutor também recebe suas perguntas e as
        últimas interações. As chaves ficam neste navegador, sem criptografia
        adicional.
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {tasks.map((task) => {
          const c = settings[task]
          function change(value?: Config) {
            set({ ...settings, [task]: value })
            report('')
          }
          return (
            <section
              key={task}
              className="bg-white rounded-2xl p-5 grid gap-4 content-start shadow-sm"
            >
              <h2 className="font-bold text-xl">{labels[task]}</h2>
              <label>
                Provedor
                <select
                  value={c?.provider || ''}
                  onChange={(e) => {
                    const provider = e.target.value as Config['provider']
                    change(
                      provider
                        ? {
                            provider,
                            base: presets[provider][0],
                            model: presets[provider][1],
                            key: '',
                          }
                        : undefined,
                    )
                  }}
                >
                  <option value="">Desativado</option>
                  {Object.keys(presets).map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              {c && (
                <>
                  <label>
                    Modelo
                    <input
                      value={c.model}
                      onChange={(e) => change({ ...c, model: e.target.value })}
                    />
                  </label>
                  <label>
                    URL base
                    <input
                      readOnly={c.provider !== 'Personalizado'}
                      value={c.base}
                      onChange={(e) => change({ ...c, base: e.target.value })}
                    />
                  </label>
                  <label>
                    Chave de API
                    <input
                      type="password"
                      autoComplete="off"
                      value={c.key}
                      onChange={(e) => change({ ...c, key: e.target.value })}
                    />
                  </label>
                  {task === 'translate' && (
                    <button
                      className="text-teal-700"
                      onClick={() => {
                        set({ translate: c, explain: c, chat: c })
                        report('')
                      }}
                    >
                      Usar nas três tarefas
                    </button>
                  )}
                </>
              )}
            </section>
          )
        })}
      </div>
      <button
        className="bg-teal-800 text-white p-3 rounded-xl my-5 mr-4"
        onClick={save}
      >
        Salvar configurações
      </button>
      <span role="status">{status}</span>
      <p>
        Para estudar, abra um vídeo no YouTube e ative as legendas em inglês.
        Clique em “Estudar inglês” e selecione um trecho para começar.
      </p>
    </main>
  )
}
chrome.storage.local
  .get('settings')
  .then(({ settings }) =>
    createRoot(document.getElementById('root')!).render(
      <Options initial={settings || {}} />,
    ),
  )
