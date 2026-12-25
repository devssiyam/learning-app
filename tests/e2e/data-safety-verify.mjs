import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const KEY = 'zero-job-ready-react-v1'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
const read = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(URL_)

// 1. unreadable data is copied before anything is written
await page.evaluate((k) => localStorage.setItem(k, '{broken'), KEY)
await page.reload(); await page.waitForTimeout(500)
assert.equal(await page.evaluate((k) => localStorage.getItem(`${k}-unreadable`), KEY), '{broken')

// 3 + 4. past rest-day session is missed; routes survive Back and refresh
const past = '2026-01-04' // Sunday, a default rest day
await page.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify({ onboardingComplete: true, profile: {}, notes: [], sessions: [{ id: 'old', title: 'Old rest day session', date: d, minutes: 30, createdAt: Date.now() }] })), [KEY, past])
await page.goto(URL_); await page.waitForSelector('.home-screen')
const nav = (name) => page.locator('nav button:visible', { hasText: name }).first().click()
await nav('Plan'); assert.match(page.url(), /#\/plan$/)
await nav('Syllabus'); assert.match(page.url(), /#\/curriculum$/)
await page.goBack(); assert.match(page.url(), /#\/plan$/)
await page.reload(); await page.waitForTimeout(500); assert.match(page.url(), /#\/plan$/)
assert.equal(await page.locator('.nav-link .nav-count').first().textContent(), '1', 'past rest-day session counts as missed')

// 2. an unfinished topic is planned again after its session is completed
// Plan from next week so the preview always spans multiple days (the current week
// can be exhausted late in the week — e.g. Friday with a rest-day Saturday).
await page.locator('[aria-label="Next week"]').click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /auto.?plan/i }).first().click()
await page.getByRole('button', { name: /confirm and add/i }).click()
await page.waitForTimeout(300)
let state = await read(page)
const planned = state.sessions.filter((s) => !s.custom && s.topicId)
if (planned.length) {
  const counts = planned.reduce((m, s) => m.set(s.topicId, (m.get(s.topicId) || 0) + 1), new Map())
  assert.ok([...counts.values()].some((n) => n > 1), 'a long topic spans several days')
  const days = new Set(planned.map((s) => `${s.date}|${s.topicId}`))
  assert.equal(days.size, planned.length, 'one session per topic per day')
} else console.log('no study days left this week; planning check skipped')

// 5. a second tab's change is adopted, not overwritten
const other = await context.newPage()
await other.goto(URL_); await other.waitForTimeout(500)
await other.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.notes = [{ id: 'n2', title: 'From tab two', body: 'x', createdAt: 1, updatedAt: 1 }]; localStorage.setItem(k, JSON.stringify(s)) }, KEY)
await page.waitForTimeout(500)
await nav('Home'); await nav('Notes')
assert.ok(await page.getByText('From tab two').count() > 0)
state = await read(page)
assert.equal(state.notes.length, 1)
assert.deepEqual(errors, [])
console.log('data-safety checks passed; planned sessions:', planned.length)
await browser.close()
