import { chromium } from 'playwright'
import fs from 'node:fs'
const URL = process.env.APP_URL || 'http://localhost:5173'
const OUT = process.env.OUT || '/tmp/pr22/review-exp'
fs.mkdirSync(OUT, { recursive: true })
const T = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
const shift = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const TOPIC_ID = 'fullstack::1::1.1'
const BASE = {
  onboardingComplete: true,
  profile: { name: 'Ada', startDate: T, targetDate: shift(T, 240), targetOptional: false, dailyMinutes: 180, availableDays: [1,2,3,4,5], restDays: [0,6], includeExt: true, entryMethod: 'demo', activeTracks: ['fullstack','dsa'], pausedTracks: [], trackAllocation: { fullstack: 60, dsa: 20 }, homeSideTracks: [] },
  topics: { '1.1.2': 'doing' }, reviewNeeded: {}, confidence: {}, subs: {}, subtopicProgress: {},
  sessions: [{ id: 'o1', title: 'Study · HTML', date: T, startTime: '11:00', minutes: 45, topicCode: '1.1.2', trackId: 'fullstack', done: false, status: 'upcoming', custom: false, createdAt: Date.now() - 80000000 }],
  notes: [{ id: 'n1', title: 'Linked note', body: 'Body text of an existing note.', topicId: TOPIC_ID, updatedAt: Date.now(), createdAt: Date.now() }],
  resources: [{ id: 'r-video', topicId: TOPIC_ID, title: 'Demo video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }],
  theme: 'dark',
}
let n = 0, errors = 0
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/tmp/wrapper-chromium' })
async function newPage(w, h) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => { errors++; console.log('PAGEERROR', String(e)) })
  await p.addInitScript(s => { try { if (!localStorage.getItem('zero-job-ready-react-v1')) localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) } catch {} }, BASE)
  await p.goto(URL)
  return p
}
const shot = async (p, name) => {
  await p.evaluate(l => { const d = document.createElement('div'); d.id = '__shotlabel__'; d.textContent = l; d.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;background:#e11;padding:6px 12px;color:#fff;font:bold 20px monospace'; document.body.appendChild(d) }, name)
  await p.screenshot({ path: `${OUT}/${name}.png` })
  await p.evaluate(() => document.getElementById('__shotlabel__')?.remove())
  console.log('shot', name); n++
}
const setTheme = async (p, t) => {
  await p.evaluate(t => { const s = JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || '{}'); s.theme = t; localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) }, t)
  await p.reload(); await p.waitForSelector('.home-screen'); await p.waitForTimeout(300)
}
for (const theme of ['dark', 'light']) {
  const p = await newPage(1280, 900)
  if (theme === 'light') await setTheme(p, 'light')
  await p.click('.track-next-milestone button'); await p.waitForSelector('.topic-hub')
  await p.locator('.hub-tabs [role=tab]').filter({ hasText: 'Resources' }).first().click(); await p.waitForTimeout(300)
  await shot(p, `rv-tab-resources-${theme}`)
  await p.locator('.hub-tabs [role=tab]').filter({ hasText: 'Notes' }).first().click(); await p.waitForTimeout(300)
  await shot(p, `rv-tab-notes-${theme}`)
  await p.close()
}
await browser.close()
console.log(`total ${n} shots, ${errors} page errors`)
