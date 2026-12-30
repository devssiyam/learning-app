// F14-A regression suite: Notes view tabs keyboard navigation (WAI-ARIA tabs pattern).
//
// Original finding: the custom Notes tabs ("All notes" / "By topic") had
// role/aria-selected and click handlers only — both tabs sat in the Tab
// sequence (tabIndex 0), arrow keys did nothing, and keyboard Tab entry
// always landed on the first tab regardless of which was selected. There was
// also no tab->tabpanel association.
//
// Fix: roving tabindex (only the selected tab has tabIndex 0), a delegated
// keydown handler on the tablist implementing ArrowLeft/ArrowRight with
// wrap-around plus Home/End, automatic activation (matching the existing
// click behavior and the Topic Hub Radix default), and id/aria-controls/
// role=tabpanel/aria-labelledby wiring. The Topic Hub Radix Tabs are
// untouched and are checked here as a control.
//
// Every check drives REAL keyboard input and asserts actual focus
// (document.activeElement), selected state, roving tabIndex, and which panel
// is displayed — not merely the presence of attributes/handlers.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const T0 = curriculum[0].modules[0].topics[0]
const now = Date.now()
const notes = [
  { id: 'f14-note-a', title: 'Amber Falcon Insight', body: 'body a', topicId: T0.id, createdAt: now, updatedAt: now },
  { id: 'f14-note-p', title: 'Personal Quasar Memo', body: 'body p', createdAt: now, updatedAt: now },
]

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dhaka' })
const page = await context.newPage()
page.setDefaultTimeout(30000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

await page.goto(URL_)
await page.waitForSelector('.launch-welcome, .home-screen')
await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
  onboardingComplete: true, theme: 'dark',
  profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: '2026-12-01' },
  topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions: [], notes, resources: [],
}])
await page.reload(); await page.waitForSelector('.home-screen')
await page.goto(URL_ + '#/notes'); await page.waitForSelector('.notes-view-tabs [role="tab"]'); await page.waitForTimeout(400)

const tabsState = () => page.evaluate(() => [...document.querySelectorAll('.notes-view-tabs [role="tab"]')].map(t => ({
  text: t.textContent.trim(), selected: t.getAttribute('aria-selected') === 'true', tabIndex: t.tabIndex,
  id: t.id, controls: t.getAttribute('aria-controls'),
})))
const panelsState = () => page.evaluate(() => ({
  allVisible: (() => { const p = document.getElementById('notes-panel-all'); return !!p && p.getBoundingClientRect().height > 0 })(),
  browseVisible: (() => { const p = document.getElementById('notes-panel-browse'); return !!p && p.getBoundingClientRect().height > 0 })(),
  toolbar: !!document.querySelector('.note-toolbar'),
  browseTree: !!document.querySelector('.notes-browse-tree'),
}))
const focusedTabText = () => page.evaluate(() => {
  const el = document.activeElement
  return el && el.closest?.('.notes-view-tabs') ? el.textContent.trim() : null
})

// --- Initial state: roving tabindex sits on the selected tab ---
{
  const t = await tabsState(); const p = await panelsState()
  ok(t[0].selected && t[0].tabIndex === 0 && !t[1].selected && t[1].tabIndex === -1, 'initially All-notes is selected and is the only tab in the Tab sequence')
  ok(p.allVisible && p.toolbar && !p.browseVisible && !p.browseTree, 'All-notes panel content is displayed initially')
  ok(t[0].controls === 'notes-panel-all' && t[1].controls === 'notes-panel-browse', 'tabs name their panels via aria-controls')
  ok(await page.evaluate(() => {
    const a = document.getElementById('notes-panel-all')
    return a?.getAttribute('role') === 'tabpanel' && a?.getAttribute('aria-labelledby') === 'notes-tab-all'
  }), 'All-notes panel is role=tabpanel labelled by its tab')
}

// --- Mouse baseline: select By topic, then verify keyboard Tab entry lands THERE ---
await page.locator('.notes-view-tabs [role="tab"]:has-text("By topic")').click(); await page.waitForTimeout(300)
{
  const t = await tabsState(); const p = await panelsState()
  ok(t[1].selected && t[1].tabIndex === 0 && t[0].tabIndex === -1, 'mouse click selects By topic; roving tabindex follows selection')
  ok(p.browseVisible && p.browseTree && !p.toolbar, 'browse panel content displayed after mouse selection')
  ok(await page.evaluate(() => {
    const b = document.getElementById('notes-panel-browse')
    return b?.getAttribute('role') === 'tabpanel' && b?.getAttribute('aria-labelledby') === 'notes-tab-browse'
  }), 'browse panel is role=tabpanel labelled by its tab')
}
await page.evaluate(() => document.activeElement?.blur())
{
  let entered = null
  for (let i = 0; i < 40 && !entered; i++) {
    await page.keyboard.press('Tab')
    entered = await focusedTabText()
  }
  ok(entered !== null && entered.startsWith('By topic'), `keyboard Tab enters the tablist at the selected tab (entered at "${entered}")`)
}

// --- ArrowRight: focus + selection + panel move together ---
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300)
{
  const t = await tabsState(); const p = await panelsState()
  ok((await focusedTabText())?.startsWith('All notes'), 'ArrowRight wraps focus from last (By topic) to first (All notes)')
  ok(t[0].selected && !t[1].selected && t[0].tabIndex === 0 && t[1].tabIndex === -1, 'selection and roving tabindex wrap with focus (automatic activation)')
  ok(p.allVisible && p.toolbar && !p.browseTree, 'All-notes panel displayed after wrap')
}

// --- ArrowRight again: All -> By topic ---
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300)
{
  const t = await tabsState(); const p = await panelsState()
  ok((await focusedTabText())?.startsWith('By topic') && t[1].selected && p.browseTree, 'ArrowRight moves All -> By topic with synchronized panel')
}

// --- ArrowLeft: By topic -> All; ArrowLeft at first wraps to last ---
await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300)
ok((await focusedTabText())?.startsWith('All notes'), 'ArrowLeft moves focus By topic -> All notes')
await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300)
{
  const t = await tabsState()
  ok((await focusedTabText())?.startsWith('By topic') && t[1].selected, 'ArrowLeft wraps first -> last tab')
}

// --- Home / End (APG pattern) ---
await page.keyboard.press('Home'); await page.waitForTimeout(300)
ok((await focusedTabText())?.startsWith('All notes'), 'Home jumps focus to the first tab')
await page.keyboard.press('End'); await page.waitForTimeout(300)
ok((await focusedTabText())?.startsWith('By topic'), 'End jumps focus to the last tab')

// --- Mouse still works after keyboard navigation (click All) ---
await page.locator('.notes-view-tabs [role="tab"]').first().click(); await page.waitForTimeout(300)
{
  const t = await tabsState(); const p = await panelsState()
  ok(t[0].selected && p.toolbar && !p.browseTree, 'mouse click still selects All notes and shows its panel')
  ok((await focusedTabText())?.startsWith('All notes'), 'focus is on the clicked tab (not lost to body)')
}

// --- Control: Topic Hub Radix Tabs unaffected ---
await page.locator('[aria-label="Search"]').first().click()
await page.waitForSelector('[data-slot="command-input"]')
await page.locator('[data-slot="command-input"]').fill(T0.title)
await page.waitForTimeout(400)
await page.locator(`[role="option"]:has-text("${T0.title}")`).first().click()
await page.waitForTimeout(900)
{
  const hub = await page.evaluate(() => {
    const tabs = [...document.querySelectorAll('.topic-hub [role="tab"]')]
    return { count: tabs.length, selected: tabs.map(t => t.getAttribute('aria-selected')) }
  })
  ok(hub.count >= 2, `topic hub exposes its Radix tabs (${hub.count} found)`)
  await page.locator('.topic-hub [role="tab"]').first().click(); await page.waitForTimeout(300)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300)
  const after = await page.evaluate(() => {
    const tabs = [...document.querySelectorAll('.topic-hub [role="tab"]')]
    const activeIdx = tabs.indexOf(document.activeElement)
    return { activeIdx, selected: tabs.map(t => t.getAttribute('aria-selected')) }
  })
  ok(after.activeIdx >= 1 && after.selected[after.activeIdx] === 'true', 'Topic Hub Radix tabs still arrow-navigate with automatic activation')
}

ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`)
await context.close()
await browser.close()
console.log(`F14-A PASS ${passed} checks`)
