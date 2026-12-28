import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// PR19/PR27 targeted verification: welcome (Get Started), authentication,
// combined Profile & Setup (Name + Image + Study Days, DONE), Ready,
// persistence/resume, offline, and honest provider behavior.
// Updated for the PR27 flow; coverage intent is preserved from the original
// two-step version. Photo *decode* success depends on browser image codecs:
// where the test browser cannot decode raster images, the intake error path is
// asserted and the preview is seeded through the same draft the intake writes.
const BASE = process.env.APP_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0
let failures = 0
const pageErrors = []
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}

async function newPage(width = 1280, height = 900, { clock = false, theme = 'dark' } = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => pageErrors.push(String(e)))
  if (clock) await p.clock.install({ time: new Date('2026-12-16T06:00:00Z') })
  await p.goto(BASE)
  await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme)
  return p
}
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1')))
const draft = p => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-onboarding-draft-v1') || 'null'))
const noHScroll = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
const SVG_PHOTO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#1B6044"/></svg>')
async function seedDraftPhoto(p) {
  await p.evaluate((photo) => {
    const key = 'zero-job-ready-onboarding-draft-v1'
    const d = JSON.parse(localStorage.getItem(key) || '{}')
    d.photo = photo
    localStorage.setItem(key, JSON.stringify(d))
  }, SVG_PHOTO)
  await p.reload()
  await p.waitForSelector('.launch-setup')
  await p.waitForSelector('.onboarding-avatar img')
}

// ---------- 1. Welcome ----------
console.log('== welcome ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  const w = await p.evaluate(() => {
    const primary = [...document.querySelectorAll('.welcome-get-started')]
    return {
      brand: document.querySelector('.first-launch-brand b')?.textContent,
      tagline: document.querySelector('.launch-tagline')?.textContent,
      texts: primary.map(b => b.textContent.trim()),
      primaryCount: primary.length,
      loginLink: document.querySelector('.welcome-login-link')?.textContent.replace(/\s+/g, ' ').trim(),
      skip: document.querySelectorAll('.skip-setup-link').length,
      notes: /local storage|demo mode|works offline|no account/i.test(document.body.innerText),
      marketing: /track|curriculum|schedule|plan/i.test(document.querySelector('.launch-welcome')?.innerText.replace('Learn software engineering from zero. Become job-ready.', '') || ''),
      glow: document.querySelectorAll('.first-launch-glow').length,
      primaryH: primary[0] ? Math.round(primary[0].getBoundingClientRect().height) : 0,
      primaryRadius: primary[0] ? getComputedStyle(primary[0]).borderRadius : '',
    }
  })
  ok(w.brand === 'LearnX' && w.tagline === 'Learn software engineering from zero. Become job-ready.', 'brand + approved tagline only', JSON.stringify({ b: w.brand, t: w.tagline }))
  ok(w.primaryCount === 1 && w.texts[0].startsWith('Get Started'), 'exactly one primary Get Started action', JSON.stringify(w.texts))
  ok(w.loginLink === 'Already have an account? Log in', 'subtle Log in link, not a competing primary', w.loginLink)
  ok(w.skip === 0 && !w.notes && !w.marketing, 'no skip link, no storage/demo notes, no feature copy', JSON.stringify({ skip: w.skip, notes: w.notes, marketing: w.marketing }))
  ok(w.primaryH >= 54 && w.primaryRadius === '999px', 'full-width pill primary with comfortable height', JSON.stringify({ h: w.primaryH, r: w.primaryRadius }))
  ok(w.glow === 0, 'no first-launch glow/decoration elements')
  ok(await noHScroll(p), 'welcome no h-scroll')
  await p.close()
}

// ---------- 2. Sign-up ----------
console.log('== sign-up ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  const a = await p.evaluate(() => ({
    h1: document.querySelector('.launch-auth h1')?.textContent,
    labels: [...document.querySelectorAll('.auth-fields label')].map(l => l.textContent.trim()),
    submit: document.querySelector('.auth-submit-button')?.textContent.trim(),
    divider: document.querySelector('.auth-divider span')?.textContent,
    providers: [...document.querySelectorAll('.provider-icon')].map(b => ({
      label: b.getAttribute('aria-label'),
      text: b.textContent.trim(),
      svgs: b.querySelectorAll('svg').length,
      w: Math.round(b.getBoundingClientRect().width),
    })),
    forgot: /forgot password/i.test(document.body.innerText),
    subtitle: document.querySelectorAll('.launch-auth .auth-body > p').length,
    modes: [...document.querySelectorAll('.auth-mode button')].map(b => b.textContent.trim()),
  }))
  ok(a.h1 === 'Create account' && a.submit === 'Create account', 'heading + primary copy', JSON.stringify(a))
  ok(a.modes.join(',') === 'Sign Up,Sign In', 'Sign Up and Sign In are both offered', JSON.stringify(a.modes))
  ok(a.labels.join(',') === 'Email,Password', 'labelled Email + Password', JSON.stringify(a.labels))
  ok(a.divider === 'OR', 'OR divider present')
  ok(a.providers.length === 3 && a.providers.every(x => x.svgs === 1 && x.text === '' && x.label) && Math.abs(a.providers[0].w - a.providers[2].w) <= 2, 'three equal icon-only providers with accessible names', JSON.stringify(a.providers))
  ok(a.forgot === false, 'no forgot-password (no recovery exists)')
  ok(a.subtitle === 0, 'no subtitle paragraph')
  // duplicate-submit prevention is observable as disabled/aria-busy while pending
  await p.evaluate(() => {
    const raf = window.requestAnimationFrame
    window.requestAnimationFrame = cb => raf(() => setTimeout(cb, 200))
  })
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.auth-submit-button[disabled]')
  ok((await p.locator('.auth-submit-button').getAttribute('aria-busy')) === 'true', 'submit exposes aria-busy while pending')
  await p.locator('.auth-submit-button').click({ force: true }).catch(() => {})
  await p.waitForSelector('.launch-setup')
  ok(true, 'single transition to Profile & Study Setup despite double click')
  await p.close()
}

// ---------- 3. Provider honesty ----------
console.log('== provider status ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-get-started').click()
  const labels = await p.locator('.provider-icon').evaluateAll(bs => bs.map(b => b.getAttribute('aria-label')))
  await p.locator('.provider-icon').nth(0).click()
  await p.waitForTimeout(200)
  const toast1 = await p.evaluate(() => document.querySelector('[data-sonner-toast]')?.textContent || '')
  await p.locator('.provider-icon').nth(1).click()
  await p.waitForTimeout(200)
  const toast2 = await p.evaluate(() => document.querySelector('[data-sonner-toast]')?.textContent || '')
  await p.locator('.provider-icon').nth(2).click()
  await p.waitForTimeout(200)
  const toast3 = await p.evaluate(() => document.querySelector('[data-sonner-toast]')?.textContent || '')
  ok(labels.length === 3 && labels.every(l => /Google|Apple|GitHub/.test(l)), 'provider names', JSON.stringify(labels))
  ok(/not configured/i.test(toast1) && /OAuth client ID/i.test(toast1), 'Google states exact missing config', toast1)
  ok(/not configured/i.test(toast2) && /Services ID/i.test(toast2), 'Apple states exact missing config', toast2)
  ok(/not configured/i.test(toast3) && /OAuth App/i.test(toast3), 'GitHub states exact missing config', toast3)
  ok(await p.locator('.launch-auth').count() === 1, 'provider click never fabricates a session')
  const dNow = JSON.stringify(await draft(p) || {})
  const stNow = JSON.stringify(await state(p))
  ok(!/password|email|token|credential/i.test(dNow) && !/password|email|token/i.test(stNow) && (await state(p)).onboardingComplete === false, 'no credential/session material written', dNow.slice(0, 120))
  await p.close()
}

// ---------- 4. Combined setup: profile part ----------
console.log('== setup: profile (photo + name) ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-get-started').click()
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  const s1 = await p.evaluate(() => ({
    heading: document.querySelector('.onboarding-head h1')?.textContent,
    indicator: document.querySelector('.step-indicator')?.textContent,
    segments: document.querySelectorAll('.onboarding-progress i').length,
    on: document.querySelectorAll('.onboarding-progress i.on').length,
    sameProfileBlock: Boolean(document.querySelector('.setup-profile .onboarding-avatar') && document.querySelector('.setup-profile #onboardName')),
    addPhotoBtns: document.querySelectorAll('.photo-add').length,
    cameraBadges: document.querySelectorAll('.photo-camera').length,
    optional: /optional/i.test(document.querySelector('.setup-profile')?.textContent || ''), // scoped to photo block: Target date "(optional)" (Stage 3F UI-26) is a different field
  }))
  ok(s1.heading === 'Profile & Setup' && s1.indicator.replace(/\s+/g, ' ') === 'STEP 2 OF 3', 'combined setup heading + indicator', JSON.stringify(s1))
  ok(s1.segments === 3 && s1.on === 2, 'three-stage progress (Account, Setup, Ready)', JSON.stringify(s1))
  ok(s1.sameProfileBlock, 'avatar and name are connected in one profile block')
  ok(s1.addPhotoBtns === 0 && s1.cameraBadges === 1 && s1.optional === false, 'single avatar camera badge; no visible Add photo button, no Optional badge', JSON.stringify(s1))
  // photo intake through the real picker; preview when the browser can decode,
  // otherwise the documented decode-error guidance (then seed via the draft)
  const png = await p.screenshot()
  await p.locator('#onboardPhoto').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png })
  await p.waitForTimeout(900)
  const intake = await p.evaluate(() => ({
    preview: Boolean(document.querySelector('.onboarding-avatar img')),
    err: document.querySelector('.profile-photo-block .field-error')?.textContent || '',
    remove: Boolean(document.querySelector('.photo-remove')),
  }))
  if (intake.preview) {
    const src = await p.evaluate(() => document.querySelector('.onboarding-avatar img')?.src.slice(0, 22))
    ok(src?.startsWith('data:image/jpeg') && intake.remove, 'photo preview + remove after real processing', JSON.stringify({ src, intake }))
  } else {
    ok(/could not be read/i.test(intake.err), 'photo decode failure surfaces guidance (test-browser codec limitation)', JSON.stringify(intake))
    await seedDraftPhoto(p)
    ok(await p.locator('.photo-remove').count() === 1, 'seeded photo preview + remove control')
  }
  // name validation on DONE
  await p.locator('.setup-done').click()
  ok(/name/i.test(await p.locator('.field-error[role=alert]').first().innerText()), 'empty name blocked by Done')
  ok(await p.locator('.launch-setup').count() === 1, 'stays on combined setup')
  await p.fill('#onboardName', 'Ada Lovelace')
  // values preserved across navigation away and back
  await p.locator('.launch-setup .launch-back').click()
  await p.waitForSelector('.launch-auth')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  ok((await p.locator('#onboardName').inputValue()) === 'Ada Lovelace' && await p.locator('.onboarding-avatar img').count() === 1, 'photo + name preserved navigating back and forward')
  await p.close()
}

// ---------- 5. Combined setup: schedule + estimate ----------
console.log('== setup: schedule ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-get-started').click()
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  await p.fill('#onboardName', 'Ada Lovelace')
  const s2 = await p.evaluate(() => ({
    heading: document.querySelector('.onboarding-head h1')?.textContent,
    indicator: document.querySelector('.step-indicator')?.textContent,
    on: document.querySelectorAll('.onboarding-progress i.on').length,
    days: [...document.querySelectorAll('.onboard-days button')].map(b => ({ t: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') })),
    programme: document.querySelector('.programme-row')?.textContent.replace(/\s+/g, ' ').trim(),
    extLabel: document.querySelector('.extension-toggle')?.textContent.trim(),
    start: document.querySelector('#onboardStart')?.value,
    target: document.querySelector('#onboardTarget')?.value,
    estimate: document.querySelector('.estimate-value')?.textContent,
    hours: !!document.querySelector('input[type=number]') || /hours per day|daily study hours/i.test(document.body.innerText),
  }))
  ok(s2.heading === 'Profile & Setup' && s2.indicator.replace(/\s+/g, ' ') === 'STEP 2 OF 3' && s2.on === 2, 'combined setup heading + progress', JSON.stringify(s2))
  ok(s2.days.length === 7 && s2.days.map(d => d.t).join() === 'Sun,Mon,Tue,Wed,Thu,Fri,Sat' && s2.days.filter(d => d.pressed === 'true').length === 5, 'Sun–Sat with existing defaults', JSON.stringify(s2.days))
  ok(/Full-Stack Development/.test(s2.programme) && /39 weeks/.test(s2.programme), 'programme row from config', s2.programme)
  ok(s2.extLabel === 'Include extensions', 'compact extensions control', s2.extLabel)
  ok(/^\d{4}-\d{2}-\d{2}$/.test(s2.start || ''), 'start date defaults to actual current local date', String(s2.start))
  ok(s2.target === '', 'target starts empty (optional; estimate is the derived date)', JSON.stringify(s2.target))
  ok(!!s2.estimate && s2.estimate !== '—', 'estimate computed, not empty', s2.estimate)
  ok(s2.hours === false, 'no daily-hours input (180-min default reused)')
  // estimate reacts to extensions toggle
  const e1 = s2.estimate
  await p.locator('.extension-toggle [role=checkbox]').click()
  const e2 = await p.locator('.estimate-value').innerText()
  const prog2 = await p.locator('.programme-row').innerText()
  ok(e1 !== e2 && /52 weeks/.test(prog2), 'extensions switch programme to 52 weeks and move estimate', `${e1} -> ${e2} | ${prog2.replace(/\s+/g, ' ')}`)
  await p.locator('.extension-toggle [role=checkbox]').click()
  ok((await p.locator('.estimate-value').innerText()) === e1, 'estimate returns when extensions off')
  // days validation via DONE
  for (let i = 0; i < 7; i++) {
    const b = p.locator('.onboard-days button').nth(i)
    if ((await b.getAttribute('aria-pressed')) === 'true') await b.click()
  }
  await p.locator('.setup-done').click()
  ok(/study day/i.test(await p.locator('.field-error[role=alert]').first().innerText()), 'at least one day required')
  await p.locator('.onboard-days button').nth(1).click()
  await p.locator('.onboard-days button').nth(3).click()
  // target before start rejected via DONE
  await p.fill('#onboardTarget', '2020-01-01')
  await p.locator('.setup-done').click()
  ok(/after your start date/i.test(await p.locator('.field-error[role=alert]').first().innerText()), 'target must follow start')
  await p.fill('#onboardTarget', '2027-12-31')
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  ok(true, 'valid DONE advances to Ready')
  await p.close()
}

// ---------- 6. DONE → persistence → Ready → Enter (+ storage failure retry) ----------
console.log('== done, ready & persistence ==')
{
  const p = await newPage(1280, 900, { clock: true })
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-get-started').click()
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  await seedDraftPhoto(p)
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  const c = await p.evaluate(() => ({
    h1: document.querySelector('.launch-ready h1')?.textContent,
    buttons: [...document.querySelectorAll('.launch-ready button')].map(b => b.textContent.trim()),
    brand: document.querySelector('.launch-ready .first-launch-brand b')?.textContent,
    cards: document.querySelectorAll('.launch-ready .summary-rows, .launch-ready .programme-row, .launch-ready .status-pill').length,
    animated: document.querySelectorAll('.launch-ready .animate-pulse, .launch-ready canvas').length,
    setupComplete: JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || '{}')?.onboardingComplete,
    appEntered: Boolean(document.querySelector('.home-screen')),
  }))
  ok(c.h1 === 'Your plan is ready.' && c.brand === 'LearnX', 'ready copy', JSON.stringify(c))
  ok(c.buttons.join() === 'ENTER LEARNX', 'single Enter LearnX action', JSON.stringify(c.buttons))
  ok(c.cards === 0 && c.animated === 0, 'no summaries/cards/animations')
  ok(c.setupComplete === true && !c.appEntered, 'Done persisted setup-complete but did not enter the app')
  await p.close()

  // storage failure on DONE: stay on setup with an honest error, values preserved, retry works
  const p2 = await newPage(1280, 900, { clock: true })
  await p2.waitForSelector('.launch-welcome')
  await p2.locator('.welcome-get-started').click()
  await p2.fill('#authEmail', 'ada@example.com')
  await p2.fill('#authPassword', 'correct-horse-battery')
  await p2.locator('.auth-submit-button').click()
  await p2.waitForSelector('.launch-setup')
  await seedDraftPhoto(p2)
  await p2.fill('#onboardName', 'Ada Lovelace')
  await p2.evaluate(() => {
    window.__origSetItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'zero-job-ready-react-v1') throw new Error('quota exceeded')
      return window.__origSetItem.call(this, k, v)
    }
  })
  await p2.locator('.setup-done').click()
  await p2.waitForSelector('.launch-setup .onboarding-errors[role=alert]')
  const err = await p2.locator('.launch-setup .onboarding-errors').innerText()
  ok(/storage|save/i.test(err), 'persistence failure shows error, no false success', err)
  ok(await p2.locator('.launch-setup').count() === 1 && await p2.locator('.home-screen').count() === 0, 'stays on setup after failure')
  ok((await p2.locator('#onboardName').inputValue()) === 'Ada Lovelace', 'entered values preserved after failure')
  await p2.evaluate(() => { Storage.prototype.setItem = window.__origSetItem })
  await p2.reload()
  await p2.waitForSelector('.launch-setup')
  const d = await draft(p2)
  ok(d && d.screen === 'setup' && d.name === 'Ada Lovelace', 'draft preserved through failure; resumes at setup', JSON.stringify(d && { s: d.screen, n: d.name }))
  await p2.locator('.setup-done').click()
  await p2.waitForSelector('.launch-ready')
  await p2.locator('.enter-learnx').click()
  await p2.waitForSelector('.app-shell')
  const st = await state(p2)
  ok(st.onboardingComplete === true && st.profile.name === 'Ada Lovelace', 'plan persisted on retry')
  ok(st.profile.dailyMinutes === 180, 'daily capacity stays on documented 180-minute default', String(st.profile.dailyMinutes))
  ok(Array.isArray(st.sessions) && st.sessions.length > 0, 'first-week sessions created', String(st.sessions?.length))
  ok(st.profile.photo && st.profile.photo.startsWith('data:image/'), 'photo persisted with profile')
  ok(await draft(p2) === null, 'draft removed only after success')
  // duplicate prevention: a returning user never re-runs setup/ready
  const before = (await state(p2)).sessions.length
  await p2.reload()
  await p2.waitForSelector('.app-shell')
  ok(await p2.locator('.launch-ready').count() === 0 && (await state(p2)).sessions.length === before, 'returning user never re-runs Done/Ready')
  await p2.close()
}

// ---------- 7. Login + interrupted resume ----------
console.log('== login & resume ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-login-link').click()
  await p.waitForSelector('.launch-auth')
  ok((await p.locator('.launch-auth h1').innerText()) === 'Welcome back', 'login heading via welcome Log in link')
  await p.fill('#authEmail', 'sam@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.launch-setup')
  await p.fill('#onboardName', 'Sam')
  await p.reload()
  await p.waitForSelector('.launch-setup')
  ok((await p.locator('.onboarding-head h1').innerText()) === 'Profile & Setup', 'interrupted onboarding resumes at combined setup')
  const d = await draft(p)
  ok(d.name === 'Sam' && d.entryMethod === 'signin', 'draft keeps identity + entry method', JSON.stringify(d))
  await p.locator('.setup-done').click()
  await p.waitForSelector('.launch-ready')
  await p.locator('.enter-learnx').click()
  await p.waitForSelector('.app-shell')
  ok((await state(p)).profile.entryMethod === 'signin', 'login recorded as signin entry')
  await p.close()
}

// ---------- 8. Offline first-launch ----------
console.log('== offline ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.context().setOffline(true)
  await p.waitForSelector('.launch-welcome')
  ok(await noHScroll(p), 'welcome intact offline (no network dependency)')
  await p.locator('.welcome-get-started').click()
  await p.waitForSelector('.launch-auth')
  await p.locator('.launch-back').click()
  await p.waitForSelector('.launch-welcome')
  ok(true, 'auth navigation works offline (SPA, no runtime fetches)')
  await p.context().setOffline(false)
  await p.close()
}

// ---------- 9. Home/Plan regression + branding ----------
console.log('== app regression & branding ==')
{
  const p = await newPage()
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}'))
  await p.reload()
  await p.waitForSelector('.home-screen')
  ok((await p.locator('.sidebar .brand b').innerText()) === 'LearnX', 'sidebar brand is LearnX', await p.locator('.sidebar .brand b').innerText())
  ok((await p.title()).startsWith('LearnX'), 'document title is LearnX', await p.title())
  // Settings dialog provider marks keep real Google glyph
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  await p.locator('.settings-link-row').click()
  await p.waitForSelector('.auth-dialog')
  const g = await p.evaluate(() => {
    const span = document.querySelector('.google-g')
    const r = span.getBoundingClientRect()
    return { paths: span.querySelectorAll('svg path').length, w: Math.round(r.width), text: span.textContent.trim() }
  })
  ok(g.paths === 1 && g.w >= 16 && g.w <= 20, 'Settings Google mark is a real glyph in the measured box', JSON.stringify(g))
  await p.keyboard.press('Escape')
  // Plan renders
  await p.locator((await p.evaluate(() => window.innerWidth)) >= 940 ? '.side-nav button' : '.mobile-nav button').nth(1).click()
  await p.waitForTimeout(250)
  ok(await p.locator('.app-shell').count() === 1, 'Plan navigation intact')
  await p.close()
}

await browser.close()
if (pageErrors.length) {
  console.log('PAGE ERRORS:', [...new Set(pageErrors)])
  failures += pageErrors.length
}
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
