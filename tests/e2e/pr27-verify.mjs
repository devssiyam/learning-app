import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

// PR #27 verification: exact onboarding sequence
// GET STARTED → SIGN IN/SIGN UP → PROFILE & STUDY SETUP (Name + Image + Study Days
// together, DONE) → READY → ENTER LEARNX → MAIN, plus Syllabus/Plan surface
// refinements and responsive/theme screenshots (screenshots/pr27/).
// CHROMIUM_PATH=/path/to/chromium APP_URL=http://localhost:5173 node tests/e2e/pr27-verify.mjs
const BASE = process.env.APP_URL || 'http://localhost:4173'
const SHOTS = process.env.SHOTS_DIR || 'screenshots/pr27'
fs.mkdirSync(SHOTS, { recursive: true })
const curriculum = JSON.parse(fs.readFileSync('src/content/curriculum.json', 'utf8'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0, failures = 0
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}
const PNG_1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64')

async function newPage(width = 390, height = 844, theme = 'dark') {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(10000)
  p.on('pageerror', e => { failures++; console.log('  PAGEERROR', e.message) })
  p.on('console', m => { if (m.type() === 'error') { failures++; console.log('  CONSOLE-ERROR', m.text()) } })
  await p.goto(BASE)
  await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme)
  return p
}
const shot = async (p, n) => { await p.waitForTimeout(420); await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 82 }); console.log('  shot', n) }
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || 'null'))
const noHScroll = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
async function reachSetup(p, mode = 'signup') {
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  if (mode === 'signin') await p.getByRole('button', { name: 'Sign In' }).click()
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
}

// ---------- 1. Welcome / Get Started ----------
console.log('== welcome ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  const w = await p.evaluate(() => ({
    brand: document.querySelector('.first-launch-brand b')?.textContent,
    tagline: document.querySelector('.launch-tagline')?.textContent?.trim(),
    getStarted: [...document.querySelectorAll('.welcome-get-started')].map(b => b.textContent.trim()),
    primaryButtons: document.querySelectorAll('.welcome-actions .welcome-get-started').length,
    loginLink: document.querySelector('.welcome-login-link')?.textContent.trim(),
    headingVisible: Boolean(document.querySelector('.launch-tagline')),
  }))
  ok(w.brand === 'LearnX', 'LearnX brand presented', w.brand)
  ok(w.tagline === 'Learn software engineering from zero. Become job-ready.', 'approved tagline as headline', w.tagline)
  ok(w.getStarted.length === 1 && w.getStarted[0].startsWith('Get Started'), 'exactly one primary Get Started action', JSON.stringify(w.getStarted))
  ok(w.loginLink && w.loginLink.includes('Log in'), 'subtle Log in link for returning users', w.loginLink)
  ok(await noHScroll(p), 'welcome no h-scroll at 390')
  await shot(p, 'welcome-dark-390')
  await p.close()
}

// ---------- 2. Authentication selection, validation, honest providers ----------
console.log('== authentication ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  const seg = await p.evaluate(() => ({
    signup: document.querySelector('.auth-mode button:first-child')?.className,
    signin: document.querySelector('.auth-mode button:last-child')?.className,
    h1: document.querySelector('.launch-auth h1')?.textContent,
    submit: document.querySelector('.auth-submit-button')?.textContent.trim(),
  }))
  ok(seg.signup.includes('selected') && !seg.signin.includes('selected'), 'Sign Up selected by default', JSON.stringify(seg))
  ok(seg.h1 === 'Create account' && seg.submit === 'Create account', 'sign-up form shown', JSON.stringify(seg))
  await p.getByRole('button', { name: 'Sign In' }).click()
  await p.waitForTimeout(250)
  const inMode = await p.evaluate(() => ({
    h1: document.querySelector('.launch-auth h1')?.textContent,
    submit: document.querySelector('.auth-submit-button')?.textContent.trim(),
    signinSelected: document.querySelector('.auth-mode button:last-child')?.className.includes('selected'),
  }))
  ok(inMode.h1 === 'Welcome back' && inMode.submit === 'Log in' && inMode.signinSelected, 'Sign In switches to log-in form', JSON.stringify(inMode))
  await shot(p, 'auth-signin-dark-390')
  // validation feedback preserved
  await p.fill('#authEmail', 'not-an-email')
  await p.fill('#authPassword', '')
  await p.locator('.auth-submit-button').click()
  await p.waitForTimeout(250)
  ok(await p.locator('.field-error').count() >= 1, 'invalid auth shows field errors')
  ok(await p.locator('.launch-setup').count() === 0, 'invalid auth does not advance')
  // Google provider: button present, honestly reports not configured (no fabricated success)
  await p.locator('.provider-icon[aria-label="Continue with Google"]').click()
  await p.waitForTimeout(400)
  const toastText = await p.evaluate(() => document.body.innerText)
  ok(/not configured/i.test(toastText), 'Google reports its real configuration status')
  ok(await p.locator('.launch-setup').count() === 0, 'provider click never fabricates a signed-in state')
  await p.close()
}

// ---------- 3. Combined Profile & Study Setup ----------
console.log('== profile & study setup (combined screen) ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await reachSetup(p)
  const s = await p.evaluate(() => {
    const days = [...document.querySelectorAll('.onboard-days button')].map(b => b.textContent.trim())
    const rect = sel => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) } }
    return {
      heading: document.querySelector('.launch-setup h1')?.textContent,
      nameVisible: Boolean(document.querySelector('#onboardName')),
      photoVisible: Boolean(document.querySelector('#onboardPhoto')),
      days,
      nameBox: rect('#onboardName'),
      avatarBox: rect('.onboarding-avatar'),
      doneText: document.querySelector('.setup-done')?.textContent.trim(),
      sameScreen: Boolean(document.querySelector('.launch-setup #onboardName') && document.querySelector('.launch-setup #onboardPhoto') && document.querySelector('.launch-setup .onboard-days')),
    }
  })
  ok(s.heading === 'Profile & Study Setup', 'setup heading', s.heading)
  ok(s.sameScreen, 'Name + Profile Image + Study Days on ONE screen')
  ok(JSON.stringify(s.days) === JSON.stringify(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']), 'all seven study days in order', JSON.stringify(s.days))
  ok(s.doneText === 'Done', 'primary setup action is Done (not Enter LearnX)', s.doneText)
  // photo intake validation (existing mechanism): wrong type is rejected with guidance
  await p.locator('#onboardPhoto').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
  await p.waitForTimeout(400)
  const typeErr = await p.evaluate(() => document.querySelector('.profile-photo-block .field-error')?.textContent || '')
  ok(/PNG, JPEG or WebP/.test(typeErr), 'unsupported image type rejected with guidance', typeErr)
  // Preview/remove/persist: seed the draft exactly as a successful intake would
  // (the Lambda Chromium used here cannot decode raster images via
  // createImageBitmap, so file-decode success is covered by the unchanged
  // PR26 photo pipeline; an SVG data URL renders without a raster codec).
  const svgPhoto = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#1B6044"/></svg>')
  await p.evaluate((photo) => {
    const key = 'zero-job-ready-onboarding-draft-v1'
    const d = JSON.parse(localStorage.getItem(key) || '{}')
    d.photo = photo
    localStorage.setItem(key, JSON.stringify(d))
  }, svgPhoto)
  await p.reload()
  await p.waitForSelector('.launch-setup')
  await p.waitForSelector('.onboarding-avatar img')
  ok(true, 'profile image preview appears from the draft')
  await p.locator('.photo-remove').click()
  await p.waitForSelector('.onboarding-avatar:not(:has(img))')
  ok(true, 'profile image can be removed')
  await p.evaluate((photo) => {
    const key = 'zero-job-ready-onboarding-draft-v1'
    const d = JSON.parse(localStorage.getItem(key) || '{}')
    d.photo = photo
    localStorage.setItem(key, JSON.stringify(d))
  }, svgPhoto)
  await p.reload()
  await p.waitForSelector('.launch-setup')
  await p.waitForSelector('.onboarding-avatar img')
  // name + days editing
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.getByRole('button', { name: 'Wed', exact: true }).click()
  await p.getByRole('button', { name: 'Wed', exact: true }).click()
  // DONE validation: empty name blocks
  await p.fill('#onboardName', '')
  await p.locator('.setup-done').click()
  await p.waitForTimeout(250)
  ok(await p.locator('.launch-setup').count() === 1 && await p.locator('.launch-ready').count() === 0, 'Done with empty name stays on setup')
  await p.fill('#onboardName', 'Ada Lovelace')
  await shot(p, 'setup-dark-390')
  // back to auth and forward again: values preserved
  await p.locator('.launch-setup .launch-back').click()
  await p.waitForSelector('.launch-auth')
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  ok((await p.inputValue('#onboardName')) === 'Ada Lovelace', 'name preserved across back/forward')
  ok(await p.locator('.onboarding-avatar img').count() === 1, 'photo preserved across back/forward')

  // ---------- 4. DONE failure path: stay, preserve, retry ----------
  console.log('== done failure + retry ==')
  await p.evaluate(() => {
    window.__origSetItem = localStorage.setItem.bind(localStorage)
    localStorage.setItem = (k, v) => { if (k === 'zero-job-ready-react-v1') throw new Error('quota'); return window.__origSetItem(k, v) }
  })
  await p.locator('.setup-done').click()
  await p.waitForTimeout(350)
  ok(await p.locator('.launch-setup').count() === 1, 'failed save stays on Profile & Study Setup')
  ok(await p.locator('[role="alert"]', { hasText: "Couldn't save" }).count() >= 1, 'failed save shows a meaningful error')
  ok((await p.inputValue('#onboardName')) === 'Ada Lovelace', 'failed save preserves entered values')
  await p.evaluate(() => { localStorage.setItem = window.__origSetItem })
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  ok(true, 'retry after failure succeeds and advances to Ready')

  // ---------- 5. Ready is separate; Enter LearnX explicit ----------
  console.log('== ready → enter learnx ==')
  ok(await p.locator('.home-screen').count() === 0, 'app does not open automatically after Done')
  const st = await state(p)
  ok(st?.onboardingComplete === true, 'setup marked complete only after successful save')
  ok(st?.profile?.name === 'Ada Lovelace', 'name persisted', st?.profile?.name)
  ok(JSON.stringify(st?.profile?.availableDays) === JSON.stringify([1, 2, 3, 4, 5]), 'study days persisted', JSON.stringify(st?.profile?.availableDays))
  ok(st?.profile?.photo?.startsWith('data:image/'), 'profile image persisted')
  const draftGone = await p.evaluate(() => localStorage.getItem('zero-job-ready-onboarding-draft-v1'))
  ok(draftGone === null, 'onboarding draft cleared after save', String(draftGone))
  await shot(p, 'ready-dark-390')
  await p.locator('.enter-learnx').click()
  await p.waitForSelector('.home-screen')
  ok(true, 'Enter LearnX opens the main application')
  await shot(p, 'home-dark-390')
  // returning user: reload goes straight to app, no repeated onboarding
  await p.reload()
  await p.waitForSelector('.home-screen')
  ok(await p.locator('.launch-welcome').count() === 0, 'returning user is not forced through onboarding again')
  await p.close()
}

// ---------- 6. Syllabus surfaces + exact BUILD content ----------
console.log('== syllabus ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await reachSetup(p)
  await p.fill('#onboardName', 'Ada')
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  await p.locator('.enter-learnx').click()
  await p.waitForSelector('.home-screen')
  await p.locator('.mobile-nav button').nth(2).click()
  await p.waitForTimeout(700)
  await p.locator('.phase-trigger').first().click()
  await p.waitForTimeout(700)
  const sy = await p.evaluate(() => {
    const card = document.querySelector('.module-card')
    const build = document.querySelector('.module-build')
    const cs = build ? getComputedStyle(build) : null
    const cardCs = card ? getComputedStyle(card) : null
    const row = document.querySelector('.topic-open')
    return {
      moduleBg: cardCs?.backgroundColor, moduleBorder: cardCs?.borderTopWidth,
      buildBg: cs?.backgroundColor, buildBorder: cs?.borderTopWidth, buildBorderStyle: cs?.borderTopStyle,
      buildText: build?.textContent.replace(/\s+/g, ' ').trim(),
      buildLabel: build?.querySelector('b')?.textContent,
      buildHasIcon: Boolean(build?.querySelector('svg')),
      rowText: row?.textContent.replace(/\s+/g, ' ').trim(),
      phaseCardBg: getComputedStyle(document.querySelector('.phase-accordion-item')).backgroundColor,
    }
  })
  ok(sy.moduleBg === 'rgba(0, 0, 0, 0)', 'no nested Module Card background (content sits on the Phase surface)', JSON.stringify({ bg: sy.moduleBg }))
  ok(sy.buildBg === 'rgba(0, 0, 0, 0)' && sy.buildBorder === '0px' && sy.buildBorderStyle === 'none', 'BUILD has no container surface', JSON.stringify({ bg: sy.buildBg, b: sy.buildBorder }))
  ok(sy.buildHasIcon, 'BUILD keeps its original icon')
  ok(sy.buildLabel === 'Build', 'BUILD label unchanged (rendered uppercase by CSS)', sy.buildLabel)
  const expectedBuild = curriculum[0].modules[0].build
  ok(sy.buildText === `Build${expectedBuild}` || sy.buildText === `BUILD${expectedBuild}`, 'BUILD instruction is the exact original text (label is a block element, so DOM text concatenates without a space)', sy.buildText)
  ok(sy.rowText.includes('1.1.1') && sy.rowText.includes('Internet Fundamentals'), 'topic row shows code + title inline', sy.rowText)
  await shot(p, 'syllabus-expanded-dark-390')
  await p.close()
}

// ---------- 7. Plan subtopics on parent surface ----------
console.log('== plan ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await reachSetup(p, 'signin')
  await p.fill('#onboardName', 'Ada')
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  await p.locator('.enter-learnx').click()
  await p.waitForSelector('.home-screen')
  await p.locator('.mobile-nav button').nth(1).click()
  await p.waitForTimeout(800)
  await p.locator('.plan-subtopics summary').first().click()
  await p.waitForTimeout(450)
  const pl = await p.evaluate(() => {
    const list = document.querySelector('.plan-subtopic-list')
    const cs = list ? getComputedStyle(list) : null
    const parent = document.querySelector('.plan-session')
    return {
      listBg: cs?.backgroundColor, listBorder: cs?.borderTopWidth,
      parentBg: parent ? getComputedStyle(parent).backgroundColor : null,
      subCount: document.querySelectorAll('.plan-subtopic-list label').length,
      summaryText: document.querySelector('.plan-subtopics summary')?.textContent.replace(/\s+/g, ' ').trim(),
      daySelected: document.querySelectorAll('.week-switcher button, .day-strip button, [class*=day][aria-pressed="true"], [class*=day].today, [class*=day].selected').length,
    }
  })
  ok(pl.listBg === 'rgba(0, 0, 0, 0)' && pl.listBorder === '0px', 'no nested Subtopics background card', JSON.stringify({ bg: pl.listBg, b: pl.listBorder }))
  ok(pl.subCount >= 2, 'subtopic rows preserved with checkboxes', String(pl.subCount))
  ok(/SUBTOPICS/.test(pl.summaryText) && /complete/.test(pl.summaryText), 'subtopics heading + completed count preserved', pl.summaryText)
  // subtopic checkbox still completes + persists
  const before = (await state(p))?.subs?.['1.1.1']?.filter(Boolean).length || 0
  await p.locator('.plan-subtopic-list label').first().click()
  await p.waitForTimeout(400)
  const after = (await state(p))?.subs?.['1.1.1']?.filter(Boolean).length || 0
  ok(after === before + 1, 'subtopic checkbox completion persists', `${before}→${after}`)
  await shot(p, 'plan-subtopics-dark-390')
  await p.close()
}

// ---------- 8. Responsive widths + light theme (key onboarding screens) ----------
console.log('== responsive / themes ==')
for (const width of [360, 390, 768, 1280]) {
  const p = await newPage(width, width < 500 ? 780 : 900, 'dark')
  await p.waitForSelector('.launch-welcome')
  ok(await noHScroll(p), `welcome no h-scroll at ${width} dark`)
  await shot(p, `welcome-dark-${width}`)
  await reachSetup(p)
  ok(await noHScroll(p), `setup no h-scroll at ${width} dark`)
  await p.fill('#onboardName', 'Ada')
  await shot(p, `setup-dark-${width}`)
  await p.close()
}
for (const [name, width] of [['light-390', 390], ['light-1280', 1280]]) {
  // Seed a persisted light-theme, not-yet-onboarded state so the whole journey
  // (including Ready, after the app state is rebuilt on save) renders in light.
  const p = await browser.newPage({ viewport: { width, height: width < 500 ? 780 : 900 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(10000)
  p.on('pageerror', e => { failures++; console.log('  PAGEERROR', e.message) })
  await p.addInitScript(() => localStorage.setItem('zero-job-ready-react-v1', JSON.stringify({ theme: 'light', onboardingComplete: false })))
  await p.goto(BASE)
  await p.waitForSelector('.launch-welcome')
  await shot(p, `welcome-${name}`)
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  await shot(p, `auth-${name}`)
  await p.fill('#authEmail', 'ada@example.com'); await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  await shot(p, `setup-${name}`)
  await p.fill('#onboardName', 'Ada')
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  await shot(p, `ready-${name}`)
  await p.close()
}

await browser.close()
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
