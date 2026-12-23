import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

// PR #19 visual evidence: welcome/auth/onboarding/completion at every supported
// width in both themes, plus app-screen regression shots. Full flows are captured
// at the historical widths (320/1280), the tablet width (768, onboarding screens)
// and short heights (welcome + the tight step-2 screen); other widths shoot welcome.
const URL = process.env.APP_URL || 'http://localhost:4173'
const OUT = 'previews'
const WIDTHS = [320, 360, 390, 430, 768, 1024, 1280, 1440]
const SHORT = [[360, 640], [320, 568]] // short mobile heights
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const errors = []
let shots = 0

async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => errors.push(e.message))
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
const setTheme = async (p, t) => {
  await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), t)
  await p.waitForTimeout(120)
}
const shot = async (p, name) => {
  await p.waitForTimeout(120)
  await p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true })
  shots++
  console.log('shot', name)
}

// Captures the requested scenes of one first-launch run (navigation always walks
// through the screens so later scenes stay reachable; only wanted ones are shot).
async function shoot(theme, w, h, scenes) {
    const want = s => scenes.includes(s)
    const p = await newPage(w, h)
    await p.goto(URL)
    await p.waitForSelector('.launch-welcome')
    await setTheme(p, theme)
    const suffix = `${w}${h === 844 ? '' : 'x' + h}-${theme}`
    if (want('welcome')) await shot(p, `pr19-welcome-${suffix}`)
    if (scenes.some(s => s !== 'welcome' && s !== 'login')) {
      await p.locator('.welcome-signup').click()
      await p.waitForSelector('.launch-auth')
      if (want('signup')) await shot(p, `pr19-signup-${suffix}`)
      await p.fill('#authEmail', 'ada@example.com')
      await p.fill('#authPassword', 'correct-horse-battery')
      await p.locator('.auth-submit-button').click()
      await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
      await p.fill('#onboardName', 'Ada Lovelace')
      if (want('step1')) await shot(p, `pr19-step1-${suffix}`)
      await p.locator('.onboarding-next').click()
      await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
      if (want('step2')) await shot(p, `pr19-step2-${suffix}`)
      if (want('complete')) {
        await p.locator('.onboarding-next').click()
        await p.waitForSelector('.launch-complete')
        await shot(p, `pr19-complete-${suffix}`)
      }
    }
    if (want('login')) {
      // login heading shot from a clean welcome screen
      await p.evaluate(() => {
        localStorage.removeItem('zero-job-ready-react-v1')
        localStorage.removeItem('zero-job-ready-onboarding-draft-v1')
      })
      await p.reload()
      await p.waitForSelector('.launch-welcome')
      await p.locator('.welcome-login').click()
      await p.waitForSelector('.launch-auth')
      await shot(p, `pr19-login-${suffix}`)
    }
    await p.close()
}
for (const theme of ['dark', 'light']) {
  for (const w of WIDTHS) {
    const scenes = w === 320 || w === 1280
      ? ['welcome', 'signup', 'step1', 'step2', 'complete', 'login']
      : w === 768
        ? ['welcome', 'signup', 'step1', 'step2']
        : ['welcome']
    await shoot(theme, w, 844, scenes)
  }
  for (const [w, h] of SHORT) await shoot(theme, w, h, ['welcome', 'step2'])
}

// app regression (branding + settings dialog with real Google mark)
for (const theme of ['dark', 'light']) {
  const p = await newPage(1280, 900)
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}'))
  await p.reload()
  await p.waitForSelector('.home-screen')
  await setTheme(p, theme)
  await shot(p, `pr19-home-1280-${theme}`)
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  await shot(p, `pr19-settings-1280-${theme}`)
  await p.locator('.settings-link-row').click()
  await p.waitForSelector('.auth-dialog')
  await shot(p, `pr19-authdialog-1280-${theme}`)
  await p.close()
}

await browser.close()
if (errors.length) {
  console.log('page errors:', errors)
  process.exitCode = 1
}
console.log(`done — ${shots} screenshots`)
