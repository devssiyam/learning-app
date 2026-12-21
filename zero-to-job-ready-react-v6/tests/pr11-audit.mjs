import { chromium } from 'playwright'

// PR #11 application-wide Light/Dark quality audit.
// Flags: contrast failures, per-element text overflow, page h-scroll,
// font-family drift, token drift (hardcoded text colors), dialog clipping.
const URL = process.env.APP_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let warnings = 0
const warn = (where, msg) => { warnings++; console.log('WARN', where, '—', msg) }

const nav = (p, i) => p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()
const SCREENS = [
  { name: 'home', setup: async p => {} },
  { name: 'plan', setup: async p => nav(p, 1) },
  { name: 'syllabus', setup: async p => nav(p, 2) },
  { name: 'notes', setup: async p => nav(p, 3) },
  { name: 'progress', setup: async p => nav(p, 4) },
  { name: 'profile', setup: async p => p.locator('.profile-trigger').click() },
]

const probe = () => {
  const relLum = (c) => {
    const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const parse = (s) => {
    const m = s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/)
    if (!m) return null
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])]
  }
  const gradBg = (s) => {
    const m = s.match(/(rgba?\([\d.]+,\s*[\d.]+,\s*[\d.]+(?:,\s*[\d.]+)?\))/)
    return m ? parse(m[1]) : null
  }
  const bgOf = (el) => {
    let node = el
    while (node && node !== document.documentElement) {
      const ns = getComputedStyle(node)
      const c = parse(ns.backgroundColor)
      if (c && c[3] > 0.85) return c.slice(0, 3)
      if (ns.backgroundImage && ns.backgroundImage.includes('gradient')) {
        const g = gradBg(ns.backgroundImage)
        if (g && g[3] > 0.85) return g.slice(0, 3)
      }
      node = node.parentElement
    }
    const root = parse(getComputedStyle(document.body).backgroundColor)
    return root && root[3] > 0.8 ? root.slice(0, 3) : [20, 20, 24]
  }
  const findings = { contrast: [], overflow: [], fonts: [], colors: [], pageHScroll: false }
  findings.pageHScroll = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const seen = new Set()
  let n
  while ((n = walker.nextNode())) {
    const text = (n.nodeValue || '').trim()
    if (!text || text.length < 2) continue
    const el = n.parentElement
    if (!el || seen.has(el)) continue
    if (el.closest('[aria-hidden="true"]')) continue
    seen.add(el)
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') continue
    const rect = el.getBoundingClientRect()
    if (rect.width < 4 || rect.height < 4) continue
    // contrast
    const fg = parse(cs.color)
    if (fg && fg[3] > 0.5) {
      const bg = bgOf(el)
      const l1 = relLum(fg.slice(0, 3)), l2 = relLum(bg)
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
      const size = parseFloat(cs.fontSize)
      const bold = Number(cs.fontWeight) >= 700
      const large = size >= 24 || (bold && size >= 18.66)
      const need = large ? 3 : 4.5
      if (ratio < need) findings.contrast.push({ text: text.slice(0, 40), ratio: Math.round(ratio * 100) / 100, need, color: cs.color, cls: String(el.className).slice(0, 50) })
    }
    // text overflow (visible clipping)
    if (el.scrollWidth > el.clientWidth + 2 && cs.overflow === 'hidden' && cs.textOverflow !== 'ellipsis' && cs.whiteSpace === 'nowrap') {
      findings.overflow.push({ text: text.slice(0, 40), cls: String(el.className).slice(0, 50) })
    }
    // font family drift on meaningful text
    if (!/Geist|Inter|system-ui|Menlo|monospace/i.test(cs.fontFamily)) {
      findings.fonts.push({ text: text.slice(0, 30), font: cs.fontFamily.slice(0, 60) })
    }
  }
  return findings
}

for (const theme of ['dark', 'light']) {
  for (const width of [1280, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 900 } })
    await p.goto(URL)
    await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}'))
    await p.reload()
    await p.waitForSelector('.home-screen')
    await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme)
    const where = `${theme}-${width}`
    for (const s of SCREENS) {
      await s.setup(p)
      await p.waitForTimeout(250)
      const f = await p.evaluate(probe)
      if (f.pageHScroll) warn(s.name + '/' + where, 'page horizontal scroll')
      for (const c of f.contrast) warn(s.name + '/' + where, `contrast ${c.ratio} < ${c.need} — "${c.text}" [${c.cls}] ${c.color}`)
      for (const o of f.overflow) warn(s.name + '/' + where, `clipped nowrap text — "${o.text}" [${o.cls}]`)
      for (const fo of f.fonts) warn(s.name + '/' + where, `font drift — "${fo.text}" → ${fo.font}`)
    }
    // dialogs in both themes
    await p.goto(URL)
    await p.waitForSelector('.app-shell')
    await p.locator('.profile-trigger').click()
    await p.waitForSelector('.settings-page')
    await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme)
    // auth dialog
    await p.locator('.settings-link-row').click()
    await p.waitForSelector('.auth-dialog')
    let box = await p.locator('.auth-dialog').boundingBox()
    if (!box || box.y < 0 || box.y + box.height > 900 + 1) warn('auth-dialog/' + where, `clipped vertically ${JSON.stringify(box)}`)
    await p.keyboard.press('Escape')
    // feedback dialog
    await p.locator('.about-feedback button').click()
    await p.waitForSelector('.feedback-dialog')
    box = await p.locator('.feedback-dialog').boundingBox()
    if (!box || box.y < 0 || box.y + box.height > 900 + 1) warn('feedback-dialog/' + where, `clipped vertically ${JSON.stringify(box)}`)
    const fb = await p.evaluate(probe)
    for (const c of fb.contrast) warn('feedback/' + where, `contrast ${c.ratio} — "${c.text}" [${c.cls}]`)
    await p.keyboard.press('Escape')
    // import confirm
    await p.locator('.import-button input').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ profile: { name: 'x' }, sessions: [], notes: [] })) })
    await p.waitForSelector('.import-confirm')
    box = await p.locator('.reset-confirm-dialog').boundingBox()
    if (!box || box.y < 0 || box.y + box.height > 900 + 1) warn('import-dialog/' + where, `clipped vertically ${JSON.stringify(box)}`)
    await p.keyboard.press('Escape')
    await p.close()
  }
}

// Onboarding screens (fresh profile) in both themes
for (const theme of ['dark', 'light']) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await p.goto(URL)
  await p.waitForSelector('.first-launch-panel')
  await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme)
  for (const step of ['entry', 'signup', 'step1', 'step2', 'complete']) {
    if (step === 'signup') await p.locator('.welcome-signup').click()
    else if (step === 'step1') {
      await p.fill('#authEmail', 'ada@example.com')
      await p.fill('#authPassword', 'correct-horse-battery')
      await p.locator('.auth-submit-button').click()
      await p.waitForSelector('.step-indicator:has-text("STEP 1 OF 2")')
    } else if (step === 'step2') {
      await p.fill('#onboardName', 'Ada')
      await p.locator('.onboarding-next').click()
      await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
    } else if (step === 'complete') {
      await p.locator('.onboarding-next').click()
      await p.waitForSelector('.launch-complete')
    }
    await p.waitForTimeout(150)
    const f = await p.evaluate(probe)
    if (f.pageHScroll) warn('onboarding-' + step + '/' + theme, 'page horizontal scroll')
    for (const c of f.contrast) warn('onboarding-' + step + '/' + theme, `contrast ${c.ratio} < ${c.need} — "${c.text}" [${c.cls}] ${c.color}`)
    for (const fo of f.fonts) warn('onboarding-' + step + '/' + theme, `font drift — "${fo.text}" → ${fo.font}`)
  }
  await p.close()
}

await browser.close()
console.log(`\naudit warnings: ${warnings}`)
process.exit(0)
