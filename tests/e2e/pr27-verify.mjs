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

// Date-rollover guard: first-week sessions start on the next study day, so on
// weekends/holidays the selected day may legitimately have no sessions. Walk
// to the next week/day that has sessions (no-op when today already does, which
// is the case the assertions below were authored against).
async function gotoPlanDayWithSessions(p) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (await p.locator('.plan-subtopics summary').count()) return true
    await p.locator('.week-switcher button[aria-label="Next week"]').first().click().catch(() => {})
    await p.waitForTimeout(450)
    await p.locator('.day-strip button').first().click().catch(() => {})
    await p.waitForTimeout(450)
  }
  return (await p.locator('.plan-subtopics summary').count()) > 0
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

// ---------- 3. Combined Profile & Setup ----------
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
  ok(s.heading === 'Profile & Setup', 'setup heading is exactly Profile & Setup', s.heading)
  ok(s.sameScreen, 'Name + Profile Image + Study Days on ONE screen')
  ok(JSON.stringify(s.days) === JSON.stringify(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']), 'all seven study days in order', JSON.stringify(s.days))
  ok(s.doneText === 'DONE', 'primary setup action is DONE (not ENTER LEARNX)', s.doneText)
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
  ok(sy.buildBg === 'rgba(0, 0, 0, 0)' && sy.buildBorderStyle === 'dashed' && parseFloat(sy.buildBorder) > 0, 'BUILD transparent with genuine DASHED outline (PR27 round 2)', JSON.stringify({ bg: sy.buildBg, b: sy.buildBorder, style: sy.buildBorderStyle }))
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
  await gotoPlanDayWithSessions(p)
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

// ---------- 8. Round-2 refinement (Settings / Resources / Hub / Plan / Syllabus / durations) ----------
console.log('== round-2: onboarding polish ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await reachSetup(p)
  const ob = await p.evaluate(() => ({
    heading: document.querySelector('.launch-setup h1')?.textContent,
    addPhotoBtns: document.querySelectorAll('.photo-add').length,
    cameraBadges: document.querySelectorAll('.photo-camera').length,
    cameraSvg: Boolean(document.querySelector('.photo-camera svg')),
    aria: document.querySelector('#onboardPhoto')?.getAttribute('aria-label'),
    done: document.querySelector('.setup-done')?.textContent.trim(),
    loginVisible: Boolean(document.querySelector('.welcome-login-link')),
  }))
  ok(ob.heading === 'Profile & Setup', 'R2 setup title is exactly "Profile & Setup"', ob.heading)
  ok(ob.addPhotoBtns === 0 && ob.cameraBadges === 1 && ob.cameraSvg, 'R2 single camera-icon avatar control, no visible Add photo button', JSON.stringify(ob))
  ok(ob.aria === 'Upload profile photo', 'R2 accessible avatar label preserved', ob.aria)
  ok(ob.done === 'DONE', 'R2 primary action reads DONE', ob.done)
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  const readyBtns = await p.locator('.launch-ready button').allTextContents()
  ok(readyBtns.length === 1 && readyBtns[0].trim().startsWith('ENTER LEARNX'), 'R2 Ready single ENTER LEARNX action (no auto-redirect)', JSON.stringify(readyBtns))
  await p.locator('.enter-learnx').click()
  await p.waitForSelector('.app-shell')

  const navTo = async (name) => { await p.evaluate(n => { const b = [...document.querySelectorAll('.mobile-nav button,.sidebar button')].find(x => x.textContent.trim().startsWith(n)); b?.click() }, name); await p.waitForTimeout(600) }

  console.log('== round-2: settings background-first ==')
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  const set = await p.evaluate(() => {
    const cs = (el, prop) => el ? getComputedStyle(el)[prop] : null
    const grp = document.querySelector('.setting-panel[data-group="Your data and support"]')
    const learn = [...document.querySelectorAll('.setting-panel')].find(p => p.querySelector('.setting-head h2')?.textContent.trim() === 'Account')
    return {
      bodyHasDataStorage: document.body.innerText.includes('Data & Storage'),
      backupHead: grp?.querySelector('.setting-head')?.textContent.trim() || null,
      groupLabel: grp ? getComputedStyle(grp, '::before').content : null,
      learnLabel: learn ? getComputedStyle(learn, '::before').content : null,
      accountHeadBg: cs(document.querySelector('.row-group .setting-head'), 'backgroundColor'),
      signinBg: cs(document.querySelector('.settings-link-row'), 'backgroundColor'),
      iconBg: cs(document.querySelector('.row-group .setting-icon'), 'backgroundColor'),
      iconBorder: cs(document.querySelector('.row-group .setting-icon'), 'borderTopWidth'),
      appearanceIconBg: cs(document.querySelector('.appearance-panel .setting-icon'), 'backgroundColor'),
      exportText: document.querySelector('.backup-actions button')?.textContent.replace(/\s+/g, ' ').trim(),
      importText: document.querySelector('.import-button')?.textContent.replace(/\s+/g, ' ').trim(),
      sunPressed: document.querySelector('.theme-choice button[aria-label="Light theme"]')?.getAttribute('aria-pressed'),
      moonPressed: document.querySelector('.theme-choice button[aria-label="Charcoal theme"]')?.getAttribute('aria-pressed'),
    }
  })
  ok(!set.bodyHasDataStorage && set.backupHead === null, 'R2 redundant Data & Storage title row removed', JSON.stringify(set))
  ok(/Your data and support/.test(set.groupLabel || '') && !/Learning/.test(set.learnLabel || ''), 'R2 backup group heading preserved; Account panel not mislabelled Learning (Stage 3F UI-15)', JSON.stringify({ g: set.groupLabel, l: set.learnLabel }))
  ok(set.accountHeadBg === 'rgba(0, 0, 0, 0)' && set.signinBg === 'rgba(0, 0, 0, 0)', 'R2 Account + Sign-in options sit directly on the page background (no pill cards)', JSON.stringify(set))
  ok(set.iconBg === 'rgba(0, 0, 0, 0)' && set.iconBorder === '0px' && set.appearanceIconBg === 'rgba(0, 0, 0, 0)', 'R2 icon-box backgrounds removed (Account/Appearance)', JSON.stringify({ i: set.iconBg, b: set.iconBorder, a: set.appearanceIconBg }))
  ok(/Export JSON backup/.test(set.exportText || '') && /Import backup/.test(set.importText || ''), 'R2 Export/Import actions retained under the section heading', JSON.stringify(set))
  ok(set.sunPressed !== set.moonPressed, 'R2 Sun/Moon selected state remains distinguishable', JSON.stringify(set))
  await shot(p, 'r2-settings-dark-390')

  console.log('== round-2: syllabus alignment + BUILD dashed ==')
  await navTo('Syllabus')
  await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(600)
  const sy2 = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.topic-open')].slice(0, 4).map(el => {
      const c = el.querySelector('.topic-code').getBoundingClientRect()
      const b = el.querySelector('b').getBoundingClientRect()
      return { cw: Math.round(c.width), bx: Math.round(b.x) }
    })
    const build = document.querySelector('.module-build'); const bcs = build ? getComputedStyle(build) : null
    return {
      rows,
      buildStyle: bcs?.borderTopStyle, buildWidth: bcs?.borderTopWidth, buildBg: bcs?.backgroundColor,
      buildText: build?.textContent.replace(/\s+/g, ' ').trim(),
      phaseSub: document.querySelector('.phase-title small')?.textContent,
      badge: document.querySelector('.hours-badge')?.textContent.trim(),
    }
  })
  ok(sy2.rows.every(r => r.cw === 56) && new Set(sy2.rows.map(r => r.bx)).size === 1, 'R2 topic codes share one fixed column; titles start at one x', JSON.stringify(sy2.rows))
  ok(sy2.buildStyle === 'dashed' && parseFloat(sy2.buildWidth) > 0 && sy2.buildBg === 'rgba(0, 0, 0, 0)', 'R2 BUILD transparent with dashed outline', JSON.stringify(sy2))
  ok(sy2.buildText === `Build${curriculum[0].modules[0].build}`, 'R2 BUILD instruction verbatim (no added text)', sy2.buildText)
  ok(sy2.phaseSub.includes('84h') && !sy2.phaseSub.includes('hours') && sy2.badge === '15h', 'R2 syllabus durations use compact h format', JSON.stringify(sy2))
  await shot(p, 'r2-syllabus-dark-390')

  console.log('== round-2: topic hub overview ==')
  await p.locator('.topic-open').first().click()
  await p.waitForSelector('.topic-hub')
  const hub = await p.evaluate(() => {
    const row = document.querySelector('.hub-subtopic')
    const box = document.querySelector('.hub-check-box')
    const br = box?.getBoundingClientRect(); const bs = box ? getComputedStyle(box) : null
    const chev = document.querySelector('.hub-row-chevron'); const qr = chev?.getBoundingClientRect(); const rr = row?.getBoundingClientRect()
    return {
      pills: document.querySelectorAll('.hub-review').length,
      chevrons: document.querySelectorAll('.hub-row-chevron').length,
      chevGap: qr && rr ? Math.round(rr.right - qr.right) : null,
      boxW: br ? Math.round(br.width) : null, boxH: br ? Math.round(br.height) : null, boxRadius: bs?.borderTopLeftRadius,
      checkBtn: (() => { const b = document.querySelector('.hub-subtopic-check'); const r = b?.getBoundingClientRect(); return r ? [Math.round(r.width), Math.round(r.height)] : null })(),
      actions: [...document.querySelectorAll('.hub-actions button')].map(b => b.textContent.trim()),
      headerDur: document.querySelector('.hub-header p')?.textContent.replace(/\s+/g, ' ').trim(),
    }
  })
  ok(hub.pills === 0, 'R2 per-row Mark review pill removed', String(hub.pills))
  ok(hub.chevrons >= 1 && hub.chevGap !== null && hub.chevGap >= 0 && hub.chevGap <= 36, 'R2 one trailing arrow at the far right of each row', JSON.stringify(hub))
  ok(hub.boxW === hub.boxH && hub.boxW >= 22 && hub.boxW <= 26 && hub.boxRadius !== '50%', 'R2 subtopic checkbox is a rounded square (not oval)', JSON.stringify(hub))
  ok(hub.checkBtn && hub.checkBtn[0] >= 40 && hub.checkBtn[1] >= 40, 'R2 checkbox hit area ~44px', JSON.stringify(hub.checkBtn))
  ok(hub.actions[1] === 'Complete' && hub.actions[2] === 'Review' && (hub.actions[0] === 'Continue' || hub.actions[0] === 'Pause topic'), 'R2 bottom actions labeled Continue / Complete / Review', JSON.stringify(hub.actions))
  ok(/5h/.test(hub.headerDur || '') && !/hr/.test(hub.headerDur || ''), 'R2 hub duration uses compact h/m', hub.headerDur)
  // completion toggle + checked styling, then undo
  await p.locator('.hub-subtopic-check').first().click(); await p.waitForTimeout(250)
  const checked = await p.evaluate(() => { const b = document.querySelector('.hub-check-box'); const s = getComputedStyle(b); return { pressed: document.querySelector('.hub-subtopic-check')?.getAttribute('aria-pressed'), bg: s.backgroundColor } })
  ok(checked.pressed === 'true' && checked.bg === 'rgb(27, 96, 68)', 'R2 checked subtopic box is deep green', JSON.stringify(checked))
  await p.locator('.hub-subtopic-check').first().click(); await p.waitForTimeout(250)
  // Review retains its behavior (topic-level marker)
  const code0 = curriculum[0].modules[0].topics[0].code
  await p.locator('.hub-actions button').filter({ hasText: 'Review' }).click(); await p.waitForTimeout(250)
  let stR = await state(p)
  ok(stR.reviewNeeded?.[code0] === true, 'R2 Review action still sets the topic review marker', code0)
  await p.locator('.hub-actions button').filter({ hasText: 'Review' }).click(); await p.waitForTimeout(250)
  stR = await state(p)
  ok(stR.reviewNeeded?.[code0] !== true, 'R2 Review action toggles the marker off again')
  // stored per-subtopic markers still render in Syllabus (data preserved)
  await p.evaluate((code) => { const k = 'zero-job-ready-react-v1'; const s = JSON.parse(localStorage.getItem(k)); s.reviewNeeded[`${code}:subtopic:1`] = true; localStorage.setItem(k, JSON.stringify(s)) }, curriculum[0].modules[0].topics[0].id)
  await p.reload(); await p.waitForSelector('.app-shell')
  const seeded = await state(p)
  ok(seeded.reviewNeeded?.[`${curriculum[0].modules[0].topics[0].id}:subtopic:1`] === true, 'R2 stored subtopic review markers preserved in state')
  await shot(p, 'r2-hub-dark-390')

  console.log('== round-2: resources two actions + PDF URL via Add link ==')
  await p.getByRole('tab', { name: /Resources/ }).click(); await p.waitForTimeout(350)
  await p.evaluate(() => { const b = [...document.querySelectorAll('.resource-view-switch button')].find(x => x.textContent.includes('PDFs')); b?.click() })
  await p.waitForTimeout(350)
  const res = await p.evaluate(() => ({
    formText: document.querySelector('.hub-resource-form')?.textContent.replace(/\s+/g, ' ').trim(),
    addPdfBtns: [...document.querySelectorAll('.hub-resource-form button')].filter(b => /Add PDF link/.test(b.textContent)).length,
    primary: document.querySelector('.hub-resource-form .primary')?.textContent.trim(),
    picker: document.querySelector('.hub-file-picker')?.textContent.replace(/\s+/g, ' ').trim(),
  }))
  ok(res.addPdfBtns === 0 && !/Add PDF link/.test(res.formText || ''), 'R2 separate Add PDF link button removed', res.formText)
  ok(res.primary === 'Add link' && /Upload PDF/.test(res.picker || ''), 'R2 exactly two primary resource actions (Add link / Upload PDF)', JSON.stringify(res))
  await p.fill('input[placeholder="Resource title"]', 'Course syllabus')
  await p.fill('input[placeholder*="example.com/resource"]', 'https://example.com/files/syllabus.pdf')
  await p.locator('.hub-resource-form .primary').click(); await p.waitForTimeout(350)
  const afterPdf = await state(p)
  const pdfRes = (afterPdf.resources || []).find(r => r.title === 'Course syllabus')
  ok(pdfRes?.kind === 'pdf' && pdfRes?.url === 'https://example.com/files/syllabus.pdf', 'R2 direct PDF URL via Add link keeps PDF kind + url', JSON.stringify(pdfRes))
  ok(await p.locator('.hub-resource', { hasText: 'PDF link' }).count() >= 1, 'R2 PDF link resource renders (with Preview)')
  await p.fill('input[placeholder="Resource title"]', 'MDN docs')
  await p.fill('input[placeholder*="example.com/resource"]', 'https://developer.mozilla.org/')
  await p.locator('.hub-resource-form .primary').click(); await p.waitForTimeout(350)
  const afterLink = await state(p)
  ok((afterLink.resources || []).some(r => r.title === 'MDN docs' && r.kind === 'link'), 'R2 normal web URL via Add link stays a link resource')
  await p.fill('input[placeholder="Resource title"]', 'Broken')
  await p.fill('input[placeholder*="example.com/resource"]', 'notaurl')
  await p.locator('.hub-resource-form .primary').click(); await p.waitForTimeout(300)
  ok(await p.locator('.hub-error').count() >= 1, 'R2 invalid URL through Add link shows validation error')
  await shot(p, 'r2-resources-dark-390')

  console.log('== round-2: plan checkbox, durations, selected day ==')
  await p.evaluate(() => document.querySelector('.hub-back')?.click()); await p.waitForTimeout(500)
  await navTo('Plan')
  await gotoPlanDayWithSessions(p)
  const planNow = await p.evaluate(() => {
    const d = document.querySelector('.plan-done'); const r = d?.getBoundingClientRect(); const ds = d ? getComputedStyle(d) : null
    const sel = document.querySelector('.day-strip button.selected'); const ss = sel ? getComputedStyle(sel) : null
    const sb = sel?.querySelector('b'); const sbs = sb ? getComputedStyle(sb) : null
    return {
      box: r ? [Math.round(r.width), Math.round(r.height)] : null, radius: ds?.borderTopLeftRadius,
      durations: [...document.querySelectorAll('.plan-duration')].slice(0, 4).map(el => el.textContent.trim()),
      summary: document.querySelector('.plan-day-summary')?.textContent.replace(/\s+/g, ' ').trim(),
      selBg: ss?.backgroundColor, selColor: ss?.color, selBColor: sbs?.color,
    }
  })
  ok(planNow.box && planNow.box[0] >= 22 && planNow.box[0] <= 26 && planNow.box[0] === planNow.box[1], 'R2 Plan checkbox visual is 22–26px square', JSON.stringify(planNow.box))
  ok(planNow.radius === '7px', 'R2 Plan checkbox rounded-square radius', planNow.radius)
  ok(planNow.durations.length > 0 && planNow.durations.every(t => /^\d+m$|^\d+h( \d+m)?$/.test(t)), 'R2 Plan durations compact h/m (no hr/min words)', JSON.stringify(planNow.durations))
  ok(/(?:\d+h(?: \d+m)?|\d+m) planned/.test(planNow.summary || ''), 'R2 day summary uses compact h/m ("3h planned")', planNow.summary)
  ok(planNow.selBg === 'rgb(255, 255, 255)', 'R4 selected day tile background is White (Weekly selected state)', JSON.stringify(planNow))
  ok(planNow.selBColor === 'rgb(10, 18, 16)' && planNow.selColor === 'rgb(10, 18, 16)', 'R4 selected weekday + date text are Dark on the white tile', JSON.stringify(planNow))
  await p.locator('.plan-done').first().click(); await p.waitForTimeout(300)
  const doneNow = await state(p)
  ok(doneNow.sessions.some(s => s.done), 'R2 Plan checkbox completion persists to state')
  await p.locator('.plan-done').first().click(); await p.waitForTimeout(250)
  await shot(p, 'r2-plan-dark-390')
  await p.close()
}

// ---------- 9. Round-3: background-integrated surfaces, spacing, flag review, video Play ----------
console.log('== round-3 ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await reachSetup(p)
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  await p.locator('.enter-learnx').click()
  await p.waitForSelector('.app-shell')
  const navTo = async (name) => { await p.evaluate(n => { const b = [...document.querySelectorAll('.mobile-nav button,.sidebar button')].find(x => x.textContent.trim().startsWith(n)); b?.click() }, name); await p.waitForTimeout(600) }

  console.log('== round-3: plan outline-only track sections ==')
  await navTo('Plan')
  await gotoPlanDayWithSessions(p)
  const pg = await p.evaluate(() => {
    const g = document.querySelector('.plan-track-group'); const s = g ? getComputedStyle(g) : null
    const weekly = document.querySelector('.plan-view-switch'); const ws = weekly ? getComputedStyle(weekly) : null
    const activeWeekly = document.querySelector('.plan-view-switch button.active'); const as = activeWeekly ? getComputedStyle(activeWeekly) : null
    return { groupBg: s?.backgroundColor, groupBw: s?.borderTopWidth, weeklyBg: ws?.backgroundColor, weeklyActiveBg: as?.backgroundColor }
  })
  ok(pg.groupBg === 'rgba(0, 0, 0, 0)' && pg.groupBw === '1px', 'R3 Main/Side Track sections are outline-only (no filled card)', JSON.stringify(pg))
  ok(pg.weeklyBg !== pg.weeklyActiveBg, 'R3 Weekly selector outer/active surfaces preserved (untouched)', JSON.stringify(pg))

  console.log('== round-3: syllabus phase outline-only (both themes) ==')
  await navTo('Syllabus')
  for (const t of ['dark', 'light']) {
    await p.evaluate(x => document.documentElement.setAttribute('data-theme', x), t)
    await p.waitForTimeout(150)
    const ph = await p.evaluate(() => { const el = document.querySelector('.phase-accordion-item'); const s = getComputedStyle(el); return { bg: s.backgroundColor, bw: s.borderTopWidth } })
    ok(ph.bg === 'rgba(0, 0, 0, 0)' && ph.bw === '1px', `R3 syllabus Phase outline-only (${t})`, JSON.stringify(ph))
  }
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))

  console.log('== round-3: progress background-integrated ==')
  await navTo('Progress')
  const pr = await p.evaluate(() => {
    const g = (sel) => { const el = document.querySelector(sel); if (!el) return null; const s = getComputedStyle(el); return { bg: s.backgroundColor, bw: s.borderTopWidth } }
    return {
      signal: g('.progress-signal'), surface: g('.surface-card'), track: g('.track-card'), phaseList: g('.phase-progress-list'),
      signalText: document.querySelector('.progress-signal')?.textContent.replace(/\s+/g, ' ').trim(),
      forecastText: document.querySelector('.forecast-card')?.textContent.replace(/\s+/g, ' ').trim(),
      trackName: document.querySelector('.track-card b')?.textContent,
    }
  })
  for (const [k, v] of Object.entries({ signal: pr.signal, surface: pr.surface, track: pr.track, phaseList: pr.phaseList })) {
    ok(v && v.bg === 'rgba(0, 0, 0, 0)' && v.bw === '1px', `R3 progress ${k} container is outline-only`, JSON.stringify(v))
  }
  ok(/%/.test(pr.signalText || '') && /of \d+/.test(pr.signalText || ''), 'R3 progress values intact (percent + counts)', pr.signalText)
  ok(pr.forecastText && pr.forecastText.length > 0, 'R3 finish forecast content intact', pr.forecastText)
  await shot(p, 'r3-progress-dark-390')

  console.log('== round-3: settings spacing, bare theme icons, compact danger ==')
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  const st3 = await p.evaluate(() => {
    const r = sel => { const el = document.querySelector(sel); const q = el?.getBoundingClientRect(); return q ? { top: Math.round(q.top), bottom: Math.round(q.bottom) } : null }
    const acct = r('.setting-panel.row-group:not(.appearance-panel) .setting-head')
    const signin = r('.settings-link-row')
    const appear = r('.appearance-panel .setting-head')
    const btns = [...document.querySelectorAll('.theme-choice button')].map(b => { const s = getComputedStyle(b); return { label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), bg: s.backgroundColor, bw: s.borderTopWidth } })
    const dangerIcon = document.querySelector('.danger-panel .setting-icon')
    const dangerBtns = [...document.querySelectorAll('.danger-actions .danger-outline')].map(b => { const q = b.getBoundingClientRect(); const s = getComputedStyle(b); return { text: b.textContent.trim(), w: Math.round(q.width), h: Math.round(q.height), color: s.color, cls: b.className } })
    const panelW = Math.round(document.querySelector('.danger-panel')?.getBoundingClientRect().width || 0)
    return {
      gap1: acct && signin ? signin.top - acct.bottom : null,
      gap2: signin && appear ? appear.top - signin.bottom : null,
      btns, dangerIconBg: dangerIcon ? getComputedStyle(dangerIcon).backgroundColor : null, dangerBtns, panelW,
    }
  })
  ok(st3.gap1 !== null && st3.gap2 !== null && Math.abs(st3.gap2 - st3.gap1) <= 4, 'R3 Sign-in -> Appearance spacing matches Account -> Sign-in rhythm', JSON.stringify({ g1: st3.gap1, g2: st3.gap2 }))
  const unsel = st3.btns.find(b => b.pressed === 'false'); const selB = st3.btns.find(b => b.pressed === 'true')
  ok(unsel && unsel.bg === 'rgba(0, 0, 0, 0)' && unsel.bw === '0px', 'R3 unselected theme icon has no outer box', JSON.stringify(unsel))
  ok(selB && selB.bg !== 'rgba(0, 0, 0, 0)' && selB.bw === '0px', 'R3 selected theme tinted but borderless/distinguishable', JSON.stringify(selB))
  ok(st3.dangerIconBg === 'rgba(0, 0, 0, 0)', 'R3 Danger Zone icon directly on background', st3.dangerIconBg)
  const resetAll = st3.dangerBtns.find(b => /Reset All/.test(b.text)); const resetProg = st3.dangerBtns.find(b => /Reset Learning/.test(b.text))
  ok(resetAll && resetProg && resetAll.h <= 48 && resetProg.h <= 48 && resetAll.w < st3.panelW && resetProg.w < st3.panelW, 'R3 danger actions are compact (not full-width cards)', JSON.stringify(st3.dangerBtns))
  ok(resetAll && resetProg && resetAll.color !== resetProg.color, 'R3 destructive distinction kept (Reset All vs Reset Learning Progress)', JSON.stringify({ a: resetAll?.color, p: resetProg?.color }))
  await shot(p, 'r3-settings-dark-390')

  console.log('== round-3: hub review flag + arrow order, video Play-only ==')
  await navTo('Syllabus')
  await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(500)
  await p.locator('.topic-open').first().click(); await p.waitForSelector('.topic-hub')
  const tid0 = curriculum[0].modules[0].topics[0].id
  const flag0 = p.locator('.hub-review-flag').first()
  ok(await flag0.count() === 1, 'R3 review flag present on subtopic row')
  await flag0.click(); await p.waitForTimeout(250)
  let stF = await state(p)
  ok(await flag0.getAttribute('aria-pressed') === 'true' && stF.reviewNeeded?.[`${tid0}:subtopic:1`] === true, 'R3 flag marks subtopic for review (persisted)', JSON.stringify(stF.reviewNeeded?.[`${tid0}:subtopic:1`]))
  await p.reload(); await p.waitForSelector('.app-shell')
  stF = await state(p)
  ok(stF.reviewNeeded?.[`${tid0}:subtopic:1`] === true, 'R3 review marker survives reload')
  await navTo('Syllabus')
  await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(400)
  await p.locator('.topic-open').first().click(); await p.waitForSelector('.topic-hub')
  const order = await p.evaluate(() => { const row = document.querySelector('.hub-subtopic'); const f = row.querySelector('.hub-review-flag')?.getBoundingClientRect(); const a = row.querySelector('.hub-row-arrow')?.getBoundingClientRect(); const r = row.getBoundingClientRect(); return { flagRight: f ? Math.round(f.right) : null, arrowRight: a ? Math.round(a.right) : null, rowRight: Math.round(r.right) } })
  ok(order.arrowRight > order.flagRight && Math.abs(order.rowRight - order.arrowRight) <= 20, 'R3 single navigation arrow is the far-right control', JSON.stringify(order))
  await p.locator('.hub-review-flag').first().click(); await p.waitForTimeout(250)
  stF = await state(p)
  ok(stF.reviewNeeded?.[`${tid0}:subtopic:1`] !== true, 'R3 flag unmarks the subtopic')
  await shot(p, 'r3-hub-dark-390')
  // videos: Play only
  await p.getByRole('tab', { name: /Resources/ }).click(); await p.waitForTimeout(350)
  const vid = await p.evaluate(() => {
    const row = document.querySelector('.hub-resource')
    const play = row?.querySelector('.resource-play'); const pr2 = play?.getBoundingClientRect(); const rr = row?.getBoundingClientRect()
    return { plays: document.querySelectorAll('.hub-resource .resource-play').length, anchors: document.querySelectorAll('.hub-resource a').length, playGap: pr2 && rr ? Math.round(rr.right - pr2.right) : null }
  })
  ok(vid.plays >= 1 && vid.anchors === 0, 'R3 video rows: Play only, no Open', JSON.stringify(vid))
  ok(vid.playGap !== null && vid.playGap <= 48, 'R3 Play sits at the right edge of the video row', JSON.stringify(vid))
  // PDFs & Links: ordinary link keeps Open
  await p.evaluate(() => { const b = [...document.querySelectorAll('.resource-view-switch button')].find(x => x.textContent.includes('PDFs')); b?.click() })
  await p.waitForTimeout(350)
  await p.fill('input[placeholder="Resource title"]', 'MDN docs')
  await p.fill('input[placeholder*="example.com/resource"]', 'https://developer.mozilla.org/')
  await p.locator('.hub-resource-form .primary').click(); await p.waitForTimeout(350)
  const linkRow = p.locator('.hub-resource', { hasText: 'MDN docs' })
  ok(await linkRow.locator('a').count() >= 1, 'R3 ordinary Link resource retains Open')
  await shot(p, 'r3-resources-dark-390')
  await p.close()
}

console.log('== round-5: Home background integration, alignment, typography ==')
{
  const homeProbe = () => {
    const info = el => { if (!el) return null; const c = getComputedStyle(el); return { bg: c.backgroundColor, img: c.backgroundImage, bw: c.borderTopWidth } }
    const bs = [...document.querySelectorAll('.home-plan-metrics b')].map(e => Math.round(e.getBoundingClientRect().bottom))
    const hero = document.querySelector('.main-track-card .main-track-numbers>b')
    return { focus: info(document.querySelector('.focus-panel')),
      metrics: [...document.querySelectorAll('.home-plan-metrics>div')].map(info), metricBottoms: bs,
      heroFs: hero ? getComputedStyle(hero).fontSize : null, overflowX: document.documentElement.scrollWidth - window.innerWidth }
  }
  const numScan = () => {
    const bad = []; const re = /^\d{1,3}([./]\d{1,3})*%?$/; const re2 = /^\d+\/\d+$/; const re3 = /^\d+h$/
    for (const el of document.querySelectorAll('span,b,i,small,div,button')) {
      if (el.children.length) continue
      const t = el.textContent.trim(); if (!t || t.length > 9) continue
      if (!(re.test(t) || re2.test(t) || re3.test(t))) continue
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) bad.push(t)
    }
    return bad
  }
  for (const theme of ['dark', 'light']) {
    const p = await newPage(360, 740, theme)
    await p.waitForSelector('.launch-welcome')
    await reachSetup(p)
    await p.fill('#onboardName', 'Ada Lovelace')
    await p.locator('.setup-done').click(); await p.waitForSelector('.launch-ready')
    await p.locator('.complete-cta').click(); await p.waitForSelector('.app-shell')
    const hp = await p.evaluate(homeProbe)
    ok(hp.focus && hp.focus.bg === 'rgba(0, 0, 0, 0)' && hp.focus.img === 'none' && hp.focus.bw === '1px', `R5 ${theme}: Focus panel background-integrated with subtle outline`, JSON.stringify(hp.focus))
    ok(hp.metrics.length === 2 && hp.metrics.every(m => m.bg === 'rgba(0, 0, 0, 0)' && m.bw === '1px'), `R5 ${theme}: session metric boxes background-integrated`, JSON.stringify(hp.metrics))
    ok(hp.metricBottoms.length === 2 && Math.abs(hp.metricBottoms[0] - hp.metricBottoms[1]) <= 1, `R5 ${theme}: metric numbers share one baseline`, JSON.stringify(hp.metricBottoms))
    ok(hp.heroFs === '64px', `R7 ${theme}: mobile hero percentage refined to 64px (was 74px in R5)`, hp.heroFs)
    ok(hp.overflowX <= 1, `R5 ${theme}: Home no horizontal overflow at 360`, String(hp.overflowX))
    ok((await p.evaluate(numScan)).length === 0, `R5 ${theme}: no wrapped/clipped numeric text on Home`)
    // timer behavior preserved (real clock)
    await p.locator('.focus-panel .focus-controls button').first().click(); await p.waitForTimeout(1250)
    const during = (await p.locator('.focus-time').innerText()).replace(/\s/g, '')
    const duringLabel = await p.locator('.focus-panel .focus-controls button').first().innerText()
    ok(during !== '45:00' && /Pause/.test(duringLabel), `R5 ${theme}: Focus timer starts and counts (${during}, ${duringLabel})`)
    await p.locator('.focus-panel .focus-controls button').first().click(); await p.waitForTimeout(250)
    await p.locator('.focus-panel .focus-controls button', { hasText: 'Reset' }).click(); await p.waitForTimeout(250)
    const resetTime = (await p.locator('.focus-time').innerText()).replace(/\s/g, '')
    ok(resetTime === '45:00', `R5 ${theme}: Focus timer reset restores 45:00`, resetTime)
    await shot(p, `r5-home-${theme}-360`)
    await p.close()
  }
  const pw = await newPage(1280, 900, 'dark')
  await pw.waitForSelector('.launch-welcome')
  await reachSetup(pw)
  await pw.fill('#onboardName', 'Ada Lovelace')
  await pw.locator('.setup-done').click(); await pw.waitForSelector('.launch-ready')
  await pw.locator('.complete-cta').click(); await pw.waitForSelector('.app-shell')
  const hpw = await pw.evaluate(homeProbe)
  ok(hpw.heroFs === '80px', 'R7 hero percentage capped at 80px on desktop (96px in R5, 120px originally)', hpw.heroFs)
  ok((await pw.evaluate(numScan)).length === 0, 'R5 no wrapped/clipped numeric text on Home at 1280')
  await pw.evaluate(() => { const b = [...document.querySelectorAll('.sidebar button,.mobile-nav button')].find(x => x.textContent.trim().startsWith('Syllabus')); b?.click() })
  await pw.waitForTimeout(650)
  await pw.locator('.phase-trigger').first().click(); await pw.waitForTimeout(500)
  ok((await pw.evaluate(numScan)).length === 0, 'R5 no wrapped/clipped numeric badges/codes in Syllabus')
  await pw.close()
}

console.log('== round-6: Today dot alignment + double-digit phase badges ==')
{
  const p = await newPage(390, 844, 'dark')
  await p.waitForSelector('.launch-welcome')
  await reachSetup(p)
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.setup-done').click(); await p.waitForSelector('.launch-ready')
  await p.locator('.complete-cta').click(); await p.waitForSelector('.app-shell')
  // Seed two sessions onto today (Asia/Dhaka, as the app computes it) so Home
  // renders real Today topics on any weekday; reload as returning user.
  await p.evaluate(() => {
    const k = 'zero-job-ready-react-v1'; const st = JSON.parse(localStorage.getItem(k))
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
    st.sessions.slice(0, 2).forEach(x => { x.date = today })
    localStorage.setItem(k, JSON.stringify(st))
  })
  await p.reload(); await p.waitForSelector('.app-shell'); await p.waitForTimeout(500)
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  const dotProbe = () => [...document.querySelectorAll('.track-today-list li')].map(li => {
    const r = li.getBoundingClientRect(); const before = getComputedStyle(li, '::before')
    const range = document.createRange(); range.selectNodeContents(li.firstChild)
    const first = range.getClientRects()[0]; const lh = parseFloat(getComputedStyle(li).lineHeight)
    const dotCenter = r.top + parseFloat(before.marginTop) + parseFloat(before.height) / 2
    return { off: Math.abs(dotCenter - (first.top + first.height / 2)), lines: Math.round(range.getBoundingClientRect().height / lh) }
  })
  const dots = await p.evaluate(dotProbe)
  ok(dots.length >= 1 && dots.every(d => d.off <= 1), 'R6 Today topic dots centred on first text line', JSON.stringify(dots))
  // Multiline probe row (injected for measurement only): dot stays on line 1,
  // wrapped text starts under the first line, not under the dot.
  const multi = await p.evaluate(() => {
    const ul = document.querySelector('.track-today-list'); if (!ul) return null
    const li = document.createElement('li'); li.textContent = 'A deliberately long topic title that wraps onto a second line at this width'
    ul.appendChild(li)
    const r = li.getBoundingClientRect(); const before = getComputedStyle(li, '::before')
    const range = document.createRange(); range.selectNodeContents(li.firstChild)
    const rects = [...range.getClientRects()]
    const res = { lines: rects.length, off: Math.abs((r.top + parseFloat(before.marginTop) + parseFloat(before.height) / 2) - (rects[0].top + rects[0].height / 2)), wrappedStartsAtTextX: rects.length > 1 ? Math.abs(rects[1].left - rects[0].left) <= 1 : null }
    li.remove(); return res
  })
  ok(multi && multi.lines > 1 && multi.off <= 1 && multi.wrappedStartsAtTextX, 'R6 multiline label: dot on first line, wrap aligned under text', JSON.stringify(multi))
  await shot(p, 'r6-todaystopics-dark-390')
  // notification dot (equivalent pattern)
  await p.locator('.top-actions button[aria-label^="Notifications"]').first().click(); await p.waitForTimeout(600)
  const notifOff = await p.evaluate(() => {
    const mark = document.querySelector('.notification-mark'); const item = mark?.closest('.notification-item'); const b = item?.querySelector('b')
    if (!mark || !b) return null
    const mr = mark.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(b.firstChild); const tr = range.getClientRects()[0]
    return Math.abs((mr.top + mr.height / 2) - (tr.top + tr.height / 2))
  })
  ok(notifOff !== null && notifOff <= 1, 'R6 notification dot centred on first text line', String(notifOff))
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  // Syllabus double-digit phase badges (Extensions on reveals phases 10-15)
  await p.evaluate(() => { const b = [...document.querySelectorAll('.sidebar button,.mobile-nav button')].find(x => x.textContent.trim().startsWith('Syllabus')); b?.click() })
  await p.waitForTimeout(650)
  await p.locator('.ext-toggle [data-slot=switch], .ext-toggle button[role=switch]').first().click(); await p.waitForTimeout(700)
  const phaseProbe = sel => [...document.querySelectorAll(sel)].map(el => {
    const c = getComputedStyle(el); const range = document.createRange(); if (el.firstChild) range.selectNodeContents(el.firstChild)
    const tr = el.firstChild ? range.getBoundingClientRect() : { height: 0 }
    return { text: el.textContent.trim(), w: Math.round(el.getBoundingClientRect().width), lines: Math.round(tr.height / parseFloat(c.lineHeight)), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }
  })
  const phases = await p.evaluate(phaseProbe, '.phase-trigger .phase-number')
  const badPhases = phases.filter(x => x.lines > 1 || x.sh > x.ch || x.sw > x.cw + 1)
  const p10 = phases.find(x => x.text === '10'); const p1 = phases.find(x => x.text === '1')
  ok(phases.length >= 15 && badPhases.length === 0, 'R6 every Phase badge (incl. 10-15) single-line and contained', JSON.stringify(badPhases))
  ok(p10 && p10.lines === 1 && p1 && p10.w >= p1.w, 'R6 double-digit badge widens to fit, single digits unchanged', JSON.stringify({ p1w: p1?.w, p10 }))
  await p.locator('.phase-accordion-item').nth(9).scrollIntoViewIfNeeded(); await p.waitForTimeout(350)
  await shot(p, 'r6-phase10-dark-390')
  // Progress phase badges with extensions included
  await p.evaluate(() => { const b = [...document.querySelectorAll('.sidebar button,.mobile-nav button')].find(x => x.textContent.trim().startsWith('Progress')); b?.click() })
  await p.waitForTimeout(650)
  const progPhases = await p.evaluate(phaseProbe, '.phase-progress-label .phase-number')
  ok(progPhases.length >= 10 && progPhases.every(x => x.lines === 1 && x.sh <= x.ch && x.sw <= x.cw + 1), 'R6 Progress double-digit phase badges single-line and contained', JSON.stringify(progPhases.filter(x => x.lines > 1)))
  await p.close()
}

console.log('== round-7: hero %, metric labels, Plan menu, syllabus rows, Danger Zone, About icon ==')
{
  const p = await newPage(390, 844, 'dark')
  await p.waitForSelector('.launch-welcome')
  await reachSetup(p)
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.setup-done').click(); await p.waitForSelector('.launch-ready')
  await p.locator('.complete-cta').click(); await p.waitForSelector('.app-shell')
  const homeR7 = await p.evaluate(() => {
    const hero = document.querySelector('.main-track-card .main-track-numbers>b'); const pct = hero?.querySelector('i')
    const span = document.querySelector('.home-plan-metrics span'); const val = document.querySelector('.home-plan-metrics b')
    const bottoms = [...document.querySelectorAll('.home-plan-metrics b')].map(e => Math.round(e.getBoundingClientRect().bottom))
    return { heroFs: parseFloat(getComputedStyle(hero).fontSize), pctFs: parseFloat(getComputedStyle(pct).fontSize), heroText: hero.textContent.replace(/\s/g, ''), labelFs: parseFloat(getComputedStyle(span).fontSize), valFs: parseFloat(getComputedStyle(val).fontSize), bottoms }
  })
  ok(homeR7.heroFs === 64 && homeR7.pctFs / homeR7.heroFs > 0.45 && homeR7.pctFs / homeR7.heroFs < 0.58, 'R7 hero percentage moderately reduced, % proportional', JSON.stringify(homeR7))
  ok(homeR7.labelFs === 11.5 && homeR7.valFs > homeR7.labelFs * 1.8 && Math.abs(homeR7.bottoms[0] - homeR7.bottoms[1]) <= 1, 'R7 metric labels smaller than values, baselines aligned', JSON.stringify(homeR7))
  await shot(p, 'r7-hero-dark-390')
  // Plan three-dot menu: no visible box, 44px hit area, opens with options
  await p.evaluate(() => { const b = [...document.querySelectorAll('.mobile-nav button,.sidebar button')].find(x => x.textContent.trim().startsWith('Plan')); b?.click() })
  await p.waitForTimeout(650)
  await gotoPlanDayWithSessions(p)
  const menu = await p.evaluate(() => {
    const trig = document.querySelector('.plan-screen .mini-menu-trigger'); if (!trig) return null
    const c = getComputedStyle(trig); const r = trig.getBoundingClientRect()
    const dur = trig.closest('.plan-session,.plan-card,li,article')?.querySelector('.plan-duration'); const dr = dur?.getBoundingClientRect()
    return { bg: c.backgroundColor, bw: c.borderTopWidth, w: Math.round(r.width), h: Math.round(r.height), off: dr ? Math.abs((r.top + r.height / 2) - (dr.top + dr.height / 2)) : null, label: trig.getAttribute('aria-label') }
  })
  ok(menu && menu.bg === 'rgba(0, 0, 0, 0)' && menu.bw === '0px' && menu.w >= 44 && menu.h >= 44 && menu.off !== null && menu.off <= 1.5 && /Actions for/.test(menu.label || ''), 'R7 Plan menu bare icon, 44px hit area, aligned with duration', JSON.stringify(menu))
  await p.locator('.plan-screen .mini-menu-trigger').first().click(); await p.waitForTimeout(600)
  const itemCount = await p.locator('[data-slot=dropdown-menu-content] [role=menuitem]').count()
  ok(itemCount >= 4, 'R7 Plan menu still opens with its options', String(itemCount))
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  // Syllabus code/title rows (Extensions on re-verifies phase badges too)
  await p.evaluate(() => { const b = [...document.querySelectorAll('.mobile-nav button,.sidebar button')].find(x => x.textContent.trim().startsWith('Syllabus')); b?.click() })
  await p.waitForTimeout(650)
  await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(400)
  await p.locator('.ext-toggle [data-slot=switch], .ext-toggle button[role=switch]').first().click(); await p.waitForTimeout(700)
  const rows = await p.evaluate(() => [...document.querySelectorAll('.topic-open')].map(row => {
    const code = row.querySelector('.topic-code'); const b = row.querySelector('b'); const small = row.querySelector('small')
    const rr = row.getBoundingClientRect(); const cr = code?.getBoundingClientRect(); const br = b?.getBoundingClientRect(); const sr = small?.getBoundingClientRect()
    const range = document.createRange(); if (b?.firstChild) range.selectNodeContents(b.firstChild); const rects = b ? [...range.getClientRects()] : []; const first = rects[0]
    return { lines: rects.length, codeOff: cr && first ? Math.abs((cr.top + cr.height / 2) - (first.top + first.height / 2)) : null,
      durOff: sr && first ? Math.abs((sr.top + sr.height / 2) - (first.top + first.height / 2)) : null,
      titleLeft: br && rr ? Math.round(br.left - rr.left) : null, wrapAlign: rects.length > 1 ? Math.abs(rects[1].left - rects[0].left) : null }
  }))
  const single = rows.filter(r => r.lines === 1); const wrapped = rows.filter(r => r.lines > 1)
  ok(single.length >= 5 && single.every(r => r.codeOff <= 2 && r.durOff <= 2), 'R7 single-line rows: code badge + duration centred on title line', JSON.stringify(single.slice(0, 3)))
  ok(new Set(rows.map(r => r.titleLeft)).size === 1, 'R7 titles start at one consistent x across rows', JSON.stringify([...new Set(rows.map(r => r.titleLeft))]))
  ok(wrapped.every(r => r.wrapAlign !== null && r.wrapAlign <= 1), 'R7 wrapped titles: later lines align under title text', JSON.stringify(wrapped.slice(0, 2)))
  const phBad = await p.evaluate(() => [...document.querySelectorAll('.phase-trigger .phase-number')].filter(el => { const c = getComputedStyle(el); const range = document.createRange(); if (el.firstChild) range.selectNodeContents(el.firstChild); const tr = el.firstChild ? range.getBoundingClientRect() : { height: 0 }; return Math.round(tr.height / parseFloat(c.lineHeight)) > 1 }).length)
  ok(phBad === 0, 'R7 phase badges 10+ still single-line (Round 6 preserved)', String(phBad))
  await shot(p, 'r7-rows-dark-390')
  // Settings: unboxed icons + Danger Zone layout/behaviour
  await p.locator('.profile-trigger').click(); await p.waitForSelector('.settings-page'); await p.waitForTimeout(500)
  const sett = await p.evaluate(() => {
    const icons = [...document.querySelectorAll('.setting-icon')].map(el => { const c = getComputedStyle(el); return { bg: c.backgroundColor, bw: c.borderTopWidth } })
    const btns = [...document.querySelectorAll('.danger-outline')].map(b => { const r = b.getBoundingClientRect(); return { text: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) } })
    const cardW = Math.round(document.querySelector('.danger-card')?.getBoundingClientRect().width || 0)
    return { icons, btns, cardW, overflowX: document.documentElement.scrollWidth - innerWidth }
  })
  ok(sett.icons.length >= 4 && sett.icons.every(i => i.bg === 'rgba(0, 0, 0, 0)' && i.bw === '0px'), 'R7 all Settings section icons unboxed (incl. About)', JSON.stringify(sett.icons))
  ok(sett.btns.length === 2 && sett.btns[0].w === sett.btns[1].w && sett.btns[0].h === sett.btns[1].h && sett.btns[0].w >= sett.cardW - 1 && sett.overflowX <= 1, 'R7 Danger actions equal full-width rows, no overflow', JSON.stringify(sett.btns))
  await p.locator('.danger-panel').scrollIntoViewIfNeeded(); await p.waitForTimeout(300)
  await shot(p, 'r7-danger-dark-390')
  await p.locator('.danger-outline', { hasText: 'Reset Learning Progress' }).click(); await p.waitForTimeout(650)
  const dlg1 = await p.evaluate(() => document.querySelector('[role=alertdialog]')?.textContent.replace(/\s+/g, ' ').includes('Reset learning progress?'))
  ok(dlg1 === true, 'R7 Reset Learning Progress keeps its own confirmation')
  await p.getByRole('button', { name: /Keep my data/ }).click(); await p.waitForTimeout(400)
  await p.locator('.danger-outline.destructive').click(); await p.waitForTimeout(650)
  const dlg2 = await p.evaluate(() => document.querySelector('[role=alertdialog]')?.textContent.replace(/\s+/g, ' ').includes('Reset entire workspace?'))
  ok(dlg2 === true, 'R7 Reset All keeps its own confirmation')
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  await p.close()
}

await browser.close()
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
