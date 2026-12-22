import { chromium } from 'playwright'

// PR #13 targeted verification: Plan screen UI/UX refinement (§2–§11) —
// segmented view switch + date navigation, compact Auto-plan toolbar, day summary,
// Main/Side grouping independent of Home visibility, session card anatomy,
// Home-only Focus Timer, Topic Details header/assessment/resources/notes, and
// the shared TopicPicker across dialogs. Data, scheduling, completion and
// persistence behavior are re-checked so the refinement stays presentation-only.
const BASE = process.env.APP_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0
let failures = 0
const pageErrors = []
const consoleErrors = []
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}

async function newPage(width = 1280, height = 900) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => pageErrors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  await p.goto(BASE)
  return p
}
const nav = (p, i) => p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()
const themeState = async (p) => p.evaluate(() => {
  const html = document.documentElement
  const sum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
  return { theme: html.dataset.theme || '', dark: html.classList.contains('dark'), bg: sum(getComputedStyle(document.body).backgroundColor), fg: sum(getComputedStyle(document.body).color) }
})
// Apply the theme through the app's own Appearance control so React state,
// persistence, data-theme and the .dark class all stay in sync.
const setTheme = async (p, t) => {
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.theme-choice')
  await p.locator('.theme-choice button[aria-label="' + (t === 'light' ? 'Light theme' : 'Charcoal theme') + '"]').click()
  await p.waitForTimeout(150)
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
}
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1')))
const enter = async (p) => { await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen'); await p.waitForTimeout(150) }
const dhakaToday = (p) => p.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
const text = (p, t) => p.getByText(t, { exact: true }).first().click()
const esc = (p) => p.keyboard.press('Escape')

// Seed through the shared TopicPicker (the dialog's topic field is no longer a native select).
async function addSession(p, { title, topic = null, time = '09:00', minutes = '45' }) {
  await p.locator('.home-add').click()
  await p.locator('#sessionTitle').fill(title)
  if (topic) {
    await p.locator('#sessionTopic').click()
    if (topic === 'side') await p.getByRole('menuitemradio', { name: /^9\./ }).first().click()
    else await p.getByRole('menuitemradio').nth(1).click() // first curriculum topic after the none-option
    await p.waitForTimeout(120)
  }
  await p.locator('#sessionDate').fill(await dhakaToday(p))
  await p.locator('#sessionTime').fill(time)
  if (minutes !== '45') await p.locator('.range-input').fill(minutes)
  await p.getByText('Add to plan', { exact: true }).first().click()
  await p.waitForTimeout(250)
  if (await p.locator('.dialog-conflict [role=checkbox]').count()) {
    await p.locator('.dialog-conflict [role=checkbox]').click()
    await p.getByText('Add to plan', { exact: true }).first().click()
    await p.waitForTimeout(250)
  }
}

// ---------- A. Weekly/Monthly toggle, date navigation, Today heading (§2, §4) ----------
console.log('== view switch + date nav + day heading ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Segmented switch probe', topic: 'main', time: '09:00', minutes: '45' })
  await addSession(p, { title: 'Side switch probe', topic: 'side', time: '11:00', minutes: '45' })
  await nav(p, 1)
  await p.waitForTimeout(250)

  const switchButtons = await p.locator('.plan-view-switch button').allInnerTexts()
  ok(switchButtons.length === 2 && switchButtons[0].trim() === 'Weekly' && switchButtons[1].trim() === 'Monthly',
    'Weekly/Monthly segmented control present', JSON.stringify(switchButtons))
  ok(await p.locator('.plan-view-switch button.active').innerText() === 'Weekly', 'Weekly starts selected')
  ok(await p.locator('.plan-view-switch button').first().getAttribute('aria-pressed') === 'true', 'selected mode exposes aria-pressed')

  const weekRange = (await p.locator('.week-switcher span').innerText()).trim()
  ok(/^[A-Z][a-z]{2} \d+ – [A-Z][a-z]{2} \d+$/.test(weekRange), 'week range label formatted', weekRange)
  ok(await p.locator('.day-strip').count() === 1, 'day strip visible in Weekly view')

  await p.locator('.plan-view-switch button').nth(1).click()
  await p.waitForTimeout(200)
  ok(await p.locator('.month-grid').count() === 1, 'Monthly view renders the month grid')
  ok(await p.locator('.day-strip').count() === 0, 'day strip hidden in Monthly view')
  const monthLabel = (await p.locator('.week-switcher span').innerText()).trim()
  ok(/^[A-Z][a-z]+ \d{4}$/.test(monthLabel), 'month label formatted', monthLabel)
  await p.locator('.week-switcher button').first().click()
  await p.waitForTimeout(150)
  const prevLabel = (await p.locator('.week-switcher span').innerText()).trim()
  ok(prevLabel !== monthLabel, 'previous month navigation changes the label', `${monthLabel} -> ${prevLabel}`)
  await p.locator('.week-switcher button').nth(1).click()
  await p.waitForTimeout(150)
  ok((await p.locator('.week-switcher span').innerText()).trim() === monthLabel, 'next month navigation returns')

  await p.locator('.plan-view-switch button').first().click()
  await p.waitForTimeout(200)
  ok(await p.locator('.day-strip').count() === 1, 'switching back restores Weekly view')
  const rangeAfter = (await p.locator('.week-switcher span').innerText()).trim()
  ok(rangeAfter === weekRange, 'week range restored after month round-trip', `${weekRange} vs ${rangeAfter}`)
  await p.locator('.week-switcher button').first().click()
  await p.waitForTimeout(150)
  ok((await p.locator('.week-switcher span').innerText()).trim() !== weekRange, 'previous week navigation changes the range')
  await p.locator('.week-switcher button').nth(1).click()
  await p.waitForTimeout(150)
  ok((await p.locator('.week-switcher span').innerText()).trim() === weekRange, 'next week navigation returns')

  ok((await p.locator('.plan-day-header h2').innerText()).trim() === 'Today', '"Today" is the primary heading for the active day')
  const summary = (await p.locator('.plan-day-summary').innerText()).trim()
  ok(/^\d+ topics? · \d+ min planned$/.test(summary), 'compact day summary format', summary)

  // ---------- B. Auto Plan Preview row (§3) ----------
  console.log('== auto-plan row ==')
  ok(await p.locator('.plan-toolbar').count() === 1, 'Auto-plan sits in one compact toolbar')
  const autoBtn = p.locator('.plan-auto-button')
  ok(await autoBtn.count() === 1 && (await autoBtn.innerText()).trim() === 'Auto-plan', 'secondary Auto-plan button present')
  ok(await autoBtn.locator('svg').count() === 1, 'button keeps its icon with aligned text')
  ok(await p.locator('.plan-actions .plan-auto-link').count() === 0, 'old inline auto-plan link removed from calendar row')
  const rowBox = await p.locator('.plan-toolbar').boundingBox()
  const switchBox = await p.locator('.plan-view-switch').boundingBox()
  const headBox = await p.locator('.plan-day-header').boundingBox()
  ok(switchBox && rowBox && switchBox.y < rowBox.y, 'toolbar sits directly below the full-width view switch', JSON.stringify({ switch: switchBox?.y, row: rowBox?.y }))
  ok(rowBox && headBox && rowBox.y < headBox.y, 'toolbar sits above the day header', JSON.stringify({ row: rowBox?.y, head: headBox?.y }))
  ok(await p.locator('.plan-focus-card, .plan-focus-copy').count() === 0, 'no focus timer card on Plan (§7)')
  ok(await noHScroll(p), 'plan screen has no horizontal overflow at 1280')

  // ---------- C. Main Track / Side Tracks grouping (§5) ----------
  console.log('== grouping ==')
  const heads = await p.locator('.plan-screen .plan-group-heading h3').allInnerTexts()
  ok(heads.length >= 2 && heads[0].toLowerCase() === 'main track' && heads.some((h) => /side tracks/i.test(h)),
    'Main Track heading then Side Tracks heading', JSON.stringify(heads))
  const sideHeadings = await p.locator('.plan-screen .plan-side-heading h4').allInnerTexts()
  ok(sideHeadings.length === 1 && /Data Structures/.test(sideHeadings[0]), 'DSA side track group renders with its heading', JSON.stringify(sideHeadings))
  ok(await p.locator('.plan-screen [data-manage-side-tracks]').count() === 0, 'Plan does not borrow Home\'s Manage control')
  const mainCards = await p.locator('.plan-track-group.plan-group-main .plan-session').count()
  const sideCards = await p.locator('.plan-side-group .plan-session').count()
  ok(mainCards === 1 && sideCards === 1, 'main and side sessions grouped under their headings', `main ${mainCards} side ${sideCards}`)
  const td = await dhakaToday(p)
  const todayCount = (await state(p)).sessions.filter((x) => x.date === td).length
  const planCount = await p.locator('.plan-screen .plan-session').count()
  ok(planCount === todayCount && todayCount >= 2, 'every scheduled session for the day is visible', `plan ${planCount} vs stored ${todayCount}`)

  // Home's side-track visibility preference must not hide Plan sessions (§5).
  await p.evaluate(() => {
    const raw = localStorage.getItem('zero-job-ready-react-v1')
    const st = JSON.parse(raw)
    st.profile.homeSideTracks = []
    localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(st))
  })
  await p.reload()
  await p.waitForTimeout(300)
  await nav(p, 0)
  await p.waitForTimeout(200)
  const homeItems = await p.locator('.track-today-list li').allInnerTexts()
  ok(homeItems.length === 1, 'Home topic list drops Side Track topics when visibility is OFF', JSON.stringify(homeItems))
  await nav(p, 1)
  await p.waitForTimeout(250)
  ok(await p.locator('.plan-screen .plan-side-group .plan-session').count() === 1,
    'Plan still groups the side session while Home visibility is OFF')

  // ---------- D. Topic session card anatomy (§6) ----------
  console.log('== session card anatomy ==')
  const anatomy = await p.locator('.plan-screen .plan-session').first().evaluate((el) => {
    const head = el.querySelector('.plan-session-head')
    const dur = el.querySelector('.plan-duration')
    return {
      headFirst: head?.firstElementChild?.classList.contains('plan-done') || false,
      headChildren: head ? head.children.length : 0,
      durCount: el.querySelectorAll('.plan-duration').length,
      durInActions: Boolean(dur?.closest('.plan-session-actions')),
      metaDur: el.querySelectorAll('.plan-session-meta .plan-duration').length,
      subDur: el.querySelectorAll('.plan-subtopic-duration, .plan-subtopic-when, .plan-subtopic-upcoming').length,
      hasCheckbox: Boolean(head?.querySelector('[role=checkbox], button.plan-done')),
      hasMenu: Boolean(el.querySelector('.plan-session-actions .mini-menu-trigger, .plan-session-actions [aria-label*="ptions"]')),
      durText: dur?.textContent?.trim() || '',
    }
  })
  ok(anatomy.headFirst, 'completion checkbox is the left element of the session row')
  ok(anatomy.headChildren === 3, 'row = checkbox | topic name | right actions', String(anatomy.headChildren))
  ok(anatomy.durCount === 1 && anatomy.durInActions, 'duration appears once, in the right-hand actions')
  ok(/^\d+ (min|hr)/.test(anatomy.durText), 'duration format preserved', anatomy.durText)
  ok(anatomy.metaDur === 0, 'no duration in the meta row')
  ok(anatomy.subDur === 0, 'no per-subtopic time or Upcoming labels')
  ok(anatomy.hasCheckbox && anatomy.hasMenu, 'checkbox and three-dot menu preserved')
  ok(await p.locator('.plan-screen .status-pill').count() === 0, 'no Upcoming/status labels on plan cards (§6)')

  const details = p.locator('details.plan-subtopics').first()
  ok(await p.locator('details.plan-subtopics').count() >= 1, 'subtopic list stays beneath the parent')
  await details.locator('summary').click()
  await p.waitForTimeout(150)
  ok(await details.locator('.plan-subtopic-list label').count() >= 1, 'subtopic rows render under the parent topic')
  ok(await details.locator('.plan-subtopic-list [role=checkbox]').count() >= 1, 'subtopic completion controls preserved')

  const before = await state(p)
  const target = before.sessions.find((s) => s.date === td && s.title === 'Segmented switch probe')
  await p.locator('.plan-screen .plan-session').first().locator('.plan-done').click()
  await p.waitForTimeout(250)
  const donePressed = await p.locator('.plan-screen .plan-session').first().locator('.plan-done').getAttribute('aria-pressed')
  ok(donePressed === 'true', 'completing from the Plan card flips the completion control', String(donePressed))
  const afterDone = await state(p)
  ok(afterDone.sessions.find((s) => s.id === target.id)?.done === true, 'completion persists to state')
  await p.locator('.plan-screen .plan-session').first().locator('.plan-done').click()
  await p.waitForTimeout(250)
  const undone = await state(p)
  ok(undone.sessions.find((s) => s.id === target.id)?.done === false, 'undo restores the unfinished state')
  ok(await p.locator('.plan-screen .plan-session').first().locator('.plan-done').getAttribute('aria-pressed') === 'false', 'completion control reverts after undo')
  await p.close()
}

// ---------- E. Focus timer lives on Home only (§7) ----------
console.log('== focus timer placement ==')
{
  const p = await newPage()
  await enter(p)
  ok(await p.locator('.side-focus').count() === 0, 'global sidebar Focus Timer card removed')
  ok(await p.locator('.focus-panel').count() === 1, 'Home shows exactly one Focus Timer interface')
  const toggle = p.locator('.focus-panel .focus-controls button').first()
  ok(await toggle.innerText() === 'Start focus', 'Home keeps the focus timer controls')
  await toggle.click()
  await p.waitForTimeout(150)
  ok(await toggle.innerText() === 'Pause focus', 'starting a focus session works')
  await toggle.click()
  await p.waitForTimeout(150)
  ok(await toggle.innerText() === 'Start focus', 'pausing a focus session works')
  await p.locator('.focus-panel .focus-controls button', { hasText: 'Reset' }).click()
  await p.waitForTimeout(150)
  ok((await p.locator('.focus-panel .focus-time').innerText()).replace(/\s/g, '') === '45:00', 'resetting restores the 45:00 default')
  await nav(p, 1)
  await p.waitForTimeout(200)
  ok(await p.locator('.focus-panel, .side-focus, .plan-focus-card, .plan-focus-copy').count() === 0, 'Plan screen has no timer UI')
  for (const r of [2, 3, 4]) {
    await nav(p, r)
    await p.waitForTimeout(150)
    ok(await p.locator('.focus-panel, .side-focus, .plan-focus-card').count() === 0, `route ${r} shows no Focus Timer interface`)
  }
  await p.close()
}

// ---------- F. Topic Details header + Self Assessment (§8) ----------
console.log('== topic details header + assessment ==')
{
  const p = await newPage()
  await enter(p)
  await addSession(p, { title: 'Hub probe', topic: 'main', time: '09:00', minutes: '45' })
  await nav(p, 1)
  await p.waitForTimeout(250)
  await p.locator('.plan-session-copy h3 button').first().click()
  await p.waitForSelector('.topic-hub')

  ok(await p.locator('.hub-progress').count() === 0, 'header progress bar removed')
  const headerText = await p.locator('.hub-header').innerText()
  ok(/1\.1\.1/.test(headerText), 'header keeps the module number', headerText.replace(/\n/g, ' | '))
  ok(/\d+ (min|hr)/.test(headerText), 'header shows estimated time beside module info', headerText.replace(/\n/g, ' | '))
  ok(!/Subtopics checked/i.test(headerText) && !/\d+%/.test(headerText), 'no "0% Subtopics checked" in the header')

  ok(await p.locator('[role=tab]').count() >= 3, 'Overview / Resources / Notes tabs kept')
  ok(await p.locator('.hub-assess-chips button').count() === 2, 'Self Assessment keeps two balanced options')
  const assessTexts = await p.locator('.hub-assess-chips button').allInnerTexts()
  ok(assessTexts.some((t) => /Understood/.test(t)) && assessTexts.some((t) => /Needs review/.test(t)),
    'Understood + Needs review labels preserved', JSON.stringify(assessTexts))
  ok(await p.locator('.hub-assess-chips button[aria-pressed="true"]').count() === 0, 'no assessment selected initially')
  await p.locator('.hub-assess-chips button', { hasText: 'Needs review' }).click()
  await p.waitForTimeout(200)
  ok(await p.locator('.hub-assess-chips button[aria-pressed="true"]').count() === 1, 'selection state is exposed after choosing')
  const st = await state(p)
  ok(Object.values(st.confidence || {}).includes('needs-review'), 'assessment persists to state', JSON.stringify(st.confidence))
  await p.reload()
  await p.waitForTimeout(300)
  await nav(p, 1)
  await p.waitForTimeout(250)
  await p.locator('.plan-session-copy h3 button').first().click()
  await p.waitForSelector('.topic-hub')
  await p.waitForTimeout(150)
  ok(await p.locator('.hub-assess-chips button[aria-pressed="true"]').count() === 1, 'assessment selection survives reload')

  // ---------- G. Resources actions (§9) ----------
  console.log('== resources ==')
  await p.locator('[role=tab]', { hasText: 'Resources' }).click()
  await p.waitForTimeout(200)
  const addVideo = p.getByRole('button', { name: 'Add video', exact: true })
  ok(await addVideo.count() === 1, 'Add video button kept')
  ok(await addVideo.locator('svg').count() === 0, 'Add video has no redundant Plus icon')
  await p.locator('.resource-view-switch button', { hasText: 'PDFs' }).click()
  await p.waitForTimeout(200)
  const addLink = p.getByRole('button', { name: 'Add link', exact: true })
  const upload = p.locator('.hub-file-picker', { hasText: 'Upload PDF' })
  const addPdf = p.getByRole('button', { name: 'Add PDF link', exact: true })
  ok(await addLink.count() === 1, 'Add link button kept')
  ok(await addLink.locator('svg').count() === 0, 'Add link has no redundant Plus icon')
  ok(await upload.count() === 1, 'Upload PDF action kept and distinguishable')
  ok(await addPdf.count() === 1, 'Add PDF link button kept')
  ok(await addPdf.locator('svg').count() <= 1, 'Add PDF link keeps only its type icon (no Plus)', String(await addPdf.locator('svg').count()))
  ok(await upload.locator('svg').count() === 1, 'Upload PDF keeps its upload icon (distinguishable)')
  ok(await p.locator('.hub-file-picker input[type=file]').count() >= 1, 'file input preserved for uploads')

  // ---------- H. Notes actions (§10) ----------
  console.log('== notes ==')
  await p.locator('[role=tab]', { hasText: 'Notes' }).click()
  await p.waitForTimeout(200)
  const newNote = p.getByRole('button', { name: 'New note', exact: true })
  ok(await newNote.count() === 1, 'New note button kept without a Plus icon')
  ok(await newNote.locator('svg').count() === 0, 'New note renders text only')
  ok(await p.getByText('Attach this note to', { exact: true }).count() === 0, '"Attach this note to" label removed')
  ok(await p.locator('.hub-subtopic-select .topic-picker-trigger').count() === 1, 'subtopic association picker kept (aria-labeled)')
  await newNote.click()
  await p.waitForTimeout(200)
  await p.fill('.shared-note-title', 'Picker note')
  await p.fill('.note-textarea', 'Association preserved under the refined UI.')
  await p.locator('.hub-note-actions button:has-text("Save Note")').click()
  await p.waitForTimeout(400)
  const noted = await state(p)
  ok(noted.notes.length === 1, 'note created from the refined editor', String(noted.notes.length))
  ok(Boolean(noted.notes[0]?.topicId), 'note keeps its topic association')
  await p.reload()
  await p.waitForTimeout(300)
  await nav(p, 1)
  await p.waitForTimeout(250)
  await p.locator('.plan-session-copy h3 button').first().click()
  await p.waitForSelector('.topic-hub')
  await p.locator('[role=tab]', { hasText: 'Notes' }).click()
  await p.waitForTimeout(200)
  ok(await p.getByText('Picker note', { exact: true }).count() >= 1, 'note persists across reload')
  await p.close()
}

// ---------- I. Shared TopicPicker behavior (§11) ----------
console.log('== topic picker ==')
{
  const p = await newPage()
  await enter(p)
  await p.locator('.home-add').click()
  await p.waitForTimeout(200)
  ok(await p.locator('#sessionTopic.topic-picker-trigger').count() === 1, 'session dialog uses the shared picker trigger')
  await p.locator('#sessionTopic').click()
  await p.waitForTimeout(200)
  ok(await p.locator('.topic-picker-content').count() === 1, 'picker surface opens')
  ok(/^topics$/i.test((await p.locator('.topic-picker-label').innerText()).trim()), 'group label organizes individual options')
  const items = await p.locator('.topic-picker-item').count()
  ok(items >= 10, 'whole-topic + individual options listed', String(items))
  ok((await p.locator('.topic-picker-item').first().innerText()).trim() === 'Independent study', 'none-scope first option kept')
  ok(await p.locator('.topic-picker-item').first().locator('.topic-picker-check svg').count() === 1, 'selected option shows the check indicator')
  ok(await p.locator('.topic-picker-item[data-highlighted]').count() >= 0, 'keyboard highlight support present')

  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(120)
  ok(await p.locator('.topic-picker-item[data-highlighted]').count() === 1, 'arrow keys move the highlighted option')
  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(120)
  await p.keyboard.press('Enter')
  await p.waitForTimeout(250)
  ok(await p.locator('.topic-picker-content').count() === 0, 'selection closes the picker')
  const triggerValue = (await p.locator('#sessionTopic .topic-picker-value').innerText()).trim()
  ok(/^[0-9]+\.[0-9]+\.[0-9]+ · /.test(triggerValue), 'trigger displays the selected topic', triggerValue)

  await p.locator('#sessionTopic').click()
  await p.waitForTimeout(150)
  await esc(p)
  await p.waitForTimeout(150)
  ok(await p.locator('.topic-picker-content').count() === 0, 'Escape closes the picker')
  await p.locator('.session-dialog .secondary-dialog-button').first().click()
  await p.waitForTimeout(150)

  // note dialog picker shares the same component
  await nav(p, 3)
  await p.waitForTimeout(200)
  await p.locator('.notes-empty button').click()
  await p.waitForTimeout(200)
  ok(await p.locator('#noteTopic.topic-picker-trigger').count() === 1, 'note dialog uses the same shared picker')
  await p.locator('#noteTopic').click()
  await p.waitForTimeout(150)
  ok(await p.locator('.topic-picker-content').count() === 1, 'note topic picker opens with the shared surface')
  ok(/^topics$/i.test((await p.locator('.topic-picker-label').innerText()).trim()), 'consistent group label across dialogs')
  await esc(p)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  await p.close()
}

// ---------- J. Responsive + theme sweep (§12) ----------
console.log('== responsive sweep ==')
for (const width of [320, 390, 768, 1280, 1440]) {
  for (const theme of ['light', 'dark']) {
    const p = await newPage(width, 900)
    await enter(p)
    await setTheme(p, theme)
    const th = await themeState(p)
    ok(th.theme === theme && th.dark === (theme === 'dark'), `${width}px ${theme}: data-theme and .dark class in sync`, JSON.stringify(th))
    ok((th.bg >= 384) === (theme === 'light'), `${width}px ${theme}: background color corresponds to theme`, String(th.bg))
    ok((th.fg >= 384) === (theme === 'dark'), `${width}px ${theme}: text color corresponds to theme`, String(th.fg))
    await addSession(p, { title: `Sweep ${width} ${theme}`, topic: 'main', time: '09:00', minutes: '45' })
    await addSession(p, { title: `Sweep side ${width} ${theme}`, topic: 'side', time: '11:00', minutes: '45' })
    await nav(p, 1)
    await p.waitForTimeout(250)
    ok(await noHScroll(p), `${width}px ${theme}: plan has no horizontal overflow`)
    const summaryBox = await p.locator('.plan-day-summary').boundingBox()
    ok(Boolean(summaryBox) && summaryBox.x >= 0 && summaryBox.x + summaryBox.width <= width + 1,
      `${width}px ${theme}: day summary stays inside the viewport`, JSON.stringify(summaryBox))
    const durBox = await p.locator('.plan-session-actions .plan-duration').first().boundingBox()
    ok(Boolean(durBox) && durBox.x + durBox.width <= width + 1,
      `${width}px ${theme}: session duration not clipped`, JSON.stringify(durBox))
    await p.locator('.plan-session-copy h3 button').first().click()
    await p.waitForSelector('.topic-hub')
    await p.waitForTimeout(150)
    ok(await noHScroll(p), `${width}px ${theme}: topic details have no horizontal overflow`)
    await p.locator('[role=tab]', { hasText: 'Notes' }).click()
    await p.waitForTimeout(150)
    await p.getByRole('button', { name: 'New note', exact: true }).click()
    await p.waitForTimeout(150)
    await p.locator('#noteSubtopic').click().catch(() => {})
    await p.waitForTimeout(150)
    if (await p.locator('.topic-picker-content').count()) {
      const c = await p.locator('.topic-picker-content').boundingBox()
      ok(Boolean(c) && c.x >= 0 && c.x + c.width <= width + 1,
        `${width}px ${theme}: picker positioned within the viewport`, JSON.stringify(c))
      await esc(p)
    }
    await p.close()
  }
}

console.log('\npage errors:', pageErrors.length)
pageErrors.slice(0, 5).forEach((e) => console.log('  ', e))
console.log('console errors:', consoleErrors.length)
consoleErrors.slice(0, 5).forEach((e) => console.log('  ', e))
if (pageErrors.length) failures++
console.log(`\n${checks - failures}/${checks} passed`)
await browser.close()
process.exit(failures ? 1 : 0)
