import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'

// PR #18 visual evidence: Home (topic list / Activity / focus 45), Plan
// (full-width switch + compact toolbar + restrained day strip + rounded-square
// control), Topic Hub (Overview / Resources / Notes with the explicit
// Save/Cancel draft), Profile & Settings (unified surface, avatar preview
// dialog), at mobile (390) and desktop (1280) widths in both themes.
// Theme is applied through the app's own Settings → Appearance flow and
// asserted before capture. Output: previews/pr18-*.png (new tracked files).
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
    const hide = () => { const s = document.createElement('style'); s.textContent = '[data-sonner-toaster]{display:none!important}'; document.head.appendChild(s) }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hide, { once: true }); else hide()
  })
  return p
}
async function themeState(p) {
  return p.evaluate(() => {
    const html = document.documentElement
    const sum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
    return { theme: html.dataset.theme || '', dark: html.classList.contains('dark'), bg: sum(getComputedStyle(document.body).backgroundColor), fg: sum(getComputedStyle(document.body).color) }
  })
}
async function setTheme(p, t) {
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.theme-choice')
  await p.locator(`.theme-choice button[aria-label="${t === 'light' ? 'Light theme' : 'Charcoal theme'}"]`).click()
  await p.waitForTimeout(150)
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
  const s = await themeState(p)
  const wantDark = t === 'dark'
  const good = s.theme === t && s.dark === wantDark && (s.bg >= 384) === !wantDark && (s.fg >= 384) === wantDark
  if (!good) throw new Error(`theme ${t} not applied: ${JSON.stringify(s)}`)
}
async function shot(p, name) {
  await p.waitForTimeout(250)
  await p.screenshot({ path: path.join(OUT, `pr18-${name}.png`), fullPage: true })
  console.log('shot', `pr18-${name}`)
}
async function shotEl(p, selector, name) {
  await p.waitForTimeout(150)
  await p.locator(selector).first().screenshot({ path: path.join(OUT, `pr18-${name}.png`) })
  console.log('shot', `pr18-${name}`)
}
async function enterApp(p) {
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
  await p.waitForTimeout(300)
}
async function addSession(p, title, topic, time) {
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill(title)
  if (topic) {
    await p.locator('#sessionTopic').click()
    if (topic === 'side') await p.getByRole('menuitemradio', { name: /^9\./ }).first().click()
    else await p.getByRole('menuitemradio').nth(1).click()
    await p.waitForTimeout(120)
  }
  await p.locator('#sessionDate').fill('2026-12-18')
  await p.locator('#sessionTime').fill(time)
  await p.getByText('Add to plan', { exact: true }).first().click()
  await p.waitForTimeout(250)
  if (await p.locator('.dialog-conflict [role=checkbox]').count()) {
    await p.locator('.dialog-conflict [role=checkbox]').click()
    await p.getByText('Add to plan', { exact: true }).first().click()
    await p.waitForTimeout(250)
  }
}
async function seedAll(p) {
  await enterApp(p)
  await addSession(p, 'Deep work block', 'main', '10:30')
  await addSession(p, 'Algorithms drill', 'side', '13:00')
  await addSession(p, 'Flashcard review', null, '09:00')
  // one topic note for the Hub Notes list
  await p.locator('.track-next-milestone button').click()
  await p.waitForSelector('.topic-hub')
  await p.locator('.hub-tabs button', { hasText: 'Notes' }).click()
  await p.waitForTimeout(250)
  const entry = p.locator('.hub-note-list-actions button, .hub-empty-note button').first()
  await entry.click()
  await p.waitForSelector('.hub-note-editor.is-new')
  await p.locator('#hub-note-title').fill('Reading notes')
  await p.locator('#hub-note-body').fill('Key ideas from this topic, saved from the Hub editor.')
  await p.locator('.hub-note-actions button', { hasText: 'Save Note' }).click()
  await p.waitForTimeout(400)
  await p.locator('[aria-label="Close note editor"]').click()
  await p.waitForTimeout(200)
  await p.locator('.hub-back').click()
  await p.waitForTimeout(250)
}

/* ---------------- Desktop ---------------- */
for (const theme of ['dark', 'light']) {
  const p = await newPage(1280, 900)
  await seedAll(p)
  await setTheme(p, theme)

  await shot(p, `home-desktop-${theme}`)
  await p.locator('.nav-link', { hasText: 'Plan' }).click()
  await p.waitForSelector('.plan-screen')
  await shot(p, `plan-desktop-${theme}`)
  await p.locator('.plan-auto-button').click()
  await p.waitForSelector('.action-preview-dialog')
  await shot(p, `plan-autoplan-dialog-desktop-${theme}`)
  await p.locator('.action-preview-dialog .secondary-dialog-button').click()
  await p.waitForTimeout(150)

  await p.locator('.nav-link', { hasText: 'Home' }).click()
  await p.waitForSelector('.home-screen')
  await p.locator('.track-next-milestone button').click()
  await p.waitForSelector('.topic-hub')
  await shot(p, `hub-overview-desktop-${theme}`)
  await p.locator('.hub-tabs button', { hasText: 'Resources' }).click()
  await p.waitForTimeout(250)
  await shot(p, `hub-resources-desktop-${theme}`)
  await p.locator('.hub-tabs button', { hasText: 'Notes' }).click()
  await p.waitForTimeout(250)
  await shot(p, `hub-notes-desktop-${theme}`)
  // draft editor with explicit Save/Cancel
  await p.locator('.hub-note-list-actions button, .hub-empty-note button').first().click()
  await p.waitForSelector('.hub-note-editor.is-new')
  await p.locator('#hub-note-title').fill('Draft in progress')
  await p.locator('#hub-note-body').fill('Explicit Save Note and Cancel actions.')
  await shot(p, `hub-notes-draft-desktop-${theme}`)
  await shotEl(p, '.hub-note-editor', `hub-note-editor-desktop-${theme}`)
  await p.locator('.hub-note-actions button', { hasText: 'Cancel' }).click()
  await p.waitForTimeout(200)
  await p.locator('.hub-back').click()
  await p.waitForTimeout(250)

  // Settings unified surface
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-sections')
  await shot(p, `settings-desktop-${theme}`)
  await shotEl(p, '.settings-sections', `settings-surface-desktop-${theme}`)
  // avatar preview dialog (seed a photo first)
  await p.evaluate(() => {
    const k = 'zero-job-ready-react-v1'
    const s = JSON.parse(localStorage.getItem(k))
    s.profile.photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAABlBMVEX/AAD///9BHTQRAAAADUlEQVQI12P4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg=='
    localStorage.setItem(k, JSON.stringify(s))
  })
  await p.reload(); await p.waitForTimeout(300)
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-sections')
  await p.locator('.profile-avatar').click()
  await p.waitForSelector('.photo-preview-dialog')
  await shotEl(p, '.photo-preview-dialog', `avatar-preview-desktop-${theme}`)
  await p.close()
}

/* ---------------- Mobile ---------------- */
for (const theme of ['dark', 'light']) {
  const p = await newPage(390, 844)
  await seedAll(p)
  await setTheme(p, theme)

  await shot(p, `home-mobile-${theme}`)
  await p.locator('.mobile-nav button').nth(1).click()
  await p.waitForSelector('.plan-screen')
  await shot(p, `plan-mobile-${theme}`)

  await p.locator('.mobile-nav button').nth(0).click()
  await p.waitForSelector('.home-screen')
  await p.locator('.track-next-milestone button').click()
  await p.waitForSelector('.topic-hub')
  await p.locator('.hub-tabs button', { hasText: 'Notes' }).click()
  await p.waitForTimeout(250)
  await shot(p, `hub-notes-mobile-${theme}`)

  await p.locator('.hub-back').click()
  await p.waitForTimeout(250)
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-sections')
  await shot(p, `settings-mobile-${theme}`)
  await p.close()
}

/* ---------------- Plan toolbar row check at extra widths ---------------- */
for (const w of [360, 430]) {
  const p = await newPage(w, 844)
  await seedAll(p)
  await p.locator('.mobile-nav button').nth(1).click()
  await p.waitForSelector('.plan-screen')
  await shot(p, `plan-${w}`)
  await p.close()
}

console.log(`\npage errors: ${errors.length}`)
errors.slice(0, 5).forEach((e) => console.log('  ', e))
await browser.close()
process.exit(errors.length ? 1 : 0)
