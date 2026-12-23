import { chromium } from 'playwright'
import path from 'node:path'

// PR #11 before/after evidence: onboarding entry, first onboarding step, Profile.
// PREFIX=before runs against the baseline build; PREFIX=after against the PR build.
const PREFIX = process.env.PREFIX || 'after'
const OUT = 'previews'
const URL = process.env.APP_URL || 'http://localhost:4173'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const errors = []

async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.on('pageerror', e => errors.push(e.message))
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
  await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), t)
  await p.waitForTimeout(150)
}
async function shot(p, name) {
  await p.waitForTimeout(150)
  await p.screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`), fullPage: true })
  console.log('shot', `${PREFIX}-${name}`)
}

// --- onboarding entry + first step ---
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await newPage(w, h)
  await p.goto(URL)
  await p.waitForSelector('.first-launch-panel')
  await setTheme(p, 'dark')
  await shot(p, `onboarding-entry-${w}-dark`)
  if (w === 1280) {
    await setTheme(p, 'light')
    await shot(p, 'onboarding-entry-1280-light')
    await setTheme(p, 'dark')
  }
  await p.locator('.welcome-signup').click()
  await p.waitForSelector('.launch-auth')
  await shot(p, `onboarding-signup-${w}-dark`)
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  await p.fill('#onboardName', 'Ada')
  await shot(p, `onboarding-step-${w}-dark`)
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  await shot(p, `onboarding-schedule-${w}-dark`)
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.launch-complete')
  await shot(p, `onboarding-complete-${w}-dark`)
  await p.close()
}

// --- profile screen ---
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await newPage(w, h)
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}'))
  await p.reload()
  await p.waitForSelector('.home-screen')
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  await setTheme(p, 'dark')
  await shot(p, `profile-${w}-dark`)
  if (w === 1280) {
    await setTheme(p, 'light')
    await shot(p, 'profile-1280-light')
  }
  await p.close()
}

// Feedback dialog (PR #11 addition) — only exists after the change.
if (PREFIX === 'after') {
  const p = await newPage(1280, 900)
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}'))
  await p.reload()
  await p.waitForSelector('.home-screen')
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  await p.locator('.about-feedback button').click()
  await p.waitForSelector('.feedback-dialog')
  await setTheme(p, 'dark')
  await shot(p, 'feedback-dialog-1280-dark')
  await setTheme(p, 'light')
  await shot(p, 'feedback-dialog-1280-light')
  await p.close()
}

await browser.close()
if (errors.length) {
  console.log('page errors:', errors)
  process.exitCode = 1
}
console.log('done', PREFIX)
