#!/usr/bin/env node
// Idempotent portal data sync script for UVB 100x10 (5A + 5B) Leaderboard & Catalog.
// Strictly rejects private IPs, API keys, and never sums Channel Cost + Reference Cost.
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const demoRoot = resolve(here, '..')
const repoRoot = resolve(demoRoot, '..')

const DEFAULT_EVAL_DIR = join(repoRoot, 'codex-workflow/research/uvb-scale100-eval10-20270101')
const DEFAULT_PKG_DIR = join(repoRoot, 'codex-workflow/research/uvb-scale100-packages-20270101')
const DEFAULT_OUT = join(demoRoot, 'data/leaderboard-100x10.json')

const SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{16,}\b/,
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /bearer\s+[A-Za-z0-9._-]{20,}/i,
  /\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/
]

function sanitizeCheck(rawText, label) {
  for (const pat of SECRET_PATTERNS) {
    if (pat.test(rawText)) {
      throw new Error(`Security block in ${label}: matched sensitive pattern ${pat}`)
    }
  }
}

function validateBoard(board) {
  if (board?.schema !== 'uvb-leaderboard-100x10/1') throw new Error('Invalid schema: expected uvb-leaderboard-100x10/1')
  if (!Number.isInteger(board.denominator) || board.denominator < 1) throw new Error('Invalid denominator')
  if (!Array.isArray(board.models)) throw new Error('models must be an array')
  for (const [i, m] of board.models.entries()) {
    if (!m.id || !m.name || !['A', 'B'].includes(m.track) || !['TTFA', 'TTFT'].includes(m.metric)) {
      throw new Error(`models[${i}] missing valid id/name/track/metric`)
    }
    if (!Number.isInteger(m.pass_count) || !Number.isInteger(m.total_count) || m.pass_count < 0 || m.pass_count > m.total_count) {
      throw new Error(`models[${i}] invalid pass_count/total_count`)
    }
    if (!m.cost || typeof m.cost.currency !== 'string') throw new Error(`models[${i}] missing cost.currency`)
  }
  const text = JSON.stringify(board)
  sanitizeCheck(text, 'leaderboard-100x10')
  return board
}

function parseArgs(argv) {
  const opts = {evalDir: DEFAULT_EVAL_DIR, pkgDir: DEFAULT_PKG_DIR, out: DEFAULT_OUT, checkOnly: false, seedPreview: null}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--eval-dir') opts.evalDir = resolve(argv[++i])
    else if (a === '--pkg-dir') opts.pkgDir = resolve(argv[++i])
    else if (a === '--out') opts.out = resolve(argv[++i])
    else if (a === '--check-only') opts.checkOnly = true
    else if (a === '--seed-from-url') opts.seedPreview = argv[++i]
    else throw new Error('Unknown option: ' + a)
  }
  return opts
}

function buildEmptyAwaitingBoard() {
  return {
    schema: 'uvb-leaderboard-100x10/1',
    label: 'UVB-100 · 5A + 5B 双轨榜单',
    updated_at: new Date().toISOString(),
    is_live_data: false,
    denominator: 100,
    non_duplex_applicable: 88,
    notice: '等待 T4 产出 100 题 × 10 家实测总表后自动同步（支持幂等多次刷新）。',
    models: [],
    questions: []
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const candidates = [
    join(opts.evalDir, 'leaderboard-100x10.json'),
    join(opts.evalDir, 'portal/leaderboard-100x10.json'),
    join(opts.evalDir, 'final/leaderboard-100x10.json')
  ]
  const found = candidates.find(p => existsSync(p))
  let board
  let source = 'awaiting'

  if (found) {
    const raw = readFileSync(found, 'utf8')
    sanitizeCheck(raw, found)
    board = validateBoard(JSON.parse(raw))
    source = found
  } else if (opts.seedPreview) {
    const res = await fetch(opts.seedPreview)
    if (!res.ok) throw new Error('Failed to fetch seed preview: HTTP ' + res.status)
    const closeout = await res.json()
    const palette = ['#08766d', '#a95606', '#2159cc', '#693abb']
    board = {
      schema: 'uvb-leaderboard-100x10/1',
      label: 'UVB Pilot25 · 4 家本机收官预览',
      updated_at: new Date().toISOString(),
      is_live_data: false,
      denominator: closeout.questions.length,
      non_duplex_applicable: closeout.questions.filter(q => !/^1\.[1-3]\b/.test(q.label)).length,
      notice: '本机 25×4 收官预览（等待 T4 100×10 正式总表落盘后替换）。',
      models: closeout.models.map((m, idx) => {
        const pillars = {P1: [0, 0], P2: [0, 0], P3: [0, 0], P4: [0, 0], P5: [0, 0]}
        for (const q of closeout.questions) {
          const p = 'P' + q.label[0]
          if (pillars[p]) {
            pillars[p][1]++
            if (q.results[idx] === 'PASS') pillars[p][0]++
          }
        }
        const pass = closeout.questions.filter(q => q.results[idx] === 'PASS').length
        return {
          id: 'model-' + (idx + 1),
          name: m.name,
          provider: m.name,
          track: m.track.startsWith('A') ? 'A' : 'B',
          protocol: m.track.startsWith('A') ? 'realtime_ws' : 'stateless_http',
          color: m.color || palette[idx % palette.length],
          metric: m.metric,
          billing_mode: 'token',
          pass_count: pass,
          total_count: closeout.questions.length,
          applicable_pass_count: m.track.startsWith('A') ? pass : closeout.questions.filter(q => !/^1\.[1-3]\b/.test(q.label) && q.results[idx] === 'PASS').length,
          applicable_total_count: m.track.startsWith('A') ? closeout.questions.length : closeout.questions.filter(q => !/^1\.[1-3]\b/.test(q.label)).length,
          pillars,
          latency: {
            p50_ms: Math.round(m.timing.quantiles[0] * 1000),
            p75_ms: Math.round(m.timing.quantiles[1] * 1000),
            p90_ms: Math.round(m.timing.quantiles[2] * 1000),
            fast_le_4s: m.timing.fast,
            measured: m.timing.timed,
            total: m.timing.expected
          },
          tokens: {
            total: m.usage.tokenReported,
            complete: m.usage.complete,
            expected: m.usage.cases,
            per_case_avg: m.usage.complete ? Math.round(m.usage.tokenComplete / m.usage.complete) : null
          },
          cost: {
            currency: 'CNY',
            channel: m.usage.channel,
            channel_coverage: m.usage.channel === null ? 0 : m.usage.cases,
            channel_expected: m.usage.cases,
            reference_lo: m.usage.reference[0],
            reference_hi: m.usage.reference[1],
            reference_coverage: m.usage.referenceCases
          },
          budget_rows: []
        }
      }),
      questions: closeout.questions.map(q => ({
        id: q.id,
        primary: q.label.split(' ')[0],
        pillar: 'P' + q.label[0],
        results: q.results
      }))
    }
    validateBoard(board)
    source = 'seed-from-url'
  } else {
    board = buildEmptyAwaitingBoard()
  }

  if (opts.checkOnly) {
    console.log(JSON.stringify({status: 'VALID', source, models: board.models.length, denominator: board.denominator, is_live_data: board.is_live_data}))
    return
  }

  mkdirSync(dirname(opts.out), {recursive: true})
  writeFileSync(opts.out, JSON.stringify(board, null, 2) + '\n', 'utf8')
  console.log(JSON.stringify({status: 'SYNCED', out: opts.out, source, models: board.models.length, denominator: board.denominator, is_live_data: board.is_live_data}))
}

main().catch(err => {
  console.error(err.message)
  process.exitCode = 1
})
