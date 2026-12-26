import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const widths = [320, 360, 390, 430, 768, 1024, 1280, 1440]
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-qa-'))
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
})
console.log('Screenshots:', output)
const only = process.env.ONLY ? process.env.ONLY.split(',') : null
async function run(name, scenario) {
  if (only && !only.includes(name)) return
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    acceptDownloads: true,
  })
  const errors = []
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  p.on('pageerror', (error) => errors.push(error.message))
  p.setDefaultTimeout(5000)
  const click = (s) => p.locator(s).first().click(),
    text = (t) => p.getByText(t, { exact: true }).first().click(),
    esc = () => p.keyboard.press('Escape'),
    nav = (i) =>
      p
        .locator(
          (p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') +
            ' button',
        )
        .nth(i)
        .click(),
    goto = () => p.goto(process.env.APP_URL || 'http://localhost:4173'),
    shot = async (n) => {
      await p.waitForTimeout(80)
      await p.screenshot({ path: path.join(output, n + '.png') })
    }
  const state = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem('zero-job-ready-react-v1')),
    )
  try {
    await scenario({ p, click, text, esc, nav, goto, shot, state })
    assert.deepEqual(errors, [])
    console.log('Passed:', name)
  } catch (e) {
    await shot(name + '-failure')
    throw e
  } finally {
    await p.close()
  }
}
try {
  await run(
    'flows',
    async ({ p, click, text, esc, nav, goto, shot, state }) => {
      const wait = () => p.waitForTimeout(550)
      await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
      await goto()
      for (let name of ['Sign Up', 'Sign In']) {
        await click('.welcome-get-started')
        await text(name)
        await p.fill('#authEmail', 'ada@example.com')
        await p.fill('#authPassword', 'correct-horse-battery')
        await click('.auth-submit-button')
        await p.waitForSelector('.launch-setup')
        await p.fill('#onboardName', 'Ada Lovelace')
        await click('.setup-done')
        await p.waitForSelector('.launch-ready')
        await click('.complete-cta')
        await p.waitForSelector('.home-screen')
        await wait()
        assert((await state()).sessions.length > 0)
        console.log(name, 'onboarded')
        if (name != 'Sign In') {
          await p.evaluate(() => localStorage.clear())
          await goto()
          await p.waitForSelector('.launch-welcome')
        }
      }
      await click('.profile-trigger')
      await p.waitForSelector('.settings-page')
      await text('Sign-in options')
      for (let i = 0; i < 2; i++)
        await p.locator('.auth-provider').nth(i).click()
      await text('Admin')
      await p.fill('#adminEmail', 'qa@example.org')
      await p.fill('#adminPassword', 'not-a-credential')
      await click('.auth-submit')
      await esc()
      await click('.profile-trigger')
      await text('Sign-in options')
      await text('Admin')
      await p.waitForSelector('#adminEmail')
      await esc()
      console.log('demo auth')
      await p.waitForTimeout(2700)
      await nav(0)
      await click('.track-next-milestone button')
      await click('.hub-subtopic-check')
      assert.equal(
        await p.locator('.hub-subtopic-check').first().getAttribute('aria-pressed'),
        'true',
        'subtopic check toggles on click',
      )
      assert.equal(
        await p.locator('.hub-meter').count(),
        0,
        'header subtopics-checked bar removed in PR13',
      )
      await p.locator('.hub-actions button').filter({ hasText: 'Complete' }).first().click()  // PR27 round 2 label
      await wait()
      console.log('topics', (await state()).topics)
      await nav(2)
      await click('.phase-trigger')
      const pdf = await p.pdf({
        format: 'A4',
        path: path.join(output, 'Syllabus.pdf'),
      })
      await nav(0)
      await click('.track-next-milestone button')
      await click('[role=tab]:has-text("Resources")')
      await p.fill(
        '[placeholder="Video title"]',
        'Harvard CS50 – Introduction to Computer Science',
      )
      const url = 'https://www.youtube.com/watch?v=8mAITcNt710'
      await p.fill('[type=url]', url)
      await text('Add video')
      assert.equal(await p.locator('.hub-resource a').count(), 0, 'video rows have no Open link (PR27 round 3)')
      assert((await p.locator('.hub-resource .resource-play').count()) >= 1, 'video rows keep Play')
      assert((await state()).resources.some((r) => r.url === url), 'added video stored with its URL')
      await click('.resource-view-switch button:has-text("PDFs & Links")')
      await p
        .locator('.hub-file-picker input')
        .setInputFiles(path.join(output, 'Syllabus.pdf'))
      await text('Preview')
      await p.waitForSelector('iframe')
      let dl = p.waitForEvent('download')
      await text('Download PDF')
      assert(pdf.equals(fs.readFileSync(await (await dl).path())))
      await esc()
      await goto()
      await click('.track-next-milestone button')
      await click('[role=tab]:has-text("Resources")')
      await click('.resource-view-switch button:has-text("PDFs & Links")')
      await text('Preview')
      await p.waitForSelector('iframe')
      await esc()
      console.log('PDF + URL')
      await click('[role=tab]:has-text("Notes")')
      await text('New note')
      await p.fill('.shared-note-title', 'Reading')
      await p.fill('.note-textarea', 'Network')
      await p.locator('.note-textarea').selectText()
      await click('[aria-label=Bold]')
      await wait()
      await click('.hub-note-actions button:has-text("Save Note")')
      await wait()
      assert.equal((await state()).notes[0].body, '**Network**')
      await click('[aria-label="Close note editor"]')
      await click('.hub-note-item button')
      await p.fill('.note-textarea', 'Network edited')
      // The editor autosaves on a 350ms debounce; under the fake clock installed
      // above, real elapsed time does not fire page timers, so advance the
      // mocked clock past the debounce (same assertion, deterministic timing).
      await p.clock.fastForward(500)
      await wait()
      assert.equal((await state()).notes[0].body, 'Network edited')
      await click('[aria-label="Delete Reading"]')
      await wait()
      assert.equal((await state()).notes.length, 0)
      console.log('notes')
      await nav(1)
      await click('.plan-session-copy h3 button')
      await p.waitForSelector('.topic-hub')
      await nav(0)
      await click('.focus-controls button')
      await p.clock.fastForward(2701000)
      await wait()
      assert(
        (await state()).sessions.some((s) => s.actualMinutes === 45 && s.done),
      )
      console.log('focus logged')
      await click('.profile-trigger')
      dl = p.waitForEvent('download')
      await text('Export JSON backup')
      await (await dl).saveAs(path.join(output, 'backup.json'))
      await text('Reset Learning Progress')
      await text('Keep my data')
      assert(Object.keys((await state()).topics).length)
      await text('Reset Learning Progress')
      await click('.danger-confirm')
      await wait()
      assert(!Object.keys((await state()).topics).length)
      await p
        .locator('.import-button input')
        .setInputFiles(path.join(output, 'backup.json'))
      await click('.import-confirm')
      await wait()
      assert(Object.keys((await state()).topics).length)
      await text('Reset All')
      await click('.danger-confirm')
      await p.waitForSelector('.launch-welcome')
      await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
      await click('.profile-trigger')
      await p.waitForSelector('.settings-page')
      await p
        .locator('.import-button input')
        .setInputFiles(path.join(output, 'backup.json'))
      await click('.import-confirm')
      await wait()
      await nav(0)
      await click('.track-next-milestone button')
      await click('[role=tab]:has-text("Resources")')
      await click('.resource-view-switch button:has-text("PDFs & Links")')
      await text('Preview')
      await p
        .locator('.pdf-recovery input')
        .setInputFiles(path.join(output, 'Syllabus.pdf'))
      dl = p.waitForEvent('download')
      await text('Download PDF')
      assert(pdf.equals(fs.readFileSync(await (await dl).path())))
      assert.equal(
        (await state()).resources.filter((r) => r.kind === 'pdf').length,
        1,
      )
      console.log('resets + restore + reconnect missing PDF')
    },
  )
  await run('plan', async ({ p, click, text, esc, nav, goto, shot, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    await click('.home-add')
    await esc()
    await p.waitForTimeout(200)
    assert(
      await p
        .locator('.home-add')
        .evaluate((e) => e === document.activeElement),
    )
    await click('[aria-label=Search]')
    await esc()
    await p.waitForTimeout(150)
    assert(
      await p
        .locator('[aria-label=Search]')
        .evaluate((e) => e === document.activeElement),
    )
    await click('.profile-trigger')
    await p.keyboard.press('ArrowDown')
    await esc()
    await p.waitForTimeout(150)
    assert(
      await p
        .locator('.profile-trigger')
        .evaluate((e) => e === document.activeElement),
    )
    console.log('focus restored')
    await nav(1)
    await click('.plan-auto-button')
    await click('.action-preview-dialog .onboarding-next')
    await p.waitForTimeout(400)
    const original = (await state()).sessions
    assert(original.length > 0)
    await click('.plan-auto-button')
    if (await p.locator('.action-preview-dialog').count()) await esc()
    assert.deepEqual((await state()).sessions, original)
    console.log('preview preserved', original.length)
    await nav(0)
    await click('.home-add')
    await p.fill('#sessionTitle', 'Revision')
    await text('Add to plan')
    await p.waitForSelector('.dialog-conflict')
    assert.equal((await state()).sessions.length, original.length)
    await click('.dialog-conflict [role=checkbox]')
    await text('Add to plan')
    await p.waitForTimeout(400)
    assert.equal((await state()).sessions.length, original.length + 1)
    await nav(1)
    await click('[aria-label="Actions for Revision"]')
    await p.getByText(/Move to tomorrow/).click()
    if (await p.locator('.reschedule-dialog [role=checkbox]').count())
      await click('.reschedule-dialog [role=checkbox]')
    await click('.reschedule-dialog .onboarding-next')
    await p.waitForTimeout(300)
    assert.equal(
      (await state()).sessions.find((s) => s.title === 'Revision').date,
      '2026-12-15',
    )
    console.log('conflict and reschedule')
    await nav(2)
    await p.locator('[aria-label="Filter syllabus by track"]').click()
    await p.getByRole('menuitemradio', { name: /^DSA/ }).click()
    await click('.phase-trigger')
    await click('.topic-open')
    await p.locator('.hub-actions button').filter({ hasText: 'Complete' }).first().click()  // PR27 round 2 label
    await nav(0)
    await p.waitForTimeout(150)
    console.log('stats', await p.locator('.main-track-numbers').allInnerTexts())
    assert((await p.locator('.main-track-numbers').innerText()).startsWith('0'))
    // PR12: Side Track progress is presented on Progress, not Home.
    assert.equal(await p.locator('.side-track-card').count(), 0, 'no side track card on Home')
    await nav(4)
    assert.match(
      await p.locator('.progress-signals').innerText(),
      /Topics completed/,
    )
    assert.match(
      await p.locator('.finish-forecast').innerText(),
      /Pending/,
    )
  })
  await run('setup', async ({ p, click, goto, shot }) => {
    await goto()
    for (const width of widths) {
      await p.setViewportSize({ width, height: 750 })
      const fits = async (step) => {
        assert(
          await p
            .locator('.first-launch-panel')
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          `${step} at ${width}`,
        )
        if (width === 320) await shot(step + width)
      }
      await fits('welcome')
      await click('.welcome-get-started')
      await fits('signup')
      await p.fill('#authEmail', 'ada@example.com')
      await p.fill('#authPassword', 'correct-horse-battery')
      await click('.auth-submit-button')
      await p.waitForSelector('.launch-setup')
      await fits('setup')
      await p.fill('#onboardName', 'Ada')
      await click('.setup-done')
      await p.waitForSelector('.launch-ready')
      await fits('ready')
      await click('.complete-cta')
      await p.waitForSelector('.home-screen')
      // return to a fresh welcome for the next width
      await p.evaluate(() => {
        localStorage.removeItem('zero-job-ready-react-v1')
        localStorage.removeItem('zero-job-ready-onboarding-draft-v1')
      })
      await goto()
      await p.waitForSelector('.launch-welcome')
    }
  })
  await run('history', async ({ p, click, text, nav, goto, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    await nav(3)
    await click('.notes-empty button')
    await p.fill('.shared-note-title', 'Protocol')
    await p.fill('.note-textarea', 'TLS')
    await text('Save note')
    await click('[aria-label="Actions for Protocol"]')
    await text('Edit Note')
    await p.fill('.note-textarea', 'TLS handshake')
    await text('Save changes')
    await p.waitForTimeout(250)
    assert.equal((await state()).notes[0].body, 'TLS handshake')
    await click('[aria-label=Search]')
    await p.fill('[cmdk-input]', 'Internet Fundamentals')
    await p.keyboard.press('Enter')
    await p.locator('.hub-actions button').filter({ hasText: 'Complete' }).first().click()  // PR27 round 2 label
    await nav(1)
    await click('.plan-auto-button')
    await click('.action-preview-dialog .onboarding-next')
    await click('.plan-done')
    await p.waitForTimeout(250)
    assert((await state()).sessions.some((s) => s.done))
    await p.clock.fastForward(4 * 86400000)
    await goto()
    await nav(4)
    assert.match(
      await p.locator('.finish-forecast').innerText(),
      /\w{3} \d{1,2}, \d{4}/,
    )
    await p.clock.fastForward(2 * 86400000)
    await goto()
    await nav(1)
    assert.equal(
      await p
        .locator('.day-strip [aria-current=date]')
        .getAttribute('aria-pressed'),
      'true',
    )
  })
  await run('view', async ({ p, click, text, esc, nav, goto, shot, state }) => {
    await goto()
    await shot('welcome')
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    await p.waitForTimeout(2600)
    const check = async (n) => {
      let w = p.viewportSize().width
      await p.waitForTimeout(40)
      let bad = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.view-area *,[role=dialog],[role=menu],[role=alertdialog],.topbar,.mobile-nav',
          ),
        ]
          .filter((el) => {
            let r = el.getBoundingClientRect()
            return (
              !el.matches('[data-slot=progress-indicator]') &&
              r.width &&
              (r.left < -1 ||
                r.right > innerWidth + 1 ||
                (el.matches('[role=dialog],[role=menu],[role=alertdialog]') &&
                  (r.bottom > innerHeight + 1 || r.top < -1)))
            )
          })
          .map((e) => e.className?.baseVal ?? e.className)
          .slice(0, 3),
      )
      assert.deepEqual(bad, [], `${n} at ${w}px: ${bad}`)
      if (process.env.QA_ALL_WIDTHS || w === 320 || w === 1280) await shot(n + w)
    }
    for (let w of widths) {
      await p.setViewportSize({ width: w, height: 844 })
      await nav(0)
      await check('home')
      await click('.home-add')
      await check('session')
      await esc()
      await nav(1)
      await check('plan')
      await nav(2)
      await click('.phase-trigger')
      await check('syll')
      await click('.topic-open')
      await check('topic')
      await click('[role=tab]:has-text("Resources")')
      await check('resources')
      await click('[role=tab]:has-text("Notes")')
      await check('hubnotes')
      await nav(3)
      await check('notes')
      await click('.notes-empty button')
      await check('editor')
      await esc()
      await nav(4)
      await check('progress')
      await click('[aria-label=Search]')
      await check('search')
      await esc()
      await click('button[aria-label^=Notifications]')
      await check('alerts')
      await esc()
      await click('.profile-trigger')
      await p.waitForSelector('.settings-page')
      await check('profile')
      await check('settings')
      await text('Reset Learning Progress')
      await check('reset')
      await esc()
      console.log('checked', w)
    }
  })
  await run('engine-recovery', async ({ p, click, text, esc, nav, goto, state }) => {
    const wait = () => p.waitForTimeout(400)
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    // Two non-overlapping missed sessions on Thursday 2026-12-10 (90 + 90 = 180 min,
    // exactly the default 180-min daily availability).
    await click('.home-add')
    await p.fill('#sessionTitle', 'Missed block one')
    await p.fill('#sessionDate', '2026-12-10')
    await p.fill('#sessionTime', '10:00')
    await p.locator('.session-dialog input[type=range]').fill('90')
    await text('Add to plan')
    await wait()
    await click('.home-add')
    await p.fill('#sessionTitle', 'Missed block two')
    await p.fill('#sessionDate', '2026-12-10')
    await p.fill('#sessionTime', '13:00')
    await p.locator('.session-dialog input[type=range]').fill('90')
    await text('Add to plan')
    await wait()
    assert.equal((await state()).sessions.length, 2)
    // Capacity consistency: the plan-day header counts missed sessions, so adding
    // a 45-minute session must surface the daily-load conflict too (225 > 180).
    await click('.home-add')
    await p.fill('#sessionTitle', 'Late add')
    await p.fill('#sessionDate', '2026-12-10')
    await text('Add to plan')
    await p.waitForSelector('.dialog-conflict')
    assert.match(
      await p.locator('.dialog-conflict').innerText(),
      /Total daily workload is 225 minutes; your availability is 180 minutes/,
      'add-session conflict must count missed sessions like the plan header does',
    )
    assert.equal((await state()).sessions.length, 2, 'blocked add must not save')
    await esc()
    await wait()
    // Missed-session recovery: "Move to next available day" must never resolve
    // to a date in the past.
    await text('Review')
    await wait()
    await click('[aria-label^="Actions for Missed block one"]')
    await p.getByText(/Move to next available day/).click()
    await p.waitForSelector('.reschedule-dialog')
    const target = await p.inputValue('#rescheduleDate')
    assert(
      target >= '2026-12-14',
      `next available day resolved to a past date: ${target} (today is 2026-12-14)`,
    )
    await click('.reschedule-dialog .onboarding-next')
    await wait()
    const sessions = (await state()).sessions
    assert.equal(sessions.length, 2, 'recovery must not duplicate sessions')
    const moved = sessions.find((s) => s.title === 'Missed block one')
    assert.equal(moved.date, '2026-12-14')
    assert(
      sessions.find((s) => s.title === 'Missed block two').date === '2026-12-10',
      'other sessions must stay untouched during recovery',
    )
    // A completed past session must not flip back to overdue.
    await p.locator('.plan-done').first().click()
    await p.waitForTimeout(300)
    assert.equal(
      await p.locator('.plan-session .plan-done').first().getAttribute('aria-pressed'),
      'true',
      'completed past session must show its completed control (status label removed in PR #13)',
    )
    await nav(0)
    await p.waitForTimeout(200)
    assert.equal(
      await p.locator('.behind-schedule-card').count(),
      0,
      'recovered/completed sessions must clear the behind-schedule card',
    )
    console.log('capacity + past-date recovery')
  })
  await run('engine-week', async ({ p, click, text, nav, goto, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    // One session in the following week (Mon 2026-12-21).
    await click('.home-add')
    await p.fill('#sessionTitle', 'Next week block')
    await p.fill('#sessionDate', '2026-12-21')
    await text('Add to plan')
    await p.waitForTimeout(300)
    const weekMetric = () => p.locator('.home-plan-metrics b').nth(1).innerText()
    assert.equal(await weekMetric(), '0 / 0')
    // Navigating the Plan week picker must not change the Home "This week" metric.
    await nav(1)
    await click('[aria-label="Next week"]')
    await nav(0)
    assert.equal(
      await weekMetric(),
      '0 / 0',
      'Home "This week’s sessions" must always cover the current week, not the Plan navigator week',
    )
    console.log('home week metric scope')
  })
  await run(
    'engine-week-start',
    async ({ p, click, nav, goto }) => {
      // Sunday week-start (PR #2 correction): on Sunday the visible week must
      // still start on the preceding Monday and include today.
      await p.clock.install({ time: new Date('2026-12-20T06:00:00Z') })
      await goto()
      await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
      await nav(1)
      const strip = await p.locator('.day-strip button').allInnerTexts()
      assert.equal(strip.length, 7)
      assert.match(strip[0], /14/, `week must start Monday Dec 14, got ${strip[0]}`)
      assert.match(strip[6], /20/, `week must end Sunday Dec 20, got ${strip[6]}`)
      assert.equal(
        await p
          .locator('.day-strip [aria-current=date]')
          .getAttribute('aria-pressed'),
        'true',
      )
      console.log('sunday week start')
    },
  )
  await run('engine-timer', async ({ p, click, nav, goto, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    const clock = () => p.locator('.focus-time').innerText()
    // Elapsed time is deadline-based: 60s in, 44:00 remains.
    await click('.focus-controls button')
    await p.clock.fastForward(60_000)
    await p.waitForTimeout(250)
    assert.equal(await clock(), '44:00')
    // Paused time must not count as focused time.
    await click('.focus-controls button')
    await p.clock.fastForward(5 * 60_000)
    await p.waitForTimeout(250)
    assert.equal(await clock(), '44:00', 'paused duration must not elapse')
    // Resume and finish in one delayed callback jump.
    await click('.focus-controls button')
    await p.clock.fastForward(44 * 60_000 + 1000)
    await p.waitForTimeout(400)
    let focused = (await state()).sessions.filter((s) => s.actualMinutes === 45)
    assert.equal(focused.length, 1, 'timer must record exactly one focus session')
    assert.equal(focused[0].done, true)
    // Reopening and re-completing must not duplicate activity records.
    await nav(1)
    const before = (await state()).sessions.length
    await p.locator('.plan-done').first().click()
    await p.waitForTimeout(200)
    assert.equal((await state()).sessions.length, before, 'reopen duplicated a session')
    await p.locator('.plan-done').first().click()
    await p.waitForTimeout(200)
    const after = await state()
    assert.equal(after.sessions.length, before, 're-complete duplicated a session')
    assert.equal(
      after.sessions.filter((s) => s.actualMinutes === 45).length,
      1,
      'duplicate focus activity recorded',
    )
    // Existing reload rule: an active timer resets on refresh without
    // leaving partial or duplicated activity behind.
    await nav(0)
    await click('.focus-controls button')
    await p.clock.fastForward(30_000)
    await p.waitForTimeout(250)
    await goto()
    await p.waitForTimeout(300)
    assert.equal(await clock(), '45:00', 'active timer resets on reload')
    assert.equal(
      (await state()).sessions.filter((s) => s.actualMinutes === 45).length,
      1,
      'reload must not duplicate focus activity',
    )
    console.log('focus timer accuracy')
  })
  await run('engine-persistence', async ({ p, click, text, nav, goto, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    const createdAt = Date.UTC(2026, 11, 5, 12, 0, 0)
    const backup = {
      onboardingComplete: true,
      profile: {
        name: 'QA',
        startDate: 'bogus-start',
        targetDate: 'bogus-target',
        targetOptional: false,
        dailyMinutes: -5,
        availableDays: [],
        restDays: [0, 1, 2, 3, 4, 5, 6],
        includeExt: false,
        entryMethod: 'demo',
        activeTracks: ['fullstack'],
        pausedTracks: [],
        trackAllocation: {},
      },
      topics: { '1.1.1': 'done', '9.9.9': 'yes' },
      reviewNeeded: {},
      confidence: {
        'topic-b4489546-7225-4c9f-8477-bb768a775538': 'understood',
        'bogus-confidence': 'sure',
      },
      subs: {},
      subtopicProgress: {},
      sessions: [
        {
          id: 'dup',
          title: 'Bad values',
          date: 'junk-date',
          startTime: 'zz:zz',
          minutes: -30,
          actualMinutes: '25',
          done: false,
          custom: true,
          createdAt,
        },
        {
          id: 'dup',
          title: 'Duplicate id',
          date: '2026-12-16',
          minutes: 45,
          done: false,
          custom: true,
          createdAt,
        },
        {
          id: 'ghost',
          title: 'Ghost link',
          date: '2026-12-17',
          minutes: 30,
          topicId: 'topic-does-not-exist',
          topicCode: '1.1.1',
          trackId: 'bogus',
          done: false,
          custom: false,
          createdAt,
        },
      ],
      notes: [
        { id: 'n1', title: 'First', body: 'one', createdAt, updatedAt: createdAt },
        {
          id: 'n1',
          title: 'Second',
          body: 12345,
          topicId: 'ghost-note-topic',
          createdAt,
          updatedAt: createdAt,
        },
      ],
      resources: [],
      theme: 'dark',
      focusSeconds: 1500,
    }
    const file = path.join(output, 'engine-backup.json')
    fs.writeFileSync(file, JSON.stringify(backup))
    await click('.profile-trigger')
    await p.waitForSelector('.settings-page')
    await p.locator('.import-button input').setInputFiles(file)
    await click('.import-confirm')
    await p.waitForTimeout(500)
    const restored = await state()
    // Profile hardening: usable, consistent schedule settings.
    assert(
      restored.profile.availableDays.length > 0,
      'empty availableDays must be repaired to a usable schedule',
    )
    assert(
      restored.profile.availableDays.every(
        (d) => Number.isInteger(d) && d >= 0 && d <= 6,
      ),
    )
    assert(
      restored.profile.availableDays.every(
        (d) => !restored.profile.restDays.includes(d),
      ),
      'available and rest days must stay consistent',
    )
    assert(restored.profile.dailyMinutes >= 30 && restored.profile.dailyMinutes <= 480)
    assert.match(restored.profile.startDate, /^\d{4}-\d{2}-\d{2}$/)
    assert.match(restored.profile.targetDate, /^\d{4}-\d{2}-\d{2}$/)
    // Topic status values are restricted to the app's own vocabulary.
    assert.equal(restored.topics['1.1.1'], 'done')
    assert.equal(restored.topics['9.9.9'], undefined)
    // Self-assessment confidence is additive: valid entries restore, invalid values drop.
    assert.equal(
      restored.confidence['topic-b4489546-7225-4c9f-8477-bb768a775538'],
      'understood',
    )
    assert.equal(
      restored.confidence['bogus-confidence'],
      undefined,
      'invalid confidence values must be dropped',
    )
    // Session hardening: invalid durations, times and dates repaired; no data dropped.
    assert.equal(restored.sessions.length, 3)
    const bad = restored.sessions.find((s) => s.title === 'Bad values')
    assert(Number.isFinite(bad.minutes) && bad.minutes > 0, `minutes: ${bad.minutes}`)
    assert.equal(bad.date, '2026-12-05', 'invalid date must be repaired')
    assert.equal(bad.startTime, undefined, 'invalid start time must be dropped')
    assert.equal(typeof bad.actualMinutes, 'number')
    // Duplicate ids must not survive a restore.
    const sessionIds = restored.sessions.map((s) => s.id)
    assert.equal(new Set(sessionIds).size, sessionIds.length, `dup session ids`)
    const noteIds = restored.notes.map((n) => n.id)
    assert.equal(new Set(noteIds).size, noteIds.length, `dup note ids`)
    // Ghost topic reference resolves through the valid topic code.
    const curriculum = JSON.parse(
      fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'src', 'content', 'curriculum.json'), 'utf8'),
    )
    const realTopicId = curriculum[0].modules[0].topics[0].id
    const ghost = restored.sessions.find((s) => s.title === 'Ghost link')
    assert.equal(ghost.topicId, realTopicId)
    assert.equal(ghost.trackId, 'fullstack')
    // A note whose topic no longer exists becomes an honest personal note,
    // and non-string bodies are coerced so search cannot crash the app.
    const second = restored.notes.find((n) => n.title === 'Second')
    assert.equal(second.topicId, undefined)
    assert.equal(typeof second.body, 'string')
    // The app must still render and search after the import.
    await nav(0)
    await click('[aria-label=Search]')
    await p.fill('[cmdk-input]', 'Ghost link')
    await p.keyboard.press('Escape')
    await p.waitForTimeout(150)
    // Legacy backup format compatibility: a valid pre-7-month target migrates
    // to the current 9-month default without losing data.
    const legacy = {
      ...backup,
      confidence: undefined,
      profile: {
        ...backup.profile,
        startDate: '2026-01-01',
        targetDate: '2026-08-01',
        targetOptional: true,
        dailyMinutes: 180,
        availableDays: [1, 2, 3, 4, 5],
        restDays: [0, 6],
      },
      sessions: [],
      notes: [],
    }
    const legacyFile = path.join(output, 'engine-legacy-backup.json')
    fs.writeFileSync(legacyFile, JSON.stringify(legacy))
    await click('.profile-trigger')
    await p.waitForSelector('.settings-page')
    await p.locator('.import-button input').setInputFiles(legacyFile)
    await click('.import-confirm')
    await p.waitForTimeout(500)
    const legacyState = await state()
    assert.equal(
      legacyState.profile.targetDate,
      '2026-10-01',
      'legacy 7-month target must migrate to the 9-month default',
    )
    assert.deepEqual(
      legacyState.confidence,
      {},
      'pre-confidence backups restore with an empty confidence map',
    )
    console.log('persistence hardening + legacy format')
  })

  await run('profile-settings', async ({ p, click, text, esc, goto, shot, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await click('.welcome-get-started')
    await p.fill('#authEmail', 'ada@example.com')
    await p.fill('#authPassword', 'correct-horse-battery')
    await click('.auth-submit-button')
    await p.waitForSelector('.launch-setup')
    await p.fill('#onboardName', 'Ada Lovelace')
    await click('.setup-done')
    await p.waitForSelector('.launch-ready')
    await click('.complete-cta')
    await p.waitForSelector('.home-screen')
    await p.waitForTimeout(600)
    // The profile icon opens a dedicated screen — never a dropdown or popover.
    await click('.profile-trigger')
    await p.waitForSelector('.settings-page')
    assert.equal(await p.locator('.page-name h1').textContent(), 'Settings')
    assert.equal(await p.locator('.profile-menu').count(), 0, 'profile dropdown must be gone')
    // Every supported settings group exists exactly where the app implements it.
    for (const heading of ['Account', 'Appearance', 'Danger Zone', 'About']) {  // PR27 round 2: Data & Storage heading row removed
      assert((await p.locator('.setting-head h2', { hasText: heading }).count()) >= 1, `missing settings group: ${heading}`)
    }
    // Preference sections were removed from Profile (their data stays intact).
    for (const removed of ['Learning preferences', 'Study preferences', 'Appearance & accessibility']) {
      assert.equal(await p.locator('.setting-head h2', { hasText: removed }).count(), 0, `removed settings group still present: ${removed}`)
    }
    assert.equal(await p.locator('.settings-link-row').count(), 1, 'single Sign-in options entry')
    assert.equal(await p.locator('.setting-head h2', { hasText: 'Data & Storage' }).count(), 0, 'redundant Data & Storage row removed (PR27 round 2)')
    assert.equal(await p.locator('.backup-actions button').count() >= 1 && await p.locator('.import-button').count() === 1, true, 'export/import actions retained under Your data and support')
    // No notifications settings — notifications are not implemented as settings.
    assert.equal(await p.getByRole('heading', { name: 'Notifications' }).count(), 0)
    // Profile header shows the display name collected during onboarding.
    assert.equal((await state()).profile.name, 'Ada Lovelace')
    assert.equal((await p.locator('.profile-avatar').textContent()).trim(), '', 'avatar fallback is icon-only')
    assert.equal(await p.locator('.profile-avatar svg.lucide-user-round').count(), 1, 'avatar fallback shows one profile icon')
    // About carries the real app version from package.json.
    assert((await p.locator('.about-rows').textContent()).includes('0.6.0'))
    // Appearance control flips and persists the theme.
    const themeBefore = (await state()).theme
    await p.locator('.theme-choice button[aria-pressed="false"]').click()
    await p.waitForTimeout(200)
    assert.notEqual((await state()).theme, themeBefore, 'theme choice must persist')
    // Sign-in options and Admin access keep working from the canonical screen.
    await text('Sign-in options')
    await p.waitForSelector('.auth-provider')
    await esc()
    await text('Sign-in options')
    await text('Admin')
    await p.waitForSelector('#adminEmail')
    await esc()
    // Export backup lives here too.
    assert.equal(await p.locator('.backup-actions button', { hasText: 'Export JSON backup' }).count(), 1)
    assert.equal(await p.locator('.import-button').count(), 1)
    // Back navigation returns to the screen the learner came from.
    await click('.top-back')
    await p.waitForTimeout(150)
    assert.equal(await p.locator('.page-name h1').textContent(), 'Home')
    await shot('profile-settings')
    console.log('canonical profile settings screen')
  })

  await run('nav-dock', async ({ p, click, text, goto, shot, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await click('.welcome-get-started')
    await p.fill('#authEmail', 'ada@example.com')
    await p.fill('#authPassword', 'correct-horse-battery')
    await click('.auth-submit-button')
    await p.waitForSelector('.launch-setup')
    await p.fill('#onboardName', 'Ada Lovelace')
    await click('.setup-done')
    await p.waitForSelector('.launch-ready')
    await click('.complete-cta')
    await p.waitForSelector('.home-screen')
    await p.waitForTimeout(600)
    const labels = ['Home', 'Plan', 'Syllabus', 'Notes', 'Progress']
    const items = await p.$$eval('.mobile-nav button', (bs) =>
      bs.map((b) => ({
        label: b.querySelector('span')?.textContent,
        active: b.classList.contains('active'),
        w: b.getBoundingClientRect().width,
        iconTop: b.querySelector('svg').getBoundingClientRect().top,
        labelTop: b.querySelector('span').getBoundingClientRect().top,
      })),
    )
    assert.equal(items.length, 5, 'exactly five navigation items')
    assert.deepEqual(items.map((i) => i.label), labels, 'nav labels and order preserved')
    assert(items.every((i) => i.iconTop < i.labelTop), 'icon renders above label')
    const ws = items.map((i) => i.w)
    assert(Math.max(...ws) - Math.min(...ws) < 1.5, 'five equal-width items')
    // Strictly no Plus button, FAB, or sixth destination in the dock.
    assert.equal(await p.locator('.mobile-nav svg.lucide-plus').count(), 0, 'no Plus icon in the dock')
    assert.equal(await p.locator('.mobile-nav button').count(), 5, 'no sixth dock item')
    // Moving active pill: starts at Home, animates to the selected item.
    const pillHome = await p.$eval('.mobile-nav-pill', (el) => getComputedStyle(el).transform)
    assert.equal(pillHome, 'matrix(1, 0, 0, 1, 0, 0)')
    await p.locator('.mobile-nav button').nth(2).click()
    await p.waitForTimeout(450)
    const pillSyllabus = await p.$eval('.mobile-nav-pill', (el) => getComputedStyle(el).transform)
    assert.notEqual(pillSyllabus, pillHome, 'pill must move with the active item')
    assert(await p.locator('.mobile-nav button').nth(2).evaluate((el) => el.classList.contains('active')))
    assert(!(await p.locator('.mobile-nav button').nth(0).evaluate((el) => el.classList.contains('active'))))
    // Profile round-trip: no dock item is active while Profile & Settings is open; pill hides and restores.
    await click('.profile-trigger')
    await p.waitForSelector('.settings-page')
    assert.equal(await p.$eval('.mobile-nav-pill', (el) => getComputedStyle(el).opacity), '0', 'pill hidden off-dock')
    await click('.top-back')
    await p.waitForTimeout(200)
    assert(await p.locator('.mobile-nav button').nth(2).evaluate((el) => el.classList.contains('active')), 'active state survives the settings round-trip')
    // Refresh: active state always matches the loaded route.
    await goto()
    await p.waitForTimeout(500)
    assert(await p.locator('.mobile-nav button').nth(0).evaluate((el) => el.classList.contains('active')), 'refresh lands on Home with Home active')
    assert.equal(await p.$eval('.mobile-nav-pill', (el) => getComputedStyle(el).transform), 'matrix(1, 0, 0, 1, 0, 0)')
    // 320px: every label stays readable and the page never scrolls sideways.
    await p.setViewportSize({ width: 320, height: 844 })
    await p.waitForTimeout(250)
    const clipped = await p.$$eval('.mobile-nav button span', (spans) => spans.map((s) => s.scrollWidth > s.clientWidth + 1))
    assert(clipped.every((c) => !c), 'all five labels fit at 320px')
    assert(!(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)), 'no horizontal scroll at 320px')
    await shot('nav-dock-320')
    console.log('five-item floating dock')
  })

  await run('header-centering', async ({ p, click, nav, goto, shot, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await click('.welcome-get-started')
    await p.fill('#authEmail', 'ada@example.com')
    await p.fill('#authPassword', 'correct-horse-battery')
    await click('.auth-submit-button')
    await p.waitForSelector('.launch-setup')
    await p.fill('#onboardName', 'Ada Lovelace')
    await click('.setup-done')
    await p.waitForSelector('.launch-ready')
    await click('.complete-cta')
    await p.waitForSelector('.home-screen')
    await p.waitForTimeout(600)
    const measure = () =>
      p.evaluate(() => {
        const tb = document.querySelector('.topbar').getBoundingClientRect()
        const t = document.querySelector('.page-name h1').getBoundingClientRect()
        return {
          delta: Math.round((t.left + t.width / 2) - (tb.left + tb.width / 2)),
          title: document.querySelector('.page-name h1').textContent,
          overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        }
      })
    // Mobile: every primary screen stays exactly centered.
    for (let i = 0; i < 5; i++) {
      await nav(i)
      await p.waitForTimeout(80)
      const m = await measure()
      assert(Math.abs(m.delta) < 1, `mobile title "${m.title}" is off-center by ${m.delta}px`)
      assert(!m.overflowX, `mobile ${m.title} overflows horizontally`)
    }
    await click('.profile-trigger')
    await p.waitForSelector('.settings-page')
    let m = await measure()
    assert(Math.abs(m.delta) < 1, 'mobile Settings title off-center')
    assert.equal(m.title, 'Settings')
    await click('.top-back')
    // Desktop: same three-region header with unequal side controls.
    await p.setViewportSize({ width: 1280, height: 800 })
    await p.waitForTimeout(200)
    for (let i = 0; i < 5; i++) {
      await nav(i)
      await p.waitForTimeout(80)
      const dm = await measure()
      assert(Math.abs(dm.delta) < 1, `desktop title "${dm.title}" is off-center by ${dm.delta}px`)
      assert(!dm.overflowX, `desktop ${dm.title} overflows horizontally`)
    }
    await click('.profile-trigger')
    await p.waitForSelector('.settings-page')
    m = await measure()
    assert(Math.abs(m.delta) < 1, 'desktop Profile title off-center')
    await shot('header-centering-desktop')
    console.log('centered header on all primary screens')
  })

  await run('review-queue', async ({ p, click, text, nav, goto, shot, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await click('.welcome-get-started')
    await p.fill('#authEmail', 'ada@example.com')
    await p.fill('#authPassword', 'correct-horse-battery')
    await click('.auth-submit-button')
    await p.waitForSelector('.launch-setup')
    await p.fill('#onboardName', 'Ada Lovelace')
    await click('.setup-done')
    await p.waitForSelector('.launch-ready')
    await click('.complete-cta')
    await p.waitForSelector('.home-screen')
    await p.waitForTimeout(600)
    // Open a real topic from Home and mark it for review.
    await click('.track-next-milestone button')
    await p.waitForSelector('.topic-hub')
    let st = await state()
    const topicId = st.lastViewedTopicId
    assert(topicId, 'hub records the viewed topic')
    await p.locator('.hub-actions button').filter({ hasText: 'Review' }).click()  // PR27 round 2 label
    await p.waitForTimeout(150)
    st = await state()
    const topicCode = Object.keys(st.reviewNeeded).find((k) => !k.includes(':subtopic:'))
    assert(topicCode, 'topic review marker stored')
    assert.notEqual(st.topics[topicCode], 'done', 'review must never complete a topic')
    // Optional self-assessment: learner-reported only.
    await p.locator('.hub-assess-chips button').nth(1).click() // Needs review
    await p.waitForTimeout(150)
    st = await state()
    assert.equal(st.confidence[topicId], 'needs-review', 'confidence is stored')
    assert.equal(st.reviewNeeded[topicCode], true, 'needs-review assessment links into the review marker')
    await p.locator('.hub-assess-chips button').nth(0).click() // Understood
    await p.waitForTimeout(150)
    st = await state()
    assert.equal(st.confidence[topicId], 'understood')
    assert.notEqual(st.topics[topicCode], 'done', 'assessment must not auto-complete the topic')
    assert.equal(st.sessions.filter((s) => s.actualMinutes > 0).length, 0, 'assessment must not add study time')
    // Re-mark the topic, then mark one subtopic for revision too.
    await p.locator('.hub-actions button').filter({ hasText: 'Review' }).click()  // PR27 round 2 label
    // PR27 round 3: per-subtopic review is toggled by the compact flag icon.
    await p.locator('.hub-review-flag').first().click()
    assert.equal(await p.locator('.hub-review-flag').first().getAttribute('aria-pressed'), 'true', 'subtopic review flag toggles on')
    await p.waitForTimeout(150)
    st = await state()
    const subKeys = Object.keys(st.reviewNeeded).filter((k) => k.includes(':subtopic:'))
    assert.equal(subKeys.length, 1, 'subtopic review marker stored')
    // Self-assessment survives a refresh; backup export keeps it (state is on the AppState).
    await goto()
    await p.waitForTimeout(500)
    st = await state()
    assert.equal(st.confidence[topicId], 'understood', 'confidence persists across refresh')
    assert.equal(st.reviewNeeded[topicCode], true, 'review markers persist across refresh')
    // PR #10 removed the Next review section from Progress; the learner-selected
    // revision queue now lives in the Syllabus "Needs review" filter + topic chips.
    await nav(4)
    await p.waitForSelector('.analytics')
    assert.equal(
      await p.locator('.review-card, .review-row, .review-filter-link').count(),
      0,
      'Next review queue removed from Progress',
    )
    const progressH2s = await p.locator('.analytics h2').allTextContents()
    assert.equal(progressH2s.length, 6, 'progress keeps exactly the six refined sections')
    assert(progressH2s[5] === 'Curriculum Progress', 'curriculum section keeps its renamed heading')
    // The marked queue is reachable through the Syllabus Status filter.
    await nav(2)
    await p.waitForSelector('.curriculum-tools')
    assert.equal(await p.locator('.page-name h1').textContent(), 'Syllabus')
    await p.locator('[aria-label="Filter syllabus by status"]').click()
    await p.getByRole('menuitemradio', { name: 'Needs review' }).click()
    await p.waitForTimeout(250)
    await click('.phase-trigger')
    await p.waitForTimeout(150)
    assert((await p.locator('.topic-entry').count()) >= 1, 'review filter lists marked content')
    const entryText = await p.locator('.topic-entry').first().innerText()
    assert(entryText.includes(topicCode), 'filtered entry links to real curriculum codes')
    assert((await p.locator('.review-chip').count()) >= 1, 'syllabus shows review chips for marked content')
    // Filtered entries open the real Topic Learning Hub destination.
    await p.locator('.topic-open').first().click()
    await p.waitForSelector('.topic-hub')
    await nav(2)
    await p.waitForSelector('.curriculum-tools')
    await click('.phase-trigger')
    await p.waitForTimeout(150)
    assert(
      (await p.locator('.topic-entry').count()) >= 1,
      'review filter persists across visits',
    )
    // Still not completed after the whole flow.
    st = await state()
    assert.notEqual(st.topics[topicCode], 'done', 'completion semantics unchanged')
    await shot('review-queue')
    console.log('learner-selected revision queue')
  })
  await run('home-refine', async ({ p, click, esc, goto, shot }) => {
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    // Global header is part of the page: no divider, no background, not fixed.
    const head = await p.locator('.topbar').evaluate((el) => {
      const s = getComputedStyle(el)
      return { border: s.borderBottomWidth, bg: s.backgroundColor, pos: s.position }
    })
    assert.equal(head.border, '0px', 'header divider removed')
    assert.equal(head.bg, 'rgba(0, 0, 0, 0)', 'header background removed')
    assert.equal(head.pos, 'relative', 'header is not fixed or sticky')
    const scrolled = await p.evaluate(() => {
      const mc = document.querySelector('.main-column')
      const before = document.querySelector('.topbar').getBoundingClientRect().top
      mc.scrollTop = 400
      return new Promise((r) =>
        requestAnimationFrame(() =>
          r({
            before,
            after: document.querySelector('.topbar').getBoundingClientRect().top,
            st: mc.scrollTop,
          }),
        ),
      )
    })
    assert(scrolled.st > 0 && scrolled.after < scrolled.before, 'header scrolls away with content')
    // Personalized greeting: real first name, "Hi there" fallback.
    await p.evaluate(() => {
      const k = 'zero-job-ready-react-v1'
      const s = JSON.parse(localStorage.getItem(k))
      s.profile.name = 'Siyam Rahman'
      localStorage.setItem(k, JSON.stringify(s))
    })
    await goto()
    await p.waitForTimeout(250)
    assert.equal((await p.locator('.home-heading h2').innerText()).trim(), 'Hi, Siyam')
    await p.evaluate(() => {
      const k = 'zero-job-ready-react-v1'
      const s = JSON.parse(localStorage.getItem(k))
      s.profile.name = ''
      localStorage.setItem(k, JSON.stringify(s))
    })
    await goto()
    await p.waitForTimeout(250)
    assert.equal((await p.locator('.home-heading h2').innerText()).trim(), 'Hi there')
    // Add action: text only, original location, original behavior.
    const add = await p.locator('.home-add').evaluate((el) => ({
      text: el.innerText.trim(),
      icons: el.querySelectorAll('svg').length,
      inHeading: Boolean(el.closest('.home-heading')),
    }))
    assert.equal(add.text, 'Add session')
    assert.equal(add.icons, 0, 'Add has no Plus icon')
    assert(add.inHeading, 'Add stays in the greeting row')
    await click('.home-add')
    assert.equal(await p.locator('.session-dialog').count(), 1, 'Add still opens the session dialog')
    await esc()
    await p.waitForTimeout(150)
    // Activity: only the two plan metrics; stray label removed; legacy tiles gone.
    const act = await p.locator('.study-summary').innerText()
    assert(!act.includes('Completed / planned'), 'stray Activity label removed')
    assert(
      act.includes('Today’s sessions') && act.includes('This week’s sessions'),
      'activity plan metrics kept',
    )
    assert(!act.includes('Streak') && !act.includes('Study time') && !act.includes('Completed'), 'legacy Activity tiles removed')
    // Today's Plan section replaced by the expanded Main Track card (PR18 §3).
    assert.equal(await p.locator('.home-section').count(), 0, 'Today’s Plan section removed')
    assert.equal(await p.locator('.side-track-heading, .plan-side-group, .home-section .agenda-card').count(), 0,
      'no separate Main/Side Track session presentations on Home')
    assert.equal(await p.locator('.track-today').count(), 1, 'expanded card shows Today’s topics')
    assert.match(await p.locator('.track-today-empty').innerText(), /No topics scheduled today/, 'simple empty state')
    await shot('home-refine')
    console.log('home header, greeting, add, activity, expanded topic card')
  })
  await run('side-manage', async ({ p, click, esc, goto, shot, state }) => {
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    const SIDE_IDS = ['dsa', 'generative-ai', 'system-design', 'career']
    const visible = async () => {
      await click('[data-manage-side-tracks]')
      await p.waitForTimeout(150)
      const states = await p.locator('.manage-tracks-dialog [role=switch]').evaluateAll((els) => els.map((e) => e.getAttribute('data-state')))
      await p.keyboard.press('Escape')
      await p.waitForTimeout(150)
      return states.map((s, i) => (s === 'checked' ? SIDE_IDS[i] : null)).filter(Boolean)
    }
    assert.deepEqual(await visible(), ['dsa'], 'DSA visible by default')
    await click('[data-manage-side-tracks]')
    assert.equal(await p.locator('.manage-tracks-dialog').count(), 1, 'Manage opens the contextual overlay')
    assert.equal(await p.locator('.top-back').count(), 0, 'Manage does not navigate to Settings')
    assert.equal(
      await p.locator('.manage-tracks-dialog .manage-track').count(),
      4,
      'complete Side Track list',
    )
    // PR12 correction: Manage shows only Side Track names + switches (no curriculum browsing).
    const browse = await p.locator('.manage-tracks-dialog').evaluate((el) => ({
      details: el.querySelectorAll('details').length,
      topics: el.querySelectorAll('.manage-topic').length,
      modules: el.querySelectorAll('.manage-module').length,
      rows: [...el.querySelectorAll('.manage-track')].map((r) => ({
        name: !!r.querySelector('.manage-track-copy b'),
        sw: !!r.querySelector('[role=switch]'),
        extra: r.querySelectorAll('small, details').length,
      })),
    }))
    assert.equal(browse.details + browse.topics + browse.modules, 0, 'no curriculum browsing UI in Manage')
    assert.equal(browse.rows.length, 4, 'one row per Side Track')
    assert(
      browse.rows.every((r) => r.name && r.sw && r.extra === 0),
      'each row is name + switch only',
      JSON.stringify(browse.rows),
    )
    const before = await state()
    const second = (await p.locator('.manage-tracks-dialog .manage-track-copy b').nth(1).innerText()).trim()
    const switches = p.locator('.manage-tracks-dialog [role=switch]')
    assert.equal(await switches.count(), 4, 'independent switch per Side Track')
    assert.equal(await switches.nth(0).getAttribute('data-state'), 'checked', 'DSA on by default')
    assert.equal(await switches.nth(1).getAttribute('data-state'), 'unchecked', 'Generative AI off by default')
    assert.equal(await switches.nth(2).getAttribute('data-state'), 'unchecked', 'System Design off by default')
    assert.equal(await switches.nth(3).getAttribute('data-state'), 'unchecked', 'Career off by default')
    await switches.nth(1).click()
    await p.waitForTimeout(150)
    assert.equal(await switches.nth(1).getAttribute('data-state'), 'checked', 'second switch toggles on')
    assert.equal(await switches.nth(0).getAttribute('data-state'), 'checked', 'first switch stays on (multi-select)')
    assert.equal(
      await p.locator('.manage-tracks-dialog .manage-track.selected').count(),
      2,
      'both visible tracks visually marked',
    )
    await esc()
    await p.waitForTimeout(250)
    assert.equal(await p.locator('.manage-tracks-dialog').count(), 0, 'Escape closes the overlay')
    assert.deepEqual(await visible(), ['dsa', 'generative-ai'], 'visibility follows the switches')
    await goto()
    await p.waitForTimeout(250)
    assert.deepEqual(await visible(), ['dsa', 'generative-ai'], 'visibility persists across reload')
    const after = await state()
    const strip = (s) => {
      const c = structuredClone(s)
      delete c.profile.homeSideTrack
      delete c.profile.homeSideTracks
      return JSON.stringify(c)
    }
    assert.equal(strip(after), strip(before), 'sessions, notes and progress unchanged by visibility')
    assert.equal(after.profile.homeSideTrack, undefined, 'legacy single-select field retired')
    assert.deepEqual(after.profile.homeSideTracks, ['dsa', 'generative-ai'], 'multi-select array stored')
    await shot('side-manage')
    console.log('side track overlay, selection, persistence')
  })
  await run('focus-ui', async ({ p, click, goto, shot }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    const order = await p
      .locator('.focus-panel')
      .evaluate((el) => [...el.children].map((c) => c.className.split(' ')[0]))
    assert.deepEqual(
      order,
      ['focus-head', 'focus-time', 'focus-caption', 'focus-controls'],
      'focus hierarchy: heading, timer, status label, actions',
    )
    const read = () =>
      p.evaluate(() => ({
        t: document.querySelector('.focus-time').innerText.replace(/\s/g, ''),
        c: document.querySelector('.focus-caption').innerText,
        b: document.querySelector('.focus-controls button').innerText,
      }))
    let s = await read()
    assert.equal(s.t, '45:00')
    assert.equal(s.c, '', 'no duration subtitle while idle')
    assert.equal(s.b, 'Start focus')
    await click('.focus-controls button')
    await p.waitForTimeout(120)
    s = await read()
    assert.equal(s.c, 'In progress')
    assert.equal(s.b, 'Pause focus')
    await p.clock.fastForward(60_000)
    await p.waitForTimeout(250)
    assert.equal((await read()).t, '44:00')
    await click('.focus-controls button')
    await p.waitForTimeout(120)
    s = await read()
    assert.equal(s.c, 'Paused')
    assert.equal(s.b, 'Start focus')
    await click('.focus-controls button')
    await p.clock.fastForward(44 * 60_000 + 1000)
    await p.waitForTimeout(400)
    s = await read()
    assert.equal(s.t, '00:00')
    assert.equal(s.c, 'Session complete')
    assert.equal(s.b, 'Start focus')
    await shot('focus-ui')
    console.log('focus idle/running/paused/completed labels')
  })

  await run('pr8-plan', async ({ p, click, text, nav, goto, shot }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    // Seed: session today, unfinished past session (overdue), completed past session.
    await click('.home-add')
    await p.fill('#sessionTitle', 'Hierarchy check')
    await p.locator('#sessionTopic').click()
    await p.getByRole('menuitemradio', { name: /^1\.1\.1/ }).first().click()
    await p.waitForTimeout(120)
    await p.fill('#sessionDate', '2026-12-14')
    await text('Add to plan')
    await click('.home-add')
    await p.fill('#sessionTitle', 'Overdue block')
    await p.fill('#sessionDate', '2026-12-10')
    await text('Add to plan')
    await click('.home-add')
    await p.fill('#sessionTitle', 'Done past block')
    await p.fill('#sessionDate', '2026-12-09')
    await text('Add to plan')
    await nav(1)
    // Weekly default: today auto-selected with a clear selected state, no dot on it.
    const today = p.locator('.day-strip [aria-current=date]')
    assert.equal(await today.getAttribute('aria-pressed'), 'true')
    assert.equal(await today.locator('.day-dot').count(), 0, 'selected today must show no dot')
    // Track + Session Status filter dropdowns are gone (heading/nav kept).
    assert.equal(await p.locator('.plan-filters').count(), 0, 'filter row removed')
    assert.equal(await p.locator('[aria-label="Filter sessions by status"]').count(), 0)
    assert.equal(await p.locator('[aria-label="Filter sessions by track"]').count(), 0)
    // Session card hierarchy: checkbox → topic name → duration/menu → subtopics; no clock ranges.
    const card = p.locator('.plan-session').first()
    const cardText = await card.innerText()
    assert.match(await card.locator('h3').innerText(), /Internet Fundamentals/, 'topic-linked card shows the topic name')
    assert.equal(await card.locator('.module-kicker').count(), 0, 'no track/module breadcrumb')
    assert(!/\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}/.test(cardText), `no clock ranges in card: ${cardText}`)
    assert.match(await card.locator('.plan-duration').innerText(), /^\d+m$|^\d+h( \d+m)?$/)
    assert.equal(await card.locator('.status-pill').count(), 0, 'Upcoming/status label removed from plan cards (PR #13 §6)')
    const details = card.locator('details.plan-subtopics')
    assert.equal(await details.count(), 1, 'subtopics disclosure kept under the title')
    assert(!/Estimated/i.test(await p.locator('.plan-screen').innerText()), 'no Estimated copy in Plan')
    // Weekly → Monthly.
    await click('.plan-view-switch button:has-text("Monthly")')
    await p.waitForSelector('.month-grid')
    assert.match(await p.locator('.week-switcher span').innerText(), /^Dec 2026$/)
    assert.equal(await p.locator('[aria-label="Previous month"]').count(), 1)
    assert.equal(await p.locator('[aria-label="Next month"]').count(), 1)
    await click('[aria-label="Next month"]')
    assert.match(await p.locator('.week-switcher span').innerText(), /^Jan 2027$/)
    await click('[aria-label="Previous month"]')
    assert.match(await p.locator('.week-switcher span').innerText(), /^Dec 2026$/)
    // Month cells: today selected + aria-current + no dot; overdue day carries the warning dot.
    const mToday = p.locator('.month-grid [aria-current=date]')
    assert.equal(await mToday.getAttribute('aria-pressed'), 'true')
    assert.equal(await mToday.locator('.day-dot').count(), 0, 'month today no dot')
    // Both unfinished past sessions (Dec 9 + Dec 10) are genuinely overdue at this point.
    assert.equal(await p.locator('.month-day.overdue .day-dot.overdue').count(), 2, 'overdue days dotted in month')
    // Selecting a date updates the session list; switching views preserves it.
    await p.locator('.month-day', { hasText: /^17$/ }).click()
    assert.match(await p.locator('.plan-day-header h2').innerText(), /Thursday/)
    await click('.plan-view-switch button:has-text("Weekly")')
    await p.waitForSelector('.day-strip')
    assert.match(await p.locator('.week-switcher span').innerText(), /Dec 14 – Dec 20/, 'week containing the selected date')
    assert.equal(await p.locator('.day-strip button.selected').count(), 1)
    assert.match(await p.locator('.day-strip button.selected').getAttribute('aria-label'), /Dec 17/)
    // Previous week: overdue day dotted and labelled; selecting it yields selected+overdue.
    await click('[aria-label="Previous week"]')
    assert.match(await p.locator('.week-switcher span').innerText(), /Dec 7 – Dec 13/)
    const overdueBtn = p.locator('.day-strip button').nth(3) // Thursday Dec 10
    assert.equal(await overdueBtn.locator('.day-dot.overdue').count(), 1, 'overdue unfinished day dotted')
    assert.match(await overdueBtn.getAttribute('aria-label'), /overdue unfinished sessions/)
    await overdueBtn.click()
    assert.match(await overdueBtn.getAttribute('class'), /selected/)
    assert.match(await overdueBtn.getAttribute('class'), /overdue/)
    // A past day whose sessions are all completed keeps no dot.
    await p.locator('.day-strip button').nth(2).click() // Wednesday Dec 9
    assert.equal(await p.locator('.plan-session').count(), 1)
    await click('.plan-done')
    await p.waitForTimeout(250)
    const wed = p.locator('.day-strip button').nth(2)
    assert.equal(await wed.locator('.day-dot').count(), 0, 'all-completed past day gets no dot')
    assert.match(await wed.getAttribute('aria-label'), /all sessions completed/)
    await shot('pr8-plan-week')
    await click('.plan-view-switch button:has-text("Monthly")')
    await p.waitForSelector('.month-grid')
    await shot('pr8-plan-month')
    console.log('pr8 plan weekly/monthly, date states, card hierarchy')
  })
  await run('pr8-hub', async ({ p, click, text, esc, nav, goto, shot }) => {
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    await nav(0)
    await click('.track-next-milestone button')
    await p.waitForSelector('.topic-hub')
    // Header: topic name + code + actual duration only (no breadcrumbs/eyebrow/verbose copy).
    const header = await p.locator('.hub-header').innerText()
    assert.match(header, /Internet Fundamentals/)
    assert.match(header, /1\.1\.1/)
    assert.match(header, /5h/)  // PR27 round 2 compact h/m
    assert(!/hours estimated/i.test(header), 'no verbose duration copy')
    assert(!/How the Web Works/.test(header), 'no module breadcrumb in header')
    assert.equal(await p.locator('.hub-eyebrow').count(), 0)
    // Self-assessment: heading + two balanced choices only.
    assert.equal(await p.locator('.hub-assess-chips button').count(), 2)
    assert.equal(await p.locator('.hub-assess .badge-neutral, .hub-assess span').filter({ hasText: 'Optional' }).count(), 0)
    assert.equal(await p.locator('.hub-assess p').count(), 0, 'no description copy')
    assert.equal(await p.locator('.hub-side-panel').count(), 0, 'redundant aside removed')
    assert(!/Estimated/i.test(await p.locator('.topic-hub').innerText()), 'no Estimated copy in Hub')
    // Resources library: Videos | PDFs & Links with the three verified demo videos.
    await click('[role=tab]:has-text("Resources")')
    assert.equal(await p.locator('.resource-view-switch button').count(), 2)
    assert.equal(await p.locator('.hub-resource').count(), 3, '3 demo videos seeded')
    const blob = (await p.locator('.hub-resource').allInnerTexts()).join('\n')
    assert(blob.includes('How The Web Works - The Big Picture') && blob.includes('Academind'))
    assert(blob.includes('HTML Tutorial for Beginners: HTML Crash Course') && blob.includes('Programming with Mosh'))
    assert(blob.includes('How does the internet work? (Full Course)') && blob.includes('freeCodeCamp.org'))
    assert.equal(await p.locator('.hub-resource .resource-delete').count(), 0, 'demos are not deletable')
    // In-app playback: official YouTube IFrame embed (on demand) + Open-on-YouTube fallback.
    await click('.resource-play')
    await p.waitForSelector('.video-dialog')
    const src = await p.locator('.video-dialog iframe').getAttribute('src')
    assert.match(src, /^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}\?autoplay=1/)
    assert.match(await p.locator('.video-open-youtube').getAttribute('href'), /youtube\.com\/watch\?v=/)
    await shot('pr8-video-player')
    await esc()
    await p.waitForTimeout(150)
    assert.equal(await p.locator('.video-dialog iframe').count(), 0, 'iframe unmounted when dialog closes')
    // User-added video: safe id extraction + dedupe + rejection of non-YouTube URLs.
    await p.fill('[placeholder="Video title"]', 'My lecture')
    await p.fill('[type=url]', 'https://youtu.be/8mAITcNt710')
    await text('Add video')
    assert.equal(await p.locator('.hub-resource').count(), 4)
    await p.fill('[placeholder="Video title"]', 'Duplicate lecture')
    await p.fill('[type=url]', 'https://www.youtube.com/watch?v=8mAITcNt710')
    await text('Add video')
    await p.getByText(/already in the topic library/).waitFor()
    assert.equal(await p.locator('.hub-resource').count(), 4, 'duplicate video not added')
    await p.fill('[placeholder="Video title"]', 'Not a video')
    await p.fill('[type=url]', 'https://example.com/video')
    await text('Add video')
    await p.getByText(/Use a real YouTube link/).waitFor()
    assert.equal(await p.locator('.hub-resource').count(), 4, 'invalid URL rejected')
    // PDFs & Links: reference link, validated PDF link, local upload preserved.
    await click('.resource-view-switch button:has-text("PDFs & Links")')
    assert.equal(await p.locator('.hub-resource').count(), 0, 'no files yet')
    await p.fill('[placeholder="Resource title"]', 'MDN docs')
    await p.fill('[type=url]', 'https://developer.mozilla.org/')
    await text('Add link')
    assert.match(await p.locator('.hub-resource').first().innerText(), /Reference link/)
    await p.fill('[placeholder="Resource title"]', 'Course syllabus')
    await p.fill('[type=url]', 'https://example.com/files/syllabus.pdf')
    await text('Add link')  // PR27 round 2: direct PDF URLs go through Add link
    assert.match(await p.locator('.hub-resource').first().innerText(), /PDF link/)
    await p.fill('[placeholder="Resource title"]', 'Doc page')
    await p.fill('[type=url]', 'https://example.com/doc')
    await text('Add link')
    assert.match(await p.locator('.hub-resource').first().innerText(), /Reference link/)
    assert.equal(await p.locator('.hub-resource').count(), 3, 'non-PDF URL added as reference link via Add link')
    const pdfPath = path.join(output, 'hub-syllabus.pdf')
    await p.pdf({ format: 'A4', path: pdfPath })
    await p.locator('.hub-file-picker input').setInputFiles(pdfPath)
    await p.locator('.hub-resource', { hasText: 'Local PDF' }).waitFor()
    assert.equal(await p.locator('.hub-resource').count(), 4)
    await shot('pr8-hub-library')
    // User rows stay deletable (confirm flow).
    await click('.hub-resource .resource-delete')
    await text('Remove')
    await p.waitForTimeout(200)
    assert.equal(await p.locator('.hub-resource').count(), 3, 'user resource removed')
    console.log('pr8 hub header, assessment, demo library, player, files')
  })
  await run('pr8-search', async ({ p, click, nav, goto }) => {
    await goto()
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await goto(); await p.waitForSelector('.home-screen')
    // Shared curriculum search: one leading icon inside the field, text starts after it.
    await nav(2)
    await p.waitForSelector('.curr-search input')
    const curr = p.locator('.curr-search')
    assert.equal(await curr.locator(':scope > svg').count(), 1, 'single leading icon')
    const pad = await p.locator('.curr-search input').evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))
    assert(pad >= 30, `input text must clear the icon (padding-left=${pad})`)
    await p.fill('.curr-search input', 'DNS')
    assert.equal(await p.locator('.curr-search input').inputValue(), 'DNS')
    // Shared command palette input keeps the same inside-icon pattern.
    await click('[aria-label=Search]')
    await p.waitForSelector('[data-slot=command-input]')
    assert.equal(await p.locator('[data-slot=command-input-wrapper] svg').count(), 1, 'one icon inside command input')
    const pad2 = await p.locator('[data-slot=command-input]').evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))
    assert(pad2 >= 24, `command text must clear the icon (padding-left=${pad2})`)
    await p.keyboard.press('Escape')
    console.log('pr8 shared search field')
  })
} finally {
  await browser.close()
}
