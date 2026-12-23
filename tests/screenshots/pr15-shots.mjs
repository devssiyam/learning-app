import { chromium } from 'playwright'
import path from 'node:path'

// PR #15 before/after evidence: All Notes empty state + Create Note button,
// the individual note See More menu, a representative application-wide
// three-dot menu (session actions), and the Syllabus Track/Status filters —
// both themes, mobile/tablet/desktop. Theme is applied through the app's own
// Settings → Appearance flow (PR #13 verified approach).
// PREFIX=pr15-before runs against the baseline build; PREFIX=pr15-after
// against the PR build. Never use other PREFIX values (tracked filenames).
const PREFIX = process.env.PREFIX || 'pr15-after'
const OUT = 'previews'
const URL = process.env.APP_URL || 'http://localhost:4173'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const errors = []

async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(8000)
  await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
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
    (s.bg >= 384) === !wantDark &&
    (s.fg >= 384) === wantDark
  if (!ok) throw new Error(`theme ${t} not applied correctly: ${JSON.stringify(s)}`)
}
async function shot(p, name) {
  await p.waitForTimeout(220)
  await p.screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`), fullPage: true })
  console.log('shot', `${PREFIX}-${name}`)
}
async function shotEl(p, selector, name) {
  await p.waitForTimeout(150)
  await p.locator(selector).first().screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`) })
  console.log('shot', `${PREFIX}-${name}`)
}
async function enterApp(p) {
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
  await p.waitForTimeout(250)
}
const nav = (p, i) =>
  p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()

async function createNote(p, title, body) {
  await p.locator('.notes-empty button').click()
  await p.waitForSelector('.shared-note-title')
  await p.fill('.shared-note-title', title)
  await p.fill('.note-textarea', body)
  await p.getByText('Save note', { exact: true }).first().click()
  await p.waitForSelector('.note-card')
}
async function shootNotes(p, full, withMenu) {
  await nav(p, 3)
  await p.waitForSelector('.notes-empty')
  await shot(p, full('notes-empty'))
  await shotEl(p, '.notes-empty', full('notes-empty-detail'))
  if (withMenu) {
    await createNote(p, 'Menu note', 'Evidence capture')
    await p.locator('[aria-label="Actions for Menu note"]').click()
    await p.waitForSelector('.mini-menu')
    await shot(p, full('note-menu'))
    await p.keyboard.press('Escape')
    await p.waitForTimeout(120)
  }
}
async function shootSessionMenu(p, full) {
  // Seed one session through the home Add dialog (established PR #13 flow).
  await nav(p, 0)
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill('Menu capture')
  await p.locator('#sessionDate').fill('2026-12-14')
  await p.locator('#sessionTime').fill('09:00')
  await p.getByText('Add to plan', { exact: true }).first().click()
  await p.waitForTimeout(350)
  if (await p.locator('.dialog-conflict [role=checkbox]').count()) {
    await p.locator('.dialog-conflict [role=checkbox]').click()
    await p.getByText('Add to plan', { exact: true }).first().click()
    await p.waitForTimeout(400)
  }
  await nav(p, 1)
  await p.waitForSelector('.plan-session')
  await p.locator('.plan-session [aria-label^="Actions for Menu capture"]').first().click()
  await p.waitForSelector('.mini-menu')
  await shot(p, full('session-menu'))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(120)
}
async function shootSyllabus(p, full) {
  await nav(p, 2)
  await p.waitForSelector('.curriculum-filters')
  await shot(p, full('syllabus-filters'))
  await shotEl(p, '.curriculum-filters', full('syllabus-filters-detail'))
}

const combos = [
  { w: 1280, h: 900, theme: 'light', shots: ['notes', 'note-menu', 'session-menu', 'syllabus'] },
  { w: 1280, h: 900, theme: 'dark', shots: ['notes', 'note-menu', 'session-menu', 'syllabus'] },
  { w: 768, h: 1024, theme: 'light', shots: ['notes', 'note-menu', 'syllabus'] },
  { w: 390, h: 844, theme: 'light', shots: ['notes', 'note-menu', 'session-menu', 'syllabus'] },
  { w: 390, h: 844, theme: 'dark', shots: ['notes', 'syllabus'] },
]

for (const { w, h, theme, shots } of combos) {
  const full = (base) => `${base}-${w}-${theme}`
  const p = await newPage(w, h)
  await enterApp(p)
  await setTheme(p, theme)
  if (shots.includes('notes') || shots.includes('note-menu')) {
    await shootNotes(p, full, shots.includes('note-menu'))
  }
  if (shots.includes('session-menu')) await shootSessionMenu(p, full)
  if (shots.includes('syllabus')) await shootSyllabus(p, full)
  await p.close()
}

await browser.close()
if (errors.length) {
  console.error('page errors:', errors)
  process.exit(1)
}
console.log(`pr15-shots (${PREFIX}) complete`)
