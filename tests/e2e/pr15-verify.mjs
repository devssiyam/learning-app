import { chromium } from 'playwright'
import fs from 'node:fs'

// PR #15 verification.
// §8.1–9: Notes empty state (subtitle removed), text-only Create Note,
// note See More menu (exactly Edit Note / Delete Note, no undo text), note
// create/edit/delete + functional Undo recovery, hub autosave surviving a
// reload, topic association, By Topic unchanged, application-wide three-dot
// audit (session actions menu: no redundant undo descriptions, Remove +
// Undo flow intact), Syllabus label→trigger semantic correction (div/span +
// aria-labelledby, no <label> wrapper) with PR #14 visuals unchanged, and
// responsive/theme checks. Screenshots are captured by pr15-shots.mjs.
const URL = process.env.APP_URL || 'http://localhost:4173'
const phasesData = JSON.parse(fs.readFileSync('src/content/curriculum.json', 'utf8'))
const nonExtPhases = phasesData.filter((p) => !p.extension)

let passed = 0
let failed = 0
const ok = (cond, msg, extra) => {
  if (cond) {
    passed++
    console.log(`  ok ${msg}`)
  } else {
    failed++
    console.error(`FAIL ${msg}${extra !== undefined ? ` :: ${JSON.stringify(extra)}` : ''}`)
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const pageErrors = []
const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
p.on('pageerror', (e) => pageErrors.push(e.message))
p.setDefaultTimeout(8000)
// Pinned clock (= 12:00 Asia/Dhaka, Monday) so seeded session dates land in
// the visible plan week — same convention as browser.mjs and pr15-shots.mjs.
await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })

async function themeState() {
  return p.evaluate(() => {
    const html = document.documentElement
    const sum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
    return {
      theme: html.dataset.theme || '',
      dark: html.classList.contains('dark'),
      bg: sum(getComputedStyle(document.body).backgroundColor),
      fg: sum(getComputedStyle(document.body).color),
    }
  })
}
// PR #13 theme flow: Settings → Appearance (keeps React state, persisted
// state, data-theme and .dark in sync).
async function setTheme(t) {
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.theme-choice')
  await p.locator('.theme-choice button[aria-label="' + (t === 'light' ? 'Light theme' : 'Charcoal theme') + '"]').click()
  await p.waitForTimeout(150)
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
  const s = await themeState()
  const wantDark = t === 'dark'
  const good = s.theme === t && s.dark === wantDark && (s.bg >= 384) === !wantDark && (s.fg >= 384) === wantDark
  if (!good) throw new Error(`theme ${t} not applied: ${JSON.stringify(s)}`)
}
const nav = (i) =>
  p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()
const noHScroll = () =>
  p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
const trackFor = (phase) =>
  phase.trackId ||
  (phase.track === 'side'
    ? (phase.name.toLowerCase().includes('system design') ? 'system-design'
      : phase.name.toLowerCase().includes('generative ai') ? 'generative-ai' : 'career')
    : phase.track === 'parallel'
      ? (phase.name.toLowerCase().includes('dsa') ? 'dsa' : 'career')
      : 'fullstack')

// ---------------------------------------------------------------------------
await p.goto(URL)
await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
await p.waitForTimeout(250)
await setTheme('light')

console.log('PR15 N1 — All Notes empty state + text-only Create Note')
{
  await nav(3)
  await p.waitForSelector('.notes-empty')
  const empty = await p.evaluate(() => {
    const box = document.querySelector('.notes-empty')
    const btn = box.querySelector('button')
    return {
      text: box.innerText,
      spans: box.querySelectorAll(':scope > span').length,
      btnText: btn?.innerText.trim() ?? null,
      btnSvgs: btn ? btn.querySelectorAll('svg').length : -1,
      btnCount: box.querySelectorAll('button').length,
    }
  })
  ok(empty.text.includes('No notes yet'), 'empty state keeps "No notes yet"', empty.text.slice(0, 80))
  ok(!empty.text.includes('Write a personal note'), 'subtitle removed completely', empty.text)
  ok(empty.spans === 0, 'no leftover subtitle span in the empty state', empty.spans)
  ok(empty.btnText === 'Create Note' && empty.btnSvgs === 0 && empty.btnCount === 1, 'Create Note button is text-only with the exact label', empty)
  // The action still works: opens the editor and saves a note.
  await p.locator('.notes-empty button').click()
  await p.waitForSelector('.shared-note-title')
  await p.fill('.shared-note-title', 'Autosave note')
  await p.fill('.note-textarea', 'First body')
  await p.getByText('Save note', { exact: true }).first().click()
  await p.waitForSelector('.note-card')
  ok((await p.locator('.note-card').count()) === 1, 'Create Note action creates a note')
  ok((await p.locator('.note-card').first().innerText()).includes('First body'), 'created note renders its content')
}

console.log('PR15 N2 — By Topic view unchanged')
{
  await p.getByRole('tab', { name: /By topic/i }).click()
  await p.waitForTimeout(200)
  const browse = await p.evaluate(() => ({
    tree: document.querySelectorAll('.notes-browse-tree').length,
    empty: document.querySelector('.hub-empty')?.innerText ?? '',
  }))
  ok(browse.tree === 1, 'By Topic renders its browse tree')
  ok(browse.empty.includes('No topic-linked notes yet') && browse.empty.includes('Personal notes remain available in All Notes.'), 'By Topic empty copy unchanged (personal note only)', browse.empty)
  await p.getByRole('tab', { name: /All notes/i }).click()
  await p.waitForTimeout(200)
  ok((await p.locator('.note-card').count()) === 1, 'back to All Notes keeps the note')
}

console.log('PR15 N3 — note See More menu: exactly Edit Note / Delete Note, undo preserved separately')
{
  await p.locator('[aria-label="Actions for Autosave note"]').click()
  await p.waitForSelector('.mini-menu')
  const menu = await p.evaluate(() => {
    const content = document.querySelector('.mini-menu')
    const items = [...content.querySelectorAll('[role=menuitem]')]
    return { texts: items.map((i) => i.innerText.trim()), all: content.innerText }
  })
  ok(menu.texts.length === 2, 'menu exposes exactly two actions', menu.texts)
  ok(menu.texts[0] === 'Edit Note' && menu.texts[1] === 'Delete Note', 'labels are Edit Note and Delete Note (no undo suffix)', menu.texts)
  ok(!/undo/i.test(menu.all), 'no Undo-related text inside the menu', menu.all)
  ok((await p.locator('[aria-label="Actions for Autosave note"]').count()) === 1, 'three-dot trigger unchanged')
  // Edit works
  await p.getByRole('menuitem', { name: 'Edit Note' }).click()
  await p.waitForSelector('.shared-note-title')
  await p.fill('.note-textarea', 'Edited body')
  await p.getByText('Save changes', { exact: true }).first().click()
  await p.waitForTimeout(250)
  ok((await p.locator('.note-card').first().innerText()).includes('Edited body'), 'Edit Note updates the note')
  // Delete works and the functional Undo recovery remains (separate from the menu)
  await p.locator('[aria-label="Actions for Autosave note"]').click()
  await p.waitForSelector('.mini-menu')
  await p.getByRole('menuitem', { name: 'Delete Note' }).click()
  await p.waitForTimeout(200)
  ok((await p.locator('.note-card').count()) === 0, 'Delete Note removes the note')
  const banner = await p.evaluate(() => {
    const b = document.querySelector('.undo-banner')
    return b ? { text: b.innerText, hasUndo: Boolean(b.querySelector('button')) } : null
  })
  ok(banner && banner.text.includes('Note deleted') && /Undo available/.test(banner.text) && banner.hasUndo, 'deletion recovery banner still appears with its Undo control', banner)
  await p.locator('.undo-banner button').click()
  await p.waitForTimeout(250)
  const restored = await p.locator('.note-card').count()
  const restoredText = restored ? await p.locator('.note-card').first().innerText() : ''
  ok(restored === 1 && restoredText.includes('Autosave note') && restoredText.includes('Edited body'), 'Undo restores the deleted note with its data', { restored, restoredText: restoredText.slice(0, 60) })
}

console.log('PR15 N4 — hub autosave survives reload + topic association')
{
  await nav(2)
  await p.waitForSelector('.curriculum-tools')
  await p.locator('.phase-trigger').first().click()
  await p.waitForSelector('.topic-open')
  await p.locator('.topic-open').first().click()
  await p.waitForSelector('.topic-hub')
  await p.locator('[role=tab]:has-text("Notes")').click()
  await p.getByText('New note', { exact: true }).click()
  await p.fill('.shared-note-title', 'Linked note')
  await p.fill('.note-textarea', 'Hub autosave body')
  await p.locator('.hub-note-actions button:has-text("Save Note")').click()
  await p.waitForSelector('.hub-live')
  await p.waitForFunction(() => document.querySelector('.hub-live')?.textContent?.includes('Note saved locally'), undefined, { timeout: 4000 })
  ok(true, 'hub note saved explicitly ("Note saved locally")')
  await p.reload()
  await p.waitForTimeout(400)
  await nav(3)
  await p.waitForSelector('.note-card')
  const cards = await p.locator('.note-card').allInnerTexts()
  ok(cards.some((c) => c.includes('Linked note') && c.includes('Hub autosave body')), 'autosaved note survives a reload', cards.map((c) => c.slice(0, 30)))
  const linkedCard = p.locator('.note-card', { hasText: 'Linked note' })
  const footer = await linkedCard.locator('.note-topic-link').innerText()
  ok(footer.split('·').length === 3 && footer.trim().length > 0, 'topic association renders as track · code · title', footer)
  await p.getByRole('tab', { name: /By topic/i }).click()
  await p.waitForTimeout(200)
  ok((await p.locator('.notes-browse-topic').count()) >= 1, 'By Topic lists the topic with its note')
  await p.getByRole('tab', { name: /All notes/i }).click()
  await p.waitForTimeout(150)
}

console.log('PR15 N5 — application-wide audit: session actions menu')
{
  // Seed one session through the home Add dialog.
  await nav(0)
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill('Audit session')
  await p.locator('#sessionDate').fill('2026-12-14')
  await p.locator('#sessionTime').fill('09:00')
  await p.getByText('Add to plan', { exact: true }).first().click()
  await p.waitForTimeout(350)
  if (await p.locator('.dialog-conflict [role=checkbox]').count()) {
    await p.locator('.dialog-conflict [role=checkbox]').click()
    await p.getByText('Add to plan', { exact: true }).first().click()
    await p.waitForTimeout(400)
  }
  await nav(1)
  await p.waitForSelector('.plan-session')
  await p.locator('.plan-session [aria-label^="Actions for Audit session"]').first().click()
  await p.waitForSelector('.mini-menu')
  const menu = await p.evaluate(() => {
    const content = document.querySelector('.mini-menu')
    const items = [...content.querySelectorAll('[role=menuitem]')]
    return { texts: items.map((i) => i.innerText.trim()), all: content.innerText }
  })
  const expected = ['Mark in progress', 'Mark completed', 'Move to tomorrow…', 'Move to next available day…', 'Choose custom date…', 'Remove']
  ok(menu.texts.length === expected.length && expected.every((t, i) => menu.texts[i] === t), 'session menu keeps every action with clean labels', menu.texts)
  ok(!/undo/i.test(menu.all), 'no redundant undo description in the session menu', menu.all)
  ok(new Set(menu.texts).size === menu.texts.length, 'no duplicate menu items')
  // Remove + functional Undo still work
  const beforeCount = await p.locator('.plan-session').count()
  await p.getByRole('menuitem', { name: 'Remove', exact: true }).click()
  await p.waitForTimeout(200)
  const banner = await p.evaluate(() => {
    const b = document.querySelector('.undo-banner')
    return b ? b.innerText : null
  })
  ok(banner && banner.includes('Session removed') && /Undo available/.test(banner), 'session removal still shows the recovery banner', banner)
  await p.locator('.undo-banner button').click()
  await p.waitForTimeout(250)
  ok((await p.locator('.plan-session').count()) === beforeCount, 'Undo restores the removed session')
}

console.log('PR15 N6 — Syllabus filter semantics + PR #14 visuals unchanged')
{
  await nav(2)
  await p.waitForSelector('.curriculum-filters')
  const sem = await p.evaluate(() => {
    const groups = [...document.querySelectorAll('.curriculum-filters > .curriculum-filter')]
    return {
      labelWrappers: document.querySelectorAll('.curriculum-filters > label').length,
      groupCount: groups.length,
      groups: groups.map((g) => {
        const span = g.querySelector(':scope > span')
        const trigger = g.querySelector('button')
        const cs = getComputedStyle(g)
        const cb = trigger.getBoundingClientRect()
        const sb = span.getBoundingClientRect()
        const tb = (() => {
          const r = document.createRange()
          r.selectNodeContents(span)
          return r.getBoundingClientRect()
        })()
        return {
          text: span.textContent.trim(),
          spanId: span.id,
          labelledBy: trigger.getAttribute('aria-labelledby'),
          ariaLabel: trigger.getAttribute('aria-label'),
          color: cs.color,
          weight: Number(cs.fontWeight),
          flush: Math.abs(sb.x - cb.x) < 1,
          gap: cb.top - tb.bottom,
          ctrlW: cb.width,
          ctrlH: cb.height,
        }
      }),
      ext: (() => {
        const e = document.querySelector('.ext-toggle')
        const s = e.querySelector('span').getBoundingClientRect()
        const w = e.querySelector('[role=switch]').getBoundingClientRect()
        return { spanX: s.x, swX: w.x, spanCY: s.y + s.height / 2, swCY: w.y + w.height / 2 }
      })(),
    }
  })
  ok(sem.labelWrappers === 0 && sem.groupCount === 2, 'no <label> wraps the dropdown triggers; two filter groups', { labelWrappers: sem.labelWrappers, groupCount: sem.groupCount })
  const [tr, st] = sem.groups
  ok(tr.text === 'Track' && st.text === 'Status', 'visible labels are Track and Status', sem.groups.map((g) => g.text))
  ok(Boolean(tr.spanId) && tr.labelledBy === tr.spanId && Boolean(st.spanId) && st.labelledBy === st.spanId, 'each trigger references its visible label via aria-labelledby', sem.groups.map((g) => [g.spanId, g.labelledBy]))
  ok(tr.ariaLabel === 'Filter syllabus by track' && st.ariaLabel === 'Filter syllabus by status', 'aria-label attributes kept for existing accessibility queries')
  // Accessible names locatable through role-based queries too
  ok((await p.getByRole('button', { name: 'Track', exact: true }).count()) === 1, 'accessible name "Track" locatable via getByRole')
  ok((await p.getByRole('button', { name: 'Status', exact: true }).count()) === 1, 'accessible name "Status" locatable via getByRole')
  ok((await p.locator('[aria-label="Filter syllabus by track"]').count()) === 1, 'attribute query still locates the Track trigger')
  // PR #14 visual parity
  ok(Math.abs(tr.gap - st.gap) < 1 && tr.gap > 0 && Math.abs(tr.ctrlW - st.ctrlW) < 1 && Math.abs(tr.ctrlH - st.ctrlH) < 1, 'labels stay flush, gaps and control dimensions equal (PR #14 parity)', { tr, st })
  ok(tr.color === st.color && tr.weight === st.weight && tr.weight >= 600, 'label typography unchanged (ink, ≥600)', { tc: tr.color, tw: tr.weight })
  ok(sem.ext.spanX < sem.ext.swX && Math.abs(sem.ext.spanCY - sem.ext.swCY) <= 2, 'Extensions row unchanged (label left, switch right, centered)', sem.ext)
  ok(await noHScroll(), 'no horizontal scroll on Syllabus')
  // Keyboard operation
  const trigger = p.locator('[aria-label="Filter syllabus by track"]')
  await trigger.focus()
  await p.keyboard.press('Enter')
  await p.waitForSelector('.topic-picker-content')
  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(80)
  ok((await p.locator('.topic-picker-item[data-highlighted]').count()) >= 1, 'keyboard opens the menu and highlights an option')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(150)
  ok((await p.locator('.topic-picker-content').count()) === 0, 'Escape closes the menu')
  // Filtering still correct
  const expectedDsa = nonExtPhases.filter((ph) => trackFor(ph) === 'dsa').map((ph) => ph.name)
  await trigger.click()
  await p.waitForSelector('.topic-picker-content')
  await p.getByRole('menuitemradio', { name: /^DSA/ }).click()
  await p.waitForTimeout(200)
  const shown = await p.locator('.phase-title b').allInnerTexts()
  ok(shown.length === expectedDsa.length && shown.every((n, i) => n === expectedDsa[i]), 'Track filter returns the correct DSA phases', { shown, expectedDsa })
  await trigger.click()
  await p.waitForSelector('.topic-picker-content')
  await p.getByRole('menuitemradio', { name: 'All active tracks' }).click()
  await p.waitForTimeout(200)
  await p.locator('[aria-label="Filter syllabus by status"]').click()
  await p.waitForSelector('.topic-picker-content')
  await p.getByRole('menuitemradio', { name: 'Done' }).click()
  await p.waitForTimeout(200)
  ok((await p.locator('.phase-trigger').count()) === 0 && (await p.locator('.empty-inline').count()) === 1, 'Status filter still returns the correct (empty) result')
  await p.locator('[aria-label="Filter syllabus by status"]').click()
  await p.waitForSelector('.topic-picker-content')
  await p.getByRole('menuitemradio', { name: 'All topics' }).click()
  await p.waitForTimeout(200)
  ok((await p.locator('.phase-trigger').count()) === nonExtPhases.length, 'status reset restores all base phases')
}

console.log('PR15 N7 — responsive + both themes')
{
  // Tablet
  await p.setViewportSize({ width: 768, height: 1024 })
  await p.waitForTimeout(150)
  ok(await noHScroll(), 'no horizontal scroll at 768px (Syllabus)')
  await nav(3)
  await p.waitForSelector('.notes-heading')
  ok(await noHScroll(), 'no horizontal scroll at 768px (Notes)')
  // Dark theme via Appearance flow
  await setTheme('dark')
  await nav(2)
  await p.waitForSelector('.curriculum-filters')
  const darkGeo = await p.evaluate(() => {
    const groups = [...document.querySelectorAll('.curriculum-filters > .curriculum-filter')]
    const g0 = groups[0].getBoundingClientRect()
    const g1 = groups[1].getBoundingClientRect()
    const c0 = groups[0].querySelector('button').getBoundingClientRect()
    const c1 = groups[1].querySelector('button').getBoundingClientRect()
    return { y0: g0.y, y1: g1.y, w0: c0.width, w1: c1.width, h0: c0.height, h1: c1.height, color: getComputedStyle(groups[0]).color }
  })
  ok(Math.abs(darkGeo.y0 - darkGeo.y1) < 1 && Math.abs(darkGeo.w0 - darkGeo.w1) < 1 && Math.abs(darkGeo.h0 - darkGeo.h1) < 1, 'dark: filter groups aligned + equal', darkGeo)
  await p.locator('[aria-label="Filter syllabus by track"]').click()
  await p.waitForSelector('.topic-picker-content')
  const surface = await p.evaluate(() => {
    const c = getComputedStyle(document.querySelector('.topic-picker-content')).backgroundColor
    const m = c.match(/[\d.]+/g)
    return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1
  })
  ok(surface < 384, 'dark: dropdown menu surface matches dark theme', surface)
  await p.keyboard.press('Escape')
  await nav(3)
  await p.waitForSelector('.notes-heading')
  ok(await noHScroll(), 'no horizontal scroll at 768px dark (Notes)')
  // Mobile
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(150)
  await nav(2)
  await p.waitForSelector('.curriculum-filters')
  ok(await noHScroll(), 'no horizontal scroll at 390px (Syllabus)')
  const mob = await p.evaluate(() => {
    const groups = [...document.querySelectorAll('.curriculum-filters > .curriculum-filter')]
    const c0 = groups[0].querySelector('button').getBoundingClientRect()
    const c1 = groups[1].querySelector('button').getBoundingClientRect()
    return { w0: c0.width, h0: c0.height, w1: c1.width, h1: c1.height, y0: groups[0].getBoundingClientRect().y, y1: groups[1].getBoundingClientRect().y }
  })
  ok(Math.abs(mob.y0 - mob.y1) < 1 && Math.abs(mob.w0 - mob.w1) < 1 && Math.abs(mob.h0 - mob.h1) < 1, 'mobile dark: filter groups aligned + equal', mob)
  await nav(3)
  await p.waitForSelector('.notes-heading')
  ok(await noHScroll(), 'no horizontal scroll at 390px dark (Notes)')
  // Light theme back for the menu interactions at mobile width
  await setTheme('light')
  await nav(3)
  await p.waitForSelector('.note-card')
  await p.locator('[aria-label="Actions for Autosave note"]').click()
  await p.waitForSelector('.mini-menu')
  const m = await p.evaluate(() => [...document.querySelectorAll('.mini-menu [role=menuitem]')].map((i) => i.innerText.trim()))
  ok(m.length === 2 && m[0] === 'Edit Note' && m[1] === 'Delete Note', 'mobile: note menu still exactly two clean actions', m)
  await p.keyboard.press('Escape')
}

ok(pageErrors.length === 0, 'no page errors across the whole run', pageErrors)
await browser.close()
console.log(`\npr15-verify: ${passed} passed, ${failed} failed`)
if (failed || pageErrors.length) process.exit(1)
