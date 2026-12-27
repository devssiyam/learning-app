// F02 + F05 regression suite (Notes data integrity & association safety).
//
// F02: the Hub's focused subtopic (selectedSub) was shared with the open
// Note's autosave association. Focusing/flagging another subtopic while a
// Note was open reassigned the Note on autosave. The Note now owns a
// separate association state (noteSub); only explicit Note actions change it.
// F05: the standalone Notes editor changed the Parent Topic without clearing
// the previously selected Subtopic, persisting invalid Topic/Subtopic pairs.
// Topic changes now clear the subtopic (same-topic reselection does not),
// the save boundary re-validates, and untouched legacy pairs are preserved.
//
// All assertions inspect the persisted localStorage state, before/after reload.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const topics = curriculum.flatMap((p) => p.modules.flatMap((m) => m.topics))
const subIdOf = (t, i) => t.subtopicIds?.[i] || `${t.id}:subtopic:${i + 1}`
const A = topics.find((t) => t.subtopics.length >= 2)
const B = topics.find((t) => t.id !== A.id && t.subtopics.length >= 1)
assert.ok(A && B, 'curriculum fixtures found')
const A1 = subIdOf(A, 0), A2 = subIdOf(A, 1), B1 = subIdOf(B, 0)
console.log(`fixtures: A=${A.code} (${A.subtopics[0]} / ${A.subtopics[1]}) B=${B.code} (${B.subtopics[0]})`)

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

const seedNotes = () => ([
  { id: 'note-a', title: 'Note A alpha', body: 'Body A original', topicId: A.id, topicCode: A.code, subtopicId: A1, createdAt: 1700000000000000, updatedAt: 1700000100000000 },
  { id: 'note-b', title: 'Note B beta', body: 'Body B original', topicId: A.id, topicCode: A.code, subtopicId: A2, createdAt: 1700000000000000, updatedAt: 1700000200000000 },
])
async function newPage(w, h) {
  const context = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.trackErrors = () => errors
  page.vw = w
  return { context, page }
}
const readNotes = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).notes, STORE)
const noteById = async (page, id) => (await readNotes(page)).find((n) => n.id === id)
async function seed(page, notes) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, ns]) => localStorage.setItem(k, JSON.stringify({ onboardingComplete: true, profile: { name: 'Tester' }, notes: ns, sessions: [] })), [STORE, notes])
  await page.reload()
  await page.waitForSelector('.app-shell')
}
async function navTo(page, label) {
  const sel = page.vw >= 940 ? `.side-nav button:has-text("${label}")` : `.mobile-nav button:has-text("${label}")`
  await page.locator(sel).first().click()
  await page.waitForTimeout(300)
}
async function openHubWithNotes(page) {
  await navTo(page, 'Notes')
  await page.waitForSelector('.note-card .note-topic-link')
  await page.locator('.note-topic-link').first().click()
  await page.waitForSelector('.topic-hub')
  await page.locator('[role=tab]:has-text("Notes")').click()
  await page.waitForSelector('.hub-note-item')
}
async function openHubNote(page, title) {
  await page.locator('.hub-note-item button', { hasText: title }).first().click()
  await page.waitForSelector('.hub-note-editor')
  await page.waitForTimeout(150)
}
const waitSaved = (page, id, body) => page.waitForFunction(([k, nid, b]) => JSON.parse(localStorage.getItem(k)).notes.find((n) => n.id === nid)?.body === b, [STORE, id, body], { timeout: 6000 })
async function pickByLabel(page, triggerSel, label) {
  await page.locator(triggerSel).click()
  await page.waitForSelector('.topic-picker-content')
  const idx = await page.evaluate((t) => [...document.querySelectorAll('.topic-picker-item')].findIndex((el) => el.textContent.trim() === t), label)
  assert.ok(idx >= 0, `picker option "${label}" present`)
  await page.locator('.topic-picker-item').nth(idx).click()
  await page.waitForTimeout(200)
}
async function openStandaloneEditor(page, title) {
  await navTo(page, 'Notes')
  await page.waitForSelector('.note-card')
  await page.locator(`button[aria-label="Actions for ${title}"]`).first().click()
  await page.getByRole('menuitem', { name: 'Edit Note' }).click()
  await page.waitForSelector('.note-dialog')
  await page.waitForTimeout(200)
}
async function saveStandalone(page) {
  await page.locator('.note-dialog .dialog-actions button:has-text("Save")').first().click()
  await page.waitForSelector('.note-dialog', { state: 'detached' })
  await page.waitForTimeout(250)
}

// ---------- F02-A/B/C: Hub focus/flag isolation, autosave, note switching ----------
for (const w of [390, 1280]) {
  console.log(`== F02 hub isolation (${w}px) ==`)
  const { context, page } = await newPage(w, w === 390 ? 844 : 900)
  await seed(page, seedNotes())
  await openHubWithNotes(page)
  await openHubNote(page, 'Note A alpha')
  ok((await page.locator('#hub-note-title').inputValue()) === 'Note A alpha', `${w}: opening Note A initializes its own draft`)
  // Change Hub focus to A2 via its review flag (also sets selectedSub).
  await page.locator('[role=tab]:has-text("Overview")').click()
  await page.waitForTimeout(250)
  await page.locator(`button[aria-label="Mark ${A.subtopics[1]} for review"]`).click()
  await page.waitForTimeout(900) // > 350ms autosave debounce: old code reassigned here
  let a = await noteById(page, 'note-a')
  ok(a.subtopicId === A1 && a.topicId === A.id, `${w}: focus/flag change alone does not reassign Note A`)
  // Edit Note A content; autosave must keep A1.
  await page.locator('[role=tab]:has-text("Notes")').click()
  await page.waitForSelector('.hub-note-editor')
  await page.fill('.note-textarea', 'Body A edited after focus change')
  await waitSaved(page, 'note-a', 'Body A edited after focus change')
  a = await noteById(page, 'note-a')
  ok(a.subtopicId === A1 && a.topicId === A.id && a.title === 'Note A alpha', `${w}: autosaved edit keeps Note A on A1`)
  // Switch to Note B mid-debounce: A's pending save flushes with A's values only.
  await page.fill('.note-textarea', 'Body A flushed on switch')
  await page.locator('.hub-note-item button', { hasText: 'Note B beta' }).first().click()
  await page.waitForTimeout(900)
  a = await noteById(page, 'note-a')
  const b = await noteById(page, 'note-b')
  ok(a.body === 'Body A flushed on switch' && a.subtopicId === A1, `${w}: Note A pending save flushed correctly on switch`)
  ok(b.body === 'Body B original' && b.subtopicId === A2, `${w}: Note B untouched by Note A pending save`)
  ok((await page.locator('#hub-note-title').inputValue()) === 'Note B beta', `${w}: Note B opens with its own draft`)
  await page.fill('.note-textarea', 'Body B edited')
  await waitSaved(page, 'note-b', 'Body B edited')
  const b2 = await noteById(page, 'note-b')
  const a2 = await noteById(page, 'note-a')
  ok(b2.subtopicId === A2 && b2.body === 'Body B edited', `${w}: Note B autosave keeps its own A2 association`)
  ok(a2.body === 'Body A flushed on switch' && a2.subtopicId === A1, `${w}: Note A intact after Note B edit`)
  // Reload: IDs, content and associations persist; reopening does not mutate.
  await page.reload()
  await page.waitForSelector('.app-shell')
  const ra = await noteById(page, 'note-a')
  const rb = await noteById(page, 'note-b')
  ok(ra.id === 'note-a' && ra.body === 'Body A flushed on switch' && ra.subtopicId === A1, `${w}: Note A survives reload intact`)
  ok(rb.id === 'note-b' && rb.body === 'Body B edited' && rb.subtopicId === A2, `${w}: Note B survives reload intact`)
  await openHubWithNotes(page)
  await openHubNote(page, 'Note A alpha')
  await page.waitForTimeout(700)
  const ra2 = await noteById(page, 'note-a')
  ok(ra2.subtopicId === A1 && ra2.body === 'Body A flushed on switch', `${w}: reopening Note A does not mutate its association`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- F02 explicit association editing in Hub is preserved ----------
console.log('== F02 explicit Hub note attach ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, seedNotes())
  await openHubWithNotes(page)
  await openHubNote(page, 'Note A alpha')
  await pickByLabel(page, '.hub-subtopic-select .topic-picker-trigger', A.subtopics[1])
  await page.fill('.note-textarea', 'Body A reassigned explicitly')
  await waitSaved(page, 'note-a', 'Body A reassigned explicitly')
  const a = await noteById(page, 'note-a')
  ok(a.subtopicId === A2, 'explicit Hub note-subtopic picker intentionally reassigns Note A to A2')
  await page.reload()
  await page.waitForSelector('.app-shell')
  ok((await noteById(page, 'note-a')).subtopicId === A2, 'explicit reassignment persists after reload')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- F05: parent change clears subtopic; same-topic keeps; topic-only ----------
console.log('== F05 standalone editor ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, seedNotes())
  await openStandaloneEditor(page, 'Note A alpha')
  const subVal = () => page.locator('#noteSubtopic .topic-picker-value').innerText()
  ok((await subVal()).trim() === A.subtopics[0], 'F05: editor opens with valid A1 subtopic')
  // Deliberate parent change A -> B clears the stale subtopic.
  await pickByLabel(page, '#noteTopic', `${B.code} · ${B.title}`)
  ok((await page.locator('#noteTopic .topic-picker-value').innerText()).trim() === `${B.code} · ${B.title}`, 'F05: parent topic switched to B')
  ok((await subVal()).trim() === 'Whole topic', 'F05: changing parent topic clears stale A1 subtopic')
  // Choose valid B1 and save.
  await pickByLabel(page, '#noteSubtopic', B.subtopics[0])
  ok((await subVal()).trim() === B.subtopics[0], 'F05: valid B1 selectable under B')
  await saveStandalone(page)
  let a = await noteById(page, 'note-a')
  ok(a.topicId === B.id && a.subtopicId === B1 && a.title === 'Note A alpha', 'F05: saved B/B1 with stable ID and content')
  await page.reload()
  await page.waitForSelector('.app-shell')
  a = await noteById(page, 'note-a')
  ok(a.topicId === B.id && a.subtopicId === B1, 'F05: B/B1 persists after reload')
  // Same-topic reselection must not destroy the valid subtopic.
  await openStandaloneEditor(page, 'Note A alpha')
  await pickByLabel(page, '#noteTopic', `${B.code} · ${B.title}`)
  ok((await page.locator('#noteSubtopic .topic-picker-value').innerText()).trim() === B.subtopics[0], 'F05: same-topic selection keeps valid B1')
  await saveStandalone(page)
  a = await noteById(page, 'note-a')
  ok(a.topicId === B.id && a.subtopicId === B1, 'F05: same-topic save preserves B1')
  // Topic-only/personal supported: clearing topic clears subtopic and saves personal.
  await openStandaloneEditor(page, 'Note A alpha')
  await pickByLabel(page, '#noteTopic', 'No topic attached')
  ok(await page.locator('#noteSubtopic').count() === 0, 'F05: subtopic picker hidden with no topic')
  await saveStandalone(page)
  a = await noteById(page, 'note-a')
  ok(!a.topicId && !a.subtopicId && a.body.includes('Body A original'), 'F05: topic-only/personal save drops subtopic, keeps content')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- F05 legacy: untouched historically-invalid pair preserved ----------
console.log('== F05 legacy pair preservation ==')
{
  const legacy = [{ id: 'note-legacy', title: 'Legacy note', body: 'Legacy body', topicId: A.id, topicCode: A.code, subtopicId: B1, createdAt: 1700000000000000, updatedAt: 1700000100000000 }]
  const { context, page } = await newPage(390, 844)
  await seed(page, legacy)
  await openStandaloneEditor(page, 'Legacy note')
  await page.fill('.note-textarea', 'Legacy body edited only')
  await saveStandalone(page)
  const n = await noteById(page, 'note-legacy')
  ok(n.body === 'Legacy body edited only' && n.topicId === A.id && n.subtopicId === B1, 'legacy untouched pair preserved during content-only edit (no silent rewrite)')
  // Deliberate reassignment afterwards still works and saves a valid pair.
  await openStandaloneEditor(page, 'Legacy note')
  await pickByLabel(page, '#noteTopic', `${B.code} · ${B.title}`)
  ok((await page.locator('#noteSubtopic .topic-picker-value').innerText()).trim() === 'Whole topic', 'legacy: deliberate topic change clears stale subtopic')
  await pickByLabel(page, '#noteSubtopic', B.subtopics[0])
  await saveStandalone(page)
  const n2 = await noteById(page, 'note-legacy')
  ok(n2.topicId === B.id && n2.subtopicId === B1, 'legacy: intentional valid reassignment saves B/B1')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nf02-f05-verify: ${passed} checks passed`)
await browser.close()
