import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

// PR #22 — UI refinement verification: feedback dialog, topic overview rows,
// plan grouped surfaces, settings hierarchy, note editor actions, Add audit.
// Pure presentation checks; every interaction assertion proves behaviour kept.

const URL = process.env.APP_URL || 'http://localhost:5173'
const OUT = '/tmp/pr22/verify-shots'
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

let checks = 0, failures = 0
const pageErrors = []
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/tmp/wrapper-chromium' })

async function newPage({ width = 1280, height = 900, seed = BASE } = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.setDefaultNavigationTimeout(20000)
  p.on('pageerror', e => pageErrors.push(String(e)))
  await p.addInitScript(s => { try { if (!localStorage.getItem('zero-job-ready-react-v1')) localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) } catch {} }, seed)
  await p.goto(URL)
  return p
}
const nav = async (p, label) => { await p.locator('.side-nav button:has-text("' + label + '")').click(); await p.waitForTimeout(350) }
const setTheme = async (p, t) => {
  await p.evaluate(t => { const s = JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || '{}'); s.theme = t; localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) }, t)
  await p.reload(); await p.waitForSelector('.home-screen'); await p.waitForTimeout(300)
}
const hubNotes = async p => { await p.locator('.hub-tabs [role=tab]').filter({ hasText: 'Notes' }).first().click(); await p.waitForTimeout(300) }
const openHub = async p => { await p.click('.track-next-milestone button'); await p.waitForSelector('.topic-hub') }
const style = (p, sel, prop) => p.locator(sel).first().evaluate((el, prop) => getComputedStyle(el)[prop], prop)
const box = sel => async p => { const b = await p.locator(sel).first().boundingBox(); assert(b, `${sel} visible`); return b }

// ----------1. Feedback dialog (dark) ----------
console.log('== PR22/E feedback dialog (dark) ==')
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await p.click('.profile-trigger'); await p.waitForSelector('.settings-page')
  await p.click('.feedback-card'); await p.waitForSelector('.feedback-dialog')
  const closes = p.locator('.feedback-dialog [data-slot=dialog-close]')
  const closeCount = await closes.count()
  const closeTexts = await closes.allInnerTexts()
  ok(closeCount === 1 && closeTexts[0].trim() === 'Cancel', 'E: only action is Cancel (no X close button)', `${closeCount}: ${JSON.stringify(closeTexts)}`)
  ok((await p.locator('.feedback-dialog [data-slot=dialog-close] svg').count()) === 0, 'E: Cancel has no redundant icon')
  const desc = p.locator('.feedback-dialog [data-slot=dialog-description]')
  const descBox = await desc.boundingBox()
  ok(descBox && descBox.width <= 2 && descBox.height <= 2, 'E: subtitle visually removed (sr-only description kept for a11y)', JSON.stringify(descBox))
  const visibleSubtitle = await p.evaluate(() => [...document.querySelectorAll('.feedback-dialog *')].some(el => (el.textContent || '').includes('Sent to the app administrators') && el.getBoundingClientRect().width > 2))
  ok(!visibleSubtitle, 'E: explanatory subtitle not rendered')
  const dialogText = await p.locator('.feedback-dialog').innerText()
  ok(/Give us feedback/.test(dialogText), 'E: heading kept')
  ok((await p.locator('.feedback-dialog legend').innerText()).trim() === 'Category', 'E: Category label without Required badge', await p.locator('.feedback-dialog legend').innerText())
  ok(/Required/.test(await p.locator('label[for=fb-message]').innerText()), 'E: Message Required indicator kept')
  const emailLabel = await p.locator('label[for=fb-email]').innerText()
  ok(!/Optional/i.test(emailLabel) && !/Required/i.test(emailLabel), 'E: Contact email has no Optional badge', emailLabel)
  ok((await p.locator('.feedback-dialog .dialog-eyebrow + [data-slot=dialog-title], .feedback-dialog [data-slot=dialog-title]').first().innerText()).includes('Give us feedback'), 'E: title element carries the heading')
  const submitText = (await p.locator('.feedback-submit').innerText()).trim()
  ok(submitText === 'Send', 'E: primary action label is Send', submitText)
  const dlg = await p.locator('.feedback-dialog').boundingBox()
  const cancel = await p.locator('.feedback-dialog .secondary-dialog-button').boundingBox()
  const send = await p.locator('.feedback-submit').boundingBox()
  ok(cancel && send && cancel.x < send.x, 'E: Cancel left of Send', JSON.stringify({ cancel, send }))
  ok(cancel.x - dlg.x < 48, 'E: Cancel anchored to the left edge of the action area', String(cancel.x - dlg.x))
  ok((dlg.x + dlg.width) - (send.x + send.width) < 48, 'E: Send anchored to the right edge of the action area', String((dlg.x + dlg.width) - (send.x + send.width)))
  ok(Math.abs((cancel.y + cancel.height / 2) - (send.y + send.height / 2)) < 14, 'E: buttons vertically aligned')
  ok(!(await p.locator('.feedback-dialog .secondary-dialog-button svg').count()), 'E: Cancel has no redundant icon')
  // validation behaviour unchanged
  await p.locator('.feedback-submit').click()
  ok(/category/i.test(await p.locator('.feedback-dialog .field-error').innerText()), 'E: category validation still fires')
  await p.locator('#fb-bug').click()
  await p.locator('.feedback-submit').click()
  ok(/message/i.test(await p.locator('.feedback-dialog .field-error').innerText()), 'E: message validation still fires')
  await p.screenshot({ path: `${OUT}/e-feedback-dark.png` })
  await p.keyboard.press('Escape'); await p.waitForTimeout(250)
  ok((await p.locator('.feedback-dialog').count()) === 0, 'E: Escape still dismisses the dialog')
  // success view keeps its own description + single Close
  await p.close()
}

// ---------- 1b. Feedback (light) ----------
console.log('== PR22/E feedback dialog (light) ==')
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await setTheme(p, 'light')
  await p.click('.profile-trigger'); await p.waitForSelector('.settings-page')
  await p.click('.feedback-card'); await p.waitForSelector('.feedback-dialog')
  const closes = p.locator('.feedback-dialog [data-slot=dialog-close]')
  ok(await closes.count() === 1 && (await closes.first().innerText()).trim() === 'Cancel', 'E/light: only action is Cancel (no X)')
  ok((await p.locator('.feedback-submit').innerText()).trim() === 'Send', 'E/light: Send label')
  const cancel = await p.locator('.feedback-dialog .secondary-dialog-button').boundingBox()
  const send = await p.locator('.feedback-submit').boundingBox()
  ok(cancel.x < send.x, 'E/light: Cancel left of Send')
  ok(/Required/.test(await p.locator('label[for=fb-message]').innerText()), 'E/light: Message Required kept')
  await p.screenshot({ path: `${OUT}/e-feedback-light.png` })
  await p.close()
}

// ---------- 2. Note editor actions (dark) ----------
console.log('== PR22/A note editor actions ==')
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await openHub(p); await hubNotes(p)
  await p.locator('.hub-empty-note .primary, .hub-note-list-actions .primary').first().click()
  await p.waitForSelector('.hub-note-actions')
  ok((await style(p, '.hub-note-actions .primary', 'borderRadius')) === '999px', 'A: Save Note radius is the PR25 pill (matches hub button pills)', await style(p, '.hub-note-actions .primary', 'borderRadius'))
  ok((await style(p, '.hub-note-actions', 'justifyContent')) === 'space-between', 'A: action row spans opposite ends', await style(p, '.hub-note-actions', 'justifyContent'))
  ok((await style(p, '.hub-note-actions .secondary-action', 'borderRadius')) === '11px', 'A: Cancel radius unchanged (11px)')
  const row = await p.locator('.hub-note-actions').boundingBox()
  const cancel = await p.locator('.hub-note-actions .secondary-action').boundingBox()
  const save = await p.locator('.hub-note-actions .primary').boundingBox()
  ok(cancel.x < save.x, 'A: Cancel left of Save Note')
  ok(cancel.x < row.x + row.width / 2 && save.x + save.width > row.x + row.width / 2, 'A: buttons on opposite halves of the action area')
  await p.locator('.hub-note-editor').scrollIntoViewIfNeeded()
  await p.screenshot({ path: `${OUT}/a-note-actions-dark.png` })
  // draft/save/cancel behaviour preserved
  await p.fill('#hub-note-title', 'PR22 draft')
  await p.fill('#hub-note-body', 'Draft body for PR22.')
  await p.locator('.hub-note-actions .secondary-action').click()
  await p.waitForTimeout(250)
  ok((await p.locator('.hub-note-actions').count()) === 0, 'A: Cancel discards the draft editor')
  ok((await p.locator('.hub-note-item').count()) === 0, 'A: nothing saved on cancel')
  await p.locator('.hub-empty-note .primary').first().click()
  await p.waitForSelector('.hub-note-actions')
  await p.fill('#hub-note-title', 'PR22 saved note')
  await p.fill('#hub-note-body', 'Saved body for PR22.')
  await p.locator('.hub-note-actions .primary').click()
  await p.waitForTimeout(350)
  ok((await p.locator('.hub-note-item').count()) === 1, 'A: Save Note persists the draft', String(await p.locator('.hub-note-item').count()))
  ok((await p.locator('.hub-note-item').first().innerText()).includes('PR22 saved note'), 'A: saved note listed')
  // existing note edit path keeps working (autosave, close button)
  await p.locator('.hub-note-item button').first().click()
  await p.waitForSelector('.hub-note-state')
  ok((await p.locator('.hub-note-state').innerText()).includes('Autosaves locally'), 'A: existing note opens in autosave mode')
  await p.close()
}

// ---------- 2b. Note editor (light + mobile radius) ----------
console.log('== PR22/A note editor light/mobile ==')
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await setTheme(p, 'light')
  await openHub(p); await hubNotes(p)
  await p.locator('.hub-empty-note .primary, .hub-note-list-actions .primary').first().click()
  await p.waitForSelector('.hub-note-actions')
  ok((await style(p, '.hub-note-actions .primary', 'borderRadius')) === '999px', 'A/light: Save Note pill radius', await style(p, '.hub-note-actions .primary', 'borderRadius'))
  ok((await style(p, '.hub-note-actions', 'justifyContent')) === 'space-between', 'A/light: opposite ends')
  await p.close()
}
{
  const p = await newPage({ width: 390, height: 844 }); await p.waitForSelector('.home-screen')
  await openHub(p); await hubNotes(p)
  await p.locator('.hub-empty-note .primary, .hub-note-list-actions .primary').first().click()
  await p.waitForSelector('.hub-note-actions')
  ok((await style(p, '.hub-note-actions .primary', 'borderRadius')) === '999px', 'A/mobile: Save Note pill radius', await style(p, '.hub-note-actions .primary', 'borderRadius'))
  const row = await p.locator('.hub-note-actions').boundingBox()
  const cancel = await p.locator('.hub-note-actions .secondary-action').boundingBox()
  const save = await p.locator('.hub-note-actions .primary').boundingBox()
  ok(cancel.x < save.x && row.x >= 0 && row.x + row.width <= 391, 'A/mobile: actions fit the viewport with Cancel left', JSON.stringify({ row, cancel, save }))
  await p.locator('.hub-note-editor').scrollIntoViewIfNeeded()
  await p.screenshot({ path: `${OUT}/a-note-actions-mobile.png` })
  await p.close()
}

// ---------- 3. Topic overview rows (dark + light) ----------
console.log('== PR22/B topic overview rows ==')
for (const theme of ['dark', 'light']) {
  const p = await newPage(); await p.waitForSelector('.home-screen')
  if (theme === 'light') await setTheme(p, 'light')
  await openHub(p)
  ok((await p.locator('.hub-panel').count()) >= 1, `B/${theme}: overview keeps its section element`)
  const hubChrome = await p.locator('.hub-panel').first().evaluate(el => { const s = getComputedStyle(el); return { bg: s.backgroundColor, bw: s.borderTopWidth, br: s.borderTopLeftRadius, pad: s.paddingLeft } })
  ok(hubChrome.bg === 'rgba(0, 0, 0, 0)' && hubChrome.bw === '0px' && hubChrome.pad === '0px', `B/${theme}: no panel box — heading and list sit on the page background`, JSON.stringify(hubChrome))
  const rows = p.locator('.hub-subtopic')
  ok(await rows.count() >= 4, `B/${theme}: subtopic rows present`, String(await rows.count()))
  const r1 = await rows.nth(0).evaluate(el => { const s = getComputedStyle(el); return { t: s.borderTopWidth, l: s.borderLeftWidth, b: s.borderBottomWidth, bg: s.backgroundColor, br: s.borderRadius } })
  const r2 = await rows.nth(1).evaluate(el => { const s = getComputedStyle(el); return { t: s.borderTopWidth, l: s.borderLeftWidth, bg: s.backgroundColor, br: s.borderRadius } })
  ok(r1.t === '0px' && r1.l === '0px' && r1.bg === 'rgba(0, 0, 0, 0)', `B/${theme}: first row is a flat list row (no card box)`, JSON.stringify(r1))
  ok(r2.t === '1px' && r2.l === '0px', `B/${theme}: rows separated by a hairline divider`, JSON.stringify(r2))
  // controls kept
  const first = rows.first()
  await first.locator('.hub-subtopic-check').click()
  ok(await first.locator('.hub-subtopic-check').getAttribute('aria-pressed') === 'true', `B/${theme}: completion control still toggles`)
  await first.locator('.hub-subtopic-check').click()
  // PR27 round 2: per-row Mark review pill removed; round 3: flag icon keeps per-subtopic review available without the pill
  ok(await first.locator('.hub-review').count() === 0, `B/${theme}: per-row Mark review pill removed`)
  const flag = first.locator('.hub-review-flag')
  ok(await flag.count() === 1, `B/${theme}: per-subtopic review flag present (round 3)`)
  await flag.click()
  ok(await flag.getAttribute('aria-pressed') === 'true', `B/${theme}: review flag marks the subtopic`)
  await flag.click()
  ok(await flag.getAttribute('aria-pressed') === 'false', `B/${theme}: review flag unmarks the subtopic`)
  const chevBox = await first.evaluate(el => { const c = el.querySelector('.hub-row-chevron'); if (!c) return null; const r = el.getBoundingClientRect(); const q = c.getBoundingClientRect(); return { gap: Math.round(r.right - q.right), chevrons: el.querySelectorAll('.hub-row-chevron').length } })
  ok(chevBox && chevBox.chevrons === 1 && chevBox.gap >= 0 && chevBox.gap <= 32, `B/${theme}: single trailing arrow at far right`, JSON.stringify(chevBox))
  const chkBox = await first.locator('.hub-check-box').evaluate(el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return { w: Math.round(r.width), h: Math.round(r.height), radius: s.borderTopLeftRadius } })
  ok(chkBox.w === chkBox.h && chkBox.w >= 22 && chkBox.w <= 26 && chkBox.radius !== '50%', `B/${theme}: rounded-square checkbox visual (not oval)`, JSON.stringify(chkBox))
  ok(await first.locator('.hub-subtopic-open').count() === 1, `B/${theme}: subtopic open/chevron kept`)
  ok((await p.locator('.hub-actions button').count()) === 3, `B/${theme}: topic actions kept (Pause/Complete/Review)`)
  ok((await p.locator('.hub-assess-chips button').count()) === 2, `B/${theme}: self-assessment kept`)
  if (theme === 'dark') await p.screenshot({ path: `${OUT}/b-overview-dark.png` })
  else await p.screenshot({ path: `${OUT}/b-overview-light.png` })
  await p.close()
}

// ---------- 4. Plan grouped surface (dark + light) ----------
console.log('== PR22/C plan grouped rows ==')
for (const theme of ['dark', 'light']) {
  const p = await newPage(); await p.waitForSelector('.home-screen')
  if (theme === 'light') await setTheme(p, 'light')
  await nav(p, 'Plan')
  const groups = p.locator('.plan-track-group')
  ok(await groups.count() >= 2, `C/${theme}: Main Track + Side Tracks groups`, String(await groups.count()))
  const g1 = await groups.first().evaluate(el => { const s = getComputedStyle(el); return { bg: s.backgroundColor, br: s.borderRadius, bw: s.borderTopWidth } })
  ok(g1.bg === 'rgba(0, 0, 0, 0)' && parseFloat(g1.br) >= 12 && g1.bw === '1px', `C/${theme}: track sections are outline-only on the Plan background (round 3)`, JSON.stringify(g1))
  const sessions = p.locator('.plan-session')
  ok(await sessions.count() >= 3, `C/${theme}: sessions present`, String(await sessions.count()))
  const s1 = await sessions.nth(0).evaluate(el => { const s = getComputedStyle(el); return { t: s.borderTopWidth, l: s.borderLeftWidth, bg: s.backgroundColor, br: s.borderRadius, sh: s.boxShadow } })
  const s2 = await sessions.nth(1).evaluate(el => { const s = getComputedStyle(el); return { t: s.borderTopWidth, l: s.borderLeftWidth, bg: s.backgroundColor } })
  ok(s1.t === '0px' && s1.l === '0px' && s1.bg === 'rgba(0, 0, 0, 0)' && s1.sh === 'none', `C/${theme}: first session is a flat row (no card chrome)`, JSON.stringify(s1))
  ok(s2.t === '1px' && s2.l === '0px', `C/${theme}: sessions divided by hairline`, JSON.stringify(s2))
  // expanded subtopics inset
  const det = p.locator('.plan-session details.plan-subtopics').first()
  await det.evaluate(d => { d.open = true }); await p.waitForTimeout(200)
  const listBg = await det.locator('.plan-subtopic-list').evaluate(el => getComputedStyle(el).backgroundColor)
  // PR27: subtopic list is fully transparent (no inset surface) to match reference; hierarchy comes from indentation + hairline separators
  ok(listBg === 'rgba(0, 0, 0, 0)' || listBg === 'transparent', `C/${theme}: expanded subtopics have transparent surface (PR27)`, listBg)
  // interactions kept
  const done = p.locator('.plan-session .plan-done').first()
  const was = await done.getAttribute('aria-pressed')
  await done.click(); await p.waitForTimeout(200)
  ok((await done.getAttribute('aria-pressed')) !== was, `C/${theme}: completion control toggles`)
  await done.click(); await p.waitForTimeout(200)
  ok((await p.locator('.plan-session .mini-menu-trigger').count()) >= 1, `C/${theme}: action menu kept`)
  ok(/(?:\d+h(?: \d+m)?|\d+m) planned/.test(await p.locator('.plan-day-summary').innerText()), `C/${theme}: day summary intact (compact h/m)`)
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ok(overflow <= 1, `C/${theme}: no horizontal overflow`, String(overflow))
  if (theme === 'dark') {
    await p.locator('.plan-track-group.plan-group-side').scrollIntoViewIfNeeded()
    await p.waitForTimeout(150)
    await p.screenshot({ path: `${OUT}/c-plan-side-dark.png` })
    await p.screenshot({ path: `${OUT}/c-plan-dark.png` })
  } else await p.screenshot({ path: `${OUT}/c-plan-light.png` })
  await p.close()
}

// ---------- 5. Settings hierarchy (dark + light) ----------
console.log('== PR22/D settings hierarchy ==')
for (const theme of ['dark', 'light']) {
  const p = await newPage(); await p.waitForSelector('.home-screen')
  if (theme === 'light') await setTheme(p, 'light')
  await p.click('.profile-trigger'); await p.waitForSelector('.settings-page')
  const prof = p.locator('.settings-profile')
  ok(await prof.count() === 1, `D/${theme}: profile header present`)
  const inCard = await prof.evaluate(el => Boolean(el.closest('.settings-sections')))
  ok(!inCard, `D/${theme}: profile header sits outside the settings surface`)
  ok((await p.locator('.settings-sections > .setting-panel').count()) >= 5, `D/${theme}: sections keep their structure`, String(await p.locator('.settings-sections > .setting-panel').count()))
  const surf = await p.locator('.settings-sections').first().evaluate(el => { const s = getComputedStyle(el); return { bg: s.backgroundColor, bw: s.borderTopWidth, br: s.borderTopLeftRadius } })
  ok(surf.bg === 'rgba(0, 0, 0, 0)' && surf.bw === '0px', `D/${theme}: sections sit on the page background (no wrapper card)`, JSON.stringify(surf))
  // Round-4 spec: no decorative hairline immediately above/below Appearance (spacing
  // separates it); hairlines continue to separate every other section pair.
  const dividers = await p.locator('.settings-sections > .setting-panel + .setting-panel').evaluateAll(els => els.map(el => getComputedStyle(el).borderTopWidth))
  ok(dividers[0] === '0px' && dividers[1] === '0px', `D/${theme}: no hairline immediately above or below Appearance (spacing separates it)`, JSON.stringify(dividers.slice(0, 2)))
  ok(dividers.length >= 4 && dividers.slice(2).every(d => d === '1px'), `D/${theme}: hairlines still separate the remaining sections`, JSON.stringify(dividers))
  ok((await p.locator('.settings-profile .profile-avatar').count()) === 1, `D/${theme}: avatar kept in header`)
  const nameSize = await style(p, '.settings-profile .profile-identity h2', 'fontSize')
  ok(parseFloat(nameSize) >= 20, `D/${theme}: header name reads as page-level hierarchy`, nameSize)
  // controls keep their boundaries
  ok((await p.locator('.settings-link-row').count()) === 1, `D/${theme}: sign-in row keeps its boundary`)
  ok((await p.locator('.theme-choice button').count()) === 2, `D/${theme}: theme controls kept`)
  ok((await p.locator('.backup-actions button, .import-button').count()) >= 2, `D/${theme}: import/export controls kept`)
  // theme switch still works from settings (click the inactive option)
  const before = await p.evaluate(() => document.documentElement.getAttribute('data-theme'))
  await p.locator('.theme-choice button[aria-pressed="false"]').first().click(); await p.waitForTimeout(300)
  const after = await p.evaluate(() => document.documentElement.getAttribute('data-theme'))
  ok(before !== after, `D/${theme}: appearance control still switches theme`, `${before} -> ${after}`)
  // restore the requested theme for the screenshot
  await p.locator('.theme-choice button[aria-pressed="false"]').first().click(); await p.waitForTimeout(300)
  ok(await p.evaluate(t => document.documentElement.getAttribute('data-theme') === t, theme), `D/${theme}: theme restored for screenshot`)
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ok(overflow <= 1, `D/${theme}: no horizontal overflow`, String(overflow))
  await p.screenshot({ path: `${OUT}/d-settings-${theme}.png` })
  await p.close()
}

// ---------- 6. Add-action audit ----------
console.log('== PR22/F add-action audit ==')
{
  const p = await newPage({ seed: EMPTY }); await p.waitForSelector('.home-screen')
  const homeAdd = p.locator('button.home-add')
  ok(await homeAdd.count() === 1 && (await homeAdd.innerText()).trim() === 'Add session', 'F: Home add button is text-only')
  ok((await homeAdd.locator('svg').count()) === 0, 'F: Home add button carries no redundant icon')
  ok((await homeAdd.getAttribute('aria-label')) === 'Add study session', 'F: Home add keeps its accessible name')
  await nav(p, 'Plan')
  const emptyAdd = p.locator('.plan-empty button.primary-button')
  ok((await emptyAdd.innerText()).trim() === 'Add session', 'F: plan empty-state action keeps its label')
  ok((await emptyAdd.locator('svg').count()) === 0, 'F: plan Add session has no redundant + icon')
  await p.screenshot({ path: `${OUT}/f-plan-empty-dark.png` })
  await p.close()
}
{
  const p = await newPage(); await p.waitForSelector('.home-screen')
  await openHub(p)
  // Use the first curriculum topic (has demo videos) for the Play/Open assertions.
  await p.locator('.hub-back').click(); await p.waitForTimeout(400)
  await p.evaluate(() => { const b = [...document.querySelectorAll('.mobile-nav button,.sidebar button')].find(x => x.textContent.trim().startsWith('Syllabus')); b?.click() }); await p.waitForTimeout(500)
  await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(400)
  await p.locator('.topic-open').first().click(); await p.waitForSelector('.topic-hub')
  await p.locator('.hub-tabs [role=tab]').filter({ hasText: 'Resources' }).first().click(); await p.waitForTimeout(300)
  const addVideo = p.locator('.hub-resource-form .primary').first()
  ok((await addVideo.innerText()).trim() === 'Add video' && (await addVideo.locator('svg').count()) === 0, 'F: Add video is text-only')
  ok((await p.locator('.hub-resource .resource-play').count()) >= 1, 'F: video rows keep Play')
  ok((await p.locator('.hub-resource a').count()) === 0, 'F: video rows have no Open link (round 3)')
  await p.locator('.resource-view-switch button').nth(1).click(); await p.waitForTimeout(300)
  const addLink = p.locator('.hub-resource-form .primary').first()
  ok((await addLink.innerText()).trim() === 'Add link' && (await addLink.locator('svg').count()) === 0, 'F: Add link is text-only')
  ok((await p.locator('.hub-resource-form .secondary-action').count()) === 0, 'F: separate Add PDF link button removed (PR27 round 2)')
  ok((await p.locator('.hub-file-picker').innerText()).includes('Upload PDF'), 'F: Upload PDF retained as the second primary action')
  await p.close()
}

// ---------- 7. Mobile overflow sweep ----------
console.log('== PR22 responsive overflow (390px) ==')
{
  const p = await newPage({ width: 390, height: 844 }); await p.waitForSelector('.home-screen')
  for (const label of ['Plan', 'Notes', 'Syllabus', 'Progress']) {
    await p.locator('.mobile-nav button:has-text("' + label + '")').click(); await p.waitForTimeout(400)
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ok(over <= 1, `R: ${label} no horizontal overflow at 390`, String(over))
  }
  await p.locator('.mobile-nav button:has-text("Home")').click(); await p.waitForTimeout(300)
  await p.click('.profile-trigger'); await p.waitForSelector('.settings-page')
  let over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ok(over <= 1, 'R: Settings no horizontal overflow at 390', String(over))
  await p.click('.feedback-card'); await p.waitForSelector('.feedback-dialog')
  over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ok(over <= 1, 'R: Feedback dialog no horizontal overflow at 390', String(over))
  const dlg = await p.locator('.feedback-dialog').boundingBox()
  const send = await p.locator('.feedback-submit').boundingBox()
  ok(dlg && send && send.x + send.width <= dlg.x + dlg.width + 1 && send.y + send.height <= dlg.y + dlg.height + 1, 'R: Send button inside dialog bounds at 390', JSON.stringify({ dlg, send }))
  await p.close()
}

ok(pageErrors.length === 0, 'no page errors during PR22 flows', pageErrors.join(' | '))
await browser.close()
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
