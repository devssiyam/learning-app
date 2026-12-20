import { chromium } from 'playwright'
import path from 'node:path'

// PR #12 before/after evidence: Home (greeting, Main Track, Today's Plan groups,
// Activity, Focus), Add dialog, Manage dialog — light + dark, key widths.
// PREFIX=before runs against the baseline build; PREFIX=after against the PR build.
const PREFIX = process.env.PREFIX || 'after'
const OUT = 'previews'
const URL = process.env.APP_URL || 'http://localhost:4173'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const errors = []

async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(8000)
  await p.addInitScript(() => {
    const hide = () => {
      const style = document.createElement('style')
      style.textContent = '[data-sonner-toaster]{display:none!important}'
      document.head.appendChild(style)
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hide, { once: true })
    else hide()
  })
  return p
}
async function setTheme(p, t) {
  await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), t)
  await p.waitForTimeout(150)
}
async function shot(p, name) {
  await p.waitForTimeout(200)
  await p.screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`), fullPage: true })
  console.log('shot', `${PREFIX}-${name}`)
}
async function enterApp(p) {
  await p.goto(URL)
  await p.locator('.skip-setup-link').click()
  await p.waitForTimeout(200)
}
async function addSession(p, { topic = false, title = 'Flashcard review', time = '09:00', minutes = '45' } = {}) {
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill(title)
  if (topic) {
    const idx = await p.evaluate((mode) => {
      const opts = [...document.querySelectorAll('#sessionTopic option')].slice(1)
      const i = mode === 'side'
        ? opts.findIndex((o) => /^9\./.test(o.value)) // Side Track (DSA) curriculum topic
        : 0 // first Main Track curriculum topic
      return i + 1
    }, topic)
    if (idx > 0) await p.locator('#sessionTopic').selectOption({ index: idx })
  }
  const today = await p.evaluate(() =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()),
  )
  await p.locator('#sessionDate').fill(today)
  await p.locator('#sessionTime').fill(time)
  if (minutes !== '45') await p.locator('.range-input').fill(minutes)
  await p.getByText('Add to plan', { exact: true }).first().click()
  await p.waitForTimeout(300)
  if (await p.locator('.dialog-conflict [role=checkbox]').count()) {
    await p.locator('.dialog-conflict [role=checkbox]').click()
    await p.getByText('Add to plan', { exact: true }).first().click()
    await p.waitForTimeout(400)
  }
}

// Home: light/dark at 1280 + 390, light at 768 — with genuine seeded sessions.
for (const [w, h, theme] of [
  [1280, 900, 'light'],
  [1280, 900, 'dark'],
  [390, 844, 'light'],
  [390, 844, 'dark'],
  [768, 1024, 'light'],
  [768, 1024, 'dark'],
]) {
  const p = await newPage(w, h)
  await enterApp(p)
  await addSession(p, { topic: false, title: 'Flashcard review', time: '09:00', minutes: '45' })
  await addSession(p, { topic: 'main', title: 'Deep work block', time: '10:30', minutes: '60' })
  await addSession(p, { topic: 'side', title: 'Algorithms drill', time: '13:00', minutes: '45' })
  await setTheme(p, theme)
  await shot(p, `home-${w}-${theme}`)
  await p.close()
}

// Add Study Session dialog (1280 light + dark).
for (const theme of ['light', 'dark']) {
  const p = await newPage(1280, 900)
  await enterApp(p)
  await p.locator('.home-add').click()
  await p.waitForTimeout(250)
  await setTheme(p, theme)
  await shot(p, `dialog-add-1280-${theme}`)
  await p.close()
}

// Manage dialog (1280 dark + 390 light).
for (const [w, h, theme] of [
  [1280, 900, 'dark'],
  [390, 844, 'light'],
]) {
  const p = await newPage(w, h)
  await enterApp(p)
  await addSession(p, { topic: false, title: 'Flashcard review', time: '09:00', minutes: '45' })
  await setTheme(p, theme)
  const manage = p.locator('.side-track-heading button, .plan-side-manage, [data-manage-side-tracks]').first()
  await manage.click()
  await p.waitForTimeout(250)
  await shot(p, `dialog-manage-${w}-${theme}`)
  await p.close()
}

await browser.close()
if (errors.length) {
  console.error('page errors:', errors)
  process.exit(1)
}
console.log(`pr12-shots (${PREFIX}) complete`)
