// F04 + F12 regression suite: Import Backup accessibility & file-input reliability.
// F04: the visible Import trigger is a native <button> in the normal Tab order
// (was a tabIndex=-1 label around a display:none input); Enter/Space open the
// real file picker natively; visible focus ring; no duplicate Tab stop.
// F12: the change handler captures the File, resets the input value at once,
// and processes the retained File — so the same file can be reselected any
// number of times (after Cancel, picker-cancel, errors, and completed imports).
// PR #39 Cancel focus restoration now targets that same button (unchanged
// onCloseAutoFocus mechanism) and is regression-checked in the F04 loop.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'f04f12-'))
const backupBody = (profName) => JSON.stringify({
  onboardingComplete: true, theme: 'dark',
  profile: { name: profName, dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY },
  topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions: [], notes: [], resources: [],
})
const fileA = path.join(dir, 'backup-a.json'); fs.writeFileSync(fileA, backupBody('Alpha'))
const fileB = path.join(dir, 'backup-b.json'); fs.writeFileSync(fileB, backupBody('Beta'))
const fileBad = path.join(dir, 'not-a-backup.json'); fs.writeFileSync(fileBad, '{"nope":true}')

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
async function seedSettings(page) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme: 'dark',
    profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY },
    topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions: [], notes: [], resources: [],
  }])
  await page.reload(); await page.waitForSelector('.home-screen')
  await page.goto(URL_ + '#/settings'); await page.waitForSelector('.settings-profile'); await page.waitForTimeout(300)
}
const isImportBtn = (page) => page.evaluate(() => {
  const a = document.activeElement
  return a?.tagName === 'BUTTON' && a.classList?.contains('import-button')
})
const inputValue = (page) => page.evaluate(() => document.querySelector('#import-backup-input')?.value ?? null)

// One retry ONLY for chooser-event delivery (assertions unchanged): in this
// headless environment the filechooser CDP event intermittently never arrives
// even with focus verifiably on the button — sampled across mouse/Enter/
// Space/JS-click activations (~1 in 12; same press then succeeds). The retry
// re-verifies focus on the Import button first; if the app truly failed to
// open the picker, both attempts fail and the suite goes red. (Stage 3E
// documented the same environment behaviour.)
async function openPickerViaKey(page, key) {
  const attempt = () => Promise.all([
    page.waitForEvent('filechooser', { timeout: 15000 }),
    page.keyboard.press(key),
  ])
  try { const [fc] = await attempt(); return fc } catch {
    await page.waitForFunction(() => document.activeElement?.classList?.contains('import-button'))
    const [fc] = await attempt(); return fc
  }
}
async function openPickerViaClick(page) {
  const attempt = () => Promise.all([
    page.waitForEvent('filechooser', { timeout: 15000 }),
    page.locator('.import-button').click(),
  ])
  try { const [fc] = await attempt(); return fc } catch {
    const [fc] = await attempt(); return fc
  }
}
async function pickViaClick(page, file) {
  const fc = await openPickerViaClick(page)
  await fc.setFiles(file)
  await page.waitForTimeout(900)
}
async function cancelDialogKeyboard(page) {
  for (let i = 0; i < 6; i++) {
    const t = await page.evaluate(() => document.activeElement?.textContent?.trim() || '')
    if (/^Cancel$/.test(t)) break
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Enter')
  await page.waitForTimeout(700)
}

// ---------- F04: native button in Tab order; Enter/Space open the picker ----------
console.log('== F04 import trigger keyboard accessibility ==')
for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seedSettings(page)
  const trig = await page.evaluate(() => {
    const t = document.querySelector('.import-button')
    const r = t?.getBoundingClientRect()
    return {
      tag: t?.tagName, type: t?.getAttribute('type'), text: t?.textContent.trim().replace(/\s+/g, ' '),
      h: r?.height, w: r?.width, tabIndex: t?.tabIndex,
      inputSibling: !!document.querySelector('#import-backup-input'),
      inputDisplay: getComputedStyle(document.querySelector('#import-backup-input')).display,
    }
  })
  ok(trig.tag === 'BUTTON' && trig.type === 'button', `${w}px F04: Import trigger is a native button (got ${trig.tag}/${trig.type})`)
  ok(/Import backup/.test(trig.text), `${w}px F04: accessible name from content ("${trig.text}")`)
  ok(trig.h >= 44, `${w}px F04: trigger is a comfortable touch target (h=${Math.round(trig.h)}px)`)
  ok(trig.tabIndex === 0, `${w}px F04: trigger has natural tab order (tabIndex=${trig.tabIndex}, no -1, no positive)`)
  ok(trig.inputSibling && trig.inputDisplay === 'none', `${w}px F04: hidden input is a sibling outside the Tab order`)
  // Real Tab path: Export -> Tab -> Import (focused, ring visible) -> Enter opens the picker.
  await page.locator('.backup-actions button:has-text("Export")').focus()
  await page.keyboard.press('Tab')
  ok(await isImportBtn(page), `${w}px F04: one Tab from Export reaches Import`)
  const ring = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return { os: cs.outlineStyle, ow: cs.outlineWidth } })
  ok(ring.os !== 'none' && parseFloat(ring.ow) >= 2, `${w}px F04: Tab focus shows the visible indicator (${ring.ow} ${ring.os})`)
  const fcE = await openPickerViaKey(page, 'Enter')
  ok(!!fcE, `${w}px F04: Enter opens the actual file picker`)
  await fcE.setFiles(fileA)
  await page.waitForSelector('.reset-confirm-dialog'); await page.waitForTimeout(600)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, `${w}px F04: confirmation dialog opens after Enter-flow selection`)
  await cancelDialogKeyboard(page)
  ok(await page.locator('.reset-confirm-dialog').count() === 0, `${w}px F04: keyboard Cancel closes the dialog`)
  ok(await isImportBtn(page), `${w}px F04/UI-23: Cancel restores focus to the Import button`)
  // Space (focus was restored to the button) opens the picker too.
  const fcS = await openPickerViaKey(page, ' ')
  ok(!!fcS, `${w}px F04: Space opens the actual file picker`)
  await fcS.setFiles(fileB)
  await page.waitForSelector('.reset-confirm-dialog'); await page.waitForTimeout(600)
  await page.locator('.reset-confirm-dialog button:has-text("Cancel")').click(); await page.waitForTimeout(700)
  ok(await page.locator('.reset-confirm-dialog').count() === 0 && await isImportBtn(page), `${w}px F04/UI-23: mouse Cancel also restores focus to the Import button`)
  // No duplicate stop: Export -> Tab -> Import -> Tab leaves Import.
  await page.locator('.backup-actions button:has-text("Export")').focus()
  await page.keyboard.press('Tab')
  const firstStop = await isImportBtn(page)
  await page.keyboard.press('Tab')
  ok(firstStop && !(await isImportBtn(page)), `${w}px F04: exactly one Tab stop for Import (no duplicate)`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- F12: capture-and-reset; same-file, picker-cancel, error, completion ----------
console.log('== F12 file input reset & reselection ==')
{
  const { context, page } = await newPage(390, 844)
  await seedSettings(page)
  ok(await inputValue(page) === '', '390px F12: input starts empty')
  // 1) First selection reaches the existing flow (dialog), input already reset.
  await pickViaClick(page, fileA)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, '390px F12: first selection opens the confirmation dialog')
  ok(await page.locator('.import-confirm').count() === 1, '390px F12: exactly one pending import (no duplicate processing)')
  ok(await inputValue(page) === '', '390px F12: input value reset immediately after capture (retained File drove the flow)')
  await page.locator('.reset-confirm-dialog button:has-text("Cancel")').click(); await page.waitForTimeout(700)
  ok(await isImportBtn(page), '390px F12/UI-23: focus restored to the Import button after Cancel')
  // 2) Exact same file again -> fresh change event -> dialog again.
  await pickViaClick(page, fileA)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, '390px F12: SAME file reselected after Cancel reopens the dialog')
  await page.locator('.reset-confirm-dialog button:has-text("Cancel")').click(); await page.waitForTimeout(700)
  // 3) Different file -> dialog.
  await pickViaClick(page, fileB)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, '390px F12: different file selection opens the dialog')
  await page.keyboard.press('Escape'); await page.waitForTimeout(600)
  ok(await page.locator('.reset-confirm-dialog').count() === 0, '390px F12: Escape still closes the confirmation dialog')
  // 4) Native picker cancelled (no change event) -> retry with same file still works.
  const fcX = await openPickerViaClick(page)
  ok(!!fcX, '390px F12: picker opens for the cancel test')
  await page.keyboard.press('Escape'); await page.waitForTimeout(600)
  ok(await page.locator('.reset-confirm-dialog').count() === 0, '390px F12: cancelling the native picker opens no dialog and errors nothing')
  ok(await inputValue(page) === '', '390px F12: input still empty after picker cancel')
  await pickViaClick(page, fileA)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, '390px F12: selection works immediately after picker cancel')
  await page.locator('.reset-confirm-dialog button:has-text("Cancel")').click(); await page.waitForTimeout(700)
  // 5) Invalid file -> existing error feedback; reselecting it fires again post-reset; then valid works.
  await pickViaClick(page, fileBad)
  await page.waitForSelector('text=Could not read that backup file', { timeout: 10000 })
  ok(true, '390px F12: invalid file shows the existing error feedback')
  ok(await page.locator('.reset-confirm-dialog').count() === 0, '390px F12: invalid file opens no dialog')
  ok(await inputValue(page) === '', '390px F12: input reset even when validation fails')
  await pickViaClick(page, fileBad)
  await page.waitForSelector('text=Could not read that backup file', { timeout: 10000 })
  ok(true, '390px F12: SAME invalid file can be reselected after the error (change fires again)')
  await page.waitForTimeout(600)
  await pickViaClick(page, fileA)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, '390px F12: valid selection works after invalid-file errors')
  // 6) Complete the import, then select the exact same file again.
  await page.locator('.import-confirm').click()
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).profile.name === 'Alpha', STORE, { timeout: 10000 })
  ok(true, '390px F12: completed import restored the backup profile (retained File reached the flow)')
  await page.waitForTimeout(600)
  await pickViaClick(page, fileA)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, '390px F12: SAME file reselected after a completed import reopens the dialog')
  await page.locator('.reset-confirm-dialog button:has-text("Cancel")').click(); await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(dir, 'f12-settings-390.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(1280, 900)
  await seedSettings(page)
  await pickViaClick(page, fileA)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, '1280px F12: first selection opens the dialog')
  await page.locator('.reset-confirm-dialog button:has-text("Cancel")').click(); await page.waitForTimeout(700)
  await pickViaClick(page, fileA)
  ok(await page.locator('.reset-confirm-dialog').count() === 1, '1280px F12: SAME file reselected after Cancel reopens the dialog')
  await page.keyboard.press('Escape'); await page.waitForTimeout(500)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nf04-f12-verify: ${passed} checks passed; artifacts in ${dir}`)
await browser.close()
