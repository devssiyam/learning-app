import { chromium } from 'playwright'
import path from 'node:path'

// PR #14 before/after evidence: Syllabus filter area (Track/Status labels +
// controls), the Track and Status dropdowns, the Extensions row, an expanded
// Phase with Build sections after their module's topics, and an
// Extensions-enabled phase — both themes, desktop + mobile.
// Baseline controls are native <select>: the OS popup cannot be captured in a
// page screenshot, so the baseline "dropdown" shots show the control itself;
// after PR #14 the filters are shared DropdownMenu pickers whose opened menus
// are genuine page content.
// PREFIX=pr14-before runs against the baseline build; PREFIX=pr14-after
// against the PR build. Never use other PREFIX values (tracked filenames).
const PREFIX = process.env.PREFIX || 'pr14-after'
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
// state, persisted state, data-theme and the .dark class stay in sync (PR #13 flow).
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
async function enterApp(p) {
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
  await p.waitForTimeout(250)
}
const nav = (p, i) =>
  p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()

// Open a syllabus filter: baseline = native <select> (popup not capturable),
// after PR #14 = shared topic-picker DropdownMenu button.
async function openFilter(p, aria) {
  const el = p.locator(`[aria-label="${aria}"]`)
  const tag = await el.evaluate((n) => n.tagName)
  if (tag === 'SELECT') {
    await el.selectOption({ index: 0 })
    await p.waitForTimeout(120)
    return 'select'
  }
  await el.click()
  await p.waitForSelector('.topic-picker-content')
  await p.waitForTimeout(150)
  return 'picker'
}
async function closeFilter(p, kind) {
  if (kind === 'picker') await p.keyboard.press('Escape')
  await p.waitForTimeout(120)
}
async function setExtensions(p, on) {
  const sw = p.locator('.ext-toggle [role=switch]')
  const checked = (await sw.getAttribute('aria-checked')) === 'true'
  if (checked !== on) {
    await sw.click()
    await p.waitForTimeout(250)
  }
}
async function shootTools(p, full) {
  await shot(p, full('filters'))
  await p.locator('.curriculum-tools').screenshot({ path: path.join(OUT, `${PREFIX}-${full('filters-detail')}.png`) })
  console.log('shot', `${PREFIX}-${full('filters-detail')}`)
  await p.locator('.ext-toggle').screenshot({ path: path.join(OUT, `${PREFIX}-${full('extensions-detail')}.png`) })
  console.log('shot', `${PREFIX}-${full('extensions-detail')}`)
}
async function shootPhaseBuild(p, full) {
  // Phase 1 has builds in modules 1.1/1.2/1.3 — expanded phase shows every
  // module's topics followed by its Build section.
  await p.locator('.phase-trigger').first().click()
  await p.waitForSelector('.module-card')
  await p.waitForTimeout(250)
  await shot(p, full('phase-build'))
}
async function shootExtPhase(p, full) {
  await setExtensions(p, true)
  await p.locator('.phase-trigger', { hasText: 'Extended Capstone' }).click()
  await p.waitForSelector('.module-card')
  await p.waitForTimeout(250)
  await shot(p, full('ext-phase'))
}

const combos = [
  { w: 1280, h: 900, theme: 'light', shots: ['filters', 'track', 'status', 'phase-build', 'ext-phase'] },
  { w: 1280, h: 900, theme: 'dark', shots: ['filters', 'track', 'status', 'phase-build', 'ext-phase'] },
  { w: 390, h: 844, theme: 'light', shots: ['filters', 'phase-build'] },
  { w: 390, h: 844, theme: 'dark', shots: ['filters', 'ext-phase'] },
]

for (const { w, h, theme, shots } of combos) {
  const full = (base) => `${base}-${w}-${theme}`
  const p = await newPage(w, h)
  await enterApp(p)
  await setTheme(p, theme)
  await nav(p, 2) // Syllabus
  await p.waitForSelector('.curriculum-tools')

  if (shots.includes('filters')) await shootTools(p, full)
  if (shots.includes('track')) {
    const kind = await openFilter(p, 'Filter syllabus by track')
    await shot(p, full('track-dropdown'))
    await closeFilter(p, kind)
  }
  if (shots.includes('status')) {
    const kind = await openFilter(p, 'Filter syllabus by status')
    await shot(p, full('status-dropdown'))
    await closeFilter(p, kind)
  }
  if (shots.includes('phase-build')) await shootPhaseBuild(p, full)
  if (shots.includes('ext-phase')) await shootExtPhase(p, full)
  await p.close()
}

await browser.close()
if (errors.length) {
  console.error('page errors:', errors)
  process.exit(1)
}
console.log(`pr14-shots (${PREFIX}) complete`)
