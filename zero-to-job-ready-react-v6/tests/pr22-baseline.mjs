import { chromium } from 'playwright'
import fs from 'node:fs'

const URL = process.env.APP_URL || 'http://localhost:5173'
const OUT = '/tmp/pr22/shots'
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

async function newPage({ width = 1280, height = 900, theme = 'dark', seed = BASE } = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => errors.push(String(e)))
  await p.addInitScript(s => { try { if (!localStorage.getItem('zero-job-ready-react-v1')) localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) } catch {} }, seed)
  await p.goto(URL)
  return p
}
const shot = async (p, name) => { await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/${name}.png` }); console.log('shot', name) }
const nav = async (p, label) => { await p.locator('.side-nav button:has-text("' + label + '")').click(); await p.waitForTimeout(350) }
const setTheme = async (p, t) => { await p.evaluate(t => { localStorage.setItem('zero-job-ready-react-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || '{}'), theme: t })) }, t); await p.reload(); await p.waitForTimeout(400) }

// ---------- desktop dark ----------
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  // Topic hub (Overview default) + Notes tab with new-note editor
  await p.click('.track-next-milestone button')
  await p.waitForSelector('.topic-hub')
  await shot(p, 'base-overview-dark')
  await p.locator('.hub-tabs button, .hub-tabs [role=tab]').filter({ hasText: 'Notes' }).first().click()
  await p.waitForTimeout(300)
  await shot(p, 'base-notes-tab-dark')
  const newNoteBtn = p.locator('.hub-note-list-actions .primary, .hub-empty-note .primary').first()
  if (await newNoteBtn.count()) { await newNoteBtn.click(); await p.waitForTimeout(300) }
  await shot(p, 'base-note-editor-dark')
  // computed styles of the note editor action row
  const styles = await p.evaluate(() => {
    const g = s => { const el = document.querySelector(s); if (!el) return null; const c = getComputedStyle(el); return { radius: c.borderRadius, bg: c.backgroundColor, border: c.border, justify: c.justifyContent, minH: c.minHeight } }
    return {
      saveNote: g('.hub-note-actions .primary'),
      cancel: g('.hub-note-actions .secondary-action'),
      actionsRow: g('.hub-note-actions'),
      listNew: g('.hub-note-list-actions .primary'),
      hubPrimarySample: g('.hub-actions .primary'),
    }
  })
  console.log('STYLES', JSON.stringify(styles, null, 1))
  await p.close()
}
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await nav(p, 'Plan')
  await shot(p, 'base-plan-dark')
  // session card detail: expand? plan sessions show mini-menu
  await p.close()
}
{
  const p = await newPage({ seed: EMPTY })
  await p.waitForSelector('.home-screen')
  await nav(p, 'Plan')
  await shot(p, 'base-plan-empty-dark')
  await p.close()
}
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await p.click('.profile-trigger')
  await p.waitForSelector('.settings-page')
  await shot(p, 'base-settings-dark')
  await p.click('.feedback-card')
  await p.waitForSelector('.feedback-dialog')
  await shot(p, 'base-feedback-dark')
  const fb = await p.evaluate(() => {
    const g = s => { const el = document.querySelector(s); if (!el) return null; const c = getComputedStyle(el); return { text: el.textContent?.trim().slice(0, 60), radius: c.borderRadius, display: c.display, justify: c.justifyContent } }
    return {
      closeBtn: Boolean(document.querySelector('.feedback-dialog [data-slot=dialog-close]:not(.secondary-dialog-button)')),
      dialogDesc: document.querySelector('.feedback-dialog [data-slot=dialog-description]')?.textContent?.trim(),
      actions: g('.feedback-dialog .dialog-actions'),
      primary: g('.feedback-dialog .feedback-submit'),
      cancel: g('.feedback-dialog .secondary-dialog-button'),
    }
  })
  console.log('FEEDBACK', JSON.stringify(fb, null, 1))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(250)
  await shot(p, 'base-settings-after-fb-dark')
  await p.close()
}
// Notes page create-note dialog (comparison of dialog actions)
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await nav(p, 'Notes')
  await p.waitForTimeout(300)
  await shot(p, 'base-notes-page-dark')
  const create = p.locator('button:has-text("Create Note")').first()
  if (await create.count()) { await create.click(); await p.waitForSelector('.note-dialog'); await shot(p, 'base-note-dialog-dark') }
  await p.close()
}
// Home (Add button)
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await shot(p, 'base-home-dark')
  await p.close()
}

// ---------- desktop light ----------
for (const [name, fn] of [
  ['base-overview-light', async p => { await p.click('.track-next-milestone button'); await p.waitForSelector('.topic-hub') }],
  ['base-plan-light', async p => nav(p, 'Plan')],
  ['base-settings-light', async p => { await p.click('.profile-trigger'); await p.waitForSelector('.settings-page') }],
]) {
  const p = await newPage({ theme: 'light' })
  await p.waitForSelector('.home-screen')
  await setTheme(p, 'light')
  await p.waitForSelector('.home-screen')
  await fn(p)
  await shot(p, name)
  if (name === 'base-settings-light') {
    await p.click('.feedback-card')
    await p.waitForSelector('.feedback-dialog')
    await shot(p, 'base-feedback-light')
  }
  await p.close()
}
// notes editor light
{
  const p = await newPage({ theme: 'light' })
  await p.waitForSelector('.home-screen')
  await setTheme(p, 'light')
  await p.waitForSelector('.home-screen')
  await p.click('.track-next-milestone button')
  await p.waitForSelector('.topic-hub')
  await p.locator('.hub-tabs button, .hub-tabs [role=tab]').filter({ hasText: 'Notes' }).first().click()
  await p.waitForTimeout(300)
  const b = p.locator('.hub-note-list-actions .primary, .hub-empty-note .primary').first()
  if (await b.count()) { await b.click(); await p.waitForTimeout(300) }
  await shot(p, 'base-note-editor-light')
  await p.close()
}

// ---------- mobile390 dark ----------
{
  const p = await newPage({ width: 390, height: 844 })
  await p.waitForSelector('.home-screen')
  await p.click('.track-next-milestone button')
  await p.waitForSelector('.topic-hub')
  await p.locator('.hub-tabs button, .hub-tabs [role=tab]').filter({ hasText: 'Notes' }).first().click()
  await p.waitForTimeout(300)
  const b = p.locator('.hub-note-list-actions .primary, .hub-empty-note .primary').first()
  if (await b.count()) { await b.click(); await p.waitForTimeout(300) }
  await shot(p, 'base-note-editor-mobile')
  await p.close()
}
{
  const p = await newPage({ width: 390, height: 844 })
  await p.waitForSelector('.home-screen')
  await p.locator('.mobile-nav button:has-text("Plan")').click()
  await p.waitForTimeout(350)
  await shot(p, 'base-plan-mobile')
  await p.locator('.mobile-nav button:has-text("Home")').click()
  await p.waitForTimeout(300)
  await p.click('.profile-trigger')
  await p.waitForSelector('.settings-page')
  await shot(p, 'base-settings-mobile')
  await p.click('.feedback-card')
  await p.waitForSelector('.feedback-dialog')
  await shot(p, 'base-feedback-mobile')
  await p.close()
}

console.log('page errors:', errors.length ? errors : 'none')
await browser.close()
