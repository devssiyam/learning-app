// Runs every e2e suite in sequence and prints a pass/fail summary.
// CHROMIUM_PATH=/tmp/wrapper-chromium node tests/e2e/run-all.mjs
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const dir = path.dirname(new URL(import.meta.url).pathname)
const skip = new Set(['run-all.mjs', 'engine-data.mjs'])
const files = fs.readdirSync(dir).filter(f => f.endsWith('.mjs') && !skip.has(f)).sort()
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null
const results = []
for (const f of files) {
  if (only && !only.has(f)) continue
  const t0 = Date.now()
  const r = spawnSync(process.execPath, [path.join(dir, f)], {
    env: { ...process.env, APP_URL: process.env.APP_URL || 'http://localhost:4173' },
    encoding: 'utf8', timeout: 15 * 60 * 1000,
  })
  const out = `${r.stdout || ''}${r.stderr || ''}`
  const ok = r.status === 0
  results.push({ f, ok, sec: Math.round((Date.now() - t0) / 1000), tail: out.trim().split('\n').slice(-3).join(' | ') })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${f} (${results.at(-1).sec}s)`)
  if (!ok) console.log('   ' + results.at(-1).tail.slice(0, 500))
}
const fails = results.filter(r => !r.ok)
console.log(`\n== ${results.length - fails.length}/${results.length} suites passed ==`)
process.exit(fails.length ? 1 : 0)
