import { chromium } from 'playwright'
// PR #9 §10 responsive sweep: remaining widths, core invariants only.
const URL = process.env.APP_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let fails = 0, n = 0
const ok = (c, l, e='') => { n++; if (!c) { fails++; console.log('FAIL', l, e) } }
const WIDTHS = [[360,780],[430,860],[1024,860],[1440,900]]
for (const theme of ['dark','light']) {
  for (const [w,h] of WIDTHS) {
    const p = await browser.newPage({ viewport:{width:w,height:h}, reducedMotion:'reduce' })
    p.setDefaultTimeout(8000)
    await p.goto(URL); await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
    await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t), theme)
    const label = `${w}-${theme}`
    // Syllabus
    await p.locator(w>=940?'.side-nav button':'.mobile-nav button').nth(2).click()
    await p.waitForSelector('.curriculum-tools')
    let m = await p.evaluate(()=>({
      noH: document.documentElement.scrollWidth<=innerWidth+1,
      firstTools: document.querySelector('.page-stack').firstElementChild.classList.contains('curriculum-tools'),
      searchAbove: document.querySelector('.curr-search').getBoundingClientRect().bottom <= document.querySelector('.curriculum-filters').getBoundingClientRect().top + 1,
      noContinue: !document.querySelector('.continue-topic-card') && !document.querySelector('.syllabus-summary-row'),
      pad: parseFloat(getComputedStyle(document.querySelector('.curr-search input')).paddingLeft),
    }))
    ok(m.noH, `syllabus hscroll ${label}`, JSON.stringify(m))
    ok(m.firstTools && m.searchAbove, `syllabus search-first ${label}`)
    ok(m.noContinue, `syllabus removals ${label}`)
    ok(m.pad>=30, `syllabus icon pad ${label}`, String(m.pad))
    // Notes
    await p.locator(w>=940?'.side-nav button':'.mobile-nav button').nth(3).click()
    await p.waitForSelector('.notes-heading')
    // seed one note for browse checks
    await p.locator('.notes-empty button').click()
    await p.fill('#noteTitle','DNS resolvers and caching')
    await p.fill('#noteBody','Recursive resolvers, root servers, and TTL trade-offs.')
    await p.locator('#noteTopic').click()
    await p.getByRole('menuitemradio', { name: /^1\.1\.1/ }).first().click()
    await p.waitForTimeout(100)
    await p.getByText('Save note',{exact:true}).click()
    await p.waitForTimeout(250)
    m = await p.evaluate(()=>{
      const btns=[...document.querySelectorAll('.notes-view-tabs button')]
      const r0=btns[0].getBoundingClientRect(), r1=btns[1].getBoundingClientRect()
      const nb=document.querySelector('.note-new-button').getBoundingClientRect()
      const ov=!(r1.right<=nb.left||nb.right<=r1.left||r1.bottom<=nb.top||nb.bottom<=r1.top)
      return {
        noH: document.documentElement.scrollWidth<=innerWidth+1,
        overlap: ov,
        cards: document.querySelectorAll('.note-card').length,
        newSvg: document.querySelector('.note-new-button').querySelectorAll('svg').length,
        newText: document.querySelector('.note-new-button').textContent.trim(),
      }
    })
    ok(m.noH, `notes hscroll ${label}`, JSON.stringify(m))
    ok(!m.overlap, `notes tabs/newnote no overlap ${label}`)
    ok(m.cards===1 && m.newSvg===0 && m.newText==='New note', `notes card/new button ${label}`)
    await p.getByRole('tab',{name:/By topic/}).click()
    await p.waitForSelector('.notes-browse-tree')
    m = await p.evaluate(()=>{
      const b=document.querySelector('.notes-browse-track>summary b')
      return { clip: b.scrollWidth>b.clientWidth+1,
        wrap: getComputedStyle(document.querySelector('.notes-browse-track>summary')).flexWrap,
        noH: document.documentElement.scrollWidth<=innerWidth+1 }
    })
    ok(!m.clip && m.wrap==='wrap' && m.noH, `browse names readable ${label}`, JSON.stringify(m))
    await p.close()
  }
}
await browser.close()
console.log(`${n-fails}/${n} responsive checks passed`)
process.exit(fails?1:0)
