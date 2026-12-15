import { transcribe } from '../speech'
import Dexie from 'dexie'
import { answer, tasks, type Settings, type Task } from '../ai'

const db = new Dexie('EnglishAssistant')
db.version(1).stores({ history: '++id,video', words: '&text,time' })

async function handle(m: any) {
  if (m.action === 'mode') {
    if (m.mode === 'live' || m.mode === 'immersion')
      await chrome.storage.local.set({ mode: m.mode })
    return (await chrome.storage.local.get('mode')).mode === 'live'
      ? 'live'
      : 'immersion'
  }
  if (m.action === 'transcribe') return transcribe(m.data)
  if (m.action === 'options') return chrome.runtime.openOptionsPage()
  if (m.action === 'words')
    return db.table('words').orderBy('time').reverse().toArray()
  if (m.action === 'save')
    return db.table('words').put({ ...m.item, time: Date.now() })
  if (m.action === 'remove') return db.table('words').delete(m.text)
  const history = db.table('history')
  const rows = () =>
    history.where('video').equals(m.video).reverse().limit(60).toArray()
  if (m.action === 'history') return (await rows()).reverse()
  if (m.action === 'clear')
    return history.where('video').equals(m.video).delete()
  if (!tasks.includes(m.action)) throw Error('Tarefa inválida')
  const { settings } = await chrome.storage.local.get('settings')
  const thread =
    m.action === 'chat'
      ? await history
          .where('video')
          .equals(m.video)
          .reverse()
          .filter((row) => row.text === m.text && row.at === m.at)
          .limit(30)
          .toArray()
      : []
  const dialogue = thread
    .filter((row) => row.action === 'chat')
    .slice(0, 6)
    .reverse()
    .map(({ question, result }) => ({ question, result }))
  const input = JSON.stringify({
    contexto: m.context,
    trecho: m.text,
    fraseOriginal: m.source,
    traducao:
      thread.find((row) => row.action === 'translate')?.result ?? m.translation,
    dialogo: dialogue,
    pergunta: m.question,
  })
  const result = await answer(
    (settings as Settings)?.[m.action as Task],
    m.action,
    input,
  )
  if (m.automatic) return result
  await history.add({ ...m, result })
  return result
}

export default defineBackground(() => {
  chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
  chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage())
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return
    handle(message).then(
      (value) => respond({ value }),
      (error) => respond({ error: error.message }),
    )
    return true
  })
})
