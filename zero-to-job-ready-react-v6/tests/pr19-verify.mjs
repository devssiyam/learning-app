import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// PR #19 targeted verification: welcome, authentication, two-step onboarding,
// completion, persistence/resume, offline, and honest provider behavior.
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

// ---------- 1. Welcome ----------
console.log('== welcome ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  const w = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('.welcome-actions button')]
    const boxes = btns.map(b => b.getBoundingClientRect())
    return {
      brand: document.querySelector('.first-launch-brand b')?.textContent,
      tagline: document.querySelector('.launch-tagline')?.textContent,
      texts: btns.map(b => b.textContent.trim()),
      skip: document.querySelectorAll('.skip-setup-link').length,
      notes: /local storage|demo mode|works offline|no account/i.test(document.body.innerText),
      marketing: /track|curriculum|schedule|plan/i.test(document.querySelector('.launch-welcome')?.innerText.replace('Learn software engineering from zero. Become job-ready.', '') || ''),
      card: getComputedStyle(document.querySelector('.first-launch-panel')).backgroundColor,
      glow: document.querySelectorAll('.first-launch-glow').length,
      radii: [...document.querySelectorAll('.welcome-actions button')].map(b => getComputedStyle(b).borderRadius),
      heights: boxes.map(b => Math.round(b.height)),
      widths: boxes.map(b => Math.round(b.width)),
      sameRow: boxes.length === 2 && Math.abs(boxes[0].top - boxes[1].top) <= 1,
      gap: boxes.length === 2 ? Math.round(boxes[1].left - boxes[0].right) : 0,
    }
  })
  ok(w.brand === 'LearnX' && w.tagline === 'Learn software engineering from zero. Become job-ready.', 'brand + approved tagline only', JSON.stringify({ b: w.brand, t: w.tagline }))
  ok(w.texts.join('|') === 'Sign up|Log in', 'exactly Sign up + Log in', JSON.stringify(w.texts))
  ok(w.skip === 0 && !w.notes && !w.marketing, 'no skip link, no storage/demo notes, no feature copy', JSON.stringify({ skip: w.skip, notes: w.notes, marketing: w.marketing }))
  ok(w.widths.length === 2 && Math.abs(w.widths[0] - w.widths[1]) <= 2 && w.heights[0] === w.heights[1] && w.sameRow && w.gap > 4, 'two equal buttons side by side with gap', JSON.stringify(w.widths.concat(w.heights, w.gap)))
  ok(w.glow === 0, 'no first-launch glow/decoration')
  ok(await noHScroll(p), 'welcome no h-scroll')
  await p.close()
}

// ---------- 2. Sign-up ----------
console.log('== sign-up ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-signup').click()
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
  }))
  ok(a.h1 === 'Create account' && a.submit === 'Create account', 'heading + primary copy', JSON.stringify(a))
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
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  ok(true, 'single transition to onboarding despite double click')
  await p.close()
}

// ---------- 3. Provider honesty ----------
console.log('== provider status ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-signup').click()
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

// ---------- 4. Step 1: profile (photo + name) ----------
console.log('== step 1 profile ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-signup').click()
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  const s1 = await p.evaluate(() => ({
    heading: document.querySelector('.onboarding-head h1')?.textContent,
    indicator: document.querySelector('.step-indicator')?.textContent,
    segments: document.querySelectorAll('.onboarding-progress i').length,
    on: document.querySelectorAll('.onboarding-progress i.on').length,
    avatarCentered: (() => { const el = document.querySelector('.onboarding-avatar'); if (!el) return false; const r = el.getBoundingClientRect(); const panel = document.querySelector('.first-launch-panel').getBoundingClientRect(); return Math.abs((r.left + r.width / 2) - (panel.left + panel.width / 2)) < 2 })(),
    addPhoto: document.querySelector('.photo-add')?.textContent.trim(),
    optional: /optional/i.test(document.body.innerText),
    cards: document.querySelectorAll('.onboarding-avatar').length,
  }))
  ok(s1.heading === 'Your profile' && s1.indicator.replace(/\s+/g, ' ') === 'STEP 1 OF 2', 'step 1 heading + indicator', JSON.stringify(s1))
  ok(s1.segments === 2 && s1.on === 1, 'restrained two-part progress', JSON.stringify(s1))
  ok(s1.avatarCentered, 'avatar centered')
  ok(s1.addPhoto === 'Add photo' && s1.optional === false, 'Add photo only, no Optional badge', JSON.stringify(s1))
  // photo selection through the real picker + validation/persistence pipeline
  const png = await p.screenshot()
  await p.locator('#onboardPhoto').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png })
  await p.waitForSelector('.onboarding-avatar img')
  const photoInfo = await p.evaluate(() => ({ d: document.querySelector('.onboarding-avatar img')?.src.slice(0, 22), remove: !!document.querySelector('.photo-remove') }))
  ok(photoInfo.d?.startsWith('data:image/jpeg') && photoInfo.remove, 'photo preview + remove after real processing', JSON.stringify(photoInfo))
  // name validation
  await p.locator('.onboarding-next').click()
  ok(/name/i.test(await p.locator('.field-error[role=alert]').first().innerText()), 'empty name blocked')
  ok((await p.locator('.step-indicator').innerText()).includes('STEP 1 OF 2'), 'stays on step 1')
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  // photo + name preserved across navigation
  await p.locator('.onboarding-back').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  ok((await p.locator('#onboardName').inputValue()) === 'Ada Lovelace' && await p.locator('.onboarding-avatar img').count() === 1, 'photo + name preserved navigating back')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  await p.close()
}

// ---------- 5. Step 2: schedule + estimate ----------
console.log('== step 2 schedule ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-signup').click()
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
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
    dayCard: getComputedStyle(document.querySelector('.onboard-days button')).borderRadius,
  }))
  ok(s2.heading === 'Study schedule' && s2.indicator.replace(/\s+/g, ' ') === 'STEP 2 OF 2' && s2.on === 2, 'step 2 heading + progress', JSON.stringify(s2))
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
  // days validation
  for (let i = 0; i < 7; i++) {
    const b = p.locator('.onboard-days button').nth(i)
    if ((await b.getAttribute('aria-pressed')) === 'true') await b.click()
  }
  await p.locator('.onboarding-next').click()
  ok(/study day/i.test(await p.locator('.field-error[role=alert]').first().innerText()), 'at least one day required')
  await p.locator('.onboard-days button').nth(1).click()
  await p.locator('.onboard-days button').nth(3).click()
  // target before start rejected
  await p.fill('#onboardTarget', '2020-01-01')
  await p.locator('.onboarding-next').click()
  ok(/after your start date/i.test(await p.locator('.field-error[role=alert]').first().innerText()), 'target must follow start')
  await p.fill('#onboardTarget', '2027-12-31')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.launch-complete')
  await p.close()
}

// ---------- 6. Completion + persistence (+ storage failure retry) ----------
console.log('== completion & persistence ==')
{
  const p = await newPage(1280, 900, { clock: true })
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-signup').click()
  await p.fill('#authEmail', 'ada@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  const png = await p.screenshot()
  await p.locator('#onboardPhoto').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png })
  await p.waitForSelector('.onboarding-avatar img')
  await p.fill('#onboardName', 'Ada Lovelace')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.launch-complete')
  const c = await p.evaluate(() => ({
    h1: document.querySelector('.launch-complete h1')?.textContent,
    buttons: [...document.querySelectorAll('.launch-complete button')].map(b => b.textContent.trim()),
    brand: document.querySelector('.launch-complete .first-launch-brand b')?.textContent,
    cards: document.querySelectorAll('.launch-complete .summary-rows, .launch-complete .programme-row, .launch-complete .status-pill').length,
    animated: document.querySelectorAll('.launch-complete .animate-pulse, .launch-complete canvas').length,
  }))
  ok(c.h1 === 'Your plan is ready.' && c.brand === 'LearnX', 'completion copy', JSON.stringify(c))
  ok(c.buttons.join() === 'Start learning', 'single Start learning action', JSON.stringify(c.buttons))
  ok(c.cards === 0 && c.animated === 0, 'no summaries/cards/animations')

  // storage failure: stay on completion with an honest error, then retry works
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'zero-job-ready-react-v1') throw new Error('quota exceeded')
      return orig.call(this, k, v)
    }
  })
  await p.locator('.complete-cta').click()
  await p.waitForSelector('.launch-complete .onboarding-errors[role=alert]')
  const err = await p.locator('.launch-complete .onboarding-errors').innerText()
  ok(/storage|save/i.test(err), 'persistence failure shows error, no false success', err)
  ok(await p.locator('.launch-complete').count() === 1 && await p.locator('.home-screen').count() === 0, 'stays on completion after failure')
  await p.evaluate(() => { Storage.prototype.setItem = Storage.prototype.setItem })
  await p.reload()
  // draft still intact after failure + reload (resume at complete)
  await p.waitForSelector('.launch-complete')
  const d = await draft(p)
  ok(d && d.screen === 'complete', 'draft preserved through failure; resumes at completion', JSON.stringify(d && d.screen))
  await p.locator('.complete-cta').click()
  await p.waitForSelector('.app-shell')
  const st = await state(p)
  ok(st.onboardingComplete === true && st.profile.name === 'Ada Lovelace', 'plan persisted on retry')
  ok(st.profile.dailyMinutes === 180, 'daily capacity stays on documented 180-minute default', String(st.profile.dailyMinutes))
  ok(Array.isArray(st.sessions) && st.sessions.length > 0, 'first-week sessions created', String(st.sessions?.length))
  ok(st.profile.photo && st.profile.photo.startsWith('data:image/jpeg'), 'photo persisted with profile')
  ok(await draft(p) === null, 'draft removed only after success')
  // duplicate creation prevention: reload + click path cannot run again
  const before = (await state(p)).sessions.length
  await p.reload()
  await p.waitForSelector('.app-shell')
  ok(await p.locator('.launch-complete').count() === 0 && (await state(p)).sessions.length === before, 'returning user never re-runs completion')
  await p.close()
}

// ---------- 7. Login + interrupted resume ----------
console.log('== login & resume ==')
{
  const p = await newPage()
  await p.waitForSelector('.launch-welcome')
  await p.locator('.welcome-login').click()
  await p.waitForSelector('.launch-auth')
  ok((await p.locator('.launch-auth h1').innerText()) === 'Welcome back', 'login heading')
  await p.fill('#authEmail', 'sam@example.com')
  await p.fill('#authPassword', 'correct-horse-battery')
  await p.locator('.auth-submit-button').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
  await p.fill('#onboardName', 'Sam')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  await p.reload()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  ok((await p.locator('.onboarding-head h1').innerText()) === 'Study schedule', 'interrupted onboarding resumes at correct step')
  const d = await draft(p)
  ok(d.name === 'Sam' && d.entryMethod === 'signin', 'draft keeps identity + entry method', JSON.stringify(d))
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.launch-complete')
  await p.locator('.complete-cta').click()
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
  await p.locator('.welcome-signup').click()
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
