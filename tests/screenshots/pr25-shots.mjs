import { chromium } from 'playwright'
import fs from 'node:fs'

// PR25 — Navy redesign capture harness.
// OUT=/tmp/pr25/shots node tests/screenshots/pr25-shots.mjs
const URL = process.env.APP_URL || 'http://localhost:5173'
const OUT = process.env.OUT || '/tmp/pr25/shots'
const TAG = process.env.TAG || ''
fs.mkdirSync(OUT, { recursive: true })

const T = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
const shift = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const TOPIC_ID = 'fullstack::1::1.1'
const BASE = {
  onboardingComplete: true,
  profile: { name: 'Devs Siyam', startDate: T, targetDate: shift(T, 240), targetOptional: false, dailyMinutes: 180, availableDays: [1, 2, 3, 4, 5], restDays: [0, 6], includeExt: true, entryMethod: 'demo', activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'], pausedTracks: [], trackAllocation: { fullstack: 60, dsa: 20, 'generative-ai': 10, 'system-design': 10, career: 0 }, homeSideTracks: [] },
  topics: { '1.1.1': 'done', '1.1.2': 'doing' }, reviewNeeded: { '1.1.1': true }, confidence: {},
  subs: { '1.1.1': [true, false, false, false] }, subtopicProgress: {},
  sessions: [
    { id: 'c1', title: 'Study · Internet Fundamentals', date: T, startTime: '09:00', minutes: 60, topicCode: '1.1.1', trackId: 'fullstack', done: true, status: 'completed', custom: false, createdAt: Date.now() - 90000000, actualMinutes: 55 },
    { id: 'o1', title: 'Study · HTML Document Structure', date: T, startTime: '11:00', minutes: 45, topicCode: '1.1.2', trackId: 'fullstack', done: false, status: 'upcoming', custom: false, createdAt: Date.now() - 80000000 },
    { id: 'o2', title: 'Custom block A', date: shift(T, 1), startTime: '13:00', minutes: 60, trackId: 'fullstack', done: false, status: 'upcoming', custom: true, createdAt: Date.now() - 70000000 },
    { id: 's1', title: 'Study · Big-O notation', date: shift(T, 2), startTime: '16:00', minutes: 45, topicCode: '2.1.1', trackId: 'dsa', done: false, status: 'upcoming', custom: false, createdAt: Date.now() - 60000000 },
  ],
  notes: [{ id: 'n1', title: 'Linked note', body: 'Body text of an existing note.', topicId: TOPIC_ID, updatedAt: Date.now(), createdAt: Date.now() }],
  resources: [{ id: 'r-video', topicId: TOPIC_ID, title: 'Demo video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }],
  theme: 'dark',
}

let n = 0, errors = 0
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || chromium.executablePath() })
async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(9000)
  p.on('pageerror', e => { errors++; console.log('PAGEERROR', String(e)) })
  await p.addInitScript(s => { try { if (!localStorage.getItem('zero-job-ready-react-v1')) localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) } catch {} }, BASE)
  await p.goto(URL)
  return p
}
const shot = async (p, name) => {
  await p.evaluate(l => { const d = document.createElement('div'); d.id = '__shotlabel__'; d.textContent = l; d.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;background:#e11;padding:6px 12px;color:#fff;font:bold 18px monospace'; document.body.appendChild(d) }, name)
  await p.screenshot({ path: `${OUT}/${name}.png` })
  await p.evaluate(() => document.getElementById('__shotlabel__')?.remove())
  console.log('shot', name); n++
}
const setTheme = async (p, t) => {
  await p.evaluate(t => { const s = JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || '{}'); s.theme = t; localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) }, t)
  await p.reload(); await p.waitForSelector('.home-screen, .first-launch-screen'); await p.waitForTimeout(350)
}
const nav = async (p, label) => {
  const side = p.locator('.side-nav button:has-text("' + label + '")')
  const mob = p.locator('.mobile-nav button:has-text("' + label + '")')
  if (await side.isVisible().catch(() => false)) await side.click(); else await mob.click()
  await p.waitForTimeout(400)
}

const widths = (process.env.W || 'desktop,light-theme-check').split(',')
// theme × width matrix for core screens
for (const theme of ['dark', 'light']) {
  for (const [w, h, tag] of [[1280, 900, 'd1280'], [390, 844, 'm390']]) {
    const p = await newPage(w, h)
    if (theme === 'light') await setTheme(p, 'light')
    const pre = `${TAG}${theme}-${tag}`
    await p.waitForSelector('.home-screen')
    await shot(p, `${pre}-home`)
    await nav(p, 'Plan'); await shot(p, `${pre}-plan`)
    await nav(p, 'Syllabus'); await shot(p, `${pre}-syllabus`)
    await nav(p, 'Notes'); await shot(p, `${pre}-notes`)
    await nav(p, 'Progress'); await shot(p, `${pre}-progress`)
    // settings via profile trigger
    await p.locator('.profile-trigger, .avatar-trigger').first().click()
    await p.waitForSelector('.settings-page'); await p.waitForTimeout(300)
    await shot(p, `${pre}-settings`)
    // topic hub: back to Home, then Continue
    await p.locator('.top-back').first().click(); await p.waitForTimeout(300)
    await nav(p, 'Home'); await p.waitForSelector('.home-screen')
    await p.locator('.track-next-milestone button').first().click()
    await p.waitForSelector('.topic-hub'); await p.waitForTimeout(300)
    await shot(p, `${pre}-topic`)
    await p.close()
  }
}
// onboarding (no seed)
{
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  p.on('pageerror', e => { errors++; console.log('PAGEERROR', String(e)) })
  await p.goto(URL)
  await p.waitForSelector('.first-launch-screen, .welcome-copy, .launch-step', { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(500)
  await shot(p, `${TAG}onboarding`)
  await p.close()
}
await browser.close()
console.log(`total ${n} shots, ${errors} page errors -> ${OUT}`)
