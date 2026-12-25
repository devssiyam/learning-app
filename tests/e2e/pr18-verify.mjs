import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

// PR #18 targeted verification: consolidated UI refinement —
// §2 abbreviated dates, §3 Home (topic list / Activity / focus 45),
// §4 Plan (full-width switch, compact toolbar, day strip, rounded-square
// control), §5 Topic Hub notes (entry points + explicit Save/Cancel),
// §6 Profile & Settings (unified surface, avatar preview dialog),
// §7 icon/text alignment spot checks.
const URL = process.env.APP_URL || 'http://localhost:4173'
const PIN = '2026-12-18T06:00:00Z'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0
let failures = 0
const pageErrors = []
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}

async function newPage(width = 1280, height = 900) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => pageErrors.push(String(e)))
  await p.clock.install({ time: new Date(PIN) })
  await p.addInitScript(() => {
    const hide = () => { const s = document.createElement('style'); s.textContent = '[data-sonner-toaster]{display:none!important}'; document.head.appendChild(s) }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hide, { once: true }); else hide()
  })
  await p.goto(URL)
  return p
}
const enter = async (p) => { await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen'); await p.waitForTimeout(250) }
const nav = (p, i) => p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1')))
const setTheme = async (p, t) => { await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), t); await p.waitForTimeout(80) }
async function addSession(p, { title, topic = null, time = '09:00', minutes = '45' }) {
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill(title)
  if (topic) {
    await p.locator('#sessionTopic').click()
    if (topic === 'side') await p.getByRole('menuitemradio', { name: /^9\./ }).first().click()
    else await p.getByRole('menuitemradio').nth(1).click()
    await p.waitForTimeout(120)
  }
  await p.locator('#sessionDate').fill('2026-12-18')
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

// ---------- §2 + §3: Home ----------
console.log('== home (dates, topic list, activity, focus) ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Main probe', topic: 'main', time: '09:00', minutes: '45' })
  await addSession(p, { title: 'Side probe', topic: 'side', time: '10:00', minutes: '45' })
  await addSession(p, { title: 'Plain probe', topic: null, time: '11:00', minutes: '45' })
  await p.reload(); await p.waitForTimeout(300)

  ok(await p.locator('.home-section').count() === 0, 'Today’s Plan section removed')
  ok(await p.locator('.plan-group-main, .plan-side-group, .side-track-heading').count() === 0,
    'no separate Main/Side Track session presentations')
  const eyebrow = await p.locator('.eyebrow').innerText()
  ok(/^[A-Za-z]+, Dec 18$/.test(eyebrow.trim()), `eyebrow uses abbreviated month (${eyebrow})`)
  const items = await p.locator('.track-today-list li').allInnerTexts()
  ok(items.length === 2, `topic list deduped, topics only (${items.length})`, JSON.stringify(items))
  ok(!/\d+\s*(min|hr)|\d{1,2}:\d{2}/.test(items.join(' | ')), 'no durations or times in the list')
  ok(await p.locator('.track-today-list li a, .track-today-list li button').count() === 0, 'topic names not clickable')
  ok(await p.locator('[data-manage-side-tracks]').count() === 1, 'Manage reachable from the list header')
  ok(await p.locator('.track-next-milestone button').count() === 1, 'Continue action kept')
  ok(await p.locator('.study-summary .home-plan-metrics > div').count() === 2, 'Activity keeps both metrics')
  const metricStyle = await p.locator('.study-summary .home-plan-metrics > div').first().evaluate((el) => ({
    border: getComputedStyle(el).borderTopWidth, bg: getComputedStyle(el).backgroundColor, radius: getComputedStyle(el).borderTopLeftRadius,
  }))
  // PR27 Round 5: Activity metrics are background-integrated (transparent fill,
  // subtle 1px outline + radius retained) instead of filled stat cards.
  ok(metricStyle.border === '1px' && metricStyle.bg === 'rgba(0, 0, 0, 0)' && metricStyle.radius !== '0px', 'Activity metrics background-integrated with subtle outline (R5)', JSON.stringify(metricStyle))
  const focus = (await p.locator('.focus-time').innerText()).replace(/\s/g, '')
  ok(focus === '45:00', `focus default is 45:00 (${focus})`)
  // completion records 45 minutes
  await p.locator('.focus-controls button').first().click()
  await p.clock.fastForward(45 * 60 * 1000 + 2000)
  await p.waitForTimeout(400)
  const rec = (await state(p)).sessions.find((s) => s.title === 'Focus session')
  ok(rec && rec.actualMinutes === 45 && rec.done === true, 'focus completion logs 45 minutes', JSON.stringify(rec && { m: rec.actualMinutes }))
  // code-only session (no topicId) must resolve through topicCode and appear in the Home list
  const curriculum = JSON.parse(fs.readFileSync(new globalThis.URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
  const codeTopic = curriculum.filter((ph) => ph.track === 'main').flatMap((ph) => ph.modules).flatMap((m) => m.topics).find((t) => !items.includes(t.title))
  ok(Boolean(codeTopic), 'fixture: an unresolved-by-id main topic exists', JSON.stringify(items))
  await p.evaluate((t) => {
    const k = 'zero-job-ready-react-v1'
    const s = JSON.parse(localStorage.getItem(k))
    s.sessions.push({ id: 'code-only-probe', title: 'Code only probe', date: '2026-12-18', startTime: '12:00', minutes: 45, topicCode: t.code, trackId: 'fullstack', protected: true, custom: true, done: false, status: 'upcoming', createdAt: 1 })
    localStorage.setItem(k, JSON.stringify(s))
  }, codeTopic)
  // the STORED payload is a valid code-only session (topicId absent)
  const rawFixture = await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('zero-job-ready-react-v1'))
    const x = (s.sessions || []).find((v) => v.id === 'code-only-probe')
    return x ? { topicId: x.topicId ?? null, topicCode: x.topicCode ?? null } : null
  })
  ok(Boolean(rawFixture) && rawFixture.topicId === null && rawFixture.topicCode === codeTopic.code,
    'stored fixture session is code-only (no topicId)', JSON.stringify(rawFixture))
  await p.reload(); await p.waitForTimeout(300)
  const injected = (await state(p)).sessions.find((s) => s.id === 'code-only-probe')
  ok(Boolean(injected) && injected.topicCode === codeTopic.code, 'code-only session survives load', JSON.stringify(injected && { topicCode: injected.topicCode }))
  const items2 = await p.locator('.track-today-list li').allInnerTexts()
  ok(items2.includes(codeTopic.title), `code-only session's topic appears in Home list (${codeTopic.title})`, JSON.stringify(items2))
  ok(items2.indexOf(codeTopic.title) > items2.indexOf(items[0]) && items2.indexOf(codeTopic.title) < items2.indexOf(items[1]),
    'Main Track topics stay before visible Side Track topics', JSON.stringify(items2))
  // empty state
  await p.evaluate(() => {
    const k = 'zero-job-ready-react-v1'
    const s = JSON.parse(localStorage.getItem(k))
    s.sessions = []
    localStorage.setItem(k, JSON.stringify(s))
  })
  await p.reload(); await p.waitForTimeout(300)
  ok(await p.locator('.track-today-empty').count() === 1 &&
    (await p.locator('.track-today-empty').innerText()).includes('No topics scheduled today.'),
    'simple empty state when nothing is scheduled')
  await p.close()
}

// ---------- §4: Plan ----------
console.log('== plan ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Plan probe', topic: 'main', time: '09:00', minutes: '45' })
  await nav(p, 1); await p.waitForSelector('.plan-screen')

  const sw = await p.locator('.plan-view-switch').boundingBox()
  const acts = await p.locator('.plan-actions').boundingBox()
  ok(sw && acts && Math.abs(sw.width - acts.width) < 6, 'view switch spans full width', JSON.stringify({ sw: sw?.width, acts: acts?.width }))
  const buttons = await p.locator('.plan-view-switch button').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))
  ok(Math.abs(buttons[0] - buttons[1]) < 6, 'Weekly/Monthly split 50/50', JSON.stringify(buttons))
  ok(await p.locator('.plan-view-switch button.active').innerText() === 'Weekly', 'selected state visible (Weekly)')
  const auto = p.locator('.plan-auto-button')
  ok(await auto.count() === 1 && (await auto.innerText()).trim() === 'Auto-plan', 'label is compact "Auto-plan"')
  ok(await auto.locator('svg').count() === 1, 'Auto-plan keeps its icon')
  const toolbar = await p.locator('.plan-toolbar').boundingBox()
  const head = await p.locator('.plan-day-header').boundingBox()
  ok(toolbar && head && toolbar.y < head.y, 'toolbar sits above the day header')
  const range = await p.locator('.week-switcher span').innerText()
  ok(/Dec \d+ – Dec \d+/.test(range) && !/December/.test(range), `week range abbreviated (${range})`)
  // prev/next still work
  await p.locator('[aria-label="Previous week"]').click(); await p.waitForTimeout(150)
  const prev = await p.locator('.week-switcher span').innerText()
  ok(/Dec \d+ – Dec \d+/.test(prev) && prev !== range, `prev week navigates (${prev})`)
  await p.locator('[aria-label="Next week"]').click(); await p.waitForTimeout(150)
  // day strip restraint
  const unsel = await p.locator('.day-strip button:not(.selected)').first().evaluate((el) => {
    const s = getComputedStyle(el); return { bg: s.backgroundColor, bw: s.borderTopWidth }
  })
  ok(unsel.bg === 'rgba(0, 0, 0, 0)' && (unsel.bw === '0px' || unsel.bw === '1px'), 'unselected days lighter', JSON.stringify(unsel))
  const sel = await p.locator('.day-strip button.selected').evaluate((el) => getComputedStyle(el).backgroundColor)
  ok(sel !== 'rgba(0, 0, 0, 0)', 'selected day carries the accent', sel)
  // rounded-square completion control
  const radius = await p.locator('.plan-done').first().evaluate((el) => parseFloat(getComputedStyle(el).borderRadius))
  ok(radius >= 6 && radius <= 12, `rounded-square completion control (${radius}px)`)
  // auto-plan safeguards intact
  await auto.click()
  await p.waitForSelector('.action-preview-dialog')
  ok((await p.locator('.action-preview-dialog').innerText()).includes('Review before adding'), 'auto-plan preview/confirm safeguard intact')
  await p.locator('.action-preview-dialog .secondary-dialog-button').click(); await p.waitForTimeout(150)
  // completion control round trip (before monthly navigation shifts the week view)
  await p.locator('.plan-done').first().click(); await p.waitForTimeout(250)
  ok((await p.locator('.plan-done').first().getAttribute('aria-pressed')) === 'true', 'completion control toggles')
  const done = (await state(p)).sessions.find((s) => s.title === 'Plan probe')
  ok(done && (done.done === true || done.status === 'completed'), 'completion persists in state')
  await p.locator('.plan-done').first().click(); await p.waitForTimeout(250)
  ok((await p.locator('.plan-done').first().getAttribute('aria-pressed')) === 'false', 'completion control reopens (undo)')
  // monthly labels abbreviated (last: switching months re-syncs the week view)
  await p.locator('.plan-view-switch button', { hasText: 'Monthly' }).click()
  await p.waitForSelector('.month-grid')
  const month = await p.locator('.week-switcher span').innerText()
  ok(month === 'Dec 2026', `monthly label abbreviated (${month})`)
  await p.locator('[aria-label="Next month"]').click(); await p.waitForTimeout(150)
  ok((await p.locator('.week-switcher span').innerText()) === 'Jan 2027', 'next month rolls the year with abbreviations')
  // toolbar stays on ONE row at 360 / 390 / 430 / desktop — no wrap, no overflow
  for (const w of [360, 390, 430, 1280]) {
    const pw = await newPage(w, 844)
    await enter(pw)
    await nav(pw, 1); await pw.waitForSelector('.plan-screen')
    const row = await pw.evaluate(() => {
      const tb = document.querySelector('.plan-toolbar')
      const kids = [...tb.children].map((k) => k.getBoundingClientRect())
      const centers = kids.map((r) => r.top + r.height / 2)
      const btn = tb.querySelector('.plan-auto-button').getBoundingClientRect()
      const range = tb.querySelector('span').getBoundingClientRect()
      const tbr = tb.getBoundingClientRect()
      return {
        sameRow: kids.length === 2 && Math.abs(centers[0] - centers[1]) <= 4,
        pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
        tbOverflow: tb.scrollWidth > tb.clientWidth,
        fits: Math.max(...kids.map((r) => r.right)) <= Math.round(tbr.right) + 1,
        btnH: Math.round(btn.height), rangeW: Math.round(range.width),
        dir: getComputedStyle(tb).flexDirection,
      }
    })
    ok(row.sameRow && row.dir === 'row' && !row.pageOverflow && !row.tbOverflow && row.fits,
      `toolbar one row @${w}px (no wrap/overflow)`, JSON.stringify(row))
    ok(row.btnH >= 36 && row.rangeW >= 90, `touch target + readable range @${w}px`, JSON.stringify(row))
    await pw.close()
  }
  await p.close()
}

// ---------- §5: Topic Hub notes ----------
console.log('== topic hub notes ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Hub probe', topic: 'main', time: '09:00', minutes: '45' })
  await p.locator('.track-next-milestone button').click()
  await p.waitForSelector('.topic-hub')
  await p.locator('.hub-tabs button', { hasText: 'Notes' }).click(); await p.waitForTimeout(250)

  ok(await p.locator('.hub-section-head', { hasText: 'Topic notes' }).locator('button').count() === 0,
    'no New note beside the heading')
  const entry = await p.locator('.hub-note-list-actions button, .hub-empty-note button').count()
  ok(entry === 1, `exactly one New note entry point (${entry})`)
  // Cancel discards
  await p.locator('.hub-note-list-actions button, .hub-empty-note button').first().click()
  await p.waitForSelector('.hub-note-editor.is-new')
  ok((await p.locator('.hub-note-state').innerText()).includes('Unsaved draft'), 'draft state shown')
  ok(await p.locator('.hub-note-actions button', { hasText: 'Save Note' }).count() === 1, 'explicit Save Note')
  ok(await p.locator('.hub-note-actions button', { hasText: 'Cancel' }).count() === 1, 'explicit Cancel')
  await p.locator('#hub-note-title').fill('Discard me')
  await p.locator('#hub-note-body').fill('Should never persist')
  await p.locator('.hub-note-actions button', { hasText: 'Cancel' }).click()
  await p.waitForTimeout(600)
  ok((await state(p)).notes.length === 0, 'Cancel creates nothing')
  ok(await p.locator('.hub-note-editor').count() === 0, 'draft closed after Cancel')
  // Save creates exactly one note
  await p.locator('.hub-note-list-actions button, .hub-empty-note button').first().click()
  await p.waitForSelector('.hub-note-editor.is-new')
  await p.locator('#hub-note-title').fill('Saved topic note')
  await p.locator('#hub-note-body').fill('Persisted body')
  await p.locator('.hub-note-actions button', { hasText: 'Save Note' }).click()
  await p.waitForTimeout(800)
  let notes = (await state(p)).notes
  ok(notes.length === 1 && notes[0].title === 'Saved topic note', 'Save creates exactly one note', String(notes.length))
  ok(Boolean(notes[0].topicId), 'note keeps its topic association')
  ok(await p.locator('.hub-note-editor.is-new').count() === 0, 'draft mode exited after Save')
  await p.waitForTimeout(600)
  ok((await state(p)).notes.length === 1, 'no double-save after the autosave window')
  ok(await p.locator('.hub-note-item').count() === 1, 'note listed in the Topic Hub')
  // appears in main Notes too
  await p.locator('.hub-back').click(); await p.waitForTimeout(250)
  await nav(p, 3); await p.waitForTimeout(300)
  ok(await p.locator('.note-card', { hasText: 'Saved topic note' }).count() === 1, 'note appears in main Notes')
  // existing-note autosave preserved
  await nav(p, 0); await p.waitForTimeout(200)
  await p.locator('.track-next-milestone button').click()
  await p.waitForSelector('.topic-hub')
  await p.locator('.hub-tabs button', { hasText: 'Notes' }).click(); await p.waitForTimeout(250)
  await p.locator('.hub-note-item > button').first().click(); await p.waitForTimeout(200)
  ok((await p.locator('.hub-note-state').innerText()).includes('Autosaves locally'), 'saved note opens in autosave mode')
  await p.locator('#hub-note-body').fill('Edited by autosave')
  await p.waitForTimeout(700)
  ok((await state(p)).notes[0].body === 'Edited by autosave', 'existing-note autosave preserved')
  await p.close()
}

// ---------- §6: Settings + avatar ----------
console.log('== settings + avatar ==')
{
  const p = await newPage()
  await enter(p)
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-sections')

  const heads = await p.locator('.settings-sections > .setting-panel .setting-head h2').allInnerTexts()
  ok(heads.length >= 4 && heads[0] === 'Account' && !heads.includes('Data & Storage'), `sections keep their headings (${heads.join(' / ')})`)  // PR27 round 2
  const order = await p.locator('.settings-sections > .setting-panel').evaluateAll((els) => els.map((e) => e.className))
  ok(order[order.length - 1].includes('feedback-panel'), 'Give Us Feedback is the final section', JSON.stringify(order))
  ok(await p.locator('.settings-sections .feedback-panel .feedback-card').count() === 1, 'feedback lives inside the unified surface')
  ok(await p.locator('.settings-sections .about-feedback').count() === 1, 'feedback not duplicated')
  const panel = await p.locator('.settings-sections > .setting-panel').first().evaluate((el) => {
    const s = getComputedStyle(el); return { bg: s.backgroundColor, bw: s.borderTopWidth, radius: s.borderTopLeftRadius }
  })
  // PR26 round 2: settings groups sit directly on the page background (no boxed
  // cards); hierarchy comes from spacing + hairline dividers between sections.
  ok(panel.bg === 'rgba(0, 0, 0, 0)' && panel.radius === '0px', 'sections are one surface (no per-section cards)', JSON.stringify(panel))
  ok(await p.locator('.danger-actions .danger-card').count() === 2, 'Danger Zone keeps both actions')
  const dangerBg = await p.locator('.danger-actions .danger-card').first().evaluate((el) => getComputedStyle(el).backgroundColor)
  ok(dangerBg === 'rgba(0, 0, 0, 0)', 'danger actions without big card backgrounds', dangerBg)
  ok(await p.locator('.theme-choice button').count() === 2, 'Appearance keeps compact Light/Charcoal controls')
  ok(await p.locator('.profile-photo-actions').count() === 0, 'no Remove action beside the name')
  ok(await p.locator('.profile-avatar svg.lucide-user-round').count() === 1, 'default UserRound avatar')
  // alignment spot checks (§7)
  const headAlign = await p.locator('.setting-head').first().evaluate((el) => {
    const icon = el.querySelector('.setting-icon')?.getBoundingClientRect()
    const h = el.querySelector('h2')?.getBoundingClientRect()
    return icon && h ? Math.abs((icon.top + icon.height / 2) - (h.top + h.height / 2)) : null
  })
  ok(headAlign !== null && headAlign <= 3, `section heading icon vertically centered (${headAlign?.toFixed(1)}px)`)
  // avatar: no photo -> picker
  await p.locator('.profile-avatar input').waitFor()
  // seed photo -> preview dialog flow
  await p.evaluate(() => {
    const k = 'zero-job-ready-react-v1'
    const s = JSON.parse(localStorage.getItem(k))
    s.profile.photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAABlBMVEX/AAD///9BHTQRAAAADUlEQVQI12P4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg=='
    localStorage.setItem(k, JSON.stringify(s))
  })
  await p.reload(); await p.waitForTimeout(300)
  await p.locator('.profile-trigger').click(); await p.waitForSelector('.settings-sections')
  ok(await p.locator('.profile-avatar input').count() === 0, 'photo avatar has no inline file input')
  await p.locator('.profile-avatar').click()
  await p.waitForSelector('.photo-preview-dialog')
  const dlg = await p.locator('.photo-preview-dialog').innerText()
  ok(dlg.includes('Profile Photo') && dlg.includes('Upload New') && dlg.includes('Delete'), 'preview: title + exactly Upload New + Delete')
  ok(await p.locator('.photo-preview-dialog img').count() === 1, 'preview shows a larger photo')
  ok(await p.locator('.photo-preview-dialog .auth-close').count() === 1, 'clear close control')
  // cancel of delete keeps photo
  await p.locator('.photo-preview-actions .danger-outline').click()
  await p.waitForSelector('.photo-preview-confirm')
  await p.locator('.photo-preview-confirm .secondary-action').click(); await p.waitForTimeout(150)
  ok(await p.locator('.profile-avatar img').count() === 1, 'delete cancel keeps the photo')
  // confirm restores default
  await p.locator('.photo-preview-actions .danger-outline').click()
  await p.waitForSelector('.photo-preview-confirm')
  await p.locator('.photo-preview-confirm .danger-outline').click(); await p.waitForTimeout(200)
  ok(await p.locator('.profile-avatar svg.lucide-user-round').count() === 1 && !(await state(p)).profile.photo,
    'confirmed delete restores the default avatar')
  await p.close()
}

// ---------- §7: shared component alignment (both themes) ----------
console.log('== icon/text alignment ==')
{
  for (const theme of ['dark', 'light']) {
    const p = await newPage()
    await enter(p)
    await setTheme(p, theme)
    const navAlign = await p.locator('.side-nav .nav-link').first().evaluate((el) => {
      const svg = el.querySelector('svg')?.getBoundingClientRect()
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let textNode = null
      while (walker.nextNode()) { if (walker.currentNode.textContent.trim()) { textNode = walker.currentNode; break } }
      if (!svg || !textNode) return null
      const range = document.createRange(); range.selectNodeContents(textNode)
      const r = range.getBoundingClientRect()
      return Math.abs((svg.top + svg.height / 2) - (r.top + r.height / 2))
    })
    ok(navAlign !== null && navAlign <= 4, `${theme}: sidebar nav icon aligned with label (${navAlign?.toFixed(1)}px)`)
    await nav(p, 1); await p.waitForTimeout(200)
    const toolbarAlign = await p.locator('.plan-toolbar').evaluate((el) => {
      const kids = [...el.children].map((c) => c.getBoundingClientRect())
      const centers = kids.map((r) => r.top + r.height / 2)
      return Math.max(...centers) - Math.min(...centers)
    })
    ok(toolbarAlign <= 4, `${theme}: plan toolbar items share a baseline (${toolbarAlign.toFixed(1)}px)`)
    const dayAlign = await p.locator('.day-strip button').first().evaluate((el) => {
      const small = el.querySelector('small')?.getBoundingClientRect()
      const b = el.querySelector('b')?.getBoundingClientRect()
      return small && b ? Math.abs((small.left + small.width / 2) - (b.left + b.width / 2)) : null
    })
    ok(dayAlign !== null && dayAlign <= 2, `${theme}: day-strip label/number centered together (${dayAlign?.toFixed(1)}px)`)
    await p.close()
  }
}

console.log(`\npr18-verify: ${checks - failures}/${checks} passed, ${failures} failed`)
if (pageErrors.length) { console.log('PAGE ERRORS:', [...new Set(pageErrors)]); failures += pageErrors.length }
await browser.close()
process.exit(failures ? 1 : 0)
