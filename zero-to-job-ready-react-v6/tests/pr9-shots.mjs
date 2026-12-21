import { chromium } from 'playwright'
import path from 'node:path'

// PR #9 before/after evidence for Syllabus + Notes.
// PREFIX=before runs against the baseline build; PREFIX=after against the PR build.
const PREFIX = process.env.PREFIX || 'after'
const OUT = 'previews'
const URL = process.env.APP_URL || 'http://localhost:4173'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const errors = []
async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.on('pageerror', e => errors.push(e.message))
  p.setDefaultTimeout(8000)
  // Hide transient toasts so evidence shots show the UI, not notifications.
  await p.addInitScript(() => {
    const hide = () => {
      const style = document.createElement('style')
      style.textContent = '[data-sonner-toaster]{display:none!important}'
      document.head.appendChild(style)
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hide, { once: true })
    else hide()
  })
  return p
}
async function setTheme(p, t) {
  await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), t)
  await p.waitForTimeout(150)
}
async function shot(p, name) {
  await p.waitForTimeout(120)
  await p.screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`) })
  console.log('shot', `${PREFIX}-${name}`)
}
const nav = (p, i) =>
  p.locator(p.viewportSize().width >= 940 ? '.side-nav button' : '.mobile-nav button').nth(i).click()

async function onboard(p) {
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
}
async function makeNotes(p) {
  const create = async (title, body, topic) => {
    await nav(p, 3)
    // Empty state on the first note, the heading button afterwards.
    await p.locator('.notes-empty button, .note-new-button').first().click()
    await p.fill('#noteTitle', title)
    await p.fill('#noteBody', body)
    if (topic) {
      await p.locator('#noteTopic').click()
      await p.getByRole('menuitemradio', { name: new RegExp('^' + topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click()
      await p.waitForTimeout(100)
    }
    await p.getByText('Save note', { exact: true }).click()
    await p.waitForTimeout(250)
  }
  await create(
    'DNS resolvers and caching',
    'Recursive resolvers, root servers, TTL trade-offs, and how a cold cache changes first-lookup latency.',
    '1.1.1',
  )
  await create(
    'Interview prep checklist',
    'Two weeks of algorithm drills, one system-design mock, and a reviewed resume before applying.',
    '',
  )
}

// --- Syllabus ---
for (const w of [390, 1280]) {
  const p = await newPage(w, w >= 768 ? 900 : 844)
  await onboard(p)
  await nav(p, 2)
  await p.waitForSelector('.curriculum-tools')
  await setTheme(p, 'dark')
  await shot(p, `syllabus-${w}-dark`)
  if (w === 1280) {
    await setTheme(p, 'light')
    await shot(p, 'syllabus-1280-light')
    await setTheme(p, 'dark')
  }
  await p.close()
}

// --- Notes: cards, filters, browse tree, editor dialog ---
{
  const p = await newPage(1280, 900)
  await onboard(p)
  await makeNotes(p)
  await setTheme(p, 'dark')
  await shot(p, 'notes-cards-1280-dark')
  await setTheme(p, 'light')
  await shot(p, 'notes-cards-1280-light')
  await setTheme(p, 'dark')
  await p.getByRole('tab', { name: /By topic/ }).click()
  await p.waitForSelector('.notes-browse-tree')
  await shot(p, 'notes-browse-1280-dark')
  await p.getByRole('tab', { name: /All notes/ }).click()
  await p.locator('.note-new-button').click()
  await p.waitForSelector('.note-dialog')
  await p.locator('.note-dialog').evaluate((el) => { el.scrollTop = el.scrollHeight })
  await shot(p, 'note-dialog-1280-dark')
  await p.keyboard.press('Escape')
  await p.close()
}
{
  const p = await newPage(390, 844)
  await onboard(p)
  await makeNotes(p)
  await setTheme(p, 'dark')
  await shot(p, 'notes-cards-390-dark')
  const toggle = p.locator('.note-filter-toggle')
  if (await toggle.isVisible().catch(() => false)) {
    await toggle.click()
    await p.waitForTimeout(250)
    await shot(p, 'notes-filters-390-dark')
  } else {
    await shot(p, 'notes-filters-390-dark')
  }
  await p.getByRole('tab', { name: /By topic/ }).click()
  await p.waitForSelector('.notes-browse-tree')
  await shot(p, 'notes-browse-390-dark')
  await p.getByRole('tab', { name: /All notes/ }).click()
  await p.locator('.note-new-button').click()
  await p.waitForSelector('.note-dialog')
  await p.locator('.note-dialog').evaluate((el) => { el.scrollTop = el.scrollHeight })
  await shot(p, 'note-dialog-390-dark')
  await p.keyboard.press('Escape')
  await p.close()
}

await browser.close()
if (errors.length) {
  console.log('page errors:', errors)
  process.exitCode = 1
}
console.log('done', PREFIX)
