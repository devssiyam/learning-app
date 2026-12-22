import { chromium } from 'playwright'
import path from 'node:path'

// PR #10 before/after evidence for the Progress screen.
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
const nav = (p, i) =>
  p.locator(p.viewportSize().width >= 940 ? '.side-nav button' : '.mobile-nav button').nth(i).click()

async function onboard(p) {
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
}

// Seed genuine focus-timer records across the current week so the chart has data.
// Writes sessions with actualMinutes (the Focus Timer's persisted record shape) into localStorage.
async function seedFocus(p) {
  await p.evaluate(() => {
    const KEY = Object.keys(localStorage).find(k => k.includes('zero') && localStorage.getItem(k)?.includes('sessions'))
    if (!KEY) return
    const state = JSON.parse(localStorage.getItem(KEY))
    const today = new Date()
    const monday = new Date(today)
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const mk = (dayOffset, mins, title) => {
      const d = new Date(monday)
      d.setDate(monday.getDate() + dayOffset)
      return {
        id: `qa-focus-${dayOffset}-${mins}`, title, date: iso(d), minutes: 25,
        actualMinutes: mins, done: true, custom: true, createdAt: Date.now() - dayOffset * 86400000,
      }
    }
    // Only seed days up to today so future days stay genuinely zero.
    const daysPassed = Math.floor((today - monday) / 86400000)
    const seeds = [[0, 45], [1, 100], [2, 25]]
      .filter(([off]) => off <= daysPassed)
      .map(([off, mins]) => mk(off, mins, 'Focus session'))
    state.sessions = [...state.sessions.filter((s) => !String(s.id).startsWith('qa-focus-')), ...seeds]
    localStorage.setItem(KEY, JSON.stringify(state))
  })
  await p.reload()
}

for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await newPage(w, h)
  await onboard(p)
  await seedFocus(p)
  await nav(p, 4)
  await p.waitForSelector('.progress-heading')
  await setTheme(p, 'dark')
  await shot(p, `progress-${w}-dark`)
  if (w === 1280) {
    await setTheme(p, 'light')
    await shot(p, 'progress-1280-light')
    await setTheme(p, 'dark')
  }
  await p.close()
}

await browser.close()
if (errors.length) {
  console.log('page errors:', errors)
  process.exitCode = 1
}
console.log('done', PREFIX)
