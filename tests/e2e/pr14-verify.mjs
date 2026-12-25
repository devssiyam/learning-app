import { chromium } from 'playwright'
import fs from 'node:fs'

// PR #14 — Syllabus UI/UX refinement verification.
// §7 checklist: (1) label positioning/consistency, (2) both menus in Light +
// Dark, (3) hover/selected/keyboard-focus states, (4) filter results,
// (5) Extensions ON/OFF behavior, (6) curriculum content unchanged in both
// Extensions states, (7) every Build section after all of its module's
// content — programmatic across every applicable Phase, (8) no Build
// missing/duplicated/mis-parented, (9) phase expand/collapse, (10) topic
// completion/progress unchanged. Search behavior is also spot-checked as
// "unchanged". Screenshots are captured separately by pr14-shots.mjs.
const URL = process.env.APP_URL || 'http://localhost:4173'
const phasesData = JSON.parse(fs.readFileSync('src/content/curriculum.json', 'utf8'))
const nonExtPhases = phasesData.filter((p) => !p.extension)
const allTopicCount = nonExtPhases.flatMap((p) => p.modules.flatMap((m) => m.topics)).length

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
// PR #13 theme flow: Settings → Appearance (keeps React state, persisted state,
// data-theme and .dark in sync — a bare data-theme write gets reverted).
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
async function toSyllabus() {
  await nav(2)
  await p.waitForSelector('.curriculum-tools')
}
async function setExtensions(on) {
  const sw = p.locator('.ext-toggle [role=switch]')
  const checked = (await sw.getAttribute('aria-checked')) === 'true'
  if (checked !== on) {
    await sw.click()
    await p.waitForTimeout(250)
  }
}
async function openFilter(aria) {
  await p.locator(`[aria-label="${aria}"]`).click()
  await p.waitForSelector('.topic-picker-content')
  await p.waitForTimeout(120)
}
async function closeFilter() {
  await p.keyboard.press('Escape')
  await p.waitForTimeout(120)
}
async function chooseOption(name) {
  await p.getByRole('menuitemradio', { name }).click()
  await p.waitForTimeout(200)
}
// Mirror of CurriculumScreen's trackFor() — presentation mapping used to
// compute the expected phase set for the Track filter.
const trackFor = (phase) =>
  phase.trackId ||
  (phase.track === 'side'
    ? (phase.name.toLowerCase().includes('system design') ? 'system-design'
      : phase.name.toLowerCase().includes('generative ai') ? 'generative-ai' : 'career')
    : phase.track === 'parallel'
      ? (phase.name.toLowerCase().includes('dsa') ? 'dsa' : 'career')
      : 'fullstack')

// ---------------------------------------------------------------------------
// Boot: enter via first-launch skip, apply Light through the PR #13 Appearance
// flow, open the Syllabus.
await p.goto(URL)
await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
await p.waitForTimeout(250)
await setTheme('light')
await toSyllabus()

console.log('PR14 A — filter labels aligned & consistent')
{
  const geo = await p.evaluate(() => {
    const labels = [...document.querySelectorAll('.curriculum-filters > .curriculum-filter')]
    const rangeBox = (node) => {
      const r = document.createRange()
      r.selectNodeContents(node)
      const b = r.getBoundingClientRect()
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom }
    }
    const out = { labels: [], nativeSelects: document.querySelectorAll('.curriculum-filters select').length, triggers: document.querySelectorAll('.curriculum-filters .topic-picker-trigger').length }
    for (const lb of labels) {
      const ctrl = lb.querySelector('button')
      const cs = getComputedStyle(lb)
      const cb = ctrl.getBoundingClientRect()
      out.labels.push({
        name: lb.childNodes[0]?.textContent?.trim(),
        text: rangeBox(lb.childNodes[0]),
        ctrl: { x: cb.x, y: cb.y, w: cb.width, h: cb.height, top: cb.top },
        color: cs.color,
        weight: Number(cs.fontWeight),
        border: getComputedStyle(ctrl).borderTopColor,
      })
    }
    const ext = document.querySelector('.ext-toggle')
    const span = ext.querySelector('span')
    const sw = ext.querySelector('[role=switch]')
    const sb = span.getBoundingClientRect()
    const wb = sw.getBoundingClientRect()
    const scs = getComputedStyle(span)
    out.ext = { spanX: sb.x, spanCY: sb.y + sb.height / 2, swX: wb.x, swCY: wb.y + wb.height / 2, spanColor: scs.color, spanWeight: Number(scs.fontWeight), role: sw.getAttribute('role') }
    return out
  })
  const [t, s] = geo.labels
  ok(geo.nativeSelects === 0 && geo.triggers === 2, 'filters use the shared dropdown primitive (no native selects)', geo)
  ok(t.name === 'Track' && s.name === 'Status', 'Track then Status labels', geo.labels.map((l) => l.name))
  ok(Math.abs(t.text.y - s.text.y) < 1 && Math.abs(t.ctrl.y - s.ctrl.y) < 1, 'both label groups share one baseline', { tY: t.text.y, sY: s.text.y })
  ok(Math.abs(t.ctrl.x - t.text.x) < 1 && Math.abs(s.ctrl.x - s.text.x) < 1, 'each label sits flush with its control', { t: [t.text.x, t.ctrl.x], s: [s.text.x, s.ctrl.x] })
  ok(Math.abs(t.ctrl.w - s.ctrl.w) < 1 && Math.abs(t.ctrl.h - s.ctrl.h) < 1, 'both controls share dimensions', { tw: t.ctrl.w, sw: s.ctrl.w, th: t.ctrl.h, sh: s.ctrl.h })
  const gapT = t.ctrl.top - (t.text.y + t.text.h)
  const gapS = s.ctrl.top - (s.text.y + s.text.h)
  ok(gapT > 0 && Math.abs(gapT - gapS) < 1, 'labels sit above their controls with equal gaps', { gapT, gapS })
  ok(t.color === s.color && t.weight === s.weight && t.weight >= 600, 'labels share one connected typography (ink, ≥600)', { tc: t.color, sc: s.color, tw: t.weight, sw: s.weight })
  ok(t.border !== s.border, 'Track control keeps its distinct accent border', { t: t.border, s: s.border })
  ok(geo.ext.role === 'switch' && geo.ext.spanX < geo.ext.swX, 'Extensions label LEFT, switch RIGHT', geo.ext)
  ok(Math.abs(geo.ext.spanCY - geo.ext.swCY) <= 2, 'Extensions label and switch vertically centered', geo.ext)
  ok(geo.ext.spanColor === t.color && geo.ext.spanWeight === t.weight, 'Extensions label matches filter label typography', { ext: [geo.ext.spanColor, geo.ext.spanWeight], label: [t.color, t.weight] })
  // PR #15 semantic structure: div group + visible span label associated via
  // aria-labelledby (no <label> around the dropdown trigger), with the
  // aria-label attribute kept for existing accessibility queries.
  const assoc = await p.evaluate(() => {
    const group = document.querySelector('.curriculum-filters > .curriculum-filter')
    const span = group?.querySelector(':scope > span')
    const trigger = group?.querySelector('button')
    return {
      text: span?.textContent?.trim() ?? null,
      spanId: span?.id ?? null,
      labelledBy: trigger?.getAttribute('aria-labelledby') ?? null,
      ariaLabel: trigger?.getAttribute('aria-label') ?? null,
      labelWrappers: document.querySelectorAll('.curriculum-filters > label').length,
    }
  })
  ok(
    assoc.text === 'Track' &&
      Boolean(assoc.spanId) &&
      assoc.labelledBy === assoc.spanId &&
      assoc.ariaLabel === 'Filter syllabus by track' &&
      assoc.labelWrappers === 0,
    'Track label associates its trigger via aria-labelledby (no label wrapper)',
    assoc,
  )
}

console.log('PR14 H — search unchanged')
{
  // Topics render inside expanded phases; scope the count to Phase 1.
  const phase1Count = phasesData[0].modules.flatMap((m) => m.topics).length
  const item = await expandPhase(0)
  const before = await item.locator('.topic-open').count()
  ok(before === phase1Count, 'unfiltered expanded phase lists its full topic set', { before, phase1Count })
  await p.fill('.curr-search input', 'DNS')
  await p.waitForTimeout(200)
  const narrowed = await p.locator('.topic-open').count()
  ok(narrowed >= 1 && narrowed < before, 'search narrows topic rows', { narrowed, before })
  await p.fill('.curr-search input', '')
  await p.waitForTimeout(200)
  ok((await p.locator('.topic-open').count()) === before, 'clearing search restores the full list')
  await collapsePhase(0)
}

console.log('PR14 C1 — Track filter returns correct results')
{
  const expected = nonExtPhases.filter((ph) => trackFor(ph) === 'dsa').map((ph) => ph.name)
  await openFilter('Filter syllabus by track')
  const items = await p.getByRole('menuitemradio').allInnerTexts()
  ok(items.length === 6 && items[0].includes('All active tracks'), 'Track menu lists the scope option first', items)
  await chooseOption(/^DSA/)
  await p.waitForTimeout(200)
  const shown = await p.locator('.phase-title b').allInnerTexts()
  ok(shown.length === expected.length && shown.every((n, i) => n === expected[i]), 'DSA track shows exactly the DSA phases', { shown, expected })
  await openFilter('Filter syllabus by track')
  await chooseOption('All active tracks')
  ok((await p.locator('.phase-trigger').count()) === nonExtPhases.length, 'track reset restores all base phases')
}

console.log('PR14 C2 — Status filter returns correct results')
{
  await openFilter('Filter syllabus by status')
  const items = await p.getByRole('menuitemradio').allInnerTexts()
  ok(items.length === 5 && items[0].includes('All topics'), 'Status menu lists the scope option first', items)
  await chooseOption('Done')
  await p.waitForTimeout(200)
  ok((await p.locator('.phase-trigger').count()) === 0, 'no phases when nothing is Done yet')
  ok((await p.locator('.empty-inline').count()) === 1, 'empty state shown for Done filter')
  await openFilter('Filter syllabus by status')
  await chooseOption('All topics')
  ok((await p.locator('.phase-trigger').count()) === nonExtPhases.length, 'status reset restores all base phases')
}

console.log('PR14 F — phase expand/collapse')
{
  const trigger = p.locator('.phase-trigger').first()
  ok((await trigger.getAttribute('aria-expanded')) === 'false', 'phase starts collapsed')
  await trigger.click()
  await p.waitForSelector('.module-card')
  ok((await trigger.getAttribute('aria-expanded')) === 'true', 'click expands the phase')
  await trigger.click()
  await p.waitForTimeout(450)
  ok((await trigger.getAttribute('aria-expanded')) === 'false' && (await p.locator('.module-card').count()) === 0, 'click collapses the phase and unmounts content')
}

// Expand a phase and read per-card structure + phase1 identity for reuse.
async function readPhase(item) {
  return item.evaluate((el) => ({
    modules: [...el.querySelectorAll(':scope .module-card')].map((card) => {
      const kids = [...card.children]
      const build = card.querySelector(':scope > .module-build')
      const list = card.querySelector(':scope > .topic-list')
      const head = card.querySelector(':scope > .module-head')
      return {
        name: card.querySelector('.module-head h3')?.textContent ?? '',
        topicCodes: [...card.querySelectorAll('.topic-code')].map((n) => n.textContent),
        buildIdx: build ? kids.indexOf(build) : -1,
        listIdx: list ? kids.indexOf(list) : -1,
        headIdx: head ? kids.indexOf(head) : -1,
        total: kids.length,
        buildCount: card.querySelectorAll('.module-build').length,
        buildText: build ? build.innerText : '',
      }
    }),
  }))
}
async function expandPhase(idx) {
  const item = p.locator('.phase-accordion-item').nth(idx)
  const trigger = item.locator('.phase-trigger')
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
    await trigger.click()
    await item.locator('.module-card').first().waitFor({ state: 'visible' })
    await p.waitForTimeout(80)
  }
  return item
}
async function collapsePhase(idx) {
  const item = p.locator('.phase-accordion-item').nth(idx)
  const trigger = item.locator('.phase-trigger')
  if ((await trigger.getAttribute('aria-expanded')) === 'true') {
    await trigger.click()
    await p.waitForTimeout(120)
  }
}

// ---------------------------------------------------------------------------
console.log('PR14 E — Build placement programmatic sweep (Extensions OFF)')
async function buildSweep(extOn) {
  const shown = phasesData.filter((ph) => extOn || !ph.extension)
  let cardsChecked = 0
  let buildsFound = 0
  for (let j = 0; j < shown.length; j++) {
    const ph = shown[j]
    const expectedModules = ph.modules.filter((m) => m.topics.length > 0)
    const item = await expandPhase(j)
    const read = await readPhase(item)
    ok(read.modules.length === expectedModules.length, `ext=${extOn} phase ${ph.num} renders every module`, { got: read.modules.length, want: expectedModules.length })
    for (let i = 0; i < Math.min(read.modules.length, expectedModules.length); i++) {
      const card = read.modules[i]
      const mod = expectedModules[i]
      const wantBuild = Boolean(mod.build)
      cardsChecked++
      if (wantBuild) buildsFound++
      ok(card.buildCount === (wantBuild ? 1 : 0), `ext=${extOn} phase ${ph.num} module ${mod.id} build count ${wantBuild ? 1 : 0}`, card.buildCount)
      if (wantBuild) {
        ok(card.buildIdx === card.total - 1, `ext=${extOn} phase ${ph.num} module ${mod.id} build is the LAST child of its module card`, { buildIdx: card.buildIdx, total: card.total })
        ok(card.headIdx < card.listIdx && card.listIdx < card.buildIdx, `ext=${extOn} phase ${ph.num} module ${mod.id} order: info → topics → build`, { headIdx: card.headIdx, listIdx: card.listIdx, buildIdx: card.buildIdx })
        ok(card.buildText.includes(mod.build), `ext=${extOn} phase ${ph.num} module ${mod.id} build content preserved`, { got: card.buildText.slice(0, 80), want: mod.build.slice(0, 80) })
        if (mod.buildLabel) ok(card.buildText.toLowerCase().includes(mod.buildLabel.toLowerCase()), `ext=${extOn} phase ${ph.num} module ${mod.id} build label preserved (${mod.buildLabel})`)
      } else {
        ok(card.buildIdx === -1, `ext=${extOn} phase ${ph.num} module ${mod.id} has no build`, card.buildIdx)
      }
    }
    await collapsePhase(j)
  }
  const expectedBuilds = shown.reduce((n, ph) => n + ph.modules.filter((m) => m.topics.length > 0 && m.build).length, 0)
  ok(buildsFound === expectedBuilds, `ext=${extOn}: every applicable Build accounted for`, { buildsFound, expectedBuilds })
  return { shown, expectedBuilds, cardsChecked }
}
const sweepOff = await buildSweep(false)

console.log('PR14 D — Extensions ON/OFF behavior + content identity')
{
  const offPhase1 = await (async () => {
    const item = await expandPhase(0)
    const read = await readPhase(item)
    await collapsePhase(0)
    return read
  })()
  await setExtensions(true)
  ok((await p.locator('.phase-trigger').count()) === phasesData.length, 'Extensions ON shows all phases', { got: await p.locator('.phase-trigger').count(), want: phasesData.length })
  ok((await p.locator('.ext-toggle [role=switch]').getAttribute('aria-checked')) === 'true', 'switch reports checked')
  const item = await expandPhase(0)
  const onPhase1 = await readPhase(item)
  await collapsePhase(0)
  ok(
    JSON.stringify(onPhase1.modules.map((m) => [m.name, m.topicCodes])) ===
      JSON.stringify(offPhase1.modules.map((m) => [m.name, m.topicCodes])),
    'phase content identical with Extensions ON (only extra phases appear)',
  )
  // persistence: includeExt survives a reload
  await p.reload()
  await p.waitForSelector('.side-nav, .mobile-nav', { timeout: 8000 }).catch(() => {})
  await toSyllabus()
  ok((await p.locator('.ext-toggle [role=switch]').getAttribute('aria-checked')) === 'true', 'Extensions ON persists across reload')
}

console.log('PR14 E — Build placement programmatic sweep (Extensions ON)')
const sweepOn = await buildSweep(true)
ok(sweepOn.shown.length === phasesData.length, 'sweep covered every phase with Extensions ON')
ok(sweepOn.expectedBuilds > sweepOff.expectedBuilds, 'extension phases added their own Build sections', { off: sweepOff.expectedBuilds, on: sweepOn.expectedBuilds })
await setExtensions(false)
ok((await p.locator('.ext-toggle [role=switch]').getAttribute('aria-checked')) === 'false', 'Extensions back OFF for the completion check')

console.log('PR14 G — topic completion & progress unchanged')
{
  const wantTotal = phasesData[0].modules.flatMap((m) => m.topics).length
  const item = await expandPhase(0)
  const trigger = item.locator('.phase-trigger')
  const progressBefore = (await item.locator('.phase-progress-text').textContent()).trim()
  ok(progressBefore === `0/${wantTotal}`, 'phase progress starts at 0', progressBefore)
  await item.locator('.topic-open').first().click()
  await p.waitForSelector('.topic-hub')
  await p.getByRole('button', { name: 'Complete', exact: true }).click()  // PR27 round 2 label
  await p.waitForTimeout(250)
  await p.locator('.hub-back').click()
  await p.waitForSelector('.curriculum-tools')
  const item2 = await expandPhase(0)
  const progressAfter = (await item2.locator('.phase-progress-text').textContent()).trim()
  ok(progressAfter === `1/${wantTotal}`, 'marking a topic done advances phase progress by one', { progressBefore, progressAfter })
  // Status=Done now filters to exactly the phase containing the done topic
  await openFilter('Filter syllabus by status')
  await chooseOption('Done')
  await p.waitForTimeout(200)
  const shownNow = await p.locator('.phase-title b').allInnerTexts()
  ok(shownNow.length === 1 && shownNow[0] === phasesData[0].name, 'Done filter returns exactly the phase with the completed topic', shownNow)
  await openFilter('Filter syllabus by status')
  await chooseOption('All topics')
  ok((await p.locator('.phase-trigger').count()) === nonExtPhases.length, 'status reset before menu checks')
}

// ---------------------------------------------------------------------------
async function menuChecks(label) {
  // Track menu structure + states
  await openFilter('Filter syllabus by track')
  const structure = await p.evaluate(() => {
    const content = document.querySelector('.topic-picker-content')
    const items = [...content.querySelectorAll('.topic-picker-item')]
    const checked = items.filter((i) => i.getAttribute('data-state') === 'checked')
    const sum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
    const cs = getComputedStyle(content)
    return {
      items: items.length,
      labels: [...content.querySelectorAll('.topic-picker-label')].map((n) => n.textContent),
      checkedCount: checked.length,
      checkedText: checked[0]?.textContent?.trim() ?? '',
      checkedWeight: checked[0] ? Number(getComputedStyle(checked[0]).fontWeight) : 0,
      checkedBg: checked[0] ? getComputedStyle(checked[0]).backgroundColor : '',
      accentSoft: getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim(),
      checkVisible: checked[0] ? checked[0].querySelector('.topic-picker-check')?.offsetWidth > 0 : false,
      contentBg: cs.backgroundColor,
      themeDark: document.documentElement.classList.contains('dark'),
      itemFont: items[0] ? getComputedStyle(items[0]).fontSize : '',
      itemColor: items[0] ? getComputedStyle(items[0]).color : '',
    }
  })
  ok(structure.items === 6, `${label} Track menu shows all six options`, structure.items)
  ok(structure.labels.join(',') === 'Tracks', `${label} Track menu groups options under "Tracks"`, structure.labels)
  ok(structure.checkedCount === 1 && structure.checkedText.includes('All active tracks'), `${label} selected option is recognizable (checked + accent)`, structure.checkedText)
  ok(structure.checkedWeight >= 600 && structure.checkVisible, `${label} selected option weight + check indicator`, { w: structure.checkedWeight, check: structure.checkVisible })
  ok(structure.checkedBg !== '' && structure.checkedBg !== structure.contentBg, `${label} selected background differs from menu surface`, { checked: structure.checkedBg, surface: structure.contentBg })
  const wantSurfaceSum = (() => { const m = structure.contentBg.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 })()
  ok(structure.themeDark ? wantSurfaceSum < 384 : wantSurfaceSum >= 384, `${label} menu surface matches theme`, { dark: structure.themeDark, surfaceSum: wantSurfaceSum })
  const itemColorSum = (() => { const m = structure.itemColor.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 })()
  ok(structure.themeDark ? itemColorSum >= 384 : itemColorSum < 384, `${label} option text color matches theme`, { dark: structure.themeDark, itemColorSum })
  // Hover state — themed elevated background (never the accent highlight)
  const hoverTarget = p.locator('.topic-picker-item:not([data-state=checked])').first()
  await hoverTarget.hover()
  await p.waitForTimeout(80)
  const hover = await hoverTarget.evaluate((el) => ({
    highlighted: el.hasAttribute('data-highlighted'),
    bg: getComputedStyle(el).backgroundColor,
  }))
  const elevated = await p.evaluate(() => {
    const el = document.documentElement
    const probe = document.createElement('div')
    probe.style.color = getComputedStyle(el).getPropertyValue('--elevated').trim()
    document.body.appendChild(probe)
    const c = getComputedStyle(probe).color
    probe.remove()
    return c
  })
  const sum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
  ok(hover.highlighted, `${label} hovering an option sets the highlight state`)
  ok(Math.abs(sum(hover.bg) - sum(elevated)) <= 2, `${label} hover uses the theme's elevated surface (not accent)`, { hover: hover.bg, elevated })
  ok(hover.bg !== structure.checkedBg, `${label} hover and selected stay visually distinct`)
  // Keyboard: ArrowDown highlights an option; Escape dismisses
  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(80)
  let kb = await p.locator('.topic-picker-item[data-highlighted]').count()
  if (!kb) {
    await p.keyboard.press('ArrowDown')
    await p.waitForTimeout(80)
    kb = await p.locator('.topic-picker-item[data-highlighted]').count()
  }
  ok(kb >= 1, `${label} keyboard focus highlights an option`)
  const focusRing = await p.evaluate(() => {
    const el = document.activeElement
    if (!el) return null
    const cs = getComputedStyle(el)
    return { outline: cs.outlineStyle, width: cs.outlineWidth, role: el.getAttribute('role') }
  })
  ok(focusRing && focusRing.role === 'menuitemradio', `${label} keyboard focus lands on an option`, focusRing)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(150)
  ok((await p.locator('.topic-picker-content').count()) === 0, `${label} Escape closes the menu`)
  // Status menu
  await openFilter('Filter syllabus by status')
  const statusStructure = await p.evaluate(() => {
    const content = document.querySelector('.topic-picker-content')
    return {
      items: content.querySelectorAll('.topic-picker-item').length,
      labels: [...content.querySelectorAll('.topic-picker-label')].map((n) => n.textContent),
      checked: content.querySelector('.topic-picker-item[data-state=checked]')?.textContent?.trim() ?? '',
    }
  })
  ok(statusStructure.items === 5 && statusStructure.labels.join(',') === 'Statuses', `${label} Status menu structure`, statusStructure)
  ok(statusStructure.checked.includes('All topics'), `${label} Status selection recognizable`, statusStructure.checked)
  await closeFilter()
}

console.log('PR14 B — dropdown menus (Light, desktop)')
await menuChecks('light/desktop')

console.log('PR14 A+B — dark desktop')
await setTheme('dark')
await toSyllabus()
{
  const geo = await p.evaluate(() => {
    const labels = [...document.querySelectorAll('.curriculum-filters > .curriculum-filter')]
    const b0 = labels[0].getBoundingClientRect()
    const b1 = labels[1].getBoundingClientRect()
    const c0 = labels[0].querySelector('button').getBoundingClientRect()
    const c1 = labels[1].querySelector('button').getBoundingClientRect()
    const ext = document.querySelector('.ext-toggle')
    const span = ext.querySelector('span').getBoundingClientRect()
    const sw = ext.querySelector('[role=switch]').getBoundingClientRect()
    return { y0: b0.y, y1: b1.y, w0: c0.width, w1: c1.width, h0: c0.height, h1: c1.height, spanX: span.x, swX: sw.x, spanCY: span.y + span.height / 2, swCY: sw.y + sw.height / 2 }
  })
  ok(Math.abs(geo.y0 - geo.y1) < 1 && Math.abs(geo.w0 - geo.w1) < 1 && Math.abs(geo.h0 - geo.h1) < 1, 'dark: label groups stay aligned + equal dimensions', geo)
  ok(geo.spanX < geo.swX && Math.abs(geo.spanCY - geo.swCY) <= 2, 'dark: Extensions label left, switch right, aligned', geo)
}
await menuChecks('dark/desktop')

console.log('PR14 A+B — mobile (390px), both themes')
await setTheme('light')
await p.setViewportSize({ width: 390, height: 844 })
await toSyllabus()
{
  const geo = await p.evaluate(() => {
    const labels = [...document.querySelectorAll('.curriculum-filters > .curriculum-filter')]
    const rangeBox = (node) => {
      const r = document.createRange()
      r.selectNodeContents(node)
      return r.getBoundingClientRect()
    }
    const t0 = rangeBox(labels[0].childNodes[0])
    const t1 = rangeBox(labels[1].childNodes[0])
    const c0 = labels[0].querySelector('button').getBoundingClientRect()
    const c1 = labels[1].querySelector('button').getBoundingClientRect()
    const ext = document.querySelector('.ext-toggle')
    const span = ext.querySelector('span').getBoundingClientRect()
    const sw = ext.querySelector('[role=switch]').getBoundingClientRect()
    return {
      y0: t0.y, y1: t1.y, x0: c0.x, tx0: t0.x, x1: c1.x, tx1: t1.x,
      w0: c0.width, w1: c1.width, h0: c0.height, h1: c1.height,
      gap0: c0.top - t0.bottom, gap1: c1.top - t1.bottom,
      spanX: span.x, swX: sw.x, spanCY: span.y + span.height / 2, swCY: sw.y + sw.height / 2,
      colors: [getComputedStyle(labels[0]).color, getComputedStyle(labels[1]).color],
      weights: [getComputedStyle(labels[0]).fontWeight, getComputedStyle(labels[1]).fontWeight],
    }
  })
  ok(Math.abs(geo.y0 - geo.y1) < 1 && Math.abs(geo.w0 - geo.w1) < 1 && Math.abs(geo.h0 - geo.h1) < 1, 'mobile: labels aligned + equal controls', geo)
  ok(Math.abs(geo.x0 - geo.tx0) < 1 && Math.abs(geo.x1 - geo.tx1) < 1, 'mobile: each label flush with its control', geo)
  ok(Math.abs(geo.gap0 - geo.gap1) < 1 && geo.gap0 > 0, 'mobile: equal label-to-control gaps', { g0: geo.gap0, g1: geo.gap1 })
  ok(geo.colors[0] === geo.colors[1] && geo.weights[0] === geo.weights[1] && Number(geo.weights[0]) >= 600, 'mobile: label typography consistent', geo)
  ok(geo.spanX < geo.swX && Math.abs(geo.spanCY - geo.swCY) <= 2, 'mobile: Extensions label left, switch right, aligned', geo)
  ok((await p.locator('.curriculum-filters select').count()) === 0, 'mobile: no native selects in filters')
}
await menuChecks('light/mobile')
await setTheme('dark')
await toSyllabus()
{
  const ext = await p.evaluate(() => {
    const e = document.querySelector('.ext-toggle')
    const span = e.querySelector('span').getBoundingClientRect()
    const sw = e.querySelector('[role=switch]').getBoundingClientRect()
    return { spanX: span.x, swX: sw.x }
  })
  ok(ext.spanX < ext.swX, 'mobile dark: Extensions label left, switch right', ext)
}
await menuChecks('dark/mobile')

ok(pageErrors.length === 0, 'no page errors across the whole run', pageErrors)

await browser.close()
console.log(`\npr14-verify: ${passed} passed, ${failed} failed`)
if (failed || pageErrors.length) process.exit(1)
