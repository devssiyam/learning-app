import { chromium } from 'playwright'
import path from 'node:path'

// PR #13 before/after evidence: Plan screen (weekly/monthly calendar, Today
// header, grouped session cards, Auto-plan row), Topic Details (Overview /
// Resources / Notes), and representative topic-picker states — both themes,
// desktop + mobile. Clock is pinned so before/after runs are comparable.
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
  await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') }) // = 12:00 Asia/Dhaka, Monday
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
async function themeState(p) {
  return p.evaluate(() => {
    const html = document.documentElement
    const sum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
    return {
      theme: html.dataset.theme || '',
      dark: html.classList.contains('dark'),
      bg: sum(getComputedStyle(document.body).backgroundColor),
      fg: sum(getComputedStyle(document.body).color),
    }
  })
}
// Apply the theme through the app's own Appearance control (Settings) so React
// state, persisted state, data-theme and the .dark class stay in sync. A bare
// data-theme write is reverted by the app's state effect and never toggles
// .dark, which previously made "light" captures render dark.
async function setTheme(p, t) {
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.theme-choice')
  await p.locator('.theme-choice button[aria-label="' + (t === 'light' ? 'Light theme' : 'Charcoal theme') + '"]').click()
  await p.waitForTimeout(150)
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
  const s = await themeState(p)
  const wantDark = t === 'dark'
  const ok =
    s.theme === t &&
    s.dark === wantDark &&
    (s.bg >= 384) === !wantDark && // background light for light, dark for dark
    (s.fg >= 384) === wantDark // text dark for light, light for dark
  if (!ok) throw new Error(`theme ${t} not applied correctly: ${JSON.stringify(s)}`)
}
async function shot(p, name) {
  await p.waitForTimeout(220)
  await p.screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`), fullPage: true })
  console.log('shot', `${PREFIX}-${name}`)
}
async function enterApp(p) {
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
  await p.waitForTimeout(250)
}
const nav = (p, i) =>
  p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()

// Session-dialog topic field: native <select> on the baseline, TopicPicker button after PR13.
async function chooseTopic(p, mode) {
  const tag = await p.locator('#sessionTopic').evaluate((el) => el.tagName)
  if (tag === 'SELECT') {
    const idx = await p.evaluate((mode) => {
      const opts = [...document.querySelectorAll('#sessionTopic option')].slice(1)
      const i = mode === 'side' ? opts.findIndex((o) => /^9\./.test(o.value)) : 0
      return i + 1
    }, mode)
    if (idx > 0) await p.locator('#sessionTopic').selectOption({ index: idx })
    return
  }
  await p.locator('#sessionTopic').click()
  if (mode === 'side') await p.getByRole('menuitemradio', { name: /^9\./ }).first().click()
  else await p.getByRole('menuitemradio').nth(1).click() // first curriculum topic after the none-option
  await p.waitForTimeout(120)
}
async function addSession(p, { topic, time, title }) {
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill(title)
  if (topic) await chooseTopic(p, topic)
  await p.locator('#sessionDate').fill('2026-12-14')
  await p.locator('#sessionTime').fill(time)
  await p.getByText('Add to plan', { exact: true }).first().click()
  await p.waitForTimeout(300)
  if (await p.locator('.dialog-conflict [role=checkbox]').count()) {
    await p.locator('.dialog-conflict [role=checkbox]').click()
    await p.getByText('Add to plan', { exact: true }).first().click()
    await p.waitForTimeout(400)
  }
}

async function capturePickerSession(p, base) {
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill('Focus block')
  await p.locator('#sessionDate').fill('2026-12-14')
  await p.locator('#sessionTime').fill('14:00')
  const tag = await p.locator('#sessionTopic').evaluate((el) => el.tagName)
  if (tag === 'SELECT') {
    // Baseline: the native OS popup cannot be captured in a page screenshot.
    await p.locator('#sessionTopic').selectOption({ index: 1 })
    await shot(p, base)
    await p.keyboard.press('Escape')
    return
  }
  await shot(p, base)
  await p.locator('#sessionTopic').click()
  await p.waitForTimeout(180)
  await shot(p, `${base}-open`)
  await p.keyboard.press('Escape') // close menu
  await p.keyboard.press('Escape') // close dialog
  await p.waitForTimeout(150)
}

async function captureHub(p, names) {
  await nav(p, 0)
  await p.locator('.track-next-milestone button').click()
  await p.waitForSelector('.topic-hub')
  await p.locator('.hub-subtopic-check').first().click() // seed subtopic progress (header % bar)
  await p.waitForTimeout(120)
  if (names.overview) await shot(p, names.overview)
  await p.locator('[role=tab]:has-text("Resources")').click()
  await p.waitForTimeout(150)
  if (names.resources) await shot(p, names.resources)
  await p.locator('[role=tab]:has-text("Notes")').click()
  await p.waitForTimeout(150)
  if (names.notes) await shot(p, names.notes)
  if (names.pickerHub) {
    const sel = p.locator('.hub-subtopic-select select, .hub-subtopic-select button').first()
    const tag = await sel.evaluate((el) => el.tagName)
    await shot(p, names.pickerHub)
    if (tag === 'BUTTON') {
      await sel.click()
      await p.waitForTimeout(180)
      await shot(p, `${names.pickerHub}-open`)
      await p.keyboard.press('Escape')
    }
  }
  await p.keyboard.press('Escape') // leave the hub
  await p.waitForTimeout(150)
}

const combos = [
  { w: 1280, h: 900, theme: 'light', shots: ['plan-week', 'plan-month', 'topic-overview', 'topic-resources', 'topic-notes', 'picker-session', 'picker-hubsub'] },
  { w: 1280, h: 900, theme: 'dark', shots: ['plan-week', 'topic-overview', 'picker-session'] },
  { w: 390, h: 844, theme: 'light', shots: ['plan-week', 'topic-overview', 'topic-notes'] },
  { w: 390, h: 844, theme: 'dark', shots: ['plan-week', 'plan-month', 'topic-overview', 'picker-session'] },
]

for (const { w, h, theme, shots } of combos) {
  const full = (base) => `${base}-${w}-${theme}`
  const p = await newPage(w, h)
  await enterApp(p)
  await setTheme(p, theme)
  // Seed: one Main Track + one DSA (side) session today — grouping evidence.
  await addSession(p, { topic: 'main', time: '09:00', title: 'Hierarchy check' })
  await addSession(p, { topic: 'side', time: '11:00', title: 'Side practice block' })

  if (shots.includes('plan-week') || shots.includes('plan-month')) {
    await nav(p, 1)
    await p.waitForTimeout(200)
    if (shots.includes('plan-week')) await shot(p, full('plan-week'))
    if (shots.includes('plan-month')) {
      await p.locator('.plan-view-switch button:has-text("Monthly")').click()
      await p.waitForTimeout(200)
      await shot(p, full('plan-month'))
      await p.locator('.plan-view-switch button:has-text("Weekly")').click()
      await p.waitForTimeout(150)
    }
    await nav(p, 0)
    await p.waitForTimeout(150)
  }
  if (shots.includes('picker-session')) await capturePickerSession(p, full('picker-session'))
  const hubNames = {}
  if (shots.includes('topic-overview')) hubNames.overview = full('topic-overview')
  if (shots.includes('topic-resources')) hubNames.resources = full('topic-resources')
  if (shots.includes('topic-notes')) hubNames.notes = full('topic-notes')
  if (shots.includes('picker-hubsub')) hubNames.pickerHub = full('picker-hubsub')
  if (Object.keys(hubNames).length) await captureHub(p, hubNames)
  await p.close()
}

await browser.close()
if (errors.length) {
  console.error('page errors:', errors)
  process.exit(1)
}
console.log(`pr13-shots (${PREFIX}) complete`)
