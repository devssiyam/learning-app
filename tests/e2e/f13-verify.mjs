// F13 regression suite: Reset All must ask about unreadable recovery backups.
//
// Background: when saved data cannot be parsed, readState() preserves the
// raw bytes at `${STORE}-unreadable` (first copy) and
// `${STORE}-unreadable-<timestamp>` (later distinct copies). Reset All used
// to remove only STORE + the onboarding draft, silently leaving those
// recovery copies behind with no prompt.
//
// Required behavior (product decision): when unreadable recovery backups
// exist, the existing workspace confirmation dialog asks explicitly —
// "Keep Recovery Backups & Reset" (preserve every backup byte-for-byte
// while resetting), "Delete Recovery Backups & Reset" (delete only the
// identified backups, then reset), or Cancel (abort everything). The
// general confirmation alone is never consent to delete backups; Escape /
// backdrop / dialog dismissal behaves as Cancel. With no backups, the
// dialog and flow are exactly as before.
//
// Every scenario asserts the ACTUAL localStorage contents before/after.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const BASE = `${STORE}-unreadable`

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

async function seededPage(extraKeys) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dhaka' })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s, extra]) => {
    localStorage.setItem(k, JSON.stringify(s))
    for (const [ek, ev] of Object.entries(extra)) localStorage.setItem(ek, ev)
  }, [STORE, {
    onboardingComplete: true, theme: 'dark',
    profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: '2026-12-01' },
    topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions: [], notes: [], resources: [],
  }, extraKeys])
  await page.reload(); await page.waitForSelector('.home-screen'); await page.waitForTimeout(300)
  return { context, page, errors }
}
const snapshot = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])))
const openResetDialog = async (page) => {
  await page.goto(URL_ + '#/settings'); await page.waitForSelector('.danger-card-strong button'); await page.waitForTimeout(350)
  await page.locator('.danger-card-strong button:has-text("Reset All")').click()
  await page.waitForSelector('.reset-confirm-dialog'); await page.waitForTimeout(350)
}
const isReset = (snap) => {
  try { const s = JSON.parse(snap[STORE] || 'null'); return !!s && s.onboardingComplete === false && s.profile?.name === '' } catch { return false }
}
const BACKUPS2 = { [BASE]: 'RAW-BACKUP-1', [`${BASE}-1730000000000`]: 'RAW-BACKUP-2', [`${BASE}X`]: 'NOT-A-BACKUP-BY-RULE', 'unrelated-app-key': 'KEEPME' }

// --- S1: no unreadable backups -> existing flow exactly, no extra prompt ---
{
  const { context, page, errors } = await seededPage({ 'unrelated-app-key': 'KEEPME' })
  await openResetDialog(page)
  const texts = await page.locator('.reset-confirm-dialog button').allInnerTexts()
  const body = await page.locator('.reset-confirm-dialog').innerText()
  ok(texts.join('|') === 'Keep my data|Confirm workspace reset', 'no backups: dialog shows only the original two actions')
  ok(!body.includes('Recovery backups'), 'no backups: no recovery-backup prompt or explanation appears')
  await page.locator('.reset-confirm-dialog button:has-text("Confirm workspace reset")').click()
  await page.waitForTimeout(1000)
  const after = await snapshot(page)
  ok(isReset(after), 'no backups: Confirm workspace reset resets the workspace as before')
  ok(after['unrelated-app-key'] === 'KEEPME', 'no backups: unrelated storage entry untouched')
  ok(errors.length === 0, 'S1 no page errors')
  await context.close()
}

// --- S2: Keep Recovery Backups & Reset (multiple backups) ---
{
  const { context, page, errors } = await seededPage({ ...BACKUPS2 })
  await openResetDialog(page)
  const texts = await page.locator('.reset-confirm-dialog button').allInnerTexts()
  const body = await page.locator('.reset-confirm-dialog').innerText()
  ok(body.includes('2 unreadable copies') && body.includes('permanently remove data that could otherwise be recovered'), 'prompt explains count and permanent-loss risk of deleting recovery copies')
  ok(texts.includes('Keep Recovery Backups & Reset') && texts.includes('Delete Recovery Backups & Reset') && texts.includes('Keep my data'), 'explicit Keep / Delete / Cancel actions offered')
  ok(!texts.includes('Confirm workspace reset'), 'general confirmation alone is not offered as consent when backups exist')
  await page.locator('.reset-confirm-dialog button:has-text("Keep Recovery Backups & Reset")').click()
  await page.waitForTimeout(1000)
  const after = await snapshot(page)
  ok(isReset(after), 'Keep: normal Reset All completes')
  ok(after[BASE] === 'RAW-BACKUP-1' && after[`${BASE}-1730000000000`] === 'RAW-BACKUP-2', 'Keep: every recovery backup preserved with original key and value')
  ok(after[`${BASE}X`] === 'NOT-A-BACKUP-BY-RULE' && after['unrelated-app-key'] === 'KEEPME', 'Keep: near-miss and unrelated keys untouched')
  ok(errors.length === 0, 'S2 no page errors')
  await context.close()
}

// --- S3: Delete Recovery Backups & Reset (only identified backups go) ---
{
  const { context, page, errors } = await seededPage({ ...BACKUPS2 })
  await openResetDialog(page)
  await page.locator('.reset-confirm-dialog button:has-text("Delete Recovery Backups & Reset")').click()
  await page.waitForTimeout(1000)
  const after = await snapshot(page)
  ok(isReset(after), 'Delete: normal Reset All completes after backup deletion')
  ok(!(BASE in after) && !(`${BASE}-1730000000000` in after), 'Delete: both identified unreadable recovery backups removed')
  ok(after[`${BASE}X`] === 'NOT-A-BACKUP-BY-RULE' && after['unrelated-app-key'] === 'KEEPME', 'Delete: near-miss key (..-unreadableX, not generated by the backup rule) and unrelated key preserved')
  ok(errors.length === 0, 'S3 no page errors')
  await context.close()
}

// --- S4: Cancel (Keep my data) leaves everything untouched ---
{
  const { context, page, errors } = await seededPage({ ...BACKUPS2 })
  const before = await snapshot(page)
  await openResetDialog(page)
  await page.locator('.reset-confirm-dialog button:has-text("Keep my data")').click()
  await page.waitForTimeout(600)
  const after = await snapshot(page)
  ok(JSON.stringify(after) === JSON.stringify(before), 'Cancel: storage byte-identical (no reset, no backup deletion)')
  ok(errors.length === 0, 'S4 no page errors')
  await context.close()
}

// --- S5: Escape dismissal behaves as Cancel (single backup wording) ---
{
  const { context, page, errors } = await seededPage({ [BASE]: 'ONLY-BACKUP' })
  const before = await snapshot(page)
  await openResetDialog(page)
  const body = await page.locator('.reset-confirm-dialog').innerText()
  ok(body.includes('1 unreadable copy'), 'single backup described in singular')
  await page.keyboard.press('Escape'); await page.waitForTimeout(600)
  const after = await snapshot(page)
  ok(JSON.stringify(after) === JSON.stringify(before), 'Escape: dismissed dialog resets nothing and deletes nothing')
  ok(errors.length === 0, 'S5 no page errors')
  await context.close()
}

// --- S6: backdrop dismissal never triggers deletion or reset ---
{
  const { context, page, errors } = await seededPage({ ...BACKUPS2 })
  const before = await snapshot(page)
  await openResetDialog(page)
  await page.mouse.click(6, 6); await page.waitForTimeout(600)
  const afterClick = await snapshot(page)
  ok(JSON.stringify(afterClick) === JSON.stringify(before), 'backdrop click: no reset and no backup deletion')
  // Close however the dialog allows (still open under AlertDialog semantics, or closed as Cancel)
  const cancel = page.locator('.reset-confirm-dialog button:has-text("Keep my data")')
  if (await cancel.count()) await cancel.click().catch(() => {})
  await page.waitForTimeout(400)
  const after = await snapshot(page)
  ok(JSON.stringify(after) === JSON.stringify(before), 'backdrop path ends as Cancel: storage still unchanged')
  ok(errors.length === 0, 'S6 no page errors')
  await context.close()
}

// --- S7: precise identification — only genuinely generated keys count ---
{
  const INVALID = {
    [`${BASE}-old`]: 'V-old',
    [`${BASE}-not-a-timestamp`]: 'V-notts',
    [`${BASE}-`]: 'V-empty-suffix',
    [`${BASE}-123-456`]: 'V-extra-segment',
    [`${BASE}-12a3`]: 'V-alphanumeric',
    [`${BASE}X`]: 'V-nosep',
    [`${BASE}-unreadable`]: 'V-double-word',
    'zero-job-ready-react-v1-backup': 'V-other-prefix',
  }
  const { context, page, errors } = await seededPage({ [BASE]: 'RAW-BASE', [`${BASE}-1730000000000`]: 'RAW-TS', ...INVALID, 'unrelated-app-key': 'KEEPME' })
  await openResetDialog(page)
  const body = await page.locator('.reset-confirm-dialog').innerText()
  ok(body.includes('2 unreadable copies'), 'identification: exactly the 2 genuinely generated backups (base + numeric timestamp) are counted among 8 near-matches')
  ok(!body.includes('9 unreadable') && !body.includes('10 unreadable'), 'identification: arbitrary/empty/extra-segment suffixes are not counted')
  await page.locator('.reset-confirm-dialog button:has-text("Delete Recovery Backups & Reset")').click()
  await page.waitForTimeout(1000)
  const after = await snapshot(page)
  ok(isReset(after), 'identification: Delete path still completes the normal reset')
  ok(!(BASE in after) && !(`${BASE}-1730000000000` in after), 'identification: only the two valid backups were deleted')
  ok(Object.entries(INVALID).every(([k, v]) => after[k] === v) && after['unrelated-app-key'] === 'KEEPME', 'identification: every near-match and unrelated key remains with its original value')
  ok(errors.length === 0, 'S7 no page errors')
  await context.close()
}

// --- S8: near-matches only -> no retention prompt at all ---
{
  const INVALIDONLY = { [`${BASE}-old`]: 'V-old', [`${BASE}-not-a-timestamp`]: 'V-notts', [`${BASE}-`]: 'V-empty', [`${BASE}X`]: 'V-x' }
  const { context, page, errors } = await seededPage({ ...INVALIDONLY })
  await openResetDialog(page)
  const texts = await page.locator('.reset-confirm-dialog button').allInnerTexts()
  const body = await page.locator('.reset-confirm-dialog').innerText()
  ok(texts.join('|') === 'Keep my data|Confirm workspace reset' && !body.includes('Recovery backups'), 'invalid near-matches alone never trigger the retention prompt')
  await page.locator('.reset-confirm-dialog button:has-text("Confirm workspace reset")').click()
  await page.waitForTimeout(1000)
  const after = await snapshot(page)
  ok(isReset(after) && Object.entries(INVALIDONLY).every(([k, v]) => after[k] === v), 'invalid-only: reset proceeds normally and near-match keys are untouched')
  ok(errors.length === 0, 'S8 no page errors')
  await context.close()
}

await browser.close()
console.log(`F13 PASS ${passed} checks`)
