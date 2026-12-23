import { chromium } from 'playwright'

// First-launch screen transitions + navigation guards (PR: UI polish).
// Verifies: direction-aware container animation, reduced-motion opt-out,
// duplicate-navigation lock, and form/draft value preservation across back nav.
const APP_URL = process.env.APP_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0
let failures = 0
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}
async function newPage({ reducedMotion = 'no-preference' } = {}) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => { failures++; console.log('  PAGEERROR', e.message) })
  await p.goto(APP_URL)
  await p.waitForSelector('.launch-welcome')
  return p
}
const anim = p => p.evaluate(() => {
  const m = document.querySelector('.first-launch-screen main')
  return { cls: m.className, name: getComputedStyle(m).animationName }
})
const stepText = p => p.evaluate(() => document.querySelector('.step-indicator')?.textContent || '')

console.log('== forward/back transitions (motion enabled) ==')
{
  const p = await newPage()
  let a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd') && a.name === 'launch-screen-in', 'welcome mounts with forward transition', JSON.stringify(a))
  await p.locator('.welcome-signup').click()
  await p.waitForSelector('.launch-auth')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd') && a.name === 'launch-screen-in', 'welcome → sign up plays forward', JSON.stringify(a))
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd'), 'auth → onboarding plays forward', JSON.stringify(a))
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd'), 'profile → schedule plays forward', JSON.stringify(a))
  await p.locator('.onboarding-back').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-back'), 'schedule → profile back plays in reverse', JSON.stringify(a))
  ok((await p.evaluate(() => document.querySelector('#onboardName')?.value)) === 'Ada Lovelace', 'draft name preserved through back navigation')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.launch-complete')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd'), 'schedule → complete plays forward', JSON.stringify(a))
  // back out of auth: values preserved
  await p.evaluate(() => localStorage.removeItem('zero-job-ready-onboarding-draft-v1'))
  await p.reload()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-signup').click()
  await p.waitForSelector('.launch-auth')
  await p.fill('#authEmail', 'keep-me@example.com')
  await p.locator('.launch-back').click()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-login').click()
  await p.waitForSelector('.launch-auth')
  ok((await p.inputValue('#authEmail')) === 'keep-me@example.com', 'email preserved across back navigation')
  ok((await p.inputValue('#authPassword')) === '', 'password never retained across navigation')
  await p.close()
}

console.log('== duplicate navigation lock ==')
{
  const p = await newPage()
  await p.locator('.welcome-signup').click()
  await p.waitForSelector('.launch-auth')
  await p.fill('#authEmail', 'a@b.co')
  await p.fill('#authPassword', 'secret1')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  await p.fill('#onboardName', 'Ada')
  // two synchronous clicks in one task: the lock must admit exactly one advance
  await p.evaluate(() => { const b = document.querySelector('.onboarding-next'); b.click(); b.click() })
  await p.waitForTimeout(120)
  ok((await stepText(p)).includes('STEP 2 OF 2'), 'double click advances exactly one step', await stepText(p))
  ok(await p.locator('.launch-complete').count() === 0, 'double click does not skip to completion')
  // same for step 2 → complete
  await p.evaluate(() => { const b = document.querySelector('.onboarding-next'); b.click(); b.click() })
  await p.waitForSelector('.launch-complete')
  ok(await p.locator('.launch-complete').count() === 1, 'step-2 double click lands on completion once')
  await p.close()
}

console.log('== reduced motion ==')
{
  const p = await newPage({ reducedMotion: 'reduce' })
  let a = await anim(p)
  ok(a.name === 'none', 'no screen animation under prefers-reduced-motion', JSON.stringify(a))
  await p.locator('.welcome-signup').click()
  await p.waitForSelector('.launch-auth')
  a = await anim(p)
  ok(a.name === 'none', 'navigation still works with motion disabled', JSON.stringify(a))
  await p.close()
}

await browser.close()
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
