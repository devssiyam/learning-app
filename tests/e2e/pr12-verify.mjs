import { chromium } from 'playwright'
import fs from 'node:fs'

// PR #12 targeted verification: Add dialog cleanup, Main Track badge removal,
// Home topic list + shared plan card (PR18), Manage multi-select with
// PR7 migration, Activity metrics, Home order, visibility-only guarantees,
// completion semantics, and a responsive sweep.
const BASE = process.env.APP_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0
let failures = 0
const pageErrors = []
const consoleErrors = []
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}

async function newPage(width = 1280, height = 900) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => pageErrors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  await p.goto(BASE)
  return p
}
const nav = (p, i) => p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()
const setTheme = async (p, t) => { await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), t); await p.waitForTimeout(80) }
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1')))
const enter = async (p) => { await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen'); await p.waitForTimeout(150) }
const dhakaToday = (p) => p.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
const visibleTracks = async (p) => (await state(p)).profile.homeSideTracks || []
const visibleSwitches = async (p) => {
  await p.locator('[data-manage-side-tracks]').click()
  await p.waitForTimeout(150)
  const n = await p.locator('.manage-tracks-dialog [role=switch][data-state="checked"]').count()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(150)
  return n
}

async function addSession(p, { title, topic = null, time = '09:00', minutes = '45' }) {
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill(title)
  if (topic) {
    await p.locator('#sessionTopic').click()
    if (topic === 'side') await p.getByRole('menuitemradio', { name: /^9\./ }).first().click()
    else await p.getByRole('menuitemradio').nth(1).click() // first curriculum topic after the none-option
    await p.waitForTimeout(120)
  }
  await p.locator('#sessionDate').fill(await dhakaToday(p))
  await p.locator('#sessionTime').fill(time)
  if (minutes !== '45') await p.locator('.range-input').fill(minutes)
  await p.getByText('Add to plan', { exact: true }).first().click()
  await p.waitForTimeout(250)
  if (await p.locator('.dialog-conflict [role=checkbox]').count()) {
    await p.locator('.dialog-conflict [role=checkbox]').click()
    await p.getByText('Add to plan', { exact: true }).first().click()
    await p.waitForTimeout(250)
  }
}

// ---------- A. Add Study Session dialog (spec §2) ----------
console.log('== add session dialog ==')
{
  const p = await newPage()
  await enter(p)
  await p.locator('.home-add').click()
  await p.waitForTimeout(200)
  ok(await p.locator('.session-dialog').count() === 1, 'Add opens the session dialog')
  ok(await p.locator('label[for=sessionTopic] .optional').count() === 0, 'no Optional badge beside Connect a topic')
  ok(await p.locator('.session-dialog .required-mark').count() >= 3, 'required marks preserved')
  const fields = await p.evaluate(() => ({
    title: !!document.querySelector('#sessionTitle'),
    topic: !!document.querySelector('#sessionTopic'),
    date: !!document.querySelector('#sessionDate'),
    time: !!document.querySelector('#sessionTime'),
    range: !!document.querySelector('.session-dialog .range-input'),
  }))
  ok(fields.title && fields.topic && fields.date && fields.time && fields.range, 'layout and fields unchanged', JSON.stringify(fields))
  const cancel = await p.locator('.session-dialog .secondary-dialog-button').first().evaluate((el) => {
    const s = getComputedStyle(el)
    return { bw: parseFloat(s.borderTopWidth), bg: s.backgroundColor, shadow: s.boxShadow }
  })
  ok(cancel.bw > 0 && cancel.bg !== 'rgba(0, 0, 0, 0)' && cancel.shadow === 'none', 'Cancel is an outlined secondary button', JSON.stringify(cancel))
  const primary = p.locator('.session-dialog .black-action')
  ok((await primary.innerText()).trim() === 'Add to plan', 'Add to plan keeps its label')
  ok(await primary.locator('svg').count() === 0, 'Add to plan has no arrow icon')
  // validation unchanged: empty submit blocks
  await p.getByText('Add to plan', { exact: true }).first().click()
  await p.waitForTimeout(150)
  ok(await p.locator('.session-dialog').count() === 1 && (await p.locator('.inline-error').count()) >= 1, 'empty title still blocks submission')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(150)
  ok(await p.locator('.session-dialog').count() === 0, 'Escape closes the dialog')
  await p.close()
}

// ---------- B. Main Track card badge removal (spec §3) ----------
console.log('== main track card ==')
{
  const p = await newPage()
  await enter(p)
  ok(await p.locator('.schedule-state').count() === 0, 'status badge removed')
  const card = await p.locator('.main-track-card').innerText()
  ok(!/On track|On Track|Behind Schedule|Not enough data/.test(card), 'no status badge text', card.replace(/\n/g, ' | '))
  // PR25 hero copy: "N of M topics done" (was "N / M topics") — still the real counts.
  ok(/\d+\s*\/\s*\d+ topics|\d+ of \d+ topics done/.test(card), 'actual topic count kept', card.replace(/\n/g, ' | '))
  await p.close()
}

// ---------- C. Home topic list + shared plan card (spec §3/§4, PR18) ----------
console.log('== home topic list + plan card ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Flashcard review', topic: null, time: '09:00', minutes: '45' })
  await addSession(p, { title: 'Deep work block', topic: 'main', time: '10:30', minutes: '60' })
  await addSession(p, { title: 'Algorithms drill', topic: 'side', time: '13:00', minutes: '45' })
  await addSession(p, { title: 'Second algorithms pass', topic: 'side', time: '15:00', minutes: '45' })
  await p.reload()
  await p.waitForTimeout(250)
  ok(await p.locator('.home-section').count() === 0, 'Today\u2019s Plan section removed from Home')
  ok(await p.locator('.plan-group-main, .plan-side-group, .side-track-heading, .home-section .agenda-card').count() === 0,
    'no separate Main/Side Track session presentations on Home')
  // Expected topic titles come from the Plan screen cards (same topic mapping).
  await nav(p, 1)
  await p.waitForTimeout(250)
  const planTitles = await p.locator('.plan-session h3').allInnerTexts()
  const mainTitle = planTitles[1]
  const sideTitle = planTitles[2]
  await nav(p, 0)
  await p.waitForTimeout(250)
  const items = await p.locator('.track-today-list li').allInnerTexts()
  ok(items.length === 2, `today\u2019s topics deduped to one entry each (${items.length})`, JSON.stringify(items))
  ok(items[0] === mainTitle && items[1] === sideTitle,
    'Main Track topic first, then visible Side Track topic', JSON.stringify({ items, mainTitle, sideTitle }))
  ok(!items.includes('Flashcard review') && !items.includes('Deep work block') && !items.includes('Algorithms drill'),
    'topic names only: session titles not shown', JSON.stringify(items))
  ok(!/\d+\s*(min|hr)|\d{1,2}:\d{2}|\bAM\b|\bPM\b/i.test(items.join(' | ')),
    'no durations or time ranges in the list', JSON.stringify(items))
  ok(await p.locator('.track-today-list li a, .track-today-list li button, .track-today-list li [role=button]').count() === 0,
    'topic names are not links or buttons')
  ok(/^today['\u2019]s topics$/i.test((await p.locator('.track-today-head h3').innerText()).trim()),
    'single Today\u2019s topics heading (no Main/Side sub-sections)')
  ok(await p.locator('[data-manage-side-tracks]').count() === 1, 'Manage control present in the list header')
  ok(await p.locator('.track-next-milestone button').count() === 1, 'Continue action kept at the bottom')
  ok(await p.locator('.agenda-subtopic').count() === 0, 'no subtopic inference lines anywhere on Home')
  // shared card anatomy now lives on Plan (same arrangement: control left, title, duration right)
  await nav(p, 1)
  await p.waitForTimeout(250)
  const anatomy = await p.locator('.plan-session').nth(1).evaluate((el) => {
    const r = (s) => { const n = el.querySelector(s); return n ? n.getBoundingClientRect() : null }
    return {
      checkbox: r('.plan-done'),
      copy: r('.plan-session-copy'),
      duration: r('.plan-duration'),
      clock: !!el.querySelector('.agenda-clock'),
      breadcrumb: !!el.querySelector('.plan-session-copy span'),
      subtopic: el.querySelector('.agenda-subtopic')?.textContent || null,
      durationText: el.querySelector('.plan-duration')?.textContent,
      label: el.querySelector('.plan-done')?.getAttribute('aria-label'),
    }
  })
  ok(anatomy.checkbox && anatomy.copy && anatomy.duration &&
    anatomy.checkbox.left < anatomy.copy.left && anatomy.copy.left < anatomy.duration.left,
    'card layout: completion control left, topic center, duration right')
  ok(!anatomy.clock && !anatomy.breadcrumb, 'no clock range and no breadcrumb line')
  const deepCardText = await p.locator('.plan-session').nth(1).innerText()
  ok(anatomy.durationText === '1 hr' && /Internet Fundamentals/.test(deepCardText) && !/Deep work block/.test(deepCardText),
    'topic-linked card shows the topic name + actual duration (1 hr)', `${anatomy.durationText} | ${deepCardText.replace(/\n/g, ' / ')}`)
  const deepState = await state(p)
  const deepCode = deepState.sessions.find((x) => x.title === 'Deep work block')?.topicCode
  const deepChecks = (deepCode && deepState.subs[deepCode]) || []
  ok(!deepChecks.some(Boolean), 'reference topic still has incomplete subtopics', JSON.stringify({ deepCode, deepChecks }))
  ok(anatomy.subtopic === null, 'no subtopic line: no reliable session<->subtopic association in data', String(anatomy.subtopic))
  ok(/Complete Deep work block/.test(anatomy.label || ''), 'completion control has an accessible label', anatomy.label)
  const dur45 = await p.locator('.plan-session').first().locator('.plan-duration').innerText()
  ok(dur45 === '45 min', '45 min format preserved', dur45)
  // long titles wrap without pushing the control or duration out of the card
  await nav(p, 0)
  await addSession(p, { title: 'Understanding asynchronous event loops and microtask queues in depth for interviews', topic: 'main', time: '16:00', minutes: '45' })
  await p.reload()
  await p.waitForTimeout(250)
  await nav(p, 1)
  await p.waitForTimeout(250)
  const wrap = await p.locator('.plan-session').last().evaluate((el) => {
    const r = (s) => el.querySelector(s)?.getBoundingClientRect()
    const copy = r('.plan-session-copy')
    return {
      overflow: el.scrollWidth <= el.clientWidth + 1,
      cbLeft: r('.plan-done').left,
      durLeft: r('.plan-duration').left,
      copyRight: copy.right,
      durRight: r('.plan-duration').right,
      cardRight: el.getBoundingClientRect().right,
    }
  })
  ok(wrap.overflow && wrap.cbLeft < wrap.copyRight && wrap.durLeft < wrap.durRight && wrap.durRight <= wrap.cardRight + 1,
    'long topic wraps; control and duration stay in place', JSON.stringify(wrap))
  // dedupe by stable session id: a duplicated id renders once; same-topic sessions stay distinct
  const dup = await p.evaluate(() => {
    const k = 'zero-job-ready-react-v1'
    const s = JSON.parse(localStorage.getItem(k))
    s.sessions.push({ ...s.sessions[0] }) // exact id collision injected
    localStorage.setItem(k, JSON.stringify(s))
    return { total: s.sessions.length }
  })
  await p.reload()
  await p.waitForTimeout(250)
  await nav(p, 1)
  await p.waitForTimeout(250)
  const stored = await state(p)
  const uniqueIds = new Set(stored.sessions.map((x) => x.id)).size
  ok(uniqueIds === stored.sessions.length, 'colliding session ids remapped to stable unique ids (no data dropped)', `${uniqueIds}/${stored.sessions.length}`)
  const rendered = await p.locator('.plan-screen .plan-session').count()
  ok(rendered === stored.sessions.length, 'one card rendered per stable session id', `rendered ${rendered} for ${stored.sessions.length} stored`)
  // distinct sessions sharing one topic are NOT collapsed (two DSA sessions seeded above)
  const sameTitle = await p.locator('.plan-session h3', { hasText: sideTitle }).count()
  ok(sameTitle === 2, 'distinct sessions sharing a topic both render', String(sameTitle))
  await p.close()
}

// ---------- D. Completion semantics (spec §4D, PR4) ----------
console.log('== completion ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Completion probe', topic: null, time: '09:00', minutes: '45' })
  await p.reload()
  await p.waitForTimeout(250)
  const before = await state(p)
  const target = before.sessions.find((s) => s.title === 'Completion probe')
  await nav(p, 1)
  await p.waitForTimeout(250)
  await p.locator('.plan-session .plan-done').first().click()
  await p.waitForTimeout(250)
  const after = await state(p)
  const updated = after.sessions.find((s) => s.id === target.id)
  ok(after.sessions.length === before.sessions.length, 'completion updates the existing session (no duplicates)')
  ok(updated.done === true || updated.status === 'completed', 'session marked completed')
  ok(updated.createdAt === target.createdAt, 'original session record preserved (createdAt untouched)')
  await p.reload()
  await p.waitForTimeout(250)
  await nav(p, 1)
  await p.waitForTimeout(250)
  ok(await p.locator('.plan-session.completed .plan-done.done').count() >= 1, 'completed state persists across reload')
  await p.locator('.plan-session.completed .plan-done.done').first().click()
  await p.waitForTimeout(250)
  const reopened = (await state(p)).sessions.find((s) => s.id === target.id)
  ok(!(reopened.done === true) && reopened.status !== 'completed', 'control reopens the session (undo intact)')
  await p.close()
}

// ---------- E. Activity metrics (spec §7) ----------
console.log('== activity ==')
{
  const p = await newPage()
  await enter(p)
  const tiles = await p.locator('.study-summary .home-plan-metrics > div').count()
  ok(tiles === 2, 'exactly two Activity cards', String(tiles))
  const text = await p.locator('.study-summary').innerText()
  ok(text.includes('Today’s sessions') && text.includes('This week’s sessions'), 'the two required labels')
  ok(!text.includes('Streak') && !text.includes('Study time') && !/Completed\s*\n?\s*\d/.test(text), 'no redundant legacy labels')
  const values = await p.locator('.study-summary .home-plan-metrics b').allInnerTexts()
  ok(values.length === 2 && values.every((v) => /^\d+ \/ \d+$/.test(v.trim())), 'calculation format preserved (completed / planned)', JSON.stringify(values))
  await p.close()
}

// ---------- F. Home content order (spec §8, PR18) ----------
console.log('== home order ==')
{
  const p = await newPage()
  await enter(p)
  const domOrder = await p.evaluate(() => {
    const sel = ['.home-heading', '.main-track-card', '.study-summary', '.focus-panel']
    const els = sel.map((s) => document.querySelector(s))
    if (els.some((e) => !e)) return null
    return els.every((e, i) => i === 0 || (els[i - 1].compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0)
  })
  ok(domOrder === true, 'DOM order: greeting+Add > Main Track > Activity > Focus')
  ok(await p.locator('.side-track-block').count() === 0, 'no duplicate Side Tracks section elsewhere on Home')
  await p.close()
  // mobile: visual order follows the same sequence
  const m = await newPage(390, 844)
  await enter(m)
  const ys = await m.evaluate(() => ['.home-heading', '.main-track-card', '.study-summary', '.focus-panel']
    .map((s) => document.querySelector(s)?.getBoundingClientRect().top + window.scrollY))
  ok(ys.every((y, i) => i === 0 || y >= ys[i - 1] - 2), 'mobile vertical order follows the sequence', JSON.stringify(ys))
  await m.close()
}

// ---------- G. Manage dialog: independent multi-select (spec §5) ----------
console.log('== manage multi-select ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Manage probe', topic: null, time: '09:00', minutes: '45' })
  await p.locator('[data-manage-side-tracks]').click()
  await p.waitForTimeout(200)
  ok(await p.locator('.manage-tracks-dialog').count() === 1, 'Manage opens the contextual dialog')
  ok(await p.locator('.top-back').count() === 0, 'Manage does not navigate to Settings')
  const switches = p.locator('.manage-tracks-dialog [role=switch]')
  ok(await switches.count() === 4, 'one switch per Side Track', String(await switches.count()))
  const rows = await p.locator('.manage-tracks-dialog .manage-track').evaluateAll((els) =>
    els.map((el) => ({
      name: el.querySelector('.manage-track-copy b')?.textContent,
      hasSwitch: !!el.querySelector('.manage-track-head [role=switch]'),
      label: el.querySelector('[role=switch]')?.getAttribute('aria-label'),
      state: el.querySelector('[role=switch]')?.getAttribute('data-state'),
      extra: el.querySelectorAll('small, details, .manage-topic, .manage-module').length,
    })))
  ok(rows.every((r) => r.hasSwitch && r.name && /^Show .+ sessions on Home$/.test(r.label)), 'name beside switch with clear selected state', JSON.stringify(rows[0]))
  ok(rows.every((r) => r.extra === 0), 'rows show only names + switches (no hierarchy/status browsing)', JSON.stringify(rows.map((r) => r.extra)))
  ok(await p.locator('.manage-tracks-dialog details, .manage-track-details, .manage-topic').count() === 0, 'no expandable Module/Topic hierarchy in the dialog')
  ok(rows[0].state === 'checked' && rows.slice(1).every((r) => r.state === 'unchecked'), 'defaults: DSA ON, others OFF', JSON.stringify(rows.map((r) => r.state)))
  // independent toggling: two ON is valid
  await switches.nth(2).click()
  await p.waitForTimeout(150)
  ok(await switches.nth(0).getAttribute('data-state') === 'checked' && await switches.nth(2).getAttribute('data-state') === 'checked', 'switches are independent (multi-ON valid)')
  // keyboard: focus starts inside the dialog and Tab stays within
  await p.keyboard.press('Tab')
  const focusIn = await p.evaluate(() => !!document.activeElement?.closest('.manage-tracks-dialog'))
  ok(focusIn, 'keyboard focus moves inside the dialog')
  // Close button is outlined secondary
  const close = await p.locator('.manage-tracks-dialog .secondary-dialog-button').evaluate((el) => {
    const s = getComputedStyle(el)
    return { bw: parseFloat(s.borderTopWidth), bg: s.backgroundColor }
  })
  ok(close.bw > 0 && close.bg !== 'rgba(0, 0, 0, 0)', 'Close uses the outlined secondary style', JSON.stringify(close))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  ok(await p.locator('.manage-tracks-dialog').count() === 0, 'Escape closes the dialog')
  ok((await visibleTracks(p)).length === 2, 'two side tracks visible after toggle', JSON.stringify(await visibleTracks(p)))
  // outside click closes
  await p.locator('[data-manage-side-tracks]').click()
  await p.waitForTimeout(200)
  await p.mouse.click(8, 300)
  await p.waitForTimeout(250)
  ok(await p.locator('.manage-tracks-dialog').count() === 0, 'outside click closes the dialog')
  // persistence
  await p.reload()
  await p.waitForTimeout(250)
  ok((await visibleTracks(p)).length === 2, 'visibility persists across reload', JSON.stringify(await visibleTracks(p)))
  // all OFF is valid and Manage stays accessible
  await p.locator('[data-manage-side-tracks]').click()
  await p.waitForTimeout(200)
  for (let i = 0; i < 4; i++) {
    const s = p.locator('.manage-tracks-dialog [role=switch]').nth(i)
    if (await s.getAttribute('data-state') === 'checked') await s.click()
  }
  await p.waitForTimeout(150)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  ok((await visibleTracks(p)).length === 0, 'all OFF: no visible side tracks configured')
  ok(await p.locator('[data-manage-side-tracks]').count() === 1, 'all OFF: Manage control still accessible')
  await p.close()
}

// ---------- H. Migration of PR7's single-select field (spec §5D) ----------
console.log('== migration ==')
async function migrateCase(label, mutate, expectTracks, expectGroups) {
  const p = await newPage()
  await enter(p)
  await p.evaluate((src) => {
    const k = 'zero-job-ready-react-v1'
    const s = JSON.parse(localStorage.getItem(k))
    new Function('s', `(${src})(s)`)(s)
    localStorage.setItem(k, JSON.stringify(s))
  }, mutate.toString())
  await p.reload()
  await p.waitForTimeout(250)
  const st = await state(p)
  ok(JSON.stringify(st.profile.homeSideTracks) === JSON.stringify(expectTracks),
    `${label}: migrated to ${JSON.stringify(expectTracks)}`, JSON.stringify(st.profile.homeSideTracks))
  if (expectTracks === null) ok(st.profile.homeSideTrack === undefined, `${label}: legacy field not persisted`)
  const checked = await visibleSwitches(p)
  ok(checked === expectGroups, `${label}: ${expectGroups} visible track switch(es)`, String(checked))
  await p.close()
}
await migrateCase('no field defaults to DSA', (s) => { delete s.profile.homeSideTrack; delete s.profile.homeSideTracks }, ['dsa'], 1)
await migrateCase('PR7 single valid selection retained', (s) => { delete s.profile.homeSideTracks; s.profile.homeSideTrack = 'generative-ai' }, ['generative-ai'], 1)
await migrateCase('PR7 single invalid id rejected -> default', (s) => { delete s.profile.homeSideTracks; s.profile.homeSideTrack = 'bogus-track' }, ['dsa'], 1)
await migrateCase('valid multi array preserved', (s) => { delete s.profile.homeSideTrack; s.profile.homeSideTracks = ['system-design', 'career'] }, ['system-design', 'career'], 2)
await migrateCase('explicit empty array preserved', (s) => { delete s.profile.homeSideTrack; s.profile.homeSideTracks = [] }, [], 0)
await migrateCase('invalid ids rejected + dupes removed', (s) => { delete s.profile.homeSideTrack; s.profile.homeSideTracks = ['bogus', 'dsa', 'bogus', 'dsa'] }, ['dsa'], 1)
await migrateCase('array wins over stale legacy field', (s) => { s.profile.homeSideTrack = 'career'; s.profile.homeSideTracks = ['dsa'] }, ['dsa'], 1)

// ---------- I. Visibility never modifies learning data (spec §5E) ----------
console.log('== visibility-only guarantee ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Invariant probe', topic: 'main', time: '09:00', minutes: '45' })
  await p.reload()
  await p.waitForTimeout(250)
  const snapshot = (s) => {
    const c = structuredClone(s)
    delete c.profile.homeSideTrack
    delete c.profile.homeSideTracks
    return JSON.stringify(c)
  }
  const before = await state(p)
  await p.locator('[data-manage-side-tracks]').click()
  await p.waitForTimeout(200)
  for (const i of [1, 2, 3]) await p.locator('.manage-tracks-dialog [role=switch]').nth(i).click()
  await p.waitForTimeout(200)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  await p.locator('[data-manage-side-tracks]').click()
  await p.waitForTimeout(200)
  for (const i of [0, 1, 2, 3]) {
    const s = p.locator('.manage-tracks-dialog [role=switch]').nth(i)
    if (await s.getAttribute('data-state') === 'checked') await s.click()
  }
  await p.waitForTimeout(200)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  const after = await state(p)
  ok(snapshot(after) === snapshot(before), 'sessions, topics, progress, notes, tracks, allocation unchanged by visibility toggles')
  ok(after.sessions.length === before.sessions.length && after.notes.length === before.notes.length, 'no session or note created/deleted')
  const stored = await p.evaluate(() => localStorage.getItem('zero-job-ready-react-v1'))
  ok(stored.includes('"homeSideTracks"') && !stored.includes('"homeSideTrack":'), 'storage holds only the new multi-select field (backup compatible)')
  // OFF tracks' sessions/history remain intact in data (and on the Plan screen)
  await addSession(p, { title: 'Hidden track session', topic: 'side', time: '13:00', minutes: '45' })
  const st = await state(p)
  ok(st.sessions.some((s) => s.trackId === 'dsa'), 'DSA session still stored while DSA visibility is OFF')
  await nav(p, 1)
  await p.waitForTimeout(250)
  const td = await dhakaToday(p)
  const todayCount = (await state(p)).sessions.filter((x) => x.date === td).length
  const planCount = await p.locator('.plan-screen .plan-session').count()
  ok(planCount === todayCount && todayCount >= 2, 'OFF track sessions remain visible in the Plan screen', `plan ${planCount} vs stored today ${todayCount}`)
  await p.close()
}

// ---------- J. Focus timer + plan completion regressions (spec §10) ----------
console.log('== regressions ==')
{
  const p = await newPage()
  await enter(p)
  const focusBefore = await p.locator('.focus-panel button').first().innerText()
  await p.locator('.focus-panel button').first().click()
  await p.waitForTimeout(1200)
  const focusDuring = await p.locator('.focus-panel button').first().innerText()
  ok(focusBefore !== focusDuring, 'focus timer starts from Home', `${focusBefore} -> ${focusDuring}`)
  await p.locator('.focus-panel button').first().click()
  // plan screen completion still works
  await addSession(p, { title: 'Plan regression probe', topic: null, time: '11:00', minutes: '45' })
  await nav(p, 1)
  await p.waitForTimeout(250)
  const done = p.locator('.plan-session .plan-done').first()
  await done.click()
  await p.waitForTimeout(250)
  const st = await state(p)
  const probe = st.sessions.find((s) => s.title === 'Plan regression probe')
  ok(probe && (probe.done === true || probe.status === 'completed'), 'Plan screen completion intact')
  await p.reload()
  await p.waitForTimeout(250)
  await nav(p, 1)
  await p.waitForTimeout(250)
  ok(await p.locator('.plan-session.completed .plan-done.done').count() >= 1, 'Plan reflects persisted completion after reload')
  await p.close()
}

// ---------- K. Responsive sweep: 8 widths x 2 themes (spec §10) ----------
console.log('== responsive sweep ==')
for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440]) {
  for (const theme of ['light', 'dark']) {
    const p = await newPage(width, width < 700 ? 780 : 900)
    await enter(p)
    await setTheme(p, theme)
    const key = await p.evaluate(() => ({
      heading: !!document.querySelector('.home-heading'),
      main: !!document.querySelector('.main-track-card'),
      plan: !!document.querySelector('.track-today'),
      manage: !!document.querySelector('.track-today-head [data-manage-side-tracks]'),
      activity: document.querySelectorAll('.study-summary .home-plan-metrics > div').length,
      focus: !!document.querySelector('.focus-panel'),
    }))
    ok(key.heading && key.main && key.plan && key.manage && key.activity === 2 && key.focus,
      `${width}px ${theme}: all Home sections present`, JSON.stringify(key))
    ok(await p.locator('.home-section').count() === 0, `${width}px ${theme}: no legacy Today\u2019s Plan section`)
    ok(await noHScroll(p), `${width}px ${theme}: no horizontal overflow`)
    if (width <= 430) {
      await p.locator('.home-add').click()
      await p.waitForTimeout(150)
      const fits = await p.locator('.session-dialog').evaluate((el) => el.getBoundingClientRect().width <= window.innerWidth)
      ok(fits, `${width}px ${theme}: Add dialog fits the viewport`)
      await p.keyboard.press('Escape')
      await p.waitForTimeout(100)
    }
    await p.close()
  }
}

await browser.close()
if (pageErrors.length) {
  console.log('PAGE ERRORS:', [...new Set(pageErrors)])
  failures += pageErrors.length
}
if (consoleErrors.length) {
  console.log('CONSOLE ERRORS:', [...new Set(consoleErrors)])
  failures += consoleErrors.length
}
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
