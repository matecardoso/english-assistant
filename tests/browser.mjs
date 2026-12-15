import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
const mock = process.env.MOCK_CHROME === '1'
const path = resolve('.output/chrome-mv3')
const ctx = await chromium.launchPersistentContext('', {
  executablePath: process.env.CHROMIUM || chromium.executablePath(),
  headless: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--disable-extensions-except=' + path, '--load-extension=' + path],
})
ctx.setDefaultTimeout(6000)
const calls = []
const server = createServer(async (req, res) => {
  let body = ''
  for await (const chunk of req) body += chunk

  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') {
    res.end()
    return
  }
  res.setHeader('Content-Type', 'application/json')
  calls.push(JSON.parse(body))
  res.end(
    JSON.stringify({
      choices: [{ message: { content: 'Resposta ' + calls.length } }],
    }),
  )
})
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const worker = mock
    ? null
    : ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  page.on('pageerror', console.error)
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  if (mock) {
    await page.route('http://127.0.0.1:*/**', async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response })
    })
    await page.addInitScript(() => {
      let listener
      window.chrome = window.chrome || {}
      Object.assign(window.chrome, {
        runtime: {
          id: 'test',
          getURL: (path) => location.origin + path,
          onMessage: { addListener: (fn) => (listener = fn) },
          sendMessage: (m) =>
            new Promise((resolve) => listener(m, { id: 'test' }, resolve)),
        },
        action: { onClicked: { addListener: () => {} } },
        permissions: { contains: async () => true, request: async () => true },
        storage: {
          local: {
            setAccessLevel: async () => {},
            get: async () => JSON.parse(localStorage.settings || '{}'),
            set: async (data) => (localStorage.settings = JSON.stringify(data)),
          },
        },
      })
    })
    await page.route('https://www.youtube.com/**', (route) => {
      const file = new URL(route.request().url()).pathname
      if (file === '/watch') return route.fallback()
      return route.fulfill({ path: path + file })
    })
    await page.goto('https://www.youtube.com/options.html')
  } else await page.goto(new URL('options.html', worker.url()).href)
  await page.locator('select').first().selectOption('Personalizado')
  await page.getByLabel('Modelo', { exact: true }).fill('test')
  await page
    .getByLabel('URL base')
    .fill('http://127.0.0.1:' + server.address().port + '/v1')
  await click('Usar nas três tarefas')
  await click('Salvar configurações')
  await page.getByText('Configurações salvas.').waitFor()
  await ctx.route('https://www.youtube.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<meta charset="utf-8"><div id="movie_player"><video></video><span class="ytp-caption-segment">Break a leg!</span></div>' +
        (mock
          ? '<script src="/background.js"></script><script src="/content-scripts/content.js"></script>'
          : ''),
    }),
  )
  await page.goto('https://www.youtube.com/watch?v=fixture')
  await page.getByText(/Estudar inglês/).click()
  await page.getByText('Break a leg!', { exact: true }).first().waitFor()
  await click('Traduzir')
  await page.getByText('Resposta 1').waitFor()
  await click('Salvar')
  await click('Explicar expressões')
  await page.getByText('Resposta 2').waitFor()
  await page.getByPlaceholder('Pergunte ao tutor…').fill('É literal?')
  await click('Enviar')
  await page.getByText('Resposta 3').waitFor()
  assert.equal(calls.length, 3)
  assert.match(calls[2].messages[1].content, /É literal/)
  await page.reload()
  await page.getByText(/Estudar inglês/).click()
  await click('Histórico')
  await page.getByText('Resposta 3').waitFor()
  await page.evaluate(() => history.pushState({}, '', '/watch?v=other'))
  await page.getByText('Resposta 3').waitFor({ state: 'hidden' })
  await click('Histórico')
  await page.getByText('Nenhum registro ainda.').waitFor()
  await click('Vocabulário')
  await page.getByText('Resposta 1').waitFor()
  await click('Remover')
  await page.getByText('Nenhum registro ainda.').waitFor()
  console.log(
    mock ? 'Chromium with mocked extension APIs OK' : 'Chromium MV3 OK',
  )
} catch (e) {
  console.error(await ctx.pages().at(-1).locator('body').ariaSnapshot())
  throw e
} finally {
  server.close()
  await ctx.close()
}
