import { chromium } from 'playwright'
import fs from 'node:fs'
const URL = process.env.APP_URL || 'http://localhost:5173'
const OUT = process.env.OUT || '/tmp/pr25/s2'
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
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || chromium.executablePath() })
async function page(w, h) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(9000)
  await p.addInitScript(s => { try { if (!localStorage.getItem('zero-job-ready-react-v1')) localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) } catch {} }, BASE)
  await p.goto(URL)
  await p.waitForSelector('.home-screen')
  return p
}
const shot = async (p, n) => { await p.screenshot({ path: `${OUT}/${n}.png` }); console.log('shot', n) }
const setTheme = async (p, t) => { await p.evaluate(t => { const s = JSON.parse(localStorage.getItem('zero-job-ready-react-v1')); s.theme = t; localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) }, t); await p.reload(); await p.waitForSelector('.home-screen'); await p.waitForTimeout(300) }

const d = await page(1280, 900)
await shot(d, 'dark-home')
await d.locator('.profile-trigger').first().click(); await d.waitForSelector('.settings-page'); await shot(d, 'dark-settings')
await d.close()

const m = await page(390, 844)
await shot(m, 'mobile-home')
await m.locator('.home-add').click(); await m.waitForSelector('.session-dialog'); await m.waitForTimeout(350)
await shot(m, 'mobile-sheet-session')
await m.keyboard.press('Escape'); await m.waitForTimeout(250)
await setTheme(m, 'light'); await shot(m, 'mobile-light-home')
await m.close()

const dl = await page(1280, 900)
await setTheme(dl, 'light'); await shot(dl, 'light-home')
await dl.close()
await browser.close()
console.log('done ->', OUT)
