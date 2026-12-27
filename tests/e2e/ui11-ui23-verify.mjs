// Stage 3E regression suite: UI-11 (onboarding step focus),
// UI-23 (Import dialog Cancel focus restoration).
//
// UI-11 (pre-fix, reproduced): step transitions unmounted the focused
// button and focus fell to <body> (welcome->auth, auth->setup, back).
// Fix (FirstLaunch.tsx): the visible step heading carries
// tabIndex={-1} + a shared ref; an effect keyed on
// `${screen}:${authMode}` focuses it after the new step renders, only
// when the key actually changed (initial mount and validation failures
// — no transition — never move focus). No timers.
// UI-23 (pre-fix, reproduced with the real label-click/file-picker
// flow): the Import label is not focusable and its file input is
// display:none, and the AlertDialog is opened programmatically with no
// Radix Trigger — so after Cancel, Radix had no trigger to restore to
// and focus fell to <body>. Fix (App.tsx): the label gets
// tabIndex={-1} + ref (programmatic focus only; Tab order unchanged —
// F04 untouched) and a keyboard handler (Enter/Space activates the
// input); the dialog's onCloseAutoFocus restores focus to the label
// only when closed via Cancel (flag set by the Cancel button), leaving
// Escape/outside behaviour exactly as before.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 's3e-'))
const backupBody = JSON.stringify({
  onboardingComplete: true, theme: 'dark',
  profile: { name: 'T', dailyMinutes: 180, availableDays: [1, 2, 3, 4, 5], restDays: [], startDate: TODAY },
  topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions: [], notes: [], resources: [],
})
const backupPath = path.join(shots, 'backup.json')
const backupPath2 = path.join(shots, 'backup-again.json')
fs.writeFileSync(backupPath, backupBody)
fs.writeFileSync(backupPath2, backupBody)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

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
const activeInfo = (page) => page.evaluate(() => {
  const a = document.activeElement
  const cs = a === document.body ? null : getComputedStyle(a)
  return {
    isBody: a === document.body,
    tag: a.tagName,
    text: (a.textContent || '').trim().slice(0, 40),
    id: a.id,
    tabIndex: a.tabIndex,
    isH1: a.tagName === 'H1',
    isImportLabel: a.classList?.contains('import-button') ?? false,
    inImportDialog: !!a.closest?.('.reset-confirm-dialog'),
    outlineWidth: cs?.outlineWidth, outlineStyle: cs?.outlineStyle,
  }
})
async function seedComplete(page) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme: 'dark',
    profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY },
    topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions: [], notes: [], resources: [],
  }])
  await page.reload(); await page.waitForSelector('.home-screen')
}
async function tabUntil(page, pred, max = 12) {
  for (let i = 0; i < max; i++) {
    const info = await activeInfo(page)
    if (pred(info)) return info
    await page.keyboard.press('Tab')
  }
  return activeInfo(page)
}

// ---------- UI-11: onboarding step focus (keyboard-driven) ----------
console.log('== UI-11 onboarding step focus ==')
for (const [w, h] of [[1280, 900], [390, 844], [320, 568]]) {
  const { context, page } = await newPage(w, h)
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome'); await page.waitForTimeout(400)
  // Keyboard: tab to Get Started, activate with Enter.
  const gs = await tabUntil(page, (i) => /Get Started/.test(i.text))
  ok(/Get Started/.test(gs.text), `${w}px UI-11: Get Started reachable by Tab`)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.launch-auth'); await page.waitForTimeout(500)
  let a = await activeInfo(page)
  ok(a.isH1 && a.text === 'Create account' && !a.isBody, `${w}px UI-11: focus lands on auth heading after transition (got ${a.tag} "${a.text}")`)
  ok(a.tabIndex === -1, `${w}px UI-11: heading is programmatic-only (tabIndex -1, no extra Tab stop)`)
  // Sensible order from heading: next Tab enters the step's controls.
  await page.keyboard.press('Tab')
  a = await activeInfo(page)
  ok(!a.isBody && !a.isH1, `${w}px UI-11: Tab from heading moves into step controls (got ${a.tag} "${a.text}")`)
  // Validation failure: empty submit keeps focus on the submit button, no step change.
  await page.locator('.auth-fields [type="submit"]').click()
  await page.waitForTimeout(450)
  a = await activeInfo(page)
  ok(await page.locator('.launch-auth').count() === 1 && !a.isH1 && !a.isBody && /Create account/.test(a.text), `UI-11: validation failure keeps focus on the submit control, stays on step (focus="${a.text}")`)
  if (w === 1280) {
    // Auth-mode sub-transition also lands focus on the (new) heading.
    await page.locator('.auth-mode button:has-text("Sign In")').click()
    await page.waitForTimeout(500)
    a = await activeInfo(page)
    ok(a.isH1 && a.text === 'Welcome back', `1280px UI-11: mode switch focuses the new heading ("${a.text}")`)
    await page.locator('.auth-mode button:has-text("Sign Up")').click()
    await page.waitForTimeout(500)
    a = await activeInfo(page)
    ok(a.isH1 && a.text === 'Create account', `1280px UI-11: switching back focuses heading again ("${a.text}")`)
  }
  // Valid submit -> setup heading.
  await page.fill('#authEmail', 'test@example.com')
  await page.fill('#authPassword', 'secret6')
  await page.locator('.auth-fields [type="submit"]').click()
  await page.waitForSelector('.launch-setup'); await page.waitForTimeout(600)
  a = await activeInfo(page)
  ok(a.isH1 && a.text === 'Profile & Setup' && !a.isBody, `${w}px UI-11: focus lands on setup heading after valid submit (got "${a.text}")`)
  // Backward transition via keyboard: Shift+Tab from heading reaches Go back.
  await page.keyboard.press('Shift+Tab')
  a = await activeInfo(page)
  ok(/Go back/.test(a.text) || a.ariaLabel === 'Go back' || a.tag === 'BUTTON', `${w}px UI-11: Shift+Tab from heading reaches a control before it (got "${a.text}")`)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.launch-auth'); await page.waitForTimeout(500)
  a = await activeInfo(page)
  ok(a.isH1 && a.text === 'Create account', `${w}px UI-11: backward transition focuses auth heading (got "${a.text}")`)
  // Forward again (email retained; password is cleared after a successful
  // submit by design, so re-enter it), then DONE validation + success.
  await page.fill('#authPassword', 'secret6')
  await page.locator('.auth-fields [type="submit"]').click()
  await page.waitForSelector('.launch-setup'); await page.waitForTimeout(600)
  a = await activeInfo(page)
  ok(a.isH1 && a.text === 'Profile & Setup', `${w}px UI-11: second forward transition focuses setup heading`)
  await page.locator('.setup-done').click()
  await page.waitForTimeout(450)
  a = await activeInfo(page)
  ok(await page.locator('.launch-setup').count() === 1 && !a.isBody && !a.isH1, `${w}px UI-11: DONE validation failure stays on setup with focus on the control (focus="${a.text}")`)
  await page.fill('#onboardName', 'Focus Tester')
  await page.locator('.setup-done').click()
  await page.waitForSelector('.launch-ready'); await page.waitForTimeout(700)
  a = await activeInfo(page)
  ok(a.isH1 && a.text === 'Your plan is ready.', `${w}px UI-11: successful DONE focuses ready heading (got "${a.text}")`)
  // Existing navigation still functional end-to-end.
  await page.locator('.enter-learnx').click()
  await page.waitForSelector('.home-screen'); await page.waitForTimeout(500)
  ok(true, `${w}px UI-11: onboarding completes into the app (existing flow intact)`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-23: import dialog Cancel restores focus to trigger ----------
console.log('== UI-23 import dialog focus restoration ==')
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const { context, page } = await newPage(w, h)
  await seedComplete(page)
  await page.locator('.profile-trigger').click()
  await page.waitForSelector('.settings-page'); await page.waitForTimeout(300)
  // Real picker flow: click the Import label, choose the backup file.
  const [fc] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.locator('.import-button').click(),
  ])
  await fc.setFiles(backupPath)
  await page.waitForSelector('.reset-confirm-dialog'); await page.waitForTimeout(600)
  let a = await activeInfo(page)
  ok(a.inImportDialog, `${w}px UI-23: dialog opens with focus trapped inside (got "${a.text}")`)
  ok(/Cancel/.test(a.text), `${w}px UI-23: initial focus on Cancel (existing behaviour)`)
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab')
  a = await activeInfo(page)
  ok(a.inImportDialog, `${w}px UI-23: Tab cycling stays inside the dialog (focus trap intact)`)
  // Activate Cancel with the keyboard (focus it via Tab order first).
  for (let i = 0; i < 4 && !/Cancel/.test((await activeInfo(page)).text); i++) await page.keyboard.press('Tab')
  a = await activeInfo(page)
  ok(/Cancel/.test(a.text), `${w}px UI-23: Cancel reachable by keyboard inside dialog`)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(700)
  ok((await page.locator('.reset-confirm-dialog').count()) === 0, `${w}px UI-23: Cancel closes the dialog`)
  a = await activeInfo(page)
  ok(a.isImportLabel && !a.isBody, `${w}px UI-23: focus restored to the Import trigger after Cancel (got ${a.tag} "${a.text}")`)
  ok(a.outlineStyle !== 'none' && parseFloat(a.outlineWidth) >= 2, `${w}px UI-23: restored focus is visibly outlined (outline ${a.outlineWidth} ${a.outlineStyle})`)
  // Restored trigger is keyboard-activatable: Enter reopens the picker.
  const [fc2] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 6000 }),
    page.keyboard.press('Enter'),
  ])
  ok(!!fc2, `${w}px UI-23: Enter on restored trigger reopens the file picker`)
  await fc2.setFiles(backupPath2)
  await page.waitForSelector('.reset-confirm-dialog'); await page.waitForTimeout(600)
  // Escape still closes (existing behaviour preserved).
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
  ok((await page.locator('.reset-confirm-dialog').count()) === 0, `${w}px UI-23: Escape still closes the dialog`)
  // Mouse Cancel path also restores focus to the trigger.
  const [fc3] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.locator('.import-button').click(),
  ])
  await fc3.setFiles(backupPath)
  await page.waitForSelector('.reset-confirm-dialog'); await page.waitForTimeout(600)
  await page.locator('.reset-confirm-dialog button:has-text("Cancel")').click()
  await page.waitForTimeout(700)
  const a3 = await activeInfo(page)
  ok((await page.locator('.reset-confirm-dialog').count()) === 0 && a3.isImportLabel, `${w}px UI-23: mouse Cancel also restores focus to the Import trigger`)
  if (w === 390) await page.screenshot({ path: path.join(shots, 'ui23-settings-390.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nui11-ui23-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
