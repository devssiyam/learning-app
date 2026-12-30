// F14-B regression suite: accessible name of the Duration slider.
//
// Original finding: the session dialog's duration range input (the app's
// only slider) had no meaningful accessible name. Its visible
// <label>Duration {n} min</label> is a sibling of the <input>, with no
// htmlFor/id association and no aria-labelledby — the accessibility tree
// exposed `- slider: "45"` (value only, empty name), so screen-reader and
// role-based queries could not identify what the slider controls.
//
// Fix: the stable visible word "Duration" carries id="task-duration-label"
// and the input references it via aria-labelledby. Plain label association
// was deliberately not used: the label text includes the live "{minutes}
// min" hint, which would make the accessible name value-dependent
// ("Duration 45 min" -> "Duration 60 min" while having nothing to do with
// the slider's purpose). Value, min/max/step, keyboard/pointer behavior,
// and appearance are unchanged (UI-12's slider behavior is covered by
// ui10-ui12-ui21-verify.mjs).
//
// Checks use browser-level role+name queries (getByRole / ariaSnapshot),
// not attribute presence.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dhaka' })
const page = await context.newPage()
page.setDefaultTimeout(30000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

await page.goto(URL_)
await page.waitForSelector('.launch-welcome, .home-screen')
await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
  onboardingComplete: true, theme: 'dark',
  profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: '2026-12-01' },
  topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions: [], notes: [], resources: [],
}])
await page.reload(); await page.waitForSelector('.home-screen')
await page.goto(URL_ + '#/plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(400)
await page.locator('.plan-empty button:has-text("Add session")').first().click()
await page.waitForSelector('.session-dialog input[type="range"]'); await page.waitForTimeout(400)

const slider = page.getByRole('slider')
ok(await slider.count() === 1, 'exactly one control exposes the slider role in the session dialog')
const named = page.getByRole('slider', { name: 'Duration' })
ok(await named.count() === 1, 'slider is uniquely locatable by role + accessible name "Duration"')
ok((await page.locator('.session-dialog').ariaSnapshot()).includes('slider "Duration"'), 'accessibility tree exposes slider with name "Duration" (not value-only)')
{
  const ref = await page.evaluate(() => {
    const el = document.querySelector('.session-dialog input[type="range"]')
    const target = document.getElementById(el?.getAttribute('aria-labelledby') || '')
    return { labelledbyText: target?.textContent.trim(), min: el?.getAttribute('min'), max: el?.getAttribute('max'), step: el?.getAttribute('step') }
  })
  ok(ref.labelledbyText === 'Duration', 'aria-labelledby resolves to the visible "Duration" label text')
  ok(ref.min === '15' && ref.max === '240' && ref.step === '15', 'min/max/step unchanged (15/240/15)')
}

// Keyboard interaction preserved + name stable across value changes.
const valueNow = () => page.locator('.session-dialog input[type="range"]').evaluate((el) => el.value)
const hintNow = () => page.locator('.session-dialog .minutes-hint').evaluate((el) => el.textContent.trim())
await named.click()
const v0 = await valueNow()
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250)
ok(await valueNow() !== v0 && (await hintNow()).endsWith('min'), `ArrowRight changes the value and the hint follows (${v0} -> ${await valueNow()}, "${await hintNow()}")`)
ok(await page.getByRole('slider', { name: 'Duration' }).count() === 1, 'accessible name remains "Duration" after the value changed (stable, not value-derived)')
await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(250)
ok(await valueNow() === v0, 'ArrowLeft restores the original value (keyboard behavior preserved)')
ok(await page.getByRole('slider', { name: 'Duration' }).count() === 1, 'slider still uniquely named "Duration" after keyboard round-trip')

ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`)
await context.close()
await browser.close()
console.log(`F14-B PASS ${passed} checks`)
