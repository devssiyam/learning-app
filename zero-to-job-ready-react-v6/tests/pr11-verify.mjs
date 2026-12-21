import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// PR #11 targeted verification: onboarding flow, profile photo, Profile screen,
// feedback integration boundary, legacy compatibility, responsive sweep.
const BASE = process.env.APP_URL || 'http://localhost:4173'
const PKG = JSON.parse(fs.readFileSync(new globalThis.URL('../package.json', import.meta.url), 'utf8'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0
let failures = 0
const pageErrors = []
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}

async function newPage(width = 1280, height = 900, { clock = false } = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => pageErrors.push(String(e)))
  if (clock) await p.clock.install({ time: new Date('2026-12-16T06:00:00Z') })
  await p.goto(BASE)
  return p
}
const nav = (p, i) => p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()
const setTheme = async (p, t) => { await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), t); await p.waitForTimeout(80) }
const noHScroll = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1')))
const draft = p => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-onboarding-draft-v1') || 'null'))

// ---------- A. Onboarding ----------
console.log('== onboarding entry & steps ==')
for (const theme of ['dark', 'light']) {
  const p = await newPage()
  await setTheme(p, theme)
  await p.waitForSelector('.first-launch-panel')
  const entry = await p.evaluate(() => ({
    choices: document.querySelectorAll('.welcome-choice').length,
    primary: document.querySelector('.welcome-choice.primary')?.textContent || '',
    demo: document.body.innerText.includes('Start demo'),
    skip: document.querySelectorAll('.skip-setup-link').length,
    h1: document.querySelector('.welcome-copy h1')?.textContent,
  }))
  ok(entry.choices === 2 && /Create account/.test(entry.primary) && !entry.demo, `${theme} exactly two entry actions, Create account primary`, JSON.stringify(entry))
  ok(entry.skip === 1, `${theme} skip link preserved`)
  ok(entry.h1 === 'Plan your learning week.', `${theme} entry heading kept`, entry.h1)
  // validation: name required
  await p.locator('.welcome-choice.primary').click()
  await p.locator('.onboarding-next').click()
  ok(await p.locator('.onboarding-errors[role=alert]').count() === 1, `${theme} name validation blocks step 1`)
  await p.fill('#onboardName', 'Ada Lovelace')
  ok(await p.locator('#onboardPhoto').count() === 1, `${theme} photo input in step 1`)
  await p.locator('.onboarding-next').click()
  ok((await p.locator('.onboarding-progress').innerText()).includes('STEP 2 OF 4') && (await p.locator('.onboarding-progress').innerText()).includes('Learning preferences'), `${theme} step 2 = Learning preferences`)
  const tracks = await p.evaluate(() => {
    const main = document.querySelector('.track-pick [role=checkbox]')
    return {
      picks: document.querySelectorAll('.track-pick').length,
      mainLocked: !!main && (main.getAttribute('aria-disabled') === 'true' || main.hasAttribute('disabled') || main.hasAttribute('data-disabled')),
      allocs: document.querySelectorAll('.track-allocation input').length,
    }
  })
  ok(tracks.picks === 5 && tracks.mainLocked === true && tracks.allocs >= 4, `${theme} tracks + allocation from existing model`, JSON.stringify(tracks))
  await p.locator('.onboarding-next').click()
  ok((await p.locator('.onboarding-progress').innerText()).includes('Study preferences'), `${theme} step 3 = Study preferences`)
  // day validation
  for (let i = 0; i < 7; i++) {
    const btn = p.locator('.onboard-days button').nth(i)
    if ((await btn.getAttribute('aria-pressed')) === 'true') await btn.click()
  }
  await p.locator('.onboarding-next').click()
  ok((await p.locator('.onboarding-errors').innerText()).includes('study day'), `${theme} empty days blocked`)
  await p.locator('.onboard-days button').nth(1).click()
  await p.locator('.onboarding-next').click()
  ok((await p.locator('.onboarding-progress').innerText()).includes('Review & start'), `${theme} step 4 = Review & start`)
  const summary = await p.locator('.summary-rows').innerText()
  ok(/39-week core/.test(summary) && /Full-Stack Development/.test(summary) && /Mon/.test(summary), `${theme} summary shows real selections`, summary.slice(0, 80))
  await p.locator('.onboarding-next').click() // Start learning
  await p.waitForSelector('.app-shell')
  const st = await state(p)
  ok(st.onboardingComplete === true && st.profile.name === 'Ada Lovelace', `${theme} onboarding persisted`)
  ok(st.profile.dailyMinutes === 180 && st.profile.availableDays.includes(1), `${theme} study prefs map to existing model`)
  ok(st.profile.trackAllocation.fullstack === 60 && st.profile.activeTracks.includes('fullstack'), `${theme} tracks + allocation persisted`)
  ok(await draft(p) === null, `${theme} draft cleared after confirm`)
  // returning user: no onboarding repeat
  await p.reload()
  await p.waitForSelector('.app-shell')
  ok(await p.locator('.first-launch-panel').count() === 0, `${theme} returning user skips onboarding`)
  await p.close()
}

console.log('== sign-in entry & draft resume ==')
{
  const p = await newPage()
  await p.locator('.welcome-choice:not(.primary)').click()
  await p.fill('#onboardName', 'Sam')
  await p.locator('.onboarding-next').click() // -> step2
  await p.reload()
  ok((await p.locator('.onboarding-progress').innerText()).includes('STEP 2 OF 4'), 'draft resumes at same step')
  const d = await draft(p)
  ok(d.name === 'Sam' && d.entryMethod === 'signin', 'draft keeps name + entry method', JSON.stringify(d && { n: d.name, e: d.entryMethod }))
  // finish sign-in path
  for (let i = 0; i < 3; i++) await p.locator('.onboarding-next').click()
  await p.waitForSelector('.app-shell')
  ok((await state(p)).profile.entryMethod === 'signin', 'sign-in path records entryMethod signin')
  await p.close()
}

// ---------- B. Photo ----------
console.log('== profile photo ==')
{
  const p = await newPage()
  await p.locator('.skip-setup-link').click()
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  const png = await p.screenshot()
  await p.locator('.profile-avatar input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png })
  await p.waitForSelector('.profile-avatar img')
  const info = await p.evaluate(async () => {
    const data = JSON.parse(localStorage.getItem('zero-job-ready-react-v1')).profile.photo
    const img = new Image(); img.src = data; await img.decode()
    return { jpeg: data.startsWith('data:image/jpeg'), bytes: data.length, w: img.width, h: img.height }
  })
  ok(info.jpeg && info.w === 256 && info.h === 256 && info.bytes < 40000, 'photo resized/compressed to 256px jpeg', JSON.stringify(info))
  await p.reload()
  await p.waitForSelector('.app-shell')
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  ok(await p.locator('.profile-avatar img').count() === 1, 'photo persists after refresh')
  await nav(p, 2)
  await p.waitForTimeout(150)
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  ok(await p.locator('.profile-avatar img').count() === 1, 'photo persists after navigation')
  // PR18 §6B: with a photo, the avatar opens the Profile Photo preview dialog.
  await p.locator('.profile-avatar').click()
  await p.waitForSelector('.photo-preview-dialog')
  await p.locator('.photo-upload-action input').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('nope') })
  await p.waitForTimeout(150)
  ok(await p.locator('.photo-preview-dialog .field-error').count() === 1 && await p.locator('.profile-avatar img').count() === 1, 'invalid file rejected in preview, photo kept')
  // Delete requires the explicit confirmation step.
  await p.locator('.photo-preview-actions .danger-outline').click()
  await p.waitForSelector('.photo-preview-confirm')
  ok((await p.locator('.photo-preview-confirm').innerText()).includes('Delete this profile photo?'), 'delete asks for confirmation')
  await p.locator('.photo-preview-confirm .secondary-action').click()
  await p.waitForTimeout(150)
  ok(await p.locator('.profile-avatar img').count() === 1 && !!(await state(p)).profile.photo, 'cancel keeps the photo')
  await p.locator('.photo-preview-actions .danger-outline').click()
  await p.waitForSelector('.photo-preview-confirm')
  await p.locator('.photo-preview-confirm .danger-outline').click()
  await p.waitForTimeout(150)
  ok(await p.locator('.photo-preview-dialog').count() === 0, 'confirm closes the preview')
  ok(await p.locator('.profile-avatar img').count() === 0 && !(await state(p)).profile.photo, 'confirmed delete clears photo everywhere')
  ok((await p.locator('.profile-avatar').innerText()).trim().length > 0 || await p.locator('.profile-avatar svg').count() === 1, 'initials/icon fallback')
  await p.close()
}

// ---------- C. Profile screen ----------
console.log('== profile screen ==')
{
  const p = await newPage()
  await p.locator('.skip-setup-link').click()
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  ok((await p.locator('.page-name h1').textContent()) === 'Profile', 'centered title is Profile')
  const heads = (await p.locator('.setting-head h2').allTextContents()).sort()
  const expected = ['Account', 'Appearance', 'Data & Storage', 'Danger Zone', 'About'].sort()
  ok(JSON.stringify(heads) === JSON.stringify(expected), 'exact section set', JSON.stringify(heads))
  const removed = await p.evaluate(() => ({
    prefs: [...document.querySelectorAll('.setting-head h2')].some(h => /preferences/i.test(h.textContent)),
    nameEditor: !!document.querySelector('#profileName'),
    since: document.body.innerText.includes('Learning since'),
    localOnly: document.body.innerText.includes('Local only demo'),
    yourProfile: document.body.innerText.includes('Your Profile'),
    dupButtons: [...document.querySelectorAll('.account-method-actions button')].length,
  }))
  ok(!removed.prefs && !removed.nameEditor && !removed.since && !removed.localOnly && !removed.yourProfile && removed.dupButtons === 0, 'duplicate preference/account chrome removed', JSON.stringify(removed))
  ok(await p.locator('.settings-link-row').count() === 1, 'single Sign-in options entry')
  await p.locator('.settings-link-row').click()
  await p.waitForSelector('.auth-dialog')
  const roles = await p.locator('.auth-mode-row button').allTextContents()
  ok(roles.length === 2 && roles[0].includes('Learner') && roles[1].includes('Admin'), 'Learner/Admin roles preserved', JSON.stringify(roles))
  await p.locator('.auth-mode-row button').nth(1).click()
  ok(await p.locator('#adminEmail').count() === 1, 'Admin access reachable via role selection')
  await p.keyboard.press('Escape')
  // appearance instant + persisted
  const before = (await state(p)).theme
  await p.locator('.theme-choice button[aria-pressed="false"]').click()
  await p.waitForTimeout(150)
  const after = await p.evaluate(() => document.documentElement.dataset.theme)
  ok(after !== before && (await state(p)).theme === after, 'appearance switches instantly and persists')
  await p.reload()
  await p.waitForSelector('.app-shell')
  ok(await p.evaluate(() => document.documentElement.dataset.theme) === after, 'theme persists after refresh')
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  // about: dynamic version + actual storage + feedback action
  const about = await p.locator('.about-rows').innerText()
  ok(about.includes(PKG.version), `version read from package.json (${PKG.version})`)
  ok(/localStorage/.test(about) && /IndexedDB/.test(about), 'storage reflects actual implementation', about.replace(/\n/g, ' | '))
  ok(await p.locator('.about-feedback button').count() === 1, 'Give us feedback action present')
  // import confirmation carries backup limitations; cancel keeps data
  const nameBefore = (await state(p)).profile.name
  await p.locator('.import-button input').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ profile: { name: 'Restored' }, sessions: [], notes: [] })) })
  await p.waitForSelector('.import-confirm')
  const dlg = await p.locator('.reset-confirm-dialog').innerText()
  ok(/PDF files are not included/.test(dlg) && /Export a backup first/.test(dlg), 'backup limitations live in confirm dialog')
  await p.locator('.reset-confirm-dialog button, .reset-confirm-dialog [role=button]').first().click() // Cancel
  await p.waitForTimeout(150)
  ok((await state(p)).profile.name === nameBefore, 'cancel keeps existing data')
  await p.locator('.import-button input').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ profile: { name: 'Restored' }, sessions: [], notes: [] })) })
  await p.waitForSelector('.import-confirm')
  await p.locator('.import-confirm').click()
  await p.waitForTimeout(250)
  ok((await state(p)).profile.name === 'Restored', 'confirm applies import')
  await p.close()
}

// ---------- D. Feedback ----------
console.log('== feedback integration boundary ==')
{
  const p = await newPage()
  await p.locator('.skip-setup-link').click()
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  await p.locator('.about-feedback button').click()
  await p.waitForSelector('.feedback-dialog')
  // validation
  await p.locator('.feedback-submit').click()
  ok((await p.locator('.feedback-error, .field-error').first().innerText()).includes('category'), 'category required')
  await p.locator('#fb-bug').click()
  await p.locator('.feedback-submit').click()
  ok((await p.locator('.field-error').innerText()).includes('message'), 'message required')
  // network failure keeps values + retry
  await p.route('**/api/feedback', route => route.abort('failed'))
  await p.fill('#fb-message', 'The chart tooltip clips at 320px.')
  await p.fill('#fb-email', 'ada@example.com')
  await p.locator('.feedback-submit').click()
  await p.waitForSelector('.feedback-error')
  ok(/kept below|reach/i.test(await p.locator('.feedback-error').innerText()), 'network failure shows actionable error')
  ok((await p.locator('#fb-message').inputValue()).includes('tooltip clips'), 'failed submission never silently discarded')
  ok(await p.locator('.feedback-retry').count() === 1, 'retry offered')
  // duplicate prevention: delayed acceptance, double click -> one request
  let requests = 0
  await p.unroute('**/api/feedback')
  await p.route('**/api/feedback', async route => {
    requests++
    await new Promise(r => setTimeout(r, 400))
    await route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' })
  })
  await p.locator('.feedback-submit').click()
  await p.locator('.feedback-submit').click({ force: true }).catch(() => {})
  await p.waitForSelector('.feedback-dialog:has-text("Feedback sent")', { timeout: 5000 })
  ok(requests === 1, 'duplicate submissions prevented while pending', `requests=${requests}`)
  ok(/accepted your submission/i.test(await p.locator('.feedback-dialog').innerText()), 'success shown only after server acceptance')
  await p.keyboard.press('Escape')
  // no local retention of feedback payloads
  const stored = await p.evaluate(() => Object.keys(localStorage).filter(k => /feedback/i.test(k)))
  ok(stored.length === 0, 'feedback not stored in localStorage', JSON.stringify(stored))
  await p.close()
}
// honest failure without any endpoint (real 404 from static host)
{
  const p = await newPage()
  await p.locator('.skip-setup-link').click()
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  await p.locator('.about-feedback button').click()
  await p.waitForSelector('.feedback-dialog')
  await p.locator('#fb-suggestion').click()
  await p.fill('#fb-message', 'Add dark-mode export.')
  await p.locator('.feedback-submit').click()
  await p.waitForSelector('.feedback-error', { timeout: 6000 })
  const err = await p.locator('.feedback-error').innerText()
  ok(/not configured|rejected|reach/i.test(err), 'unconfigured deployment fails honestly (no fake success)', err.slice(0, 70))
  await p.close()
}

// ---------- E. Legacy compatibility ----------
console.log('== legacy state compatibility ==')
{
  const p = await newPage()
  await p.locator('.skip-setup-link').click()
  // simulate a pre-PR11 workspace: no photo, demo entry, full preferences
  await p.evaluate(() => {
    const KEY = 'zero-job-ready-react-v1'
    const s = JSON.parse(localStorage.getItem(KEY))
    s.profile = { ...s.profile, name: 'Legacy Learner', entryMethod: 'demo', dailyMinutes: 240, availableDays: [1, 3, 5], activeTracks: ['fullstack', 'dsa'], trackAllocation: { fullstack: 70, dsa: 30, 'generative-ai': 0, 'system-design': 0, career: 0 }, pausedTracks: ['generative-ai', 'system-design', 'career'] }
    delete s.profile.photo
    localStorage.setItem(KEY, JSON.stringify(s))
  })
  await p.reload()
  await p.waitForSelector('.app-shell')
  ok(await p.locator('.first-launch-panel').count() === 0, 'existing user not forced through new onboarding')
  const st = await state(p)
  ok(st.profile.dailyMinutes === 240 && st.profile.availableDays.join() === '1,3,5' && st.profile.activeTracks.join() === 'fullstack,dsa', 'saved preferences untouched by Profile changes', JSON.stringify(st.profile.availableDays))
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.settings-page')
  ok(await p.locator('.profile-avatar img').count() === 0, 'no photo -> no img (initials fallback)')
  ok((await p.locator('.profile-identity h2').textContent()) === 'Legacy Learner', 'legacy name shown')
  ok((await p.locator('.about-rows').innerText()).includes(PKG.version), 'about intact for legacy user')
  await p.close()
}

// ---------- F. Responsive sweep ----------
console.log('== responsive sweep (320→1440, both themes) ==')
const WIDTHS = [320, 360, 390, 430, 768, 1024, 1280, 1440]
for (const theme of ['dark', 'light']) {
  for (const w of WIDTHS) {
    const label = `${w}-${theme}`
    const p = await newPage(w, 844)
    await setTheme(p, theme)
    // onboarding entry
    ok(await noHScroll(p), `${label} entry no h-scroll`)
    const overflow = await p.evaluate(() => {
      const el = document.querySelector('.first-launch-panel')
      return el.scrollWidth <= el.clientWidth + 1
    })
    ok(overflow, `${label} entry panel fits`)
    await p.locator('.welcome-choice.primary').click()
    await p.fill('#onboardName', 'Ada')
    await p.locator('.onboarding-next').click() // step2
    ok(await noHScroll(p), `${label} step2 no h-scroll`)
    await p.locator('.onboarding-next').click() // step3
    await p.locator('.onboarding-next').click() // step4
    ok(await noHScroll(p), `${label} review step no h-scroll`)
    await p.locator('.onboarding-next').click() // start
    await p.waitForSelector('.app-shell')
    // profile
    await p.locator('.profile-trigger').click()
    await p.waitForSelector('.settings-page')
    ok(await noHScroll(p), `${label} profile no h-scroll`)
    const headsOk = await p.evaluate(() => document.querySelectorAll('.setting-head h2').length === 5)
    ok(headsOk, `${label} profile sections intact`)
    // feedback dialog fits
    await p.locator('.about-feedback button').click()
    await p.waitForSelector('.feedback-dialog')
    const box = await p.locator('.feedback-dialog').boundingBox()
    const fits = box && box.x >= -1 && box.y >= -1 && box.x + box.width <= w + 1
    ok(fits, `${label} feedback dialog within viewport`, JSON.stringify(box))
    await p.keyboard.press('Escape')
    await p.close()
  }
}

await browser.close()
if (pageErrors.length) {
  console.log('PAGE ERRORS:', [...new Set(pageErrors)])
  failures += pageErrors.length
}
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
