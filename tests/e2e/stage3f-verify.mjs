// Stage 3F regression suite: copy, clarity & UI polish.
// UI-14 profile photo-edit affordance sits on the avatar (badge), not beside
// the name; UI-15 Settings "Learning" eyebrow above Account removed;
// UI-16 notes browse counts use correct singular/plural; UI-17 progress
// popover keeps a viewport gap (Radix collisionPadding); UI-19 long Track
// names wrap to two lines instead of ellipsising; UI-25 unstarted Tracks
// say "Start" (started = any doing/done topic, never selection alone);
// UI-26 onboarding Target date labelled "(optional)" (validation unchanged:
// empty target still completes onboarding with a generated default date).
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 's3f-'))
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const mod0 = curriculum[0].modules[0]
const T0 = mod0.topics[0], T1 = mod0.topics[1] // both fullstack, same module
const PNG1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII='
const pngPath = path.join(shots, 'me.png') // written from a real screenshot below (1x1 fixtures fail decode)

let browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

async function newPage(w, h) {
  const context = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.trackErrors = () => errors
  return { context, page }
}
const baseProfile = (extra = {}) => ({ name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY, ...extra })
async function seed(page, over = {}) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme: 'dark',
    profile: baseProfile(),
    topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions: [], notes: [], resources: [],
    ...over,
  }])
  await page.reload(); await page.waitForSelector('.home-screen')
}
// Harness guard only (Stage 3E precedent): one retry if headless filechooser
// delivery times out; the picker must still genuinely open.
async function clickOpenPicker(page, selector) {
  const attempt = () => Promise.all([
    page.waitForEvent('filechooser', { timeout: 15000 }),
    page.locator(selector).click(),
  ])
  try { const [fc] = await attempt(); return fc } catch { const [fc] = await attempt(); return fc }
}
const rectOf = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }
}, sel)

// ---------- UI-14: photo-edit affordance on the avatar ----------
console.log('== UI-14 photo edit clarity ==')
for (const [w, h, withPhoto] of [[390, 844, true], [390, 844, false], [1280, 900, true]]) {
  const { context, page } = await newPage(w, h)
  await seed(page, withPhoto ? { profile: baseProfile({ photo: PNG1 }) } : {})
  await page.goto(URL_ + '#/settings'); await page.waitForSelector('.settings-profile'); await page.waitForTimeout(400)
  const av = await rectOf(page, '.profile-avatar')
  const ed = await rectOf(page, '.profile-edit')
  const nm = await rectOf(page, '.settings-profile .profile-identity h2')
  const overlapW = Math.min(av.right, ed.right) - Math.max(av.x, ed.x)
  const overlapH = Math.min(av.bottom, ed.bottom) - Math.max(av.y, ed.y)
  ok(overlapW > 8 && overlapH > 8, `${w}px UI-14: edit badge overlaps avatar corner (photo=${withPhoto})`)
  ok(ed.right <= nm.x + 1, `${w}px UI-14: edit badge is not beside the name (photo=${withPhoto})`)
  ok(await page.locator('.profile-edit').getAttribute('aria-label') === 'Change profile photo', `${w}px UI-14: badge accessible label names the photo action (photo=${withPhoto})`)
  ok(await page.locator('.settings-profile input[type="file"]').count() === (withPhoto ? 0 : 1), `${w}px UI-14: photo input placement unchanged (inside avatar label only when no photo yet; photo=${withPhoto})`)
  if (withPhoto) {
    await page.locator('.profile-edit').click()
    await page.waitForSelector('.photo-preview-dialog'); await page.waitForTimeout(400)
    ok(await page.locator('.photo-preview-dialog').isVisible(), `${w}px UI-14: badge still opens the photo preview (behaviour preserved)`)
    await page.keyboard.press('Escape'); await page.waitForTimeout(400)
  } else {
    fs.writeFileSync(pngPath, await page.screenshot())
    const fc = await clickOpenPicker(page, '.profile-edit')
    ok(!!fc, `${w}px UI-14: badge still activates the photo picker when no photo set`)
    await fc.setFiles(pngPath)
    await page.waitForSelector('.profile-avatar img', { timeout: 15000 })
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).profile.photo || '', STORE)
    ok(saved.startsWith('data:image/jpeg'), 'UI-14: photo chosen via badge is processed + saved (upload behaviour preserved)')
  }
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(390, 844)
  await seed(page, { profile: baseProfile({ photo: PNG1 }) })
  await page.goto(URL_ + '#/settings'); await page.waitForSelector('.settings-profile')
  await page.screenshot({ path: path.join(shots, 'ui14-settings-390.png') })
  await context.close()
}

// ---------- UI-15: Settings headings ----------
console.log('== UI-15 settings headings ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page)
  await page.goto(URL_ + '#/settings'); await page.waitForSelector('.settings-sections')
  const info = await page.evaluate(() => {
    const panels = [...document.querySelectorAll('.setting-panel')].map(p => ({
      h2: p.querySelector('h2')?.textContent.trim() || null,
      before: getComputedStyle(p, '::before').content,
    }))
    return {
      panels,
      anyLearning: panels.some(p => /Learning/.test(p.before)),
      backupLabel: panels.find(p => /Your data and support/.test(p.before))?.before || null,
    }
  })
  ok(!info.anyLearning, '390px UI-15: no panel is eyebrow-labelled "Learning" above another heading')
  ok(info.panels.some(p => p.h2 === 'Account'), '390px UI-15: Account group is headed "Account"')
  ok(/Your data and support/.test(info.backupLabel || ''), '390px UI-15: backup group heading preserved')
  ok(['Appearance', 'Danger Zone', 'About'].every(h => info.panels.some(p => p.h2 === h)), '390px UI-15: all other settings groups retained')
  ok(await page.locator('.backup-panel button:has-text("Export JSON backup")').isVisible()
    && await page.locator('.backup-panel .import-button').isVisible(), '390px UI-15: Export/Import controls retained')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-16: Notes count grammar ----------
console.log('== UI-16 notes grammar ==')
const note = (id, topicId) => ({ id, title: 'N' + id, body: 'b', topicId, createdAt: Date.now(), updatedAt: Date.now() })
async function notesCase(label, notes, expectTrack, expectModule) {
  const { context, page } = await newPage(390, 844)
  await seed(page, { notes })
  await page.goto(URL_ + '#/notes'); await page.waitForSelector('.notes-screen')
  await page.locator('.notes-view-tabs button:has-text("By topic")').click(); await page.waitForTimeout(400)
  const trackTxt = await page.locator('.notes-browse-track > summary small').first().textContent().then(t => t.trim()).catch(() => null)
  ok(trackTxt === expectTrack, `390px UI-16 (${label}): track summary reads "${expectTrack}" (got "${trackTxt}")`)
  if (expectModule) {
    await page.locator('.notes-browse-track > summary').first().click(); await page.waitForTimeout(300)
    const modTxt = await page.locator('.notes-browse-module > summary small').first().textContent().then(t => t.trim())
    ok(modTxt === expectModule, `390px UI-16 (${label}): module summary reads "${expectModule}" (got "${modTxt}")`)
  } else {
    ok(await page.locator('.hub-empty').isVisible(), `390px UI-16 (${label}): zero case shows the empty state, no counts`)
  }
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
await notesCase('one note, one topic', [note('n1', T0.id)], '1 topic with notes', '1 topic')
await notesCase('two notes, two topics', [note('n1', T0.id), note('n2', T1.id)], '2 topics with notes', '2 topics')
// Zero topic-linked notes: no counts at all, empty state instead.
{
  const { context, page } = await newPage(390, 844)
  await seed(page, { notes: [{ ...note('n1'), topicId: undefined }] })
  await page.goto(URL_ + '#/notes'); await page.waitForSelector('.notes-screen')
  await page.locator('.notes-view-tabs button:has-text("By topic")').click(); await page.waitForTimeout(400)
  ok(await page.locator('.notes-browse-track').count() === 0, '390px UI-16 (zero topic-linked): no browse groups rendered')
  ok(await page.locator('.hub-empty').isVisible(), '390px UI-16 (zero topic-linked): empty state shown')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-17: Progress popover viewport collision ----------
console.log('== UI-17 popover positioning ==')
for (const [w, h] of [[320, 568], [390, 844], [430, 932], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page)
  await page.goto(URL_ + '#/progress'); await page.waitForSelector('.progress-heading')
  await page.locator('.progress-heading button:has-text("How it works")').scrollIntoViewIfNeeded()
  await page.locator('.progress-heading button:has-text("How it works")').click()
  await page.waitForSelector('[data-slot="popover-content"]'); await page.waitForTimeout(500)
  const geo = await page.evaluate(() => {
    const r = document.querySelector('[data-slot="popover-content"]').getBoundingClientRect()
    return { vw: innerWidth, left: r.left, right: r.right, docScrollW: document.scrollingElement.scrollWidth }
  })
  const gapRight = geo.vw - geo.right
  ok(gapRight >= 8, `${w}px UI-17: popover keeps a right-edge gap (gap=${Math.round(gapRight)}px, left=${Math.round(geo.left)}px, vw=${geo.vw})`)
  ok(geo.left >= 8, `${w}px UI-17: popover keeps a left-edge gap`)
  ok(geo.docScrollW <= geo.vw + 1, `${w}px UI-17: no horizontal page overflow with popover open`)
  ok(/How progress is counted/.test(await page.locator('[data-slot="popover-content"]').textContent()), `${w}px UI-17: popover content preserved`)
  await page.keyboard.press('Escape'); await page.waitForTimeout(500)
  ok(await page.locator('[data-slot="popover-content"]').count() === 0, `${w}px UI-17: Escape still closes the popover`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-19: long Track names wrap ≤2 lines ----------
console.log('== UI-19 track name readability ==')
for (const [w, h] of [[320, 568], [390, 844], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page)
  await page.goto(URL_ + '#/progress'); await page.waitForSelector('.track-progress-section'); await page.waitForTimeout(300)
  const rows = await page.evaluate(() => [...document.querySelectorAll('.track-card')].map(c => {
    const b = c.querySelector('.track-card-top b')
    const strong = c.querySelector('.track-card-top strong')
    const cs = getComputedStyle(b)
    const br = b.getBoundingClientRect(), sr = strong.getBoundingClientRect()
    return {
      name: b.textContent.trim(), title: b.title, ws: cs.whiteSpace,
      clipped: b.scrollWidth > b.clientWidth + 1,
      h: br.height, lh: parseFloat(cs.lineHeight), bRight: br.right, sLeft: sr.left,
    }
  }))
  ok(rows.every(r => r.ws !== 'nowrap'), `${w}px UI-19: track names are not single-line nowrap`)
  ok(rows.every(r => !r.clipped), `${w}px UI-19: no track name is horizontally clipped`)
  ok(rows.every(r => r.title === r.name), `${w}px UI-19: full track name available via title`)
  ok(rows.every(r => r.bRight <= r.sLeft + 1), `${w}px UI-19: percentage indicator never overlapped by the name`)
  if (w === 320) {
    const long = rows.filter(r => ['Data Structures & Algorithms', 'Career & Engineering Practice'].includes(r.name))
    ok(long.length === 2 && long.every(r => r.h > r.lh * 1.5 && r.h <= r.lh * 2.6), `${w}px UI-19: long names wrap within two lines (heights=${long.map(r => Math.round(r.h)).join('/')}, lh=${long[0] ? Math.round(long[0].lh) : '?'})`)
  } else if (w === 390) {
    const long = rows.filter(r => ['Data Structures & Algorithms', 'Career & Engineering Practice'].includes(r.name))
    ok(long.length === 2 && long.every(r => r.h <= r.lh * 1.5), `${w}px UI-19: long names fully visible (single line at this width, unclipped)`)
  }
  if (w === 320) await page.screenshot({ path: path.join(shots, 'ui19-progress-320.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-25: Start vs Continue from genuine progress ----------
console.log('== UI-25 start vs continue ==')
async function cardLabels(page) {
  return page.evaluate(() => [...document.querySelectorAll('.track-card')].map(c => ({
    name: c.querySelector('.track-card-top b')?.textContent.trim(),
    btn: c.querySelector('.track-continue')?.textContent.trim().replace(/\s+/g, ' ') || null,
  })))
}
{
  const { context, page } = await newPage(390, 844)
  await seed(page) // active tracks default-selected, zero progress
  await page.goto(URL_ + '#/progress'); await page.waitForSelector('.track-progress-section')
  const fresh = await cardLabels(page)
  ok(fresh.length === 5 && fresh.every(c => c.btn && c.btn.startsWith('Start')), `390px UI-25: unstarted Tracks say "Start" despite default selection (${fresh.map(c => c.btn).join(', ')})`)
  await page.goto(URL_ + '#/dashboard'); await page.waitForSelector('.home-screen')
  ok(/Start learning/.test(await page.locator('.track-next-milestone').textContent()), '390px UI-25: Home main-track CTA says "Start learning" when unstarted')
  // Start navigates into the first topic (behaviour preserved)
  await page.goto(URL_ + '#/progress'); await page.waitForSelector('.track-progress-section')
  await page.locator('.track-card-main .track-continue').click(); await page.waitForTimeout(800)
  ok((await page.evaluate(() => location.hash)).startsWith('#/topic/'), '390px UI-25: "Start" still opens the track\'s first topic')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(390, 844)
  // dsa explicitly selected but untouched; one fullstack topic in progress.
  await seed(page, {
    profile: baseProfile({ activeTracks: ['dsa'] }),
    topics: { [T0.code]: 'doing' },
  })
  await page.goto(URL_ + '#/progress'); await page.waitForSelector('.track-progress-section')
  const labels = await cardLabels(page)
  const byName = Object.fromEntries(labels.map(c => [c.name, c.btn]))
  ok(byName['Full-Stack Development']?.startsWith('Continue'), `390px UI-25: started Track (topic doing) says "Continue" (got "${byName['Full-Stack Development']}")`)
  ok(byName['Data Structures & Algorithms']?.startsWith('Start'), `390px UI-25: selected-but-unstarted Track still says "Start" (got "${byName['Data Structures & Algorithms']}")`)
  await page.goto(URL_ + '#/dashboard'); await page.waitForSelector('.home-screen')
  ok(/Continue learning/.test(await page.locator('.track-next-milestone').textContent()), '390px UI-25: Home CTA switches to "Continue learning" once main track started')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(390, 844)
  await seed(page, { topics: { [T0.code]: 'done' } })
  await page.goto(URL_ + '#/progress'); await page.waitForSelector('.track-progress-section')
  const labels = await cardLabels(page)
  ok(labels[0]?.btn?.startsWith('Continue'), `390px UI-25: Track with a completed topic says "Continue" (got "${labels[0]?.btn}")`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-26: optional Target date labelling (validation unchanged) ----------
console.log('== UI-26 optional target date ==')
for (const [w, h] of [[390, 844], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await page.goto(URL_); await page.waitForSelector('.launch-welcome')
  await page.evaluate((start) => localStorage.setItem('zero-job-ready-onboarding-draft-v1', JSON.stringify({
    screen: 'setup', authMode: 'signup', entryMethod: 'signup', name: 'Tester', photo: undefined,
    availableDays: [1, 2, 3, 4, 5], startDate: start, targetDate: '', includeExt: false,
    activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'],
    trackAllocation: { fullstack: 60, dsa: 20, 'generative-ai': 10, 'system-design': 10, career: 0 },
  })), TODAY)
  await page.reload(); await page.waitForSelector('.launch-setup'); await page.waitForTimeout(400)
  const label = await page.locator('label[for="onboardTarget"]').textContent()
  ok(/Target date/.test(label) && /\(optional\)/.test(label), `${w}px UI-26: Target date labelled optional (got "${label.trim()}")`)
  ok(/Start date/.test(await page.locator('label[for="onboardStart"]').textContent()) && !/\(optional\)/.test(await page.locator('label[for="onboardStart"]').textContent()), `${w}px UI-26: Start date carries no optional marking`)
  if (w === 1280) {
    await page.locator('.setup-done').click()
    await page.waitForSelector('.launch-ready', { timeout: 20000 }); await page.waitForTimeout(300)
    await page.locator('.enter-learnx').click()
    await page.waitForSelector('.home-screen', { timeout: 20000 }); await page.waitForTimeout(400)
    const st = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE)
    ok(st.onboardingComplete === true, '1280px UI-26: onboarding completes with an empty Target date (still genuinely optional)')
    ok(st.profile.targetOptional === true && typeof st.profile.targetDate === 'string' && st.profile.targetDate.length === 10, `1280px UI-26: default target generated + flagged optional (targetDate=${st.profile.targetDate})`)
  }
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nstage3f-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
