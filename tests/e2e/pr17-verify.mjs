import { chromium } from 'playwright'
import fs from 'node:fs'

// PR #17 verification — Profile & Settings refinement, navigation icon
// upgrade, focus-timer cleanup. Maps to the spec's numbered checks:
//   1–6 profile avatar, 7 account, 8–17 sign-in dialog, 18–21 appearance,
//   22–24 data & storage, 25–29 danger zone, 30–32 feedback, 33–37 bottom
//   nav icons, 38–41 focus timer, plus the §15 responsive × theme sweep.
// Destructive checks (25–29) run on an isolated page with disposable
// storage; screenshots are captured by pr17-shots.mjs.
const URL = process.env.APP_URL || 'http://localhost:4173'
const KEY = 'zero-job-ready-react-v1'
const PIN = '2026-12-18T06:00:00Z'
const TODAY = '2026-12-18'
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const phasesData = JSON.parse(fs.readFileSync('src/content/curriculum.json', 'utf8'))

let passed = 0
let failed = 0
const ok = (cond, msg, extra) => {
  if (cond) { passed++; console.log(`  ok ${msg}`) }
  else { failed++; console.error(`FAIL ${msg}${extra !== undefined ? ` :: ${JSON.stringify(extra)}` : ''}`) }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const pageErrors = []
const listen = (pg) => {
  pg.on('pageerror', (e) => pageErrors.push(String(e)))
  // Resource-load messages are excluded: the feedback probe intentionally hits
  // the absent /api/feedback endpoint. JS errors still surface via pageerror
  // or non-resource console errors.
  pg.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) pageErrors.push('console: ' + m.text()) })
}
const getState = (pg) => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)
const themeState = (pg) =>
  pg.evaluate(() => {
    const html = document.documentElement
    const sum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
    return {
      theme: html.dataset.theme || '',
      dark: html.classList.contains('dark'),
      bg: sum(getComputedStyle(document.body).backgroundColor),
      fg: sum(getComputedStyle(document.body).color),
    }
  })
// PR #13 theme flow (Settings → Appearance) — same convention as pr13+ suites.
async function setTheme (pg, t) {
  await pg.locator('.profile-trigger').click()
  await pg.waitForSelector('.theme-choice')
  await pg.locator(`.theme-choice button[aria-label="${t === 'light' ? 'Light theme' : 'Charcoal theme'}"]`).click()
  await pg.waitForTimeout(150)
  await pg.locator('.top-back').click()
  await pg.waitForTimeout(150)
  const s = await themeState(pg)
  const wantDark = t === 'dark'
  const good = s.theme === t && s.dark === wantDark && (s.bg >= 384) === !wantDark && (s.fg >= 384) === wantDark
  if (!good) throw new Error(`theme ${t} not applied: ${JSON.stringify(s)}`)
}
const openSettings = async (pg) => {
  await pg.locator('.profile-trigger').click()
  await pg.waitForSelector('.settings-page')
}
const nav = (pg, i) =>
  pg.locator((pg.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()

// ---------------------------------------------------------------------------
const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
listen(p)
p.setDefaultTimeout(8000)
await p.clock.install({ time: new Date(PIN) })
await p.goto(URL)
await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
await p.waitForTimeout(250)
await setTheme(p, 'light')

// ===== Profile (1–6) ========================================================
console.log('PR17 C1–C6 — profile avatar: single control, icon fallback, flow, persistence')
await openSettings(p)
{
  // C1 fallback icon: exactly one profile icon, no camera, no Add photo card
  const g1 = await p.evaluate(() => ({
    icons: document.querySelectorAll('.profile-avatar svg.lucide-user-round').length,
    cameras: document.querySelectorAll('.profile-avatar svg.lucide-camera').length,
    addPhoto: document.body.innerText.includes('Add photo'),
    addPhotoBtn: [...document.querySelectorAll('.settings-profile button, .settings-profile label')].filter((el) => /add photo/i.test(el.textContent)).length,
    photoActions: document.querySelectorAll('.profile-photo-actions').length,
    fileInputs: document.querySelectorAll('.settings-profile input[type=file]').length,
  }))
  ok(g1.icons === 1 && g1.cameras === 0 && !g1.addPhoto && g1.addPhotoBtn === 0 && g1.photoActions === 0 && g1.fileInputs === 1,
    '#1 fallback avatar shows exactly one profile icon; no Camera, no Add Photo card', g1)

  // C2 single upload control: avatar label wraps the only file input
  const g2 = await p.evaluate(() => {
    const avatar = document.querySelector('.profile-avatar')
    const input = avatar?.querySelector('input[type=file]')
    return {
      isLabel: avatar?.tagName === 'LABEL',
      inputInAvatar: !!input,
      aria: input?.getAttribute('aria-label'),
      totalInputs: document.querySelectorAll('.settings-profile input[type=file]').length,
    }
  })
  ok(g2.isLabel && g2.inputInAvatar && g2.aria === 'Change profile photo' && g2.totalInputs === 1,
    '#2 avatar is the single photo control (input labelled "Change profile photo")', g2)

  // C3 clicking the whole avatar opens the file picker
  const [chooser] = await Promise.all([
    p.waitForEvent('filechooser'),
    p.locator('.profile-avatar').click(),
  ])
  ok(!!chooser, '#3 clicking the entire avatar opens the photo-selection flow')

  // C4 image renders inside the same circle
  const png = await p.screenshot()
  await chooser.setFiles({ name: 'me.png', mimeType: 'image/png', buffer: png })
  await p.waitForSelector('.profile-avatar img')
  const g4 = await p.evaluate(() => {
    const a = document.querySelector('.profile-avatar').getBoundingClientRect()
    const i = document.querySelector('.profile-avatar img').getBoundingClientRect()
    const radius = getComputedStyle(document.querySelector('.profile-avatar')).borderRadius
    return { sq: Math.abs(a.width - a.height) < 2, radius, inside: i.left >= a.left - 1 && i.right <= a.right + 1 && i.top >= a.top - 1 && i.bottom <= a.bottom + 1 }
  })
  ok(g4.sq && g4.radius === '50%' && g4.inside, '#4 selected image renders inside the circular avatar', g4)

  // C5 (PR18 §6B): with a photo, clicking the avatar opens the Profile Photo preview.
  await p.locator('.profile-avatar').click()
  await p.waitForSelector('.photo-preview-dialog')
  const g5 = await p.evaluate(() => ({
    inputs: document.querySelectorAll('.photo-preview-dialog input[type=file]').length,
    avatarInputs: document.querySelectorAll('.profile-avatar input[type=file]').length,
    imgs: document.querySelectorAll('.profile-avatar img').length,
    dialogImgs: document.querySelectorAll('.photo-preview-dialog img').length,
    actions: [...document.querySelectorAll('.photo-preview-actions > *')].map((el) => el.textContent.trim()),
    second: document.body.innerText.includes('Add photo'),
  }))
  ok(g5.inputs === 1 && g5.avatarInputs === 0 && g5.imgs === 1 && g5.dialogImgs === 1 && !g5.second &&
     g5.actions.join('|') === 'Upload New|Delete',
    '#5 photo set: avatar opens preview with exactly Upload New + Delete (no inline picker)', g5)
  const [chooser2] = await Promise.all([
    p.waitForEvent('filechooser'),
    p.locator('.photo-upload-action').click(),
  ])
  await chooser2.setFiles({ name: 'me2.png', mimeType: 'image/png', buffer: png })
  await p.waitForTimeout(400)
  ok(await p.locator('.photo-preview-dialog img').count() === 1, '#5 Upload New replaces the photo and the preview updates')
  await p.locator('.photo-preview-dialog .auth-close').click()
  await p.waitForTimeout(150)
  ok(await p.locator('.profile-avatar img').count() === 1 && await p.locator('.photo-preview-dialog').count() === 0,
    '#5 preview closes; avatar shows the updated photo')

  // C6 persistence after reload + validation keeps existing photo
  await p.reload()
  await p.waitForTimeout(300)
  await openSettings(p)
  const persisted = await getState(p)
  ok(await p.locator('.profile-avatar img').count() === 1 && !!persisted.profile.photo,
    '#6 photo persists after reload', { img: await p.locator('.profile-avatar img').count() })
  await p.locator('.profile-avatar').click()
  await p.waitForSelector('.photo-preview-dialog')
  await p.locator('.photo-upload-action input').setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('nope') })
  await p.waitForTimeout(300)
  const g6 = await p.evaluate(() => ({
    err: document.querySelectorAll('.photo-preview-dialog .field-error').length,
    img: document.querySelectorAll('.profile-avatar img').length,
  }))
  ok(g6.err === 1 && g6.img === 1, '#6 invalid file rejected with error; existing photo kept', g6)
  await p.locator('.photo-preview-dialog .auth-close').click()
  await p.waitForTimeout(150)
}

// ===== Account (7) ==========================================================
console.log('PR17 C7 — account subtitle removed, Sign-in options kept')
{
  const g = await p.evaluate(() => ({
    subtitle: document.body.innerText.includes('Learner and Admin access'),
    rows: document.querySelectorAll('.settings-link-row').length,
    rowText: document.querySelector('.settings-link-row')?.innerText.replace(/\s+/g, ' ').trim(),
    smalls: document.querySelectorAll('.settings-link-row small').length,
    heading: [...document.querySelectorAll('.setting-head h2')].some((h) => h.textContent === 'Account'),
  }))
  ok(!g.subtitle && g.rows === 1 && /Sign-in options/.test(g.rowText) && g.smalls === 0 && g.heading,
    '#7 subtitle removed; Account heading + Sign-in options entry kept', g)
  await p.locator('.settings-link-row').click()
  await p.waitForSelector('.auth-dialog')
}

// ===== Sign-in dialog (8–17) ================================================
console.log('PR17 C8–C17 — sign-in dialog: header, selector, providers, admin, close')
{
  // C8 heading exactly "Sign In"
  const title = p.locator('.auth-dialog [data-slot="dialog-title"]')
  ok((await title.textContent()).trim() === 'Sign In', '#8 learner heading is exactly "Sign In"', await title.textContent())

  // C9 arrangement: heading left, close right, aligned, no overlap, no mark/eyebrow
  const g9 = await p.evaluate(() => {
    const dlg = document.querySelector('.auth-dialog')
    const t = dlg?.querySelector('[data-slot="dialog-title"]')?.getBoundingClientRect()
    const c = dlg?.querySelector('.auth-close')?.getBoundingClientRect()
    return {
      mark: !!dlg?.querySelector('.auth-mark'),
      eyebrow: !!dlg?.querySelector('.dialog-eyebrow'),
      left: t && c ? t.left < c.left - 4 : false,
      aligned: t && c ? Math.abs((t.top + t.height / 2) - (c.top + c.height / 2)) <= 8 : false,
      noOverlap: t && c ? t.right <= c.left + 1 : false,
      closeCount: document.querySelectorAll('.auth-close').length,
      closeLabel: document.querySelector('.auth-close')?.getAttribute('aria-label'),
    }
  })
  ok(!g9.mark && !g9.eyebrow && g9.left && g9.aligned && g9.noOverlap && g9.closeCount === 1 && g9.closeLabel === 'Close sign in',
    '#9 heading left / Close right, aligned, no overlap, no opposite-side icon', g9)

  // C10 selector directly below header, both options, Learner selected
  const g10 = await p.evaluate(() => {
    const t = document.querySelector('.auth-dialog [data-slot="dialog-title"]').getBoundingClientRect()
    const row = document.querySelector('.auth-mode-row').getBoundingClientRect()
    const btns = [...document.querySelectorAll('.auth-mode-row button')]
    return {
      below: row.top >= t.bottom - 2,
      texts: btns.map((b) => b.textContent.trim()),
      selected: btns.map((b) => b.classList.contains('selected')),
    }
  })
  ok(g10.below && g10.texts.join(',') === 'Learner,Admin' && g10.selected[0] === true && g10.selected[1] === false,
    '#10 role selector directly below header; Learner selected, both options present', g10)

  // C12 provider order Google → Apple → GitHub (checked while learner visible)
  const providers = await p.locator('.auth-provider').allTextContents()
  ok(providers.length === 3 && /Google$/.test(providers[0].trim()) && /Apple$/.test(providers[1].trim()) && /GitHub$/.test(providers[2].trim()),
    '#12 providers ordered Google, Apple, GitHub', providers)

  // C13 provider styling: consistent dimensions, alignment, icon sizing, spacing
  const g13 = await p.evaluate(() => {
    const els = [...document.querySelectorAll('.auth-provider')]
    const r = els.map((e) => e.getBoundingClientRect())
    const google = els[0]?.querySelector('.google-g')?.getBoundingClientRect()
    const appleSvg = els[1]?.querySelector('svg')?.getAttribute('width')
    const ghSvg = els[2]?.querySelector('svg')?.getAttribute('width')
    const heights = r.map((b) => Math.round(b.height))
    const gaps = [Math.round(r[1].top - r[0].bottom), Math.round(r[2].top - r[1].bottom)]
    return {
      n: els.length, heights, gaps, sameX: r.every((b) => Math.abs(b.left - r[0].left) < 1),
      googleW: google ? Math.round(google.width) : 0, appleSvg, ghSvg,
    }
  })
  ok(g13.n === 3 && g13.heights.every((h) => h === g13.heights[0]) && g13.sameX &&
     g13.gaps[0] === g13.gaps[1] && g13.googleW >= 16 && g13.googleW <= 20 && g13.appleSvg === '17' && g13.ghSvg === '17',
    '#13 provider buttons: equal size/alignment/spacing, consistent icon sizing', g13)

  // C14 removed visible texts (learner view)
  const learnerText = await p.locator('.auth-dialog').innerText()
  const banned = ['Local demo', 'Admin demo', 'Choose a demo sign-in method', 'Provider sign-in is a demo UI', 'Learner sign in', 'Admin sign in']
  ok(banned.every((t) => !learnerText.includes(t)), '#14 demo disclaimer/eyebrow texts removed', banned.filter((t) => learnerText.includes(t)))

  // C15 honest provider behavior: toasts only, no session, no fake success
  const snap = JSON.stringify(await getState(p))
  await p.getByRole('button', { name: 'Sign in with Google' }).click()
  await p.getByText('Demo only — Google authentication is not connected.').waitFor({ timeout: 4000 })
  await p.getByRole('button', { name: 'Sign in with Apple' }).click()
  await p.getByText('Demo only — Apple authentication is not connected.').waitFor({ timeout: 4000 })
  await p.getByRole('button', { name: 'Sign in with GitHub' }).click()
  await p.getByText('Demo only — GitHub authentication is not connected.').waitFor({ timeout: 4000 })
  const g15 = await p.evaluate(() => ({
    body: document.body.innerText,
    dialogStillOpen: !!document.querySelector('.auth-dialog'),
  }))
  ok(g15.dialogStillOpen && JSON.stringify(await getState(p)) === snap &&
     !/Welcome back|Signed in|authentication (succeeded|complete)/i.test(g15.body),
    '#15 provider clicks keep honest demo behavior (toast, no fake auth, no session change)')

  // C16 admin: fields + validation + Continue as admin
  await p.locator('.auth-mode-row button').nth(1).click()
  await p.waitForSelector('#adminEmail')
  const g16a = await p.evaluate(() => ({
    heading: document.querySelector('.auth-dialog [data-slot="dialog-title"]').textContent.trim(),
    selected: [...document.querySelectorAll('.auth-mode-row button')].map((b) => b.classList.contains('selected')),
    password: !!document.querySelector('#adminPassword'),
    submit: document.querySelector('.auth-submit')?.textContent.replace(/\s+/g, ' ').trim(),
  }))
  ok(g16a.heading === 'Sign In' && g16a.selected[1] === true && g16a.selected[0] === false && g16a.password &&
     g16a.submit.startsWith('Continue as admin'),
    '#16 admin mode: heading unchanged, Admin selected, fields + Continue as admin kept', g16a)
  await p.fill('#adminEmail', 'not-an-email')
  await p.fill('#adminPassword', 'x')
  await p.locator('.auth-submit').click()
  await p.waitForTimeout(400)
  const g16b = await p.evaluate(() => ({
    invalid: document.querySelector('#adminEmail').validity.valid === false,
    toast: document.body.innerText.includes('Admin authentication is not connected in this demo.'),
  }))
  ok(g16b.invalid && !g16b.toast, '#16 email validation blocks invalid submit (no toast)', g16b)
  await p.fill('#adminEmail', 'qa@example.org')
  await p.locator('.auth-submit').click()
  await p.getByText('Admin authentication is not connected in this demo.').waitFor({ timeout: 4000 })
  ok(true, '#16 Continue as admin works with valid input (honest not-connected toast)')

  // C17 removed admin texts + close works in both modes
  const adminText = await p.locator('.auth-dialog').innerText()
  const bannedAdmin = ['Admin demo', 'Demo only. Admin access is not connected', 'Do not enter a real password']
  ok(bannedAdmin.every((t) => !adminText.includes(t)), '#17 removed admin disclaimer texts absent', bannedAdmin.filter((t) => adminText.includes(t)))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  const closedAdmin = await p.locator('.auth-dialog').count() === 0
  await p.locator('.settings-link-row').click()
  await p.waitForSelector('.auth-dialog')
  const learnerHeading = (await p.locator('.auth-dialog [data-slot="dialog-title"]').textContent()).trim()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  const closedLearner = await p.locator('.auth-dialog').count() === 0
  ok(closedAdmin && closedLearner && learnerHeading === 'Sign In', '#17 Close/Escape works in both modes; learner reopens as "Sign In"', { closedAdmin, closedLearner, learnerHeading })
}

// ===== Appearance (18–21) ===================================================
console.log('PR17 C18–C21 — compact icon-only appearance selector')
{
  const g18 = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('.theme-choice button')]
    return {
      n: btns.length,
      texts: btns.map((b) => b.textContent.trim()),
      labels: btns.map((b) => b.getAttribute('aria-label')),
      titles: btns.map((b) => b.getAttribute('title')),
      svgs: btns.map((b) => b.querySelectorAll('svg').length),
      pressed: btns.map((b) => b.getAttribute('aria-pressed')),
      focusable: btns.map((b) => { b.focus(); return document.activeElement === b }),
      bgDiff: btns.length === 2 ? getComputedStyle(btns[0]).backgroundColor !== getComputedStyle(btns[1]).backgroundColor : false,
    }
  })
  ok(g18.n === 2 && g18.texts.every((t) => t === '') && g18.labels.join(',') === 'Light theme,Charcoal theme' &&
     g18.titles.every(Boolean) && g18.svgs.every((s) => s === 1) && g18.pressed.includes('true') && g18.pressed.includes('false') &&
     g18.focusable.every(Boolean) && g18.bgDiff,
    '#18 icon-only Light/Charcoal buttons: no visible text, labels+tooltips, selected state, focusable', g18)

  const g19 = await p.evaluate(() => {
    const heads = [...document.querySelectorAll('.setting-head')]
    const head = heads.find((h) => h.querySelector('h2')?.textContent === 'Appearance')
    const group = head?.querySelector('.theme-choice')
    const icon = head?.querySelector('.setting-icon svg')
    const r = group?.getBoundingClientRect()
    const hr = head?.getBoundingClientRect()
    const btns = [...(group?.querySelectorAll('button') || [])].map((b) => b.getBoundingClientRect())
    return {
      sunMoon: !!icon?.classList.contains('lucide-sun-moon'),
      right: r && hr ? r.left > hr.left + 60 : false,
      compact: btns.length === 2 && btns.every((b) => b.width <= 40 && b.height <= 40 && b.width === b.height),
      label: head?.querySelector('h2')?.textContent,
      headBtnOverlap: btns.length === 2 ? btns.every((b) => b.left >= (head.querySelector('h2')?.getBoundingClientRect().right || 0)) : false,
    }
  })
  ok(g19.sunMoon && g19.right && g19.compact && g19.label === 'Appearance' && g19.headBtnOverlap,
    '#19 combined Sun/Moon icon + Appearance label on the left, compact icon buttons on the right', g19)

  // C20 switching + app-wide sync + reload persistence
  const before = await themeState(p)
  await p.locator('.theme-choice button[aria-label="Charcoal theme"]').click()
  await p.waitForTimeout(200)
  const mid = await themeState(p)
  const stateMid = (await getState(p)).theme
  await p.reload()
  await p.waitForTimeout(300)
  const afterReload = await themeState(p)
  ok(before.theme === 'light' && mid.theme === 'dark' && mid.dark && mid.bg < 384 && mid.fg >= 384 && stateMid === 'dark' &&
     afterReload.theme === 'dark' && afterReload.dark,
    '#20 switching updates theme app-wide (data-theme/.dark/body colors) + persists across reload', { before, mid, afterReload })

  // C21 keyboard activation + selected-state contrast (now dark)
  await openSettings(p)
  const g21 = await p.evaluate(() => {
    const light = document.querySelector('.theme-choice button[aria-label="Light theme"]')
    light.focus()
    return { focused: document.activeElement === light }
  })
  await p.keyboard.press('Enter')
  await p.waitForTimeout(200)
  const afterEnter = await themeState(p)
  const contrast = await p.evaluate(() => {
    const b = [...document.querySelectorAll('.theme-choice button')]
    const pressed = b.find((x) => x.getAttribute('aria-pressed') === 'true')
    const rest = b.find((x) => x.getAttribute('aria-pressed') !== 'true')
    const lum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
    const pc = getComputedStyle(pressed).backgroundColor
    const rc = getComputedStyle(rest).backgroundColor
    return { pc, rc, differ: pc !== rc && pc !== 'rgba(0, 0, 0, 0)' }  // PR27 round 3: selected tinted, resting icon bare
  })
  const focusCss = await p.evaluate(() => {
    const texts = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules].map((r) => r.cssText) } catch { return [] } })
    return { avatar: texts.some((t) => t.includes('.profile-avatar:focus-within')), card: texts.some((t) => t.includes('.feedback-card:focus-visible')) }
  })
  ok(g21.focused && afterEnter.theme === 'light' && contrast.differ && focusCss.avatar && focusCss.card,
    '#21 keyboard Enter switches theme; selected state contrasts; focus indicators present', { g21, afterEnter: afterEnter.theme, contrast, focusCss })
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
}

// ===== Data & Storage (22–24) ===============================================
console.log('PR17 C22–C24 — export/import backup')
{
  await openSettings(p)
  const g22a = await p.evaluate(() => {
    const exp = [...document.querySelectorAll('.backup-actions button')].find((b) => /Export JSON backup/.test(b.textContent))
    const imp = document.querySelector('.import-button')
    const er = exp?.getBoundingClientRect(); const ir = imp?.getBoundingClientRect()
    // PR25: preview stacks Export/Import as full-width rows — they must share width, height and left edge.
    return { exp: !!exp, imp: !!imp, sameH: er && ir ? Math.abs(er.height - ir.height) <= 1.5 : false, sameW: er && ir ? Math.abs(er.width - ir.width) <= 2 : false, sameX: er && ir ? Math.abs(er.left - ir.left) <= 2 : false }
  })
  ok(g22a.exp && g22a.imp && g22a.sameH && g22a.sameW && g22a.sameX, '#22 export/import controls present with consistent dimensions/alignment', g22a)
  const dl = p.waitForEvent('download')
  await p.getByRole('button', { name: 'Export JSON backup' }).click()
  const download = await dl
  const filePath = await download.path()
  let json = null
  let parsed = false
  try { json = JSON.parse(fs.readFileSync(filePath, 'utf8')); parsed = true } catch {}
  ok(parsed && json && json.profile && Array.isArray(json.sessions) && Array.isArray(json.notes) && typeof json.topics === 'object' && json.appVersion === 6,
    '#22 Export JSON backup downloads valid JSON with profile/sessions/notes/topics', parsed ? { sessions: json.sessions.length, notes: json.notes.length, appVersion: json.appVersion } : 'unparseable')

  // C23 import accepts the exported file
  const sessionsBefore = (await getState(p)).sessions.length
  await p.locator('.import-button input').setInputFiles(filePath)
  await p.waitForSelector('.import-confirm')
  await p.locator('.import-confirm').click()
  await p.getByText('Backup restored').waitFor({ timeout: 4000 })
  const afterImport = await getState(p)
  ok(afterImport.sessions.length === sessionsBefore && afterImport.profile && Array.isArray(afterImport.notes),
    '#23 Import backup accepts the exported file and restores state', { before: sessionsBefore, after: afterImport.sessions.length })

  // C24 no corruption: curriculum still renders from restored state
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
  await nav(p, 2)
  await p.waitForSelector('.curriculum-accordion, .phase-list, .curriculum-tools')
  const phaseRows = await p.locator('.phase-accordion-item, .phase-card, .phase-list').count()
  ok(phaseRows > 0 && pageErrors.length === 0, '#24 no corruption — curriculum still renders after round trip', { phaseRows })
}

// ===== Feedback (30–32) =====================================================
console.log('PR17 C30–32 — unified feedback card')
{
  await openSettings(p)
  const g30 = await p.evaluate((ver) => {
    const card = document.querySelector('.feedback-card')
    const about = document.querySelector('.about-rows')
    const r = card?.getBoundingClientRect()
    const t = card ? card.textContent.trim() : ''
    const range = document.createRange(); if (card) range.selectNodeContents(card)
    const textRect = range.getBoundingClientRect()
    const buttons = document.querySelectorAll('.about-feedback button').length
    const version = about?.innerText.includes(ver)
    const storage = about ? /localStorage/.test(about.innerText) && /IndexedDB/.test(about.innerText) : false
    return {
      one: buttons === 1 && !!card, t, centered: r && textRect ? Math.abs((textRect.left + textRect.width / 2) - (r.left + r.width / 2)) <= 3 : false,
      arrows: document.querySelectorAll('.about-feedback svg').length, version, storage,
      aboutClean: Boolean(about) && !about.querySelector('.about-feedback'),
      lastPanel: Boolean(document.querySelector('.settings-sections > .setting-panel:last-child .about-feedback')),
    }
  }, PKG.version)
  ok(g30.one && g30.t === 'Give Us Feedback' && g30.centered && g30.arrows === 0 && g30.version && g30.storage && g30.aboutClean && g30.lastPanel,
    '#30 one unified "Give Us Feedback" action as the final section inside the surface (About kept, no extra icons/actions)', g30)

  await p.locator('.feedback-card').click()
  await p.waitForSelector('.feedback-dialog')
  ok(await p.locator('#fb-message').count() === 1 && await p.locator('#fb-email').count() === 1 && await p.locator('.feedback-categories').count() === 1,
    '#30 card opens the existing feedback dialog with its fields')
  // C31 validation preserved
  await p.locator('.feedback-submit').click()
  const err1 = await p.locator('.feedback-dialog .field-error').first().innerText()
  await p.locator('#fb-bug').click()
  await p.locator('.feedback-submit').click()
  const err2 = await p.locator('.feedback-dialog .field-error').first().innerText()
  ok(/category/i.test(err1) && /message/i.test(err2), '#31 field validation preserved (category + message required)', { err1, err2 })
  // C32 honest submission: error without backend, no fake success, values kept
  // intercept the (absent) endpoint so the honest failure is exercised without
  // relying on the static host's 404 logging behavior
  await p.route('**/api/feedback', (route) => route.abort('failed'))
  await p.fill('#fb-message', 'PR17 verification probe.')
  await p.locator('.feedback-submit').click()
  await p.waitForSelector('.feedback-error', { timeout: 6000 })
  const g32 = await p.evaluate(() => ({
    error: document.querySelector('.feedback-error')?.innerText || '',
    success: document.body.innerText.includes('Feedback sent'),
    kept: document.querySelector('#fb-message')?.value.includes('PR17 verification probe'),
    retry: document.querySelectorAll('.feedback-retry').length,
  }))
  ok(/not configured|rejected|reach/i.test(g32.error) && !g32.success && g32.kept && g32.retry === 1,
    '#32 submission fails honestly without backend (no fake success, message kept, retry offered)', g32)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
}

// ===== Focus timer (38, 39, 41) ============================================
console.log('PR17 C38/C39/C41 — focus timer presentation')
{
  await nav(p, 0)
  await p.waitForTimeout(200)
  await p.waitForSelector('.focus-panel')
  const g38 = await p.evaluate(() => {
    const panel = document.querySelector('.focus-panel')
    return {
      head: panel?.querySelector('.focus-head h3')?.textContent,
      time: panel?.querySelector('.focus-time')?.innerText.replace(/\s/g, ''),
      caption: panel?.querySelector('.focus-caption')?.textContent,
      children: [...panel.children].map((c) => c.className.split(' ')[0]),
      durationWords: /45 minutes per session|minutes of timer|45 min/.test(panel?.innerText || ''),
    }
  })
  ok(g38.head === 'Focus session' && g38.time === '45:00' && g38.caption === '' && !g38.durationWords &&
     g38.children.join(',') === 'focus-head,focus-time,focus-caption,focus-controls',
    '#38 idle duration subtitle removed; time display, heading and structure kept', g38)

  await p.locator('.focus-controls button').first().click() // Start focus
  await p.waitForTimeout(150)
  const running = await p.evaluate(() => ({
    caption: document.querySelector('.focus-caption').textContent,
    btn: document.querySelector('.focus-controls button').textContent.trim(),
    time: document.querySelector('.focus-time').innerText.replace(/\s/g, ''),
  }))
  await p.clock.fastForward(60_000) // advance 1 min so the Paused state is reachable
  await p.waitForTimeout(150)
  await p.locator('.focus-controls button').first().click() // Pause focus
  await p.waitForTimeout(150)
  const paused = await p.evaluate(() => ({
    caption: document.querySelector('.focus-caption').textContent,
    btn: document.querySelector('.focus-controls button').textContent.trim(),
  }))
  await p.locator('.focus-controls button').nth(1).click() // Reset
  await p.waitForTimeout(150)
  const reset = await p.evaluate(() => ({
    time: document.querySelector('.focus-time').innerText.replace(/\s/g, ''),
    caption: document.querySelector('.focus-caption').textContent,
  }))
  ok(running.caption === 'In progress' && running.btn === 'Pause focus' && paused.caption === 'Paused' && paused.btn === 'Start focus' &&
     reset.time === '45:00' && reset.caption === '',
    '#39 Start/Pause/Reset + status captions preserved; default duration 45:00', { running, paused, reset })
  const placement = await p.evaluate(() => ({
    inHome: document.querySelectorAll('.focus-panel').length,
    visible: (() => { const el = document.querySelector('.focus-controls'); if (!el) return false; el.scrollIntoView(); const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight })(),
  }))
  ok(placement.inHome === 1 && placement.visible, '#41 focus panel on Home with usable controls', placement)
}

// ===== Bottom nav (33–37) ===================================================
console.log('PR17 C33–C37 — bottom navigation icons')
{
  await p.setViewportSize({ width: 390, height: 780 })
  await p.waitForTimeout(200)
  const g33 = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('.mobile-nav button')]
    return {
      n: btns.length,
      labels: btns.map((b) => b.querySelector('span')?.textContent),
      icons: btns.map((b) => [...b.querySelectorAll('svg')].map((s) => [...s.classList].filter((c) => c !== 'lucide').join('-')).join(',')),
      sizes: btns.map((b) => b.querySelector('svg')?.getAttribute('width')),
      svgsPer: btns.map((b) => b.querySelectorAll('svg').length),
    }
  })
  ok(g33.n === 5 && g33.labels.join(',') === 'Home,Plan,Syllabus,Notes,Progress',
    '#33 five nav items with exact labels and order Home/Plan/Syllabus/Notes/Progress', g33)
  // lucide classes: Home renders as `house`, BarChart3 renders as `chart-column` (installed aliases)
  const expected = ['lucide-house', 'lucide-calendar-days', 'lucide-book-open', 'lucide-notebook-pen', 'lucide-chart-column']
  ok(g33.icons.join('|') === expected.join('|'), '#34 icon mapping Home→Home, Plan→CalendarDays, Syllabus→BookOpen, Notes→NotebookPen, Progress→BarChart3', g33.icons)
  ok(g33.sizes.every((s) => s === '18') && g33.svgsPer.every((s) => s === 1),
    '#37 all icons valid lucide renders, consistent18px, one per item', { sizes: g33.sizes, per: g33.svgsPer })
  ok(!g33.icons.some((i) => i.includes('graduation-cap') || i.includes('activity')),
    '#34 old Syllabus (GraduationCap) and Progress (Activity) icons replaced', g33.icons)

  // C35/C36 active state + routes
  const activeIdx = () => p.evaluate(() => [...document.querySelectorAll('.mobile-nav button')].findIndex((b) => b.classList.contains('active')))
  const currentIdx = () => p.evaluate(() => [...document.querySelectorAll('.mobile-nav button')].findIndex((b) => b.getAttribute('aria-current') === 'page'))
  ok((await activeIdx()) === 0 && (await currentIdx()) === 0, '#35 Home active on load (class + aria-current)')
  for (let i = 0; i < 5; i++) {
    await nav(p, i)
    await p.waitForTimeout(160)
    const a = await activeIdx(); const c = await currentIdx()
    ok(a === i && c === i, `#36 nav item ${i} navigates and marks active`, { a, c })
  }
  await nav(p, 4)
  await p.waitForSelector('.analytics')
  ok(true, '#36 Progress route renders analytics view')
}

// ===== §15 responsive × theme sweep =========================================
console.log('PR17 sweep — light/charcoal × 320/390/768/1280/1440')
{
  const widths = [320, 390, 768, 1280, 1440]
  for (const theme of ['light', 'dark']) {
    await p.setViewportSize({ width: 1440, height: 900 })
    await setTheme(p, theme)
    for (const w of widths) {
      const label = `${theme}/${w}`
      await p.setViewportSize({ width: w, height: w < 500 ? 780 : 900 })
      await p.waitForTimeout(150)
      await nav(p, 0)
      await p.waitForTimeout(150)
      // home: overflow + nav/timer usability
      const home = await p.evaluate(() => ({
        hScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
        navBtns: [...document.querySelectorAll('.mobile-nav button')].map((b) => {
          const r = b.getBoundingClientRect(); const s = b.querySelector('span')?.getBoundingClientRect(); const svg = b.querySelector('svg')
          return { w: Math.round(r.width), labelVisible: !!s && s.width > 0 && s.height > 0, hasSvg: !!svg, text: b.textContent }
        }),
        sideNav: document.querySelectorAll('.side-nav button').length,
      }))
      ok(home.hScroll, `sweep ${label} home: no horizontal overflow`)
      if (w < 940) {
        const ws = home.navBtns.map((b) => b.w)
        ok(home.navBtns.length === 5 && home.navBtns.every((b) => b.labelVisible && b.hasSvg) && Math.max(...ws) - Math.min(...ws) <= 1,
          `sweep ${label} bottom nav: icons+labels readable, equal cells`, home.navBtns)
      } else {
        ok(home.sideNav === 5, `sweep ${label} side nav present with 5 items`, home.sideNav)
      }
      // focus timer usable
      const timer = await p.evaluate(() => {
        const el = document.querySelector('.focus-controls'); if (!el) return { found: false }
        el.scrollIntoView({ block: 'center' })
        const btns = [...el.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: Math.round(r.height) } })
        return { found: true, inView: btns.every((b) => b.top >= 0 && b.bottom <= window.innerHeight), h: btns[0]?.h }
      })
      ok(timer.found && timer.inView && timer.h >= 36, `sweep ${label} focus timer controls usable`, timer)
      // settings geometry
      await openSettings(p)
      await p.locator('.theme-choice').scrollIntoViewIfNeeded().catch(() => {})
      const g = await p.evaluate(() => {
        const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } }
        const cards = [...document.querySelectorAll('.danger-card')].map(rect)
        const fb = document.querySelector('.feedback-card')
        const fbParent = fb?.parentElement
        const avatar = rect(document.querySelector('.profile-avatar'))
        const head = [...document.querySelectorAll('.setting-head')].find((h) => h.querySelector('h2')?.textContent === 'Appearance')
        const hr = rect(head)
        const tb = [...document.querySelectorAll('.theme-choice button')].map(rect)
        const pressed = [...document.querySelectorAll('.theme-choice button')]
        const lum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
        const pc = pressed.length === 2 ? [getComputedStyle(pressed[0]).backgroundColor, getComputedStyle(pressed[1]).backgroundColor] : []
        return {
          hScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
          cards,
          fbCentered: fb && fbParent ? Math.abs((rect(fb).x + rect(fb).w / 2) - (rect(fbParent).x + rect(fbParent).w / 2)) <= 4 : false,
          avatar,
          themeInVp: tb.length === 2 && tb.every((b) => b.x >= 0 && b.x + b.w <= window.innerWidth + 1),
          themeRight: tb.length === 2 && hr ? tb[0].x > hr.x + 60 : false,
          themeCompact: tb.length === 2 && tb.every((b) => b.w <= 40 && b.h <= 40),
          themeContrast: pc.length === 2 && pc[0] !== pc[1] && ((pc[0] === 'rgba(0, 0, 0, 0)') !== (pc[1] === 'rgba(0, 0, 0, 0)')) && Math.max(lum(pc[0]), lum(pc[1])) > 0,  // round 3: one bare, one tinted
        }
      })
      ok(g.hScroll, `sweep ${label} settings: no horizontal overflow`)
      ok(g.cards.length === 2, `sweep ${label} danger: two cards`, g.cards.length)
      if (w >= 768) {
        ok(g.cards[0] && g.cards[1] && Math.abs(g.cards[0].y - g.cards[1].y) < 6 && g.cards[1].x > g.cards[0].x + 40 &&
           Math.abs(g.cards[0].w - g.cards[1].w) <= Math.max(30, g.cards[0].w * 0.35),
          `sweep ${label} danger: cards side-by-side and balanced`, g.cards)
      } else {
        ok(g.cards[0] && g.cards[1] && g.cards[1].y >= g.cards[0].y + g.cards[0].h - 6,
          `sweep ${label} danger: cards stack naturally (no clipping)`, g.cards)
      }
      ok(g.fbCentered, `sweep ${label} feedback card centered`)
      ok(g.avatar && g.avatar.w >= 40 && Math.abs(g.avatar.w - g.avatar.h) < 2, `sweep ${label} avatar target ≥40px`, g.avatar)
      ok(g.themeInVp && g.themeRight && g.themeCompact && g.themeContrast,
        `sweep ${label} appearance: compact controls in viewport, right of label, selected state contrasts`, { g })
      // auth dialog fits + header never overlaps
      await p.locator('.settings-link-row').click()
      await p.waitForSelector('.auth-dialog')
      const dlg = await p.evaluate(() => {
        const d = document.querySelector('.auth-dialog').getBoundingClientRect()
        const t = document.querySelector('.auth-dialog [data-slot="dialog-title"]').getBoundingClientRect()
        const c = document.querySelector('.auth-close').getBoundingClientRect()
        return {
          fits: d.left >= -1 && d.right <= window.innerWidth + 1 && d.top >= -1 && d.bottom <= window.innerHeight + 1,
          noOverlap: t.right <= c.left + 1,
          closeIn: c.right <= d.right + 1 && c.left >= d.left - 1,
          providers: [...document.querySelectorAll('.auth-provider')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= d.left - 1 && r.right <= d.right + 1 }),
        }
      })
      ok(dlg.fits && dlg.noOverlap && dlg.closeIn && dlg.providers, `sweep ${label} sign-in dialog fits viewport, header/close/providers contained`, dlg)
      await p.keyboard.press('Escape')
      await p.waitForTimeout(120)
      await p.locator('.top-back').click()
      await p.waitForTimeout(120)
    }
  }
  await p.setViewportSize({ width: 1440, height: 900 })
}

// ===== Danger Zone (25–29) — isolated page, disposable storage =============
console.log('PR17 C25–C29 — danger zone (isolated browser storage)')
{
  const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  listen(p2)
  p2.setDefaultTimeout(8000)
  await p2.clock.install({ time: new Date(PIN) })
  await p2.goto(URL)
  await p2.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p2.reload(); await p2.waitForSelector('.home-screen')
  await p2.waitForTimeout(250)
  // seed progress + a completed session (disposable storage only, real curriculum codes)
  const seedCodes = phasesData.find((x) => !x.extension).modules.flatMap((m) => m.topics.map((t) => t.code)).slice(0, 3)
  await p2.evaluate(({ key, today, codes }) => {
    const state = JSON.parse(localStorage.getItem(key))
    state.topics = { ...state.topics }
    for (const c of codes) state.topics[c] = 'done'
    state.sessions = [...state.sessions, {
      id: 'pr17-sess', title: 'PR17 seed', date: today, startTime: '09:00', minutes: 30, actualMinutes: 30,
      done: true, status: 'completed', custom: true, createdAt: Date.now(), updatedAt: Date.now(),
    }]
    localStorage.setItem(key, JSON.stringify(state))
  }, { key: KEY, today: TODAY, codes: seedCodes })
  await p2.reload()
  await p2.waitForTimeout(250)
  // create a note through the UI (survives progress reset, cleared by Reset All)
  await nav(p2, 3)
  await p2.getByRole('button', { name: 'Create Note' }).click()
  await p2.waitForSelector('#noteTitle')
  await p2.fill('#noteTitle', 'PR17 scope note')
  await p2.fill('#noteBody', 'Must survive a progress-only reset.')
  await p2.getByRole('button', { name: 'Save note' }).click()
  await p2.waitForTimeout(300)
  const seeded = await getState(p2)
  ok(seeded.notes.length === 1 && Object.values(seeded.topics).filter((v) => v === 'done').length >= 3,
    'C25 setup: isolated storage seeded with topics + note', { notes: seeded.notes.length })

  await openSettings(p2)
  // C25 layout + exact labels
  const g25 = await p2.evaluate(() => {
    const heading = [...document.querySelectorAll('.setting-head h2')].find((h) => h.textContent === 'Danger Zone')
    const cards = [...document.querySelectorAll('.danger-card')]
    return {
      heading: !!heading,
      n: cards.length,
      buttons: cards.map((c) => [...c.querySelectorAll('button')].map((b) => b.textContent.trim())),
      titles: cards.map((c) => c.querySelector('small')?.textContent.trim()),
      paragraphs: cards.map((c) => c.querySelectorAll('p, .field-error').length),
      sameRow: cards.length === 2 ? Math.abs(cards[0].getBoundingClientRect().y - cards[1].getBoundingClientRect().y) < 6 : false,
      x: cards.length === 2 ? cards[1].getBoundingClientRect().x > cards[0].getBoundingClientRect().x : false,
    }
  })
  ok(g25.heading && g25.n === 2 &&
     g25.buttons[0].join(',') === 'Reset Learning Progress' && g25.buttons[1].join(',') === 'Reset All' &&
     g25.buttons.every((b) => b.length === 1) &&
     g25.titles.every((t, i) => t && t !== g25.buttons[i][0]) &&
     g25.paragraphs.every((n) => n === 0) && g25.sameRow && g25.x,
    '#25 Danger Zone: heading + two side-by-side cards, exact labels, one action each, no duplicate titles/paragraphs', g25)

  // C26 confirmation: cancel preserves, confirm executes existing handler
  await p2.getByRole('button', { name: 'Reset Learning Progress' }).click()
  await p2.waitForSelector('.reset-confirm-dialog')
  const c1 = await p2.evaluate(() => ({
    title: document.querySelector('.reset-confirm-dialog [data-slot="dialog-title"], .reset-confirm-dialog h2')?.textContent,
    cancel: [...document.querySelectorAll('.reset-confirm-dialog button')].some((b) => b.textContent.includes('Keep my data')),
    confirm: [...document.querySelectorAll('.reset-confirm-dialog button')].some((b) => /Confirm progress reset/.test(b.textContent)),
  }))
  ok(c1.title === 'Reset learning progress?' && c1.cancel && c1.confirm, '#26 progress-reset confirmation dialog intact (cancel + confirm)', c1)
  await p2.getByRole('button', { name: 'Keep my data' }).click()
  await p2.waitForTimeout(200)
  const afterCancel = await getState(p2)
  ok(Object.values(afterCancel.topics).filter((v) => v === 'done').length >= 3 && afterCancel.notes.length === 1,
    '#26 cancel keeps data untouched')
  // confirm progress reset
  await p2.getByRole('button', { name: 'Reset Learning Progress' }).click()
  await p2.waitForSelector('.reset-confirm-dialog')
  await p2.locator('.reset-confirm-dialog .danger-confirm').click()
  await p2.waitForTimeout(350)
  const afterRlp = await getState(p2)
  const rlp = {
    topicsDone: Object.values(afterRlp.topics).filter((v) => v === 'done').length,
    notesKept: afterRlp.notes.length,
    profileKept: !!afterRlp.profile,
    seedSessionGone: !afterRlp.sessions.some((s) => s.id === 'pr17-sess'),
  }
  ok(rlp.topicsDone === 0 && rlp.notesKept === 1 && rlp.profileKept && rlp.seedSessionGone,
    '#27 Reset Learning Progress clears progress only (notes/profile kept) in isolated storage', rlp)

  // C28 Reset All via its own handler
  await openSettings(p2)
  await p2.getByRole('button', { name: 'Reset All' }).click()
  await p2.waitForSelector('.reset-confirm-dialog')
  const c2 = await p2.evaluate(() => ({
    title: document.querySelector('.reset-confirm-dialog [data-slot="dialog-title"], .reset-confirm-dialog h2')?.textContent,
    confirm: [...document.querySelectorAll('.reset-confirm-dialog button')].some((b) => /Confirm workspace reset/.test(b.textContent)),
  }))
  ok(c2.title === 'Reset entire workspace?' && c2.confirm, '#28 workspace-reset confirmation dialog intact', c2)
  await p2.locator('.reset-confirm-dialog .danger-confirm').click()
  await p2.waitForSelector('.launch-welcome', { timeout: 5000 })
  const blank = await getState(p2)
  const blankOk = blank.notes.length === 0 && blank.sessions.length === 0 && Object.keys(blank.topics).length === 0 && !blank.profile.name
  ok(blankOk, '#28 Reset All clears the full workspace (welcome screen + blank persisted state)',
    { notes: blank.notes.length, sessions: blank.sessions.length, topics: Object.keys(blank.topics).length })

  // C29 scope separation evidence
  ok(rlp.notesKept === 1 && blank.notes.length === 0 && blank.sessions.length === 0,
    '#29 reset scopes remain separate: progress reset kept notes; Reset All removed them',
    { rlpNotes: rlp.notesKept, blankNotes: blank.notes.length, blankSessions: blank.sessions.length })
  await p2.close()
}

// ===== Focus-session recording (40) — isolated page =========================
console.log('PR17 C40 — focus session recording preserved')
{
  const p3 = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  listen(p3)
  p3.setDefaultTimeout(8000)
  await p3.clock.install({ time: new Date(PIN) })
  await p3.goto(URL)
  await p3.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p3.reload(); await p3.waitForSelector('.home-screen')
  await p3.waitForTimeout(250)
  await p3.locator('.focus-controls button').first().click() // Start focus
  await p3.clock.fastForward(45 * 60 * 1000 + 2000)
  await p3.getByText('Focus session complete').waitFor({ timeout: 5000 })
  const st = await getState(p3)
  const rec = st.sessions.find((s) => s.title === 'Focus session')
  const caption = await p3.locator('.focus-caption').textContent()
  ok(!!rec && rec.actualMinutes === 45 && rec.done === true && caption === 'Session complete',
    '#40 focus-session recording + completion state preserved (45 min logged on completion)',
    { rec: rec ? { minutes: rec.actualMinutes, done: rec.done } : null, caption })
  await p3.close()
}

ok(pageErrors.length === 0, 'no page errors across the whole run', pageErrors)
await browser.close()
console.log(`\npr17-verify: ${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
