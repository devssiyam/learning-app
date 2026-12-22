import { chromium } from 'playwright'
import fs from 'node:fs'

const URL = process.env.APP_URL || 'http://localhost:5173'
const OUT = process.env.OUT || '/tmp/pr22/shots2'
fs.mkdirSync(OUT, { recursive: true })

const T = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
const shift = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const TOPIC_ID = 'fullstack::1::1.1'
const BASE = {
  onboardingComplete: true,
  profile: { name: 'Ada', startDate: T, targetDate: shift(T, 240), targetOptional: false, dailyMinutes: 180, availableDays: [1, 2, 3, 4, 5], restDays: [0, 6], includeExt: true, entryMethod: 'demo', activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'], pausedTracks: [], trackAllocation: { fullstack: 60, dsa: 20, 'generative-ai': 10, 'system-design': 10, career: 0 }, homeSideTracks: [] },
  topics: { '1.1.1': 'done', '1.1.2': 'doing' }, reviewNeeded: { '1.1.1': true }, confidence: {},
  subs: { '1.1.1': [true, false, false, false] }, subtopicProgress: {},
  sessions: [
    { id: 'c1', title: 'Study · Internet Fundamentals', date: T, startTime: '09:00', minutes: 60, topicCode: '1.1.1', trackId: 'fullstack', done: true, status: 'completed', custom: false, createdAt: Date.now() - 90000000, actualMinutes: 55 },
    { id: 'o1', title: 'Study · HTML Document Structure', date: T, startTime: '11:00', minutes: 45, topicCode: '1.1.2', trackId: 'fullstack', done: false, status: 'upcoming', custom: false, createdAt: Date.now() - 80000000 },
    { id: 'o2', title: 'Custom block A', date: T, startTime: '13:00', minutes: 60, trackId: 'fullstack', done: false, status: 'upcoming', custom: true, createdAt: Date.now() - 70000000 },
    { id: 's1', title: 'Study · Big-O notation', date: T, startTime: '16:00', minutes: 45, topicCode: '2.1.1', trackId: 'dsa', done: false, status: 'upcoming', custom: false, createdAt: Date.now() - 60000000 },
  ],
  notes: [{ id: 'n1', title: 'Linked note', body: 'Body text of an existing note.', topicId: TOPIC_ID, updatedAt: Date.now(), createdAt: Date.now() }],
  resources: [{ id: 'r-video', topicId: TOPIC_ID, title: 'Demo video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }],
  theme: 'dark',
}
const EMPTY = { onboardingComplete: true, theme: 'dark', sessions: [], notes: [], topics: {}, reviewNeeded: {}, confidence: {}, subs: {}, subtopicProgress: {}, resources: [] }

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/tmp/wrapper-chromium' })
const errors = []
let n = 0

async function newPage({ width = 1280, height = 900, seed = BASE } = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => errors.push(String(e)))
  await p.addInitScript(s => { try { if (!localStorage.getItem('zero-job-ready-react-v1')) localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) } catch {} }, seed)
  await p.goto(URL)
  return p
}
const shot = async (p, name) => {
  await p.waitForTimeout(250)
  // capture-time label: impossible to cross files
  await p.evaluate(label => {
    const d = document.createElement('div')
    d.id = '__shotlabel__'
    d.textContent = label
    d.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;background:#e11;padding:6px 12px;color:#fff;font:bold 20px monospace;letter-spacing:.5px'
    document.body.appendChild(d)
  }, name)
  await p.screenshot({ path: `${OUT}/${name}.png` })
  await p.evaluate(() => document.getElementById('__shotlabel__')?.remove())
  n++
  console.log('shot', name)
}
const nav = async (p, label) => { await p.locator('.side-nav button:has-text("' + label + '")').click(); await p.waitForTimeout(350) }
const setTheme = async (p, t) => { await p.evaluate(t => { const s = JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || '{}'); s.theme = t; localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) }, t); await p.reload(); await p.waitForSelector('.home-screen'); await p.waitForTimeout(300) }
const hubNotes = async p => { await p.locator('.hub-tabs [role=tab]').filter({ hasText: 'Notes' }).first().click(); await p.waitForTimeout(300) }

// desktop dark
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await p.click('.track-next-milestone button'); await p.waitForSelector('.topic-hub')
  await shot(p, 's2-overview-dark')
  await hubNotes(p)
  await shot(p, 's2-notes-tab-dark')
  const b = p.locator('.hub-note-list-actions .primary, .hub-empty-note .primary').first()
  if (await b.count()) { await b.click(); await p.waitForTimeout(300) }
  await shot(p, 's2-note-editor-dark')
  const editor = p.locator('.hub-note-editor')
  if (await editor.count()) { await editor.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); await p.evaluate(l => { const d = document.createElement('div'); d.id = '__shotlabel__'; d.textContent = l; d.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;background:#e11;padding:6px 12px;color:#fff;font:bold 20px monospace'; document.body.appendChild(d) }, 's2-note-editor-actions-dark'); await editor.screenshot({ path: `${OUT}/s2-note-editor-actions-dark.png` }); await p.evaluate(() => document.getElementById('__shotlabel__')?.remove()); console.log('shot s2-note-editor-actions-dark') }
  const styles = await p.evaluate(() => {
    const g = s => { const el = document.querySelector(s); if (!el) return null; const c = getComputedStyle(el); return { radius: c.borderRadius, bg: c.backgroundColor, justify: c.justifyContent } }
    return { saveNote: g('.hub-note-actions .primary'), cancel: g('.hub-note-actions .secondary-action'), row: g('.hub-note-actions') }
  })
  console.log('STYLES', JSON.stringify(styles))
  await p.close()
}
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await nav(p, 'Plan')
  const det = p.locator('.plan-session details.plan-subtopics').first()
  if (await det.count()) { await det.evaluate(d => { d.open = true }); await p.waitForTimeout(250) }
  await shot(p, 's2-plan-dark'); await p.close()
}
{
  const p = await newPage({ seed: EMPTY }); await p.waitForSelector('.home-screen')
  await nav(p, 'Plan'); await shot(p, 's2-plan-empty-dark'); await p.close()
}
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await p.click('.profile-trigger'); await p.waitForSelector('.settings-page')
  await shot(p, 's2-settings-dark')
  await p.click('.feedback-card'); await p.waitForSelector('.feedback-dialog')
  await shot(p, 's2-feedback-dark')
  const fb = await p.evaluate(() => ({
    closeBtn: Boolean(document.querySelector('.feedback-dialog [data-slot=dialog-close]')),
    desc: document.querySelector('.feedback-dialog [data-slot=dialog-description]')?.textContent?.trim(),
    catRequired: document.querySelector('.feedback-dialog legend')?.textContent?.trim(),
    emailLabel: document.querySelector('.feedback-dialog label[for=fb-email]')?.textContent?.trim(),
    msgLabel: document.querySelector('.feedback-dialog label[for=fb-message]')?.textContent?.trim(),
    primaryText: document.querySelector('.feedback-submit')?.textContent?.trim(),
    cancelText: document.querySelector('.feedback-dialog .secondary-dialog-button')?.textContent?.trim(),
    justify: getComputedStyle(document.querySelector('.feedback-dialog .dialog-actions')).justifyContent,
    submitRadius: getComputedStyle(document.querySelector('.feedback-submit')).borderRadius,
  }))
  console.log('FB', JSON.stringify(fb))
  await p.keyboard.press('Escape'); await p.waitForTimeout(250)
  await shot(p, 's2-settings-after-dark')
  await p.close()
}
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await nav(p, 'Notes'); await p.waitForTimeout(300); await shot(p, 's2-notes-page-dark')
  const c = p.locator('button:has-text("Create Note")').first()
  if (await c.count()) { await c.click(); await p.waitForSelector('.note-dialog'); await shot(p, 's2-note-dialog-dark') }
  await p.close()
}
{ const p = await newPage(); await p.waitForSelector('.home-screen'); await shot(p, 's2-home-dark'); await p.close() }

// desktop light
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await setTheme(p, 'light')
  await p.click('.track-next-milestone button'); await p.waitForSelector('.topic-hub')
  await shot(p, 's2-overview-light')
  await hubNotes(p)
  const b = p.locator('.hub-note-list-actions .primary, .hub-empty-note .primary').first()
  if (await b.count()) { await b.click(); await p.waitForTimeout(300) }
  await shot(p, 's2-note-editor-light')
  await p.close()
}
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await setTheme(p, 'light')
  await nav(p, 'Plan'); await shot(p, 's2-plan-light'); await p.close()
}
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await setTheme(p, 'light')
  await p.click('.profile-trigger'); await p.waitForSelector('.settings-page')
  await shot(p, 's2-settings-light')
  await p.click('.feedback-card'); await p.waitForSelector('.feedback-dialog')
  await shot(p, 's2-feedback-light')
  await p.close()
}

// mobile390
{
  const p = await newPage({ width: 390, height: 844 }); await p.waitForSelector('.home-screen')
  await p.click('.track-next-milestone button'); await p.waitForSelector('.topic-hub')
  await shot(p, 's2-overview-mobile')
  await hubNotes(p)
  const b = p.locator('.hub-note-list-actions .primary, .hub-empty-note .primary').first()
  if (await b.count()) { await b.click(); await p.waitForTimeout(300) }
  await shot(p, 's2-note-editor-mobile')
  await p.close()
}
{
  const p = await newPage({ width: 390, height: 844 }); await p.waitForSelector('.home-screen')
  await p.locator('.mobile-nav button:has-text("Plan")').click(); await p.waitForTimeout(350)
  await shot(p, 's2-plan-mobile')
  await p.locator('.mobile-nav button:has-text("Home")').click(); await p.waitForTimeout(300)
  await p.click('.profile-trigger'); await p.waitForSelector('.settings-page')
  await shot(p, 's2-settings-mobile')
  await p.click('.feedback-card'); await p.waitForSelector('.feedback-dialog')
  await shot(p, 's2-feedback-mobile')
  await p.close()
}

console.log('total', n, 'errors:', errors.length ? errors : 'none')
await browser.close()
