import { chromium } from 'playwright'

// PR #9 verification: DOM/computed-style assertions for Syllabus + Notes refinement.
const URL = process.env.APP_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let failures = 0
let checks = 0
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}
const hexRgb = (hex) => {
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i)
  if (!m) return null
  const n = parseInt(m[1], 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

async function page(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
  return p
}
const nav = (p, i) =>
  p.locator(p.viewportSize().width >= 940 ? '.side-nav button' : '.mobile-nav button').nth(i).click()
const noHScroll = (p) =>
  p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)

async function syllabusChecks(p, label) {
  console.log(`SYLLABUS ${label}`)
  await nav(p, 2)
  await p.waitForSelector('.curriculum-tools')
  ok((await p.locator('.continue-topic-card').count()) === 0, `${label} no continue card`)
  ok((await p.locator('.syllabus-summary-row').count()) === 0, `${label} no summary row`)
  const order = await p.evaluate(() => {
    const stack = document.querySelector('.page-stack')
    const first = stack?.firstElementChild
    const tools = document.querySelector('.curriculum-tools')
    const search = document.querySelector('.curr-search')
    const filters = document.querySelector('.curriculum-filters')
    return {
      firstIsTools: Boolean(first && tools && first === tools),
      searchBeforeFilters: Boolean(search && filters && search.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING),
      searchTop: search?.getBoundingClientRect().top ?? 0,
      filtersTop: filters?.getBoundingClientRect().top ?? 0,
      searchW: search?.getBoundingClientRect().width ?? 0,
      viewW: document.querySelector('.view-area')?.getBoundingClientRect().width ?? 0,
    }
  })
  ok(order.firstIsTools, `${label} tools = first block under page header`)
  ok(order.searchBeforeFilters && order.searchTop < order.filtersTop, `${label} search above track/status filters`)
  ok(order.searchW >= order.viewW * 0.9, `${label} search uses content width`, JSON.stringify(order))
  const search = await p.evaluate(() => {
    const wrap = document.querySelector('.curr-search')
    const input = wrap.querySelector('input')
    const icons = wrap.querySelectorAll('svg')
    const cs = getComputedStyle(input)
    return { icons: icons.length, pad: parseFloat(cs.paddingLeft), iconLeft: icons[0]?.getBoundingClientRect().left, inputLeft: input.getBoundingClientRect().left }
  })
  ok(search.icons === 1, `${label} single leading search icon`, JSON.stringify(search))
  ok(search.pad >= 30, `${label} search input padding-left contract`, String(search.pad))
  ok(search.iconLeft > search.inputLeft && search.iconLeft < search.inputLeft + 30, `${label} icon aligned inside input`)
  const track = await p.evaluate(() => {
    const labels = [...document.querySelectorAll('.curriculum-filters > .curriculum-filter')]
    const first = labels[0]
    const selects = [...document.querySelectorAll('.curriculum-filters .topic-picker-trigger')]
    return {
      firstLabel: first?.childNodes[0]?.textContent?.trim(),
      firstWeight: Number(getComputedStyle(first).fontWeight),
      firstColor: getComputedStyle(first).color,
      trackBorder: getComputedStyle(selects[0]).borderTopColor,
      statusBorder: getComputedStyle(selects[1]).borderTopColor,
      trackW: selects[0].getBoundingClientRect().width,
      statusW: selects[1].getBoundingClientRect().width,
    }
  })
  ok(track.firstLabel === 'Track', `${label} Track selector first`, JSON.stringify(track))
  ok(track.firstWeight >= 600, `${label} Track label emphasized`, String(track.firstWeight))
  ok(track.trackBorder !== track.statusBorder, `${label} Track select visually distinct`, JSON.stringify(track))
  ok(await noHScroll(p), `${label} no horizontal scroll`)
  // Hierarchy + expansion + search still work
  await p.locator('.phase-trigger').first().click()
  await p.waitForSelector('.module-card')
  ok((await p.locator('.module-card').count()) > 0, `${label} phase expands to modules`)
  ok((await p.locator('.topic-open').count()) > 0, `${label} topic rows present`)
  await p.fill('.curr-search input', 'DNS')
  const visibleTopics = await p.locator('.topic-open').count()
  ok(visibleTopics >= 1 && visibleTopics < 40, `${label} search narrows curriculum`, String(visibleTopics))
  ok((await p.inputValue('.curr-search input')) === 'DNS', `${label} search value preserved`)
  await p.fill('.curr-search input', '')
}

async function notesChecks(p, label) {
  console.log(`NOTES ${label}`)
  await nav(p, 3)
  await p.waitForSelector('.notes-heading')
  // seed two notes (one topic-linked)
  const create = async (title, body, topic) => {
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
  await create('DNS resolvers and caching', 'Recursive resolvers, root servers, and TTL trade-offs.', '1.1.1')
  await create('Interview prep checklist', 'Two weeks of algorithm drills and a reviewed resume.', '')

  const tabs = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('.notes-view-tabs button')]
    const active = document.querySelector('.notes-view-tabs button.active')
    const btn = document.querySelector('.note-new-button')
    const r0 = btns[0].getBoundingClientRect()
    const r1 = btns[1].getBoundingClientRect()
    const rb = btn?.getBoundingClientRect()
    const overlap = rb && !(r1.right <= rb.left || rb.right <= r1.left || r1.bottom <= rb.top || rb.bottom <= r1.top)
    return {
      count: btns.length,
      h0: Math.round(r0.height),
      h1: Math.round(r1.height),
      activeColor: getComputedStyle(active).color,
      activeBg: getComputedStyle(active).backgroundColor,
      gap: Math.round(r1.left - r0.right),
      overlap: Boolean(overlap),
      newText: btn?.textContent?.trim(),
      newSvgs: btn?.querySelectorAll('svg').length ?? -1,
    }
  })
  ok(tabs.count === 2, `${label} All notes + By topic tabs`, JSON.stringify(tabs))
  ok(Math.abs(tabs.h0 - tabs.h1) <= 1, `${label} tab heights balanced`, `${tabs.h0}/${tabs.h1}`)
  ok(tabs.gap >= 6, `${label} tab spacing`, String(tabs.gap))
  // PR25: active notes tab is now a filled primary pill, so its text uses the
  // primary foreground token instead of the accent color.
  const fg = hexRgb(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--btn-primary-fg')))
  ok(tabs.activeColor === fg, `${label} active tab uses primary fg`, `${tabs.activeColor} vs ${fg}`)
  ok(!tabs.overlap, `${label} tabs do not overlap New note button`)
  ok(tabs.newText === 'New note', `${label} New note text only`, String(tabs.newText))
  ok(tabs.newSvgs === 0, `${label} New note has no icon`, String(tabs.newSvgs))

  const narrow = p.viewportSize().width <= 620
  const panel = await p.evaluate(() => {
    const el = document.querySelector('.note-filter-panel')
    const cs = getComputedStyle(el)
    const labels = [...el.querySelectorAll('label')].map((l) => l.getBoundingClientRect())
    const selects = [...el.querySelectorAll('select')].map((s) => s.getBoundingClientRect())
    return {
      display: cs.display,
      cols: cs.gridTemplateColumns.split(' ').length,
      trackW: Math.round(selects[0]?.width || 0),
      topicW: Math.round(selects[1]?.width || 0),
      createdW: Math.round(selects[2]?.width || 0),
      labelsTop: labels.map((r) => Math.round(r.top)),
      panelW: Math.round(el.getBoundingClientRect().width),
      lastW: Math.round(labels[4]?.width || 0),
      toggleVisible: getComputedStyle(document.querySelector('.note-filter-toggle')).display !== 'none',
    }
  })
  if (narrow) {
    ok(panel.toggleVisible, `${label} filter toggle on narrow`)
    ok(panel.display === 'none', `${label} panel collapsed behind toggle on narrow`, panel.display)
    await p.locator('.note-filter-toggle').click()
    const open = await p.evaluate(() => {
      const el = document.querySelector('.note-filter-panel')
      const labels = [...el.querySelectorAll('label')].map((l) => Math.round(l.getBoundingClientRect().top))
      const last = el.querySelector('label:last-child').getBoundingClientRect()
      const panelW = el.getBoundingClientRect().width
      return { open: getComputedStyle(el).display === 'grid', sameRow: Math.abs(labels[0] - labels[1]) < 4, lastFull: last.width >= panelW * 0.9 }
    })
    ok(open.open, `${label} panel opens on narrow`)
    ok(open.sameRow, `${label} Track+Topic share first row (separate rows below)`)
    ok(open.lastFull, `${label} Sort spans full row (no crush)`)
  } else {
    ok(panel.display === 'grid', `${label} five filters visible on desktop`, panel.display)
    ok(panel.cols === 5, `${label} 5-column filter row`, String(panel.cols))
    ok(panel.topicW > panel.createdW, `${label} Topic column wider than Created (names readable)`, JSON.stringify(panel))
    ok(panel.trackW >= 130, `${label} Track select width`, String(panel.trackW))
    ok(panel.toggleVisible === false, `${label} no filter toggle clutter on desktop`)
  }
  ok(await noHScroll(p), `${label} no horizontal scroll (notes)`)

  const cards = await p.evaluate(() => {
    const els = [...document.querySelectorAll('.note-card')]
    const r = els.map((e) => e.getBoundingClientRect())
    const cs = els.map((e) => getComputedStyle(e))
    const h3 = els[0].querySelector('h3')
    const body = els[0].querySelector('p')
    const foot = els[0].querySelector('.note-footer')
    return {
      count: els.length,
      pad: cs[0].paddingLeft,
      gap: r.length > 1 ? Math.round(r[1].top - r[0].bottom) : -1,
      h3MarginTop: getComputedStyle(h3).marginTop,
      h3Size: getComputedStyle(h3).fontSize,
      bodyLh: getComputedStyle(body).lineHeight,
      bodySize: getComputedStyle(body).fontSize,
      footSize: getComputedStyle(foot).fontSize,
      heights: r.map((x) => Math.round(x.height)),
      footerWrap: getComputedStyle(foot).flexWrap,
    }
  })
  ok(cards.count === 2, `${label} two cards`, String(cards.count))
  ok(parseFloat(cards.pad) >= 18, `${label} card padding 18`, cards.pad)
  ok(cards.gap >= 16, `${label} card-to-card spacing >=16`, String(cards.gap))
  ok(parseFloat(cards.h3MarginTop) >= 13, `${label} heading margin`, cards.h3MarginTop)
  ok(parseFloat(cards.bodyLh) / parseFloat(cards.bodySize) >= 1.55, `${label} body line-height readable`, `${cards.bodyLh}/${cards.bodySize}`)
  ok(parseFloat(cards.footSize) >= 11, `${label} metadata font readable`, cards.footSize)
  ok(cards.heights.every((h) => h <= 260), `${label} cards stay compact`, JSON.stringify(cards.heights))
  console.log('  MEASURE cards', JSON.stringify(cards))

  // Filtering behavior preserved (panel must be visible on narrow)
  if (await p.evaluate(() => getComputedStyle(document.querySelector('.note-filter-panel')).display === 'none')) {
    await p.locator('.note-filter-toggle').click()
  }
  await p.selectOption('.note-filter-panel select >> nth=1', { label: '1.1.1 · Internet Fundamentals' })
  const filtered = await p.locator('.note-card').count()
  ok(filtered === 1, `${label} topic filter narrows to 1 note`, String(filtered))
  await p.selectOption('.note-filter-panel select >> nth=1', 'all')
  ok((await p.locator('.note-card').count()) === 2, `${label} filter reset restores notes`)

  // Browse tree (By topic)
  await p.getByRole('tab', { name: /By topic/ }).click()
  await p.waitForSelector('.notes-browse-tree')
  const browse = await p.evaluate(() => {
    const track = document.querySelector('.notes-browse-track')
    const summary = track.querySelector(':scope > summary')
    const b = summary.querySelector('b')
    const module = track.querySelector('.notes-browse-module')
    const topic = module?.querySelector('.notes-browse-topic')
    return {
      wrap: getComputedStyle(summary).flexWrap,
      nameClipped: b.scrollWidth > b.clientWidth + 1,
      trackInModule: Boolean(module),
      moduleInTrack: track.contains(module),
      topicInModule: Boolean(module && module.contains(topic)),
      hierarchy: Boolean(track && module && topic),
      moduleWrap: getComputedStyle(module.querySelector(':scope > summary')).flexWrap,
    }
  })
  ok(browse.wrap === 'wrap', `${label} track summary wraps (no name compression)`, browse.wrap)
  ok(!browse.nameClipped, `${label} track name not clipped`)
  ok(browse.moduleWrap === 'wrap', `${label} module summary wraps`)
  ok(browse.hierarchy, `${label} Track>Module>Topic DOM hierarchy`)
  // expand track, open state
  await p.locator('.notes-browse-track > summary').click()
  const openState = await p.evaluate(() => {
    const t = document.querySelector('.notes-browse-track')
    const svg = t.querySelector(':scope > summary > svg')
    return { open: t.open, rot: getComputedStyle(svg).transform }
  })
  ok(openState.open && openState.rot !== 'none', `${label} open state indicator`, JSON.stringify(openState))

  // Editor footer: Save filled + Cancel outlined, matched heights
  await p.getByRole('tab', { name: /All notes/ }).click()
  await p.locator('.note-new-button').click()
  await p.waitForSelector('.note-dialog')
  const foot = await p.evaluate(() => {
    const dialog = document.querySelector('.note-dialog')
    const actions = dialog.querySelector('.dialog-actions')
    const [cancel, save] = actions.children
    const c = getComputedStyle(cancel)
    const s = getComputedStyle(save)
    return {
      n: actions.children.length,
      cancelH: Math.round(cancel.getBoundingClientRect().height),
      saveH: Math.round(save.getBoundingClientRect().height),
      cancelBorder: c.borderTopWidth + ' ' + c.borderTopColor,
      cancelBg: c.backgroundColor,
      saveBg: s.backgroundColor,
      cancelRadius: c.borderTopLeftRadius,
      saveRadius: s.borderTopLeftRadius,
      saveText: save.textContent.trim(),
      cancelText: cancel.textContent.trim(),
      sameH: Math.abs(cancel.getBoundingClientRect().height - save.getBoundingClientRect().height) <= 1,
    }
  })
  ok(foot.n === 2 && foot.sameH, `${label} footer buttons matched heights`, JSON.stringify(foot))
  ok(parseFloat(foot.cancelBorder) >= 1 && !/rgba\(0, 0, 0, 0\)|transparent/.test(foot.cancelBorder), `${label} Cancel outlined (visible border)`, foot.cancelBorder)
  ok(foot.cancelBg !== foot.saveBg, `${label} Cancel secondary vs Save filled`)
  ok(foot.saveText === 'Save note' && foot.cancelText === 'Cancel', `${label} footer labels preserved`, JSON.stringify(foot))
  ok(foot.cancelRadius === foot.saveRadius, `${label} footer radius consistent`, `${foot.cancelRadius}/${foot.saveRadius}`)
  // focus-visible via keyboard
  let focusOk = false
  for (let i = 0; i < 8 && !focusOk; i++) {
    await p.keyboard.press('Tab')
    focusOk = await p.evaluate(() => {
      const el = document.activeElement
      if (!el || !el.closest('.note-dialog .dialog-actions')) return false
      const cs = getComputedStyle(el)
      return el.matches(':focus-visible') && parseFloat(cs.outlineWidth) >= 1 && cs.outlineStyle !== 'none'
    })
  }
  ok(focusOk, `${label} keyboard focus ring on footer buttons`)
  // Cancel closes without adding; Save adds a note
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  ok((await p.locator('.note-dialog').count()) === 0, `${label} cancel/esc closes editor`)
  ok((await p.locator('.note-card').count()) === 2, `${label} no note added on cancel`)
}

// --- main matrix ---
for (const theme of ['dark', 'light']) {
  for (const [w, h] of [[320, 720], [390, 844], [768, 900], [1280, 900]]) {
    const p = await page(w, h)
    await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    await syllabusChecks(p, `${w}-${theme}`)
    await p.close()
  }
}
for (const theme of ['dark', 'light']) {
  for (const [w, h] of [[320, 720], [390, 844], [768, 900], [1280, 900]]) {
    const p = await page(w, h)
    await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    await notesChecks(p, `${w}-${theme}`)
    await p.close()
  }
}

await browser.close()
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
