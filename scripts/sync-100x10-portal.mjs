#!/usr/bin/env node
// Idempotent portal data sync script for UVB 100x10 (5A + 5B) Leaderboard & Catalog.
// Supports both canonical filenames: `leaderboard-100x10.json` and T4 brief `leaderboard_100x10.json`.
// Strictly rejects private IPs, API keys, and never sums Channel Cost + Reference Cost.
// Use `--require-final` to enforce frozen, live, complete 1000-cell PASS/FAIL acceptance.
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
  /\b(?:100\.110|100\.109|136\.152|10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/
]

function sanitizeCheck(rawText, label) {
  for (const pat of SECRET_PATTERNS) {
    if (pat.test(rawText)) {
      throw new Error(`Security block in ${label}: matched sensitive pattern ${pat}`)
    }
  }
}

function normalizeBoard(raw, sourceLabel) {
  // Support canonical portal schema (`uvb-leaderboard-100x10/1`) and T4 brief underscore export (`uvb-leaderboard/0.4` with flat models/questions).
  // Preserve ALL original evidence/status fields verbatim so no gap counter is ever dropped.
  if (raw?.schema === 'uvb-leaderboard-100x10/1') {
    return raw
  }
  if (raw?.schema === 'uvb-leaderboard/0.4' && Array.isArray(raw.models) && Array.isArray(raw.questions)) {
    return {
      ...raw,
      schema: 'uvb-leaderboard-100x10/1',
      source_schema: raw.schema,
      label: raw.label || 'UVB-100 · 5A + 5B 双轨榜单',
      updated_at: raw.updated_at || new Date().toISOString(),
      is_live_data: raw.is_live_data === true,
      frozen: raw.frozen === true,
      release_status: raw.release_status || 'UNSPECIFIED_NOT_FROZEN',
      denominator: raw.denominator ?? raw.question_count ?? raw.questions.length,
      model_count: raw.model_count ?? raw.models.length,
      question_count: raw.question_count ?? raw.questions.length,
      notice: raw.notice || `从 ${sourceLabel} 兼容读取（源 schema: uvb-leaderboard/0.4）。`,
      models: raw.models,
      questions: raw.questions
    }
  }
  throw new Error('Invalid schema: expected uvb-leaderboard-100x10/1 or flat uvb-leaderboard/0.4 with models & questions')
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
  sanitizeCheck(JSON.stringify(board), 'leaderboard-100x10')
  return board
}

const EXPECTED_QIDS = new Set(Array.from({length: 100}, (_, i) => i + 1 < 100 ? 'Q' + String(i + 1).padStart(2, '0') : 'Q100'))
const ALLOWED_FINAL_RELEASE_STATUSES = new Set([
  'FINAL_FROZEN_RELEASED',
  'FROZEN_RELEASED',
  'PUBLISHED_FINAL',
  'APPROVED_FINAL'
])
const EVIDENCE_GAP_KEYS = [
  'pending_quorum_lt_3_cells',
  'pending_missing_quote_cells',
  'sandbox_parity_pending_cells',
  'playback_evidence_pending_cells',
  'playback_evidence_caveat_cells',
  'redispatch_provenance_pending_cells',
  'tool_receipt_gap_cells'
]

function computeReadiness(board, source) {
  const trackA = board.models.filter(m => m.track === 'A').length
  const trackB = board.models.filter(m => m.track === 'B').length
  const modelIds = board.models.map(m => m.id)
  const uniqueModelIds = new Set(modelIds)
  const questions = Array.isArray(board.questions) ? board.questions : []
  const expectedTotal = questions.length * board.models.length
  const counts = {PASS: 0, FAIL: 0, PENDING: 0, UNKNOWN: 0, OTHER: 0}
  const seenQids = new Set()
  const duplicateQids = []
  const unexpectedQids = []
  const rowLengthMismatches = []
  const unexpectedFormalVerdicts = []
  const unexpectedCaveats = []

  for (const q of questions) {
    if (seenQids.has(q.id)) duplicateQids.push(q.id)
    seenQids.add(q.id)
    if (!EXPECTED_QIDS.has(q.id)) unexpectedQids.push(q.id)
    const row = Array.isArray(q.results) ? q.results : []
    if (row.length !== board.models.length) {
      rowLengthMismatches.push(`${q.id}:${row.length}!=${board.models.length}`)
    }
    if (q.formal_p88_verdict && /PENDING|UNKNOWN/i.test(String(q.formal_p88_verdict))) {
      unexpectedFormalVerdicts.push(`${q.id}:${q.formal_p88_verdict}`)
    }
    if (q.playback_evidence_caveat) {
      unexpectedCaveats.push(q.id)
    }
    for (let i = 0; i < board.models.length; i++) {
      const v = row[i]
      if (v === 'PASS' || v === 'FAIL' || v === 'PENDING' || v === 'UNKNOWN') counts[v]++
      else counts.OTHER++
    }
  }
  const missingQids = [...EXPECTED_QIDS].filter(id => !seenQids.has(id))
  const scoredPassFail = counts.PASS + counts.FAIL
  const pendingMeta = Number.isInteger(board.pending_cells) ? board.pending_cells : null
  const blockers = []
  if (source === 'awaiting') blockers.push('SOURCE_IS_AWAITING_NO_REAL_FILE')
  if (source === 'seed-from-url') blockers.push('SOURCE_IS_SEED_PREVIEW')
  if (board.is_live_data !== true) blockers.push('IS_LIVE_DATA_NOT_TRUE')
  if (board.frozen !== true) blockers.push('NOT_FROZEN')
  const relStatus = typeof board.release_status === 'string' ? board.release_status.trim() : ''
  if (!ALLOWED_FINAL_RELEASE_STATUSES.has(relStatus)) {
    blockers.push(`INVALID_FINAL_RELEASE_STATUS (${relStatus || 'missing'})`)
  }
  if (board.pending_source_counts && typeof board.pending_source_counts === 'object') {
    const pscTotal = Object.values(board.pending_source_counts).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0)
    if (pscTotal > 0) blockers.push(`PENDING_SOURCE_COUNTS_NONZERO (${pscTotal})`)
  }
  if (board.models.length < 10) blockers.push(`MODELS_LT_10 (${board.models.length})`)
  if (uniqueModelIds.size !== board.models.length) {
    blockers.push(`DUPLICATE_MODEL_IDS (unique=${uniqueModelIds.size}, total=${board.models.length})`)
  }
  if (trackA < 5 || trackB < 5) blockers.push(`TRACK_BALANCE_LT_5A_5B (${trackA}A/${trackB}B)`)
  if (board.denominator !== 100 || questions.length !== 100) blockers.push(`QUESTIONS_NOT_100 (denom=${board.denominator}, q=${questions.length})`)
  if (duplicateQids.length || unexpectedQids.length || missingQids.length) {
    blockers.push(`INVALID_OR_INCOMPLETE_Q01_Q100_SET (dup=${duplicateQids.length}, unexpected=${unexpectedQids.length}, missing=${missingQids.length})`)
  }
  if (rowLengthMismatches.length) {
    blockers.push(`ROW_LENGTH_MISMATCH (${rowLengthMismatches.slice(0, 5).join(',')}${rowLengthMismatches.length > 5 ? '...' : ''})`)
  }
  if (unexpectedFormalVerdicts.length) {
    blockers.push(`QUESTION_FORMAL_VERDICT_PENDING (${unexpectedFormalVerdicts.slice(0, 5).join(',')})`)
  }
  if (unexpectedCaveats.length) {
    blockers.push(`QUESTION_PLAYBACK_CAVEAT_PRESENT (${unexpectedCaveats.length})`)
  }
  if (expectedTotal < 1000 || scoredPassFail !== expectedTotal || counts.PENDING > 0 || counts.UNKNOWN > 0 || counts.OTHER > 0) {
    blockers.push(`INCOMPLETE_1000_CELLS (pass=${counts.PASS}, fail=${counts.FAIL}, pending=${counts.PENDING}, unknown=${counts.UNKNOWN}, other=${counts.OTHER}, expected=${expectedTotal})`)
  }
  if (pendingMeta !== null && pendingMeta > 0) {
    blockers.push(`METADATA_PENDING_CELLS_NONZERO (${pendingMeta})`)
  }
  const evidenceCounters = {}
  for (const key of EVIDENCE_GAP_KEYS) {
    const topVal = Number.isInteger(board[key]) ? board[key] : null
    const modelSum = board.models.some(m => Number.isInteger(m[key]))
      ? board.models.reduce((sum, m) => sum + (Number.isInteger(m[key]) ? m[key] : 0), 0)
      : null
    const effective = topVal !== null && modelSum !== null ? Math.max(topVal, modelSum) : (topVal ?? modelSum)
    evidenceCounters[key] = effective
    if (effective !== null && effective > 0) blockers.push(`${key.toUpperCase()}=${effective}`)
  }
  // Check live pending quarantine list (`redispatch_provenance_quarantined_qids`).
  // Absent field stays compatible with legacy clean fixtures; historical prose/ledger fields are NOT treated as pending.
  let quarantinedCount = null
  if (Object.hasOwn(board, 'redispatch_provenance_quarantined_qids')) {
    const qList = board.redispatch_provenance_quarantined_qids
    if (!Array.isArray(qList)) {
      blockers.push('REDISPATCH_PROVENANCE_QUARANTINED_QIDS_INVALID')
    } else {
      quarantinedCount = qList.length
      if (qList.length > 0) {
        blockers.push(`REDISPATCH_PROVENANCE_QUARANTINED_QIDS_NONEMPTY (${qList.length})`)
      }
    }
  }
  const modelQuarantined = board.models.flatMap(m => Array.isArray(m.redispatch_provenance_quarantined_qids) ? m.redispatch_provenance_quarantined_qids : [])
  if (modelQuarantined.length > 0) {
    quarantinedCount = Math.max(quarantinedCount ?? 0, modelQuarantined.length)
    blockers.push(`MODEL_REDISPATCH_PROVENANCE_QUARANTINED_QIDS_NONEMPTY (${modelQuarantined.length})`)
  }
  return {
    ready_for_final: blockers.length === 0,
    final_blockers: blockers,
    track_a_models: trackA,
    track_b_models: trackB,
    unique_model_ids: uniqueModelIds.size,
    unique_question_ids: seenQids.size,
    missing_qids_count: missingQids.length,
    row_length_mismatches: rowLengthMismatches.length,
    cell_counts: counts,
    expected_cells: expectedTotal,
    scored_pass_fail_cells: scoredPassFail,
    frozen: board.frozen === true,
    is_live_data: board.is_live_data === true,
    release_status: board.release_status ?? null,
    ...evidenceCounters,
    redispatch_provenance_quarantined_qids_count: quarantinedCount,
    disputed_2_1_cells: board.disputed_2_1_cells ?? null
  }
}

function parseArgs(argv) {
  const opts = {
    evalDir: DEFAULT_EVAL_DIR,
    pkgDir: DEFAULT_PKG_DIR,
    file: null,
    out: DEFAULT_OUT,
    checkOnly: false,
    requireFinal: false,
    allowPreview: false,
    seedPreview: null
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--eval-dir') opts.evalDir = resolve(argv[++i])
    else if (a === '--pkg-dir') opts.pkgDir = resolve(argv[++i])
    else if (a === '--file') opts.file = resolve(argv[++i])
    else if (a === '--out') opts.out = resolve(argv[++i])
    else if (a === '--check-only') opts.checkOnly = true
    else if (a === '--require-final') opts.requireFinal = true
    else if (a === '--allow-preview') opts.allowPreview = true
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
    frozen: false,
    release_status: 'AWAITING_LIVE_DATA',
    denominator: 100,
    non_duplex_applicable: 88,
    notice: '等待 T4 产出 100 题 × 10 家实测总表后自动同步（支持幂等多次刷新）。',
    models: [],
    questions: []
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const candidates = opts.file
    ? [opts.file]
    : [
        join(opts.evalDir, 'leaderboard-100x10.json'),
        join(opts.evalDir, 'leaderboard_100x10.json'),
        join(opts.evalDir, 'portal/leaderboard-100x10.json'),
        join(opts.evalDir, 'portal/leaderboard_100x10.json'),
        join(opts.evalDir, 'final/leaderboard-100x10.json'),
        join(opts.evalDir, 'final/leaderboard_100x10.json')
      ]
  const found = candidates.find(p => existsSync(p))
  if (opts.file && !found) throw new Error('Explicit --file not found: ' + opts.file)

  let board
  let source = 'awaiting'

  if (found) {
    const raw = readFileSync(found, 'utf8')
    sanitizeCheck(raw, found)
    board = validateBoard(normalizeBoard(JSON.parse(raw), found))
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
      frozen: false,
      release_status: 'SEED_PREVIEW',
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

  const readiness = computeReadiness(board, source)
  const summary = {
    status: opts.requireFinal && !readiness.ready_for_final
      ? 'BLOCKED_NOT_FINAL'
      : (source === 'awaiting' ? 'AWAITING_SOURCE' : (readiness.ready_for_final ? 'FINAL_READY' : 'PREVIEW_ONLY')),
    source,
    source_schema: board.source_schema || board.schema,
    models: board.models.length,
    denominator: board.denominator,
    ...readiness
  }

  if (opts.checkOnly) {
    console.log(JSON.stringify(summary))
    if (opts.requireFinal && !readiness.ready_for_final) process.exitCode = 1
    return
  }

  if (opts.requireFinal && !readiness.ready_for_final) {
    console.error(JSON.stringify(summary))
    process.exitCode = 1
    return
  }
  if (!readiness.ready_for_final && source !== 'awaiting' && !opts.allowPreview) {
    console.error(JSON.stringify({...summary, error: 'Refusing to write non-final preview to portal output without --allow-preview'}))
    process.exitCode = 1
    return
  }

  mkdirSync(dirname(opts.out), {recursive: true})
  writeFileSync(opts.out, JSON.stringify(board, null, 2) + '\n', 'utf8')
  console.log(JSON.stringify({action: 'SYNCED', out: opts.out, ...summary}))
}

main().catch(err => {
  console.error(err.message)
  process.exitCode = 1
})
