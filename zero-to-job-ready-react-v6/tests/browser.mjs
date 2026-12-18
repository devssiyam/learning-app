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
async function run(name, scenario) {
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
      for (let name of ['Sign in', 'Sign up', 'Start demo']) {
        await text(name)
        await click('.onboarding-next')
        await click('.onboarding-next')
        await click('.onboarding-next')
        await wait()
        assert((await state()).sessions.length > 0)
        console.log(name, 'onboarded')
        if (name != 'Start demo') {
          await p.evaluate(() => localStorage.clear())
          await p.reload()
        }
      }
      await click('.profile-trigger')
      await text('Sign in')
      for (let i = 0; i < 2; i++)
        await p.locator('.auth-provider').nth(i).click()
      await text('Admin')
      await p.fill('#adminEmail', 'qa@example.org')
      await p.fill('#adminPassword', 'not-a-credential')
      await click('.auth-submit')
      await esc()
      await click('.profile-trigger')
      await text('Admin access')
      await p.waitForSelector('#adminEmail')
      await esc()
      console.log('demo auth')
      await p.waitForTimeout(2700)
      await click('.track-next-milestone button')
      await click('.hub-subtopic-check')
      assert.equal(
        await p.locator('.hub-meter').getAttribute('aria-valuenow'),
        '25',
      )
      await text('Mark topic complete')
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
        '[placeholder="Resource title"]',
        'Harvard CS50 – Introduction to Computer Science',
      )
      const url = 'https://www.youtube.com/watch?v=8mAITcNt710'
      await p.fill('[type=url]', url)
      await text('Add link')
      assert.equal(
        await p.locator('.hub-resource a').first().getAttribute('href'),
        url,
      )
      await p
        .locator('.hub-file-picker input')
        .setInputFiles(path.join(output, 'Syllabus.pdf'))
      await text('Preview')
      await p.waitForSelector('iframe')
      let dl = p.waitForEvent('download')
      await text('Download PDF')
      assert(pdf.equals(fs.readFileSync(await (await dl).path())))
      await esc()
      await p.reload()
      await click('.track-next-milestone button')
      await click('[role=tab]:has-text("Resources")')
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
      assert.equal((await state()).notes[0].body, '**Network**')
      await click('[aria-label="Close note editor"]')
      await click('.hub-note-item button')
      await p.fill('.note-textarea', 'Network edited')
      await wait()
      assert.equal((await state()).notes[0].body, 'Network edited')
      await click('[aria-label="Delete Reading"]')
      await wait()
      assert.equal((await state()).notes.length, 0)
      console.log('notes')
      await nav(1)
      await click('.plan-session-copy h3 button')
      await p.waitForSelector('.topic-hub')
      await nav(1)
      await click('.focus-plan-card button')
      await p.clock.fastForward(1501000)
      await wait()
      assert(
        (await state()).sessions.some((s) => s.actualMinutes === 25 && s.done),
      )
      console.log('focus logged')
      await click('.profile-trigger')
      dl = p.waitForEvent('download')
      await text('Export backup')
      await (await dl).saveAs(path.join(output, 'backup.json'))
      await click('.profile-trigger')
      await text('Settings')
      await text('Review progress reset')
      await text('Keep my data')
      assert(Object.keys((await state()).topics).length)
      await text('Review progress reset')
      await click('.danger-confirm')
      await wait()
      assert(!Object.keys((await state()).topics).length)
      await p
        .locator('.import-button input')
        .setInputFiles(path.join(output, 'backup.json'))
      await wait()
      assert(Object.keys((await state()).topics).length)
      await text('Review workspace reset')
      await click('.danger-confirm')
      await p.waitForSelector('.welcome-copy')
      await click('.skip-setup-link')
      await click('.profile-trigger')
      await text('Settings')
      await p
        .locator('.import-button input')
        .setInputFiles(path.join(output, 'backup.json'))
      await wait()
      await nav(0)
      await click('.track-next-milestone button')
      await click('[role=tab]:has-text("Resources")')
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
    await click('.skip-setup-link')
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
    await click('.auto-plan-link')
    await click('.action-preview-dialog .onboarding-next')
    await p.waitForTimeout(400)
    const original = (await state()).sessions
    assert(original.length > 0)
    await click('.auto-plan-link')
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
    await p.selectOption('[aria-label="Filter syllabus by track"]', 'dsa')
    await click('.phase-trigger')
    await click('.topic-open')
    await text('Mark topic complete')
    await nav(0)
    await p.waitForTimeout(150)
    console.log(
      'stats',
      await p.locator('.main-track-numbers,.side-track-card').allInnerTexts(),
    )
    assert(
      (await p.locator('.side-track-card').first().innerText()).includes('1/'),
    )
    assert((await p.locator('.main-track-numbers').innerText()).startsWith('0'))
    await nav(4)
    assert.match(
      await p.locator('.progress-signals').innerText(),
      /Not enough data/,
    )
  })
  await run('setup', async ({ p, click, goto, shot }) => {
    await goto()
    for (const width of widths) {
      await p.setViewportSize({ width, height: 750 })
      for (const step of ['welcome', 'rhythm', 'timeline', 'review']) {
        assert(
          await p
            .locator('.first-launch-panel')
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          `${step} at ${width}`,
        )
        if (width === 320) await shot(step + width)
        if (step === 'welcome') await click('.welcome-choice.primary')
        else if (step !== 'review') await click('.onboarding-next')
      }
      for (let i = 0; i < 3; i++) await click('.onboarding-back')
    }
  })
  await run('history', async ({ p, click, text, nav, goto, state }) => {
    await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
    await goto()
    await click('.skip-setup-link')
    await nav(3)
    await click('.notes-empty button')
    await p.fill('.shared-note-title', 'Protocol')
    await p.fill('.note-textarea', 'TLS')
    await text('Save note')
    await click('[aria-label="Actions for Protocol"]')
    await text('Edit note')
    await p.fill('.note-textarea', 'TLS handshake')
    await text('Save changes')
    await p.waitForTimeout(250)
    assert.equal((await state()).notes[0].body, 'TLS handshake')
    await click('[aria-label=Search]')
    await p.fill('[cmdk-input]', 'Internet Fundamentals')
    await p.keyboard.press('Enter')
    await text('Mark topic complete')
    await nav(1)
    await click('.auto-plan-link')
    await click('.action-preview-dialog .onboarding-next')
    await click('.plan-done')
    await p.waitForTimeout(250)
    assert((await state()).sessions.some((s) => s.done))
    await p.clock.fastForward(4 * 86400000)
    await p.reload()
    await nav(4)
    assert.match(
      await p.locator('.progress-signal.forecast').innerText(),
      /Estimate based on 5 days/,
    )
    await p.clock.fastForward(2 * 86400000)
    await p.reload()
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
    await click('.skip-setup-link')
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
      await click('.continue-topic-card')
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
      await check('profile')
      await text('Settings')
      await check('settings')
      await text('Review progress reset')
      await check('reset')
      await esc()
      console.log('checked', w)
    }
  })
} finally {
  await browser.close()
}
