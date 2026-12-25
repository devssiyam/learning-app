import { chromium } from 'playwright'

// First-launch screen transitions + navigation guards (PR27 flow):
// WELCOME → AUTH → PROFILE & STUDY SETUP → READY.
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

console.log('== forward/back transitions (motion enabled) ==')
{
  const p = await newPage()
  let a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd') && a.name === 'launch-screen-in', 'welcome mounts with forward transition', JSON.stringify(a))
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd') && a.name === 'launch-screen-in', 'welcome → auth plays forward', JSON.stringify(a))
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd'), 'auth → setup plays forward', JSON.stringify(a))
  await p.fill('#onboardName', 'Ada Lovelace')
  // back out of setup: plays in reverse, draft values preserved
  await p.locator('.launch-setup .launch-back').click()
  await p.waitForSelector('.launch-auth')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-back'), 'setup → auth back plays in reverse', JSON.stringify(a))
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  ok((await p.evaluate(() => document.querySelector('#onboardName')?.value)) === 'Ada Lovelace', 'draft name preserved through back navigation')
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  a = await anim(p)
  ok(a.cls.includes('launch-anim-fwd'), 'setup → ready plays forward', JSON.stringify(a))
  ok(await p.locator('.home-screen').count() === 0, 'ready does not auto-enter the application')
  // back out of auth: values preserved (fresh browser: clear both the draft and
  // the persisted app state — reaching Ready has already completed setup)
  await p.evaluate(() => { localStorage.removeItem('zero-job-ready-onboarding-draft-v1'); localStorage.removeItem('zero-job-ready-react-v1') })
  await p.reload()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  await p.fill('#authEmail', 'keep-me@example.com')
  await p.locator('.launch-back').click()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-login-link').click()
  await p.waitForSelector('.launch-auth')
  ok((await p.inputValue('#authEmail')) === 'keep-me@example.com', 'email preserved across back navigation')
  ok((await p.inputValue('#authPassword')) === '', 'password never retained across navigation')
  await p.close()
}

console.log('== duplicate navigation lock ==')
{
  const p = await newPage()
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  await p.fill('#authEmail', 'a@b.co')
  await p.fill('#authPassword', 'secret1')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  await p.fill('#onboardName', 'Ada')
  // two synchronous clicks in one task: DONE must persist once and land on Ready once
  await p.evaluate(() => { const b = document.querySelector('.setup-done'); b.click(); b.click() })
  await p.waitForSelector('.launch-ready')
  await p.waitForTimeout(200)
  ok(await p.locator('.launch-ready').count() === 1, 'double DONE click lands on Ready exactly once')
  ok(await p.locator('.home-screen').count() === 0, 'double DONE click never enters the application')
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || 'null'))
  ok(saved?.onboardingComplete === true && saved?.profile?.name === 'Ada', 'double DONE click persists the setup once', JSON.stringify(saved?.profile?.name))
  await p.close()
}

console.log('== reduced motion ==')
{
  const p = await newPage({ reducedMotion: 'reduce' })
  let a = await anim(p)
  ok(a.name === 'none', 'no screen animation under prefers-reduced-motion', JSON.stringify(a))
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  a = await anim(p)
  ok(a.name === 'none', 'navigation still works with motion disabled', JSON.stringify(a))
  await p.close()
}

await browser.close()
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
