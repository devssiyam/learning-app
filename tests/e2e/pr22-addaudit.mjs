import { chromium } from 'playwright'
const URL = process.env.APP_URL || 'http://localhost:5173'
const T = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
const shift = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const TOPIC_ID = 'fullstack::1::1.1'
const BASE = {
  onboardingComplete: true,
  profile: { name: 'Ada', startDate: T, targetDate: shift(T, 240), targetOptional: false, dailyMinutes: 180, availableDays: [1, 2, 3, 4, 5], restDays: [0, 6], includeExt: true, entryMethod: 'demo', activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'], pausedTracks: [], trackAllocation: { fullstack: 60, dsa: 20, 'generative-ai': 10, 'system-design': 10, career: 0 }, homeSideTracks: [] },
  topics: { '1.1.1': 'done', '1.1.2': 'doing' }, reviewNeeded: {}, confidence: {}, subs: {}, subtopicProgress: {},
  sessions: [
    { id: 'c1', title: 'Study · Internet Fundamentals', date: T, startTime: '09:00', minutes: 60, topicCode: '1.1.1', trackId: 'fullstack', done: true, status: 'completed', custom: false, createdAt: Date.now() - 90000000, actualMinutes: 55 },
    { id: 'o1', title: 'Study · HTML Document Structure', date: T, startTime: '11:00', minutes: 45, topicCode: '1.1.2', trackId: 'fullstack', done: false, status: 'upcoming', custom: false, createdAt: Date.now() - 80000000 },
  ],
  notes: [{ id: 'n1', title: 'Linked note', body: 'Body text.', topicId: TOPIC_ID, updatedAt: Date.now(), createdAt: Date.now() }],
  resources: [{ id: 'r-video', topicId: TOPIC_ID, title: 'Demo video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }],
  theme: 'dark',
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/tmp/wrapper-chromium' })
const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
p.setDefaultTimeout(8000)
await p.addInitScript(s => { try { if (!localStorage.getItem('zero-job-ready-react-v1')) localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) } catch {} }, BASE)
await p.goto(URL)
await p.waitForSelector('.home-screen')

const scan = async label => {
  const hits = await p.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('button, a, [role=button], label.import-button')) {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
      if (!/add|new |create/i.test(text)) continue
      const hasSvg = Boolean(el.querySelector('svg'))
      const aria = el.getAttribute('aria-label')
      const title = el.getAttribute('title')
      if (text.length > 80) continue
      out.push({ text, hasSvg, aria, title, cls: (el.className || '').toString().slice(0, 60) })
    }
    return out
  })
  for (const h of hits) console.log(label, '|', JSON.stringify(h))
}
const nav = async label => { await p.locator('.side-nav button:has-text("' + label + '")').click(); await p.waitForTimeout(400) }

await scan('home')
await nav('Plan'); await scan('plan')
// plan empty
await p.evaluate(b => localStorage.setItem('zero-job-ready-react-v1', JSON.stringify({ ...b, sessions: [] })), BASE)
await p.goto(URL); await p.waitForSelector('.home-screen'); await nav('Plan'); await scan('plan-empty')
// restore
await p.evaluate(b => localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(b)), BASE)
await p.goto(URL); await p.waitForSelector('.home-screen')
// topic hub: overview + resources + notes
await p.click('.track-next-milestone button'); await p.waitForSelector('.topic-hub')
await scan('hub-overview')
await p.locator('.hub-tabs [role=tab]').filter({ hasText: 'Resources' }).first().click(); await p.waitForTimeout(300); await scan('hub-resources')
await p.locator('.hub-tabs [role=tab]').filter({ hasText: 'Notes' }).first().click(); await p.waitForTimeout(300); await scan('hub-notes')
// open new note editor
const b = p.locator('.hub-note-list-actions .primary, .hub-empty-note .primary').first()
if (await b.count()) { await b.click(); await p.waitForTimeout(300); await scan('hub-note-editor') }
await p.locator('.hub-tabs [role=tab]').filter({ hasText: 'Resources' }).first().click(); await p.waitForTimeout(300)
// resource form visible?
if (await p.locator('.hub-resource-form').count()) await scan('hub-resource-form')
// notes page
await nav('Notes'); await scan('notes-page')
// create note dialog
const c = p.locator('button:has-text("Create Note")').first()
if (await c.count()) { await c.click(); await p.waitForSelector('.note-dialog'); await scan('note-dialog'); await p.keyboard.press('Escape') }
// settings + feedback
await p.click('.profile-trigger'); await p.waitForSelector('.settings-page'); await scan('settings')
await p.click('.feedback-card'); await p.waitForSelector('.feedback-dialog'); await scan('feedback')
await p.keyboard.press('Escape'); await p.waitForTimeout(200)
// task dialog (add session) from home
await nav('Home'); await p.click('button.home-add'); await p.waitForSelector('.session-dialog'); await scan('session-dialog'); await p.keyboard.press('Escape')
// syllabus
await nav('Syllabus'); await p.waitForTimeout(600); await scan('syllabus')
// progress
await nav('Progress'); await scan('progress')
// first-launch / onboarding: fresh context
const p2 = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
await p2.addInitScript(() => localStorage.removeItem('zero-job-ready-react-v1'))
await p2.goto(URL); await p2.waitForSelector('.launch-welcome')
const fl = await p2.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('button, a, [role=button]')) {
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
    if (!/add|new |create/i.test(text) || text.length > 80) continue
    out.push({ text, hasSvg: Boolean(el.querySelector('svg')), aria: el.getAttribute('aria-label'), cls: (el.className || '').toString().slice(0, 60) })
  }
  return out
})
for (const h of fl) console.log('firstlaunch', '|', JSON.stringify(h))
await browser.close()
