import { chromium } from 'playwright'
import path from 'node:path'

// PR #8 before/after evidence. Run against the baseline build with
// PREFIX=before, then against the PR build with PREFIX=after.
const PREFIX = process.env.PREFIX || 'after'
const OUT = 'previews'
const URL = process.env.APP_URL || 'http://localhost:4173'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const errors = []
async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.on('pageerror', e => errors.push(e.message))
  p.setDefaultTimeout(7000)
  return p
}
async function setTheme(p, t) {
  await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), t)
  await p.waitForTimeout(150)
}
async function shot(p, name) {
  await p.waitForTimeout(120)
  await p.screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`) })
  console.log('shot', `${PREFIX}-${name}`)
}
async function seed(p) {
  await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
  const add = async (title, topic, date) => {
    await p.locator('.home-add').click()
    await p.fill('#sessionTitle', title)
    if (topic) {
      await p.locator('#sessionTopic').click()
      await p.getByRole('menuitemradio', { name: new RegExp('^' + topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click()
      await p.waitForTimeout(100)
    }
    await p.fill('#sessionDate', date)
    await p.getByText('Add to plan', { exact: true }).click()
    await p.waitForTimeout(200)
  }
  await add('Hierarchy check', '1.1.1', '2026-12-14')
  await add('Overdue block', '', '2026-12-10')
  await add('Done past block', '', '2026-12-09')
  // Clear seed toasts so they never cover the captured UI.
  await p.waitForTimeout(400)
  await p.evaluate(() =>
    document
      .querySelectorAll('[data-sonner-toaster]')
      .forEach(el => el.remove()),
  )
  await p.waitForTimeout(200)
}
async function toPlan(p) {
  await p.locator(p.viewportSize().width >= 940 ? '.side-nav button' : '.mobile-nav button').nth(1).click()
  await p.waitForSelector('.day-strip, .month-grid')
}
async function toHub(p) {
  const nav = p.locator(p.viewportSize().width >= 940 ? '.side-nav button' : '.mobile-nav button')
  await nav.nth(0).click()
  await p.locator('.track-next-milestone button').click()
  await p.waitForSelector('.topic-hub')
}

// --- Plan week: responsive matrix (after) + before/after pairs ---
const widths = PREFIX === 'after' ? [320, 360, 390, 430, 768, 1024, 1280, 1440] : [390, 1280]
for (const w of widths) {
  const p = await newPage(w, w >= 768 ? 900 : 844)
  await seed(p)
  await toPlan(p)
  await setTheme(p, 'dark')
  await shot(p, `plan-week-${w}-dark`)
  if (w === 1280 || w === 390) {
    await setTheme(p, 'light')
    await shot(p, `plan-week-${w}-light`)
  }
  await p.close()
}

// --- Session card close-up ---
{
  const p = await newPage(390, 844)
  await seed(p)
  await toPlan(p)
  await setTheme(p, 'dark')
  await p.locator('.plan-session').first().screenshot({ path: path.join(OUT, `${PREFIX}-session-card.png`) })
  console.log('shot', `${PREFIX}-session-card`)
  await p.close()
}

// --- Monthly calendar (after only) ---
if (PREFIX === 'after') {
  for (const w of [390, 1280]) {
    const p = await newPage(w, w >= 768 ? 900 : 844)
    await seed(p)
    await toPlan(p)
    await p.getByText('Monthly', { exact: true }).click()
    await p.waitForSelector('.month-grid')
    await setTheme(p, 'dark')
    await shot(p, `plan-month-${w}-dark`)
    if (w === 1280) {
      await setTheme(p, 'light')
      await shot(p, `plan-month-${w}-light`)
    }
    await p.close()
  }
}

// --- Topic Hub: overview + resources ---
for (const w of [390, 1280]) {
  const p = await newPage(w, w >= 768 ? 900 : 844)
  await seed(p)
  await toHub(p)
  await setTheme(p, 'dark')
  await shot(p, `hub-overview-${w}-dark`)
  if (w === 1280) {
    await setTheme(p, 'light')
    await shot(p, `hub-overview-${w}-light`)
    await setTheme(p, 'dark')
  }
  await p.getByRole('tab', { name: 'Resources' }).click()
  await p.waitForTimeout(150)
  await shot(p, `hub-resources-${w}-dark`)
  // Video player (after only — official embed markup on screen)
  if (PREFIX === 'after' && w === 1280) {
    await p.locator('.resource-play').first().click()
    await p.waitForSelector('.video-dialog')
    await p.waitForTimeout(500)
    await shot(p, 'video-player-1280-dark')
    await p.keyboard.press('Escape')
  }
  await p.close()
}

// --- Curriculum search field ---
{
  const p = await newPage(1280, 900)
  await seed(p)
  await p.locator('.side-nav button').nth(2).click()
  await p.waitForSelector('.curr-search')
  await setTheme(p, 'dark')
  await p.fill('.curr-search input', 'DNS')
  await shot(p, 'curriculum-search-1280-dark')
  await p.close()
}

await browser.close()
if (errors.length) {
  console.log('page errors:', errors)
  process.exitCode = 1
}
console.log('done', PREFIX)
