import { chromium } from 'playwright'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const path = resolve('.output/chrome-mv3')
const ctx = await chromium.launchPersistentContext('', {
  executablePath: process.env.CHROMIUM || chromium.executablePath(),
  headless: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: [
    '--disable-extensions-except=' + path,
    '--load-extension=' + path,
    '--autoplay-policy=no-user-gesture-required',
  ],
})
ctx.setDefaultTimeout(40000)
try {
  const worker =
    ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  await page.goto(new URL('options.html', worker.url()).href)
  await page.locator('select').first().selectOption('Ollama')
  await page
    .getByLabel('Modelo', { exact: true })
    .fill(process.env.MODEL || 'qwen2.5:7b')
  await page.getByText('Usar nas três tarefas').click()
  await page.getByText('Salvar configurações').click()
  await page.getByText('Configurações salvas.').waitFor()
  console.log('Chrome MV3', ctx.browser()?.version(), worker.url())
  for (const action of ['translate', 'explain', 'chat']) {
    const response = await page.evaluate(
      (action) =>
        chrome.runtime.sendMessage({
          action,
          video: 'integration',
          text: 'Break a leg!',
          question: action === 'chat' ? 'Is this an idiom?' : undefined,
        }),
      action,
    )
    assert.ok(response.value?.trim(), response.error)
    console.log(action, response.value)
    if (action === 'explain')
      assert.match(response.value, /boa sorte|desejar sorte|good luck/i)
  }
  await page.goto('https://www.youtube.com/watch?v=UF8uR6Z6KLc', {
    waitUntil: 'domcontentloaded',
  })
  await page.getByText(/Estudar inglês/).click()
  const panel = page.locator('english-assistant')
  const cc = page.locator('#movie_player .ytp-subtitles-button')
  await cc.waitFor({ state: 'attached' })
  if ((await cc.getAttribute('aria-pressed')) !== 'true')
    await cc.click({ force: true })
  await page.waitForFunction(
    () =>
      document.querySelector('video')?.currentTime > 0 &&
      document.querySelector('.ytp-caption-segment')?.textContent?.trim(),
  )
  await panel.getByText('Pausar e fixar').click()
  await panel.getByText('Traduzir', { exact: true }).click()
  await panel.locator('article p').first().waitFor()
  console.log(await panel.locator('article').first().innerText())
  await panel.getByText('Salvar', { exact: true }).first().click()
  await panel.getByText('Salvo', { exact: true }).first().waitFor()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByText(/Estudar inglês/).click()
  await panel.getByText('Vocabulário', { exact: true }).click()
  await panel.locator('article').first().waitFor()
} finally {
  await ctx.close()
}
