import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

// PR #19 visual evidence: welcome/auth/onboarding/completion at every supported
// width in both themes, plus app-screen regression shots.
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

async function shoot(theme, w, h, flow) {
    const p = await newPage(w, h)
    await p.goto(URL)
    await p.waitForSelector('.launch-welcome')
    await setTheme(p, theme)
    await shot(p, `pr19-welcome-${w}${h === 844 ? '' : 'x' + h}-${theme}`)
    if (flow) {
      // auth screen (signup) + login
      await p.locator('.welcome-signup').click()
      await p.waitForSelector('.launch-auth')
      await shot(p, `pr19-signup-${w}${h === 844 ? '' : 'x' + h}-${theme}`)
      await p.fill('#authEmail', 'ada@example.com')
      await p.fill('#authPassword', 'correct-horse-battery')
      await p.locator('.auth-submit-button').click()
      await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
      await p.fill('#onboardName', 'Ada Lovelace')
      await shot(p, `pr19-step1-${w}${h === 844 ? '' : 'x' + h}-${theme}`)
      await p.locator('.onboarding-next').click()
      await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
      await shot(p, `pr19-step2-${w}${h === 844 ? '' : 'x' + h}-${theme}`)
      await p.locator('.onboarding-next').click()
      await p.waitForSelector('.launch-complete')
      await shot(p, `pr19-complete-${w}${h === 844 ? '' : 'x' + h}-${theme}`)
      // login heading shot
      await p.evaluate(() => {
        localStorage.removeItem('zero-job-ready-react-v1')
        localStorage.removeItem('zero-job-ready-onboarding-draft-v1')
      })
      await p.reload()
      await p.waitForSelector('.launch-welcome')
      await p.locator('.welcome-login').click()
      await p.waitForSelector('.launch-auth')
      await shot(p, `pr19-login-${w}${h === 844 ? '' : 'x' + h}-${theme}`)
    }
    await p.close()
}
for (const theme of ['dark', 'light']) {
  for (const w of WIDTHS) await shoot(theme, w, 844, w === 320 || w === 768 || w === 1280)
  for (const [w, h] of SHORT) await shoot(theme, w, h, true)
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
