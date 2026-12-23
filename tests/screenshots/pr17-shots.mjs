import { chromium } from 'playwright'
import path from 'node:path'

// PR #17 before/after evidence — Profile header/avatar, Sign-In dialog
// (learner + admin), Settings Appearance / Data & Storage / Danger Zone /
// About+Feedback, bottom navigation in both themes, and the Home focus
// timer, at mobile (390) and desktop (1280) widths in both themes.
// Theme is applied through the app's own Settings → Appearance flow
// (PR #13 verified approach) and asserted before capture. Selectors are
// valid on both the baseline and the PR build so PREFIX=pr17-before can
// run against the stashed baseline; the Appearance click falls back to the
// baseline's visible Light/Charcoal labels when aria-labels are absent.
// PREFIX=pr17-before runs against the baseline build; PREFIX=pr17-after
// against the PR build. Never use other PREFIX values (tracked filenames).
const PREFIX = process.env.PREFIX || 'pr17-after'
const OUT = 'previews'
const URL = process.env.APP_URL || 'http://localhost:4173'
const PIN = '2026-12-18T06:00:00Z'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const errors = []

async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(8000)
  await p.clock.install({ time: new Date(PIN) })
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
  const labelled = p.locator(`.theme-choice button[aria-label="${t === 'light' ? 'Light theme' : 'Charcoal theme'}"]`)
  if ((await labelled.count()) > 0) await labelled.click()
  else await p.locator('.theme-choice button', { hasText: t === 'light' ? 'Light' : 'Charcoal' }).click()
  await p.waitForTimeout(150)
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
  const s = await themeState(p)
  const wantDark = t === 'dark'
  const good = s.theme === t && s.dark === wantDark && (s.bg >= 384) === !wantDark && (s.fg >= 384) === wantDark
  if (!good) throw new Error(`theme ${t} not applied correctly: ${JSON.stringify(s)}`)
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

async function shoot(width, height, theme) {
  const p = await newPage(width, height)
  await enterApp(p)
  await setTheme(p, theme)
  const suffix = `${width}-${theme}`

  // Profile & Settings
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  await shotEl(p, '.settings-profile', `profile-header-${suffix}`)
  await shotEl(p, '.setting-panel:has(h2:text("Appearance"))', `appearance-${suffix}`)
  await shotEl(p, '.backup-panel', `data-storage-${suffix}`)
  await shotEl(p, '.danger-panel', `danger-zone-${suffix}`)
  await shotEl(p, '.about-panel', `about-feedback-${suffix}`)

  // Sign-in dialog — learner then admin (same header in both modes)
  await p.locator('.settings-link-row').click()
  await p.waitForSelector('.auth-dialog')
  await shot(p, `dialog-learner-${suffix}`)
  await p.locator('.auth-mode-row button').nth(1).click()
  await p.waitForSelector('#adminEmail')
  await shot(p, `dialog-admin-${suffix}`)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(150)
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)

  // Home focus timer
  await p.waitForSelector('.focus-panel')
  await shotEl(p, '.focus-panel', `focus-timer-${suffix}`)

  // Navigation — bottom nav on mobile, side nav on desktop, both themes
  if (width < 940) await shotEl(p, '.mobile-nav', `nav-${suffix}`)
  else await shotEl(p, '.side-nav', `nav-${suffix}`)

  await p.close()
}

for (const theme of ['light', 'dark']) {
  await shoot(390, 844, theme) // mobile
  await shoot(1280, 900, theme) // desktop
}

if (errors.length) {
  console.error('page errors:', errors)
  process.exit(1)
}
await browser.close()
console.log('done', PREFIX)
