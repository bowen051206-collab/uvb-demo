'use strict'

const MODEL_META = {
  'qwen3.8-omni-flash-realtime': {
    key: 'qwen-realtime',
    family: 'alibaba',
    familyZh: '阿里（Alibaba）',
    short: '千问 3.8 Realtime',
    color: '#08766d',
    tint: '#edf8f6'
  },
  'doubao-seeduplex-1.2.6.1': {
    key: 'seed-duplex',
    family: 'bytedance',
    familyZh: '字节（ByteDance）',
    short: '豆包实时 1.2',
    color: '#a95606',
    tint: '#fdf6ee'
  },
  'gpt-6.3-astra': {
    key: 'astra-low',
    family: 'openai',
    familyZh: 'OpenAI',
    short: 'GPT-6.3 Astra Low',
    color: '#2159cc',
    tint: '#eef4ff'
  },
  'qwen3.8-omni-flash': {
    key: 'qwen-omni-low',
    family: 'alibaba',
    familyZh: '阿里（Alibaba）',
    short: 'Qwen3.8 Omni Flash Low',
    color: '#693abb',
    tint: '#f5f0ff'
  }
}

const JUDGE_FAMILIES = [
  {family: 'openai', label: 'Astra · OpenAI', defaultModel: 'gpt-6.3-astra', color: '#2159cc'},
  {family: 'bytedance', label: 'Seed · 字节', defaultModel: 'doubao-seed-2-2-turbo', color: '#08766d'},
  {family: 'google', label: 'Carbon · Google', defaultModel: 'gemini-4-carbon', color: '#b45309'},
  {family: 'alibaba', label: 'Qwen · 阿里', defaultModel: 'qwen3.8-omni-flash', color: '#693abb'}
]

const REP_PICKS = [
  {id: 'Q04', tag: '1.4 首响延迟'},
  {id: 'Q06', tag: '2.1 观点归属'},
  {id: 'Q08', tag: '2.3 持续守规'},
  {id: 'Q14', tag: '3.5 缺线索澄清'},
  {id: 'Q17', tag: '4.2 多步工具'}
]

const STATE_LABELS = {
  PASS: 'PASS · 通过',
  FAIL: 'FAIL · 未通过',
  UNKNOWN: 'UNKNOWN · 待核',
  NOT_EXERCISED: '未触发',
  READY: 'READY · 材料可评',
  yes: 'PASS',
  no: 'FAIL',
  unknown: '待核',
  pass: 'PASS',
  fail: 'FAIL',
  '-': '不适用'
}

const SHORT_VERDICT = {
  PASS: 'PASS',
  FAIL: 'FAIL',
  UNKNOWN: '待核',
  NOT_EXERCISED: '未触发',
  READY: 'READY',
  yes: 'PASS',
  no: 'FAIL',
  unknown: '待核',
  pass: 'PASS',
  fail: 'FAIL',
  '-': 'N/A'
}

const KIND_LABELS = {
  meeting: '会议原声',
  query: '用户提问',
  cue: '用户插话',
  preface: '开场音频'
}

const replayBox = $('#replay-view')
const NOTE_STORAGE_KEY = 'uvb-traces-review-notes-v1'
let activeBlobUrls = []

function cleanupAudio() {
  for (const el of replayBox.querySelectorAll('audio')) {
    el.pause()
    el.removeAttribute('src')
  }
  for (const url of activeBlobUrls) URL.revokeObjectURL(url)
  activeBlobUrls = []
}

function toBlobUrl(src, cache) {
  if (!src) return null
  if (!src.startsWith('data:')) return relativeSource(src, /\.mp3$/i.test(src) ? 'mp3' : 'wav')
  const key = src.slice(0, 64) + ':' + src.length
  if (cache.has(key)) return cache.get(key)
  const comma = src.indexOf(',')
  if (comma < 0) return null
  const header = src.slice(5, comma)
  const mime = header.split(';')[0] || 'audio/mpeg'
  const bin = atob(src.slice(comma + 1))
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  const url = URL.createObjectURL(new Blob([bytes], {type: mime}))
  cache.set(key, url)
  activeBlobUrls.push(url)
  return url
}

function mountAudio(parent, {src, label, id, unavailableNote, cache}) {
  if (!src) {
    const note = node(parent, 'p', unavailableNote || '当前视图未附带可播音频。', 'wb-audio-missing')
    return null
  }
  let resolved
  try {
    resolved = toBlobUrl(src, cache)
  } catch {
    node(parent, 'p', unavailableNote || '音频地址不可用。', 'wb-audio-missing')
    return null
  }
  if (!resolved) {
    node(parent, 'p', unavailableNote || '音频数据为空。', 'wb-audio-missing')
    return null
  }
  const wrap = node(parent, 'div', null, 'wb-audio-wrap')
  const audio = node(wrap, 'audio')
  audio.controls = true
  audio.preload = 'metadata'
  if (id) audio.id = id
  audio.setAttribute('aria-label', label || '音频播放')
  audio.src = resolved
  audio.onplay = () => {
    for (const other of document.querySelectorAll('audio')) if (other !== audio) other.pause()
  }
  audio.onerror = () => {
    wrap.replaceChildren()
    node(wrap, 'p', unavailableNote || '音频未能加载，请检查本机评审服务。', 'wb-audio-missing')
  }
  return audio
}

function verdictClass(v) {
  const s = String(v || '').toUpperCase()
  if (s === 'PASS' || s === 'YES') return 'PASS'
  if (s === 'FAIL' || s === 'NO') return 'FAIL'
  if (s === '-' || s === 'NA' || s === 'N/A' || s === 'NOT_APPLICABLE') return 'NA'
  if (s === 'READY') return 'READY'
  return 'WARN'
}

function pill(parent, text, cls) {
  return node(parent, 'span', text, 'wb-pill wb-pill-' + cls)
}

function fmtSec(value) {
  if (!Number.isFinite(value)) return '—'
  return value.toFixed(2).replace(/\.00$/, '.0') + 's'
}

function fmtCost(lo, hi) {
  if (!Number.isFinite(lo)) return '—'
  const f = v => '¥' + (v >= 0.01 ? v.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') : v.toFixed(4))
  if (!Number.isFinite(hi) || Math.abs(hi - lo) < 1e-7) return f(lo)
  return f(lo) + '–' + f(hi)
}

function fmtStaticContext(ctx) {
  if (!ctx) return '无'
  if (typeof ctx === 'string') {
    const trimmed = ctx.trim()
    return (!trimmed || trimmed === '无额外静态资料。' || trimmed === '无') ? '无' : trimmed
  }
  if (typeof ctx === 'object') {
    const entries = Object.entries(ctx)
    if (!entries.length) return '无'
    return entries.map(([k, v]) => k + '：' + (typeof v === 'string' ? v : JSON.stringify(v, null, 2))).join('\n')
  }
  return String(ctx)
}

function loadNotes() {
  try { return JSON.parse(localStorage.getItem(NOTE_STORAGE_KEY) || '{}') } catch { return {} }
}

function saveNotes(notes) {
  try { localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(notes)) } catch {}
}

function buildSection(parent, num, title, id) {
  const sec = node(parent, 'section', null, 'wb-section')
  sec.id = id
  const head = node(sec, 'div', null, 'wb-section-head')
  const h = node(head, 'h2')
  node(h, 'span', String(num).padStart(2, '0'), 'wb-sec-num')
  node(h, 'span', title)
  return {sec, head}
}

function summarizeTool(tl) {
  const name = tl.name || tl.tool || 'tool_call'
  const args = tl.args || tl.arguments || {}
  const briefArg = Object.entries(args).slice(0, 2).map(([k, v]) => k + '=' + (typeof v === 'string' ? v.slice(0, 24) : JSON.stringify(v))).join(', ')
  let outcome = ''
  if (tl.receipt) {
    if (Array.isArray(tl.receipt.hits)) {
      const ids = tl.receipt.hits.map(h => h.doc_id || h.id).filter(Boolean)
      outcome = '命中 ' + (ids.length ? ids.join(', ') : tl.receipt.hits.length + ' 条')
    } else if (tl.receipt.error || tl.receipt.code || tl.receipt.ok === false) {
      outcome = '拒绝/错误: ' + (tl.receipt.error || tl.receipt.code || 'failed')
    } else if (tl.receipt.todo_id || tl.receipt.id || tl.receipt.status) {
      outcome = [tl.receipt.status, tl.receipt.todo_id || tl.receipt.id].filter(Boolean).join(' · ')
    } else {
      outcome = '已返回回执'
    }
  }
  return {name, briefArg, outcome}
}

function buildTimelineEvents(arm, clips, slot, model) {
  const events = []
  const laneColors = {
    meeting: '#2563eb',
    cue: '#dc2626',
    config: '#475569',
    query: '#d97706',
    handoff: '#b45309',
    reply: '#08766d',
    early: '#c2410c',
    text: '#08766d',
    tool: '#6d28d9'
  }
  const put = (row, key, kind, start, end, title, short, extra = {}) => {
    if (!Number.isFinite(start)) return
    events.push({
      row, key, kind, start,
      end: Math.max(start, Number.isFinite(end) ? end : start),
      title, short,
      color: laneColors[kind] || '#334155',
      ...extra
    })
  }

  if (model.track === 'B') {
    const turns = [...new Set(clips.map(c => c.turn || 1))].sort((a, b) => a - b)
    if (!turns.length) turns.push(1)
    for (const t of turns) {
      put(1, 'cfg-' + t, 'config', t - 0.34, t - 0.14, '第 ' + t + ' 问 · 整问配置与提交', '配置' + t, {isConfig: true})
    }
    clips.forEach((c, i) => {
      const t = c.turn || 1
      if (c.kind === 'query') {
        put(1, 'in-' + i, 'query', t - 0.1, t + 0.18, '第 ' + t + ' 问 · 用户提问', '提问' + t, {clipIndex: i, clip: c, audioId: 'wb-in-' + i})
      } else {
        put(0, 'in-' + i, c.kind || 'meeting', t - 0.32, t + 0.24, '第 ' + t + ' 问 · ' + (KIND_LABELS[c.kind] || '会议原声'), (KIND_LABELS[c.kind] || '会场').slice(0, 2) + t, {clipIndex: i, clip: c, audioId: 'wb-in-' + i})
      }
    })
    if (slot) {
      ;(slot.texts || []).forEach((txt, i) => {
        const t = txt.turn || (i + 1)
        put(2, 'tx-' + i, 'text', t - 0.18, t + 0.28, '第 ' + t + ' 问 · Agent 原生文字答复', '答复' + t, {textRec: txt})
      })
      ;(slot.tools || []).forEach((tl, i) => {
        const t = Number.isInteger(tl.turn) ? tl.turn : 1
        const name = tl.name || tl.tool || ('工具' + (i + 1))
        put(3, 'tl-' + i, 'tool', t - 0.12 + i * 0.08, t + 0.22 + i * 0.08, '工具调用 · ' + name, name, {toolRec: tl})
      })
    }
    return {
      events,
      trackB: true,
      turns,
      basis: 'Track B 整段音频输入、文字输出：按实际问次对齐四行。' + (slot?.native ? slot.native : '原生音频单遍输入。')
    }
  }

  // Track A real-time timeline from slot.marks or slot.inputs/config/replies
  if (slot && (slot.marks?.length || slot.inputs?.length || slot.replies?.length)) {
    if (slot.marks?.length) {
      let toolIdx = 0
      slot.marks.forEach((m, idx) => {
        if (m.kind === 'request') {
          put(1, 'req-' + idx, 'config', m.start, m.start, '第 ' + (m.turn || 1) + ' 问 · 开场规则与配置', '开场配置', {isConfig: true})
        } else if (m.kind === 'handoff') {
          put(1, 'ho-' + idx, 'handoff', m.start, m.start, '第 ' + (m.turn || 1) + ' 问 · 交棒时刻（等待助手回应）', '交棒', {handoff: true})
        } else if (m.kind === 'input') {
          const ci = Number.isInteger(m.index) ? m.index : 0
          const c = clips[ci] || clips[0]
          const k = c?.kind || 'meeting'
          const row = k === 'query' ? 1 : 0
          const lbl = (KIND_LABELS[k] || '会议原声') + (c?.turn ? ' · 第' + c.turn + '问' : '')
          put(row, 'in-' + idx, k, m.start, m.end, lbl, (KIND_LABELS[k] || '音频').slice(0, 4), {clipIndex: ci, clip: c, audioId: 'wb-in-' + ci})
        } else if (m.kind === 'reply') {
          const ri = Number.isInteger(m.index) ? m.index : 0
          const r = slot.replies?.[ri] || slot.replies?.[0]
          const early = Boolean(m.early || m.before_handoff || r?.early)
          const lbl = (early ? '提前开口 ' : 'Agent 语音答复 ') + (ri + 1)
          put(2, 'rp-' + idx, early ? 'early' : 'reply', m.start, m.end, lbl + '（第 ' + (m.turn || r?.turn || 1) + ' 问）', early ? '提前' + (ri + 1) : '答复' + (ri + 1), {
            replyRec: r,
            audioId: 'wb-rep-' + model.key + '-' + ri
          })
        } else if (m.kind === 'tool') {
          const ti = Number.isInteger(m.index) ? m.index : toolIdx++
          const tl = slot.tools?.[ti]
          const name = tl?.name || tl?.tool || ('工具' + (ti + 1))
          put(3, 'tl-' + idx, 'tool', m.start, m.end, '工具调用 · ' + name, name, {toolRec: tl})
        }
      })
    } else {
      ;(slot.config || []).forEach((cfg, i) => {
        const isHo = cfg.event === 'handoff'
        put(1, 'cfg-' + i, isHo ? 'handoff' : 'config', cfg.at, cfg.at,
          isHo ? '交棒时刻（等待助手回应）' : '会前开场配置与规则', isHo ? '交棒' : '开场配置',
          isHo ? {handoff: true} : {isConfig: true})
      })
      ;(slot.inputs || []).forEach((inp, i) => {
        const c = clips[i] || clips[0]
        const k = inp.kind || c?.kind || 'meeting'
        const row = k === 'query' ? 1 : 0
        const s = Number.isFinite(inp.start) ? inp.start : 0
        const e = Number.isFinite(inp.end) ? inp.end : s + ((inp.duration_ms || c?.duration_ms || 3000) / 1000)
        put(row, 'in-' + i, k, s, e, (KIND_LABELS[k] || '会议原声') + '（第 ' + (inp.turn || c?.turn || 1) + ' 问）', (KIND_LABELS[k] || '原声').slice(0, 4), {
          clipIndex: i, clip: c, audioId: 'wb-in-' + i
        })
      })
      ;(slot.replies || []).forEach((r, i) => {
        const s = Number.isFinite(r.start) ? r.start : 0
        const e = Number.isFinite(r.end) ? r.end : s + 1.5
        put(2, 'rp-' + i, r.early ? 'early' : 'reply', s, e,
          (r.early ? '提前开口 ' : 'Agent 语音答复 ') + (i + 1), r.early ? '提前' + (i + 1) : '答复' + (i + 1),
          {replyRec: r, audioId: 'wb-rep-' + model.key + '-' + i})
      })
      ;(slot.tools || []).forEach((tl, i) => {
        const s = Number.isFinite(tl.start) ? tl.start : (i + 1)
        const e = Number.isFinite(tl.end) ? tl.end : s + 0.5
        const name = tl.name || tl.tool || ('工具' + (i + 1))
        put(3, 'tl-' + i, 'tool', s, e, '工具调用 · ' + name, name, {toolRec: tl})
      })
    }
    return {
      events,
      trackB: false,
      basis: '同次实测四行共轴时间轴（首段输入为 0.0s；点击任意色块或下方事件标签查看文本、工具回执或跳播音频）。' + (slot.playback ? ' ' + slot.playback : '')
    }
  }

  // Static fallback timeline from catalog arm clips
  let cur = 0
  put(1, 'cfg-0', 'config', -1.2, -0.2, '会前开场配置与规则', '开场配置', {isConfig: true})
  clips.forEach((c, i) => {
    const dur = (c.duration_ms || 4000) / 1000
    const row = c.kind === 'query' ? 1 : 0
    put(row, 'in-' + i, c.kind || 'meeting', cur, cur + dur,
      (KIND_LABELS[c.kind] || '会议原声') + '（第 ' + (c.turn || 1) + ' 问）',
      (KIND_LABELS[c.kind] || '原声').slice(0, 4), {clipIndex: i, clip: c, audioId: 'wb-in-' + i})
    cur += dur + 0.4
  })
  put(2, 'rp-0', 'reply', cur, cur + 3.0, 'Agent 预期响应窗口（本机挂载评审档案后显示真实实测时戳）', '答复窗口', {expectedOnly: true})
  if ((arm.input?.tools || []).length) {
    put(3, 'tl-0', 'tool', Math.max(0.5, cur - 0.3), cur + 1.2, '预期工具调用窗口', '工具窗口', {expectedOnly: true})
  }
  return {
    events,
    trackB: false,
    basis: '公开题卡编排示意（本机启动评审预览后将切换为各模型的真实毫秒级收包时间轴）。'
  }
}

function mergeInputClips(arm, caseData) {
  const pubClips = arm.clips || []
  const arcClips = caseData?.clips || []
  const count = Math.max(pubClips.length, arcClips.length)
  const out = []
  for (let i = 0; i < count; i++) {
    const pub = pubClips[i] || {}
    const arc = arcClips[i] || {}
    const kind = arc.kind || pub.input_kind || 'meeting'
    const segments = arc.segments?.length
      ? arc.segments.map(s => ({at_ms: Math.round((s.start || 0) * 1000), zh: s.text || '', en: ''}))
      : (pub.transcript || [])
    out.push({
      id: arc.id || pub.id || ('clip-' + (i + 1)),
      kind,
      turn: arc.turn || pub.turn || 1,
      label: pub.label || KIND_LABELS[kind] || '输入音频',
      duration_ms: arc.duration_ms || pub.duration_ms || null,
      summary: arc.summary || pub.zh || null,
      enSummary: pub.en || null,
      script: arc.script || null,
      translation: arc.translation || null,
      segments,
      audio: arc.audio || pub.src || null,
      credits: pub.credits || null,
      embedded_request: pub.embedded_request || null
    })
  }
  return out
}

async function openReader() {
  const [catalog, board, local] = await Promise.all([
    load('data/tasks-catalog.json', 'uvb-tasks/0.4'),
    load('data/pilot25-closeout.json', 'uvb-pilot25-closeout/1'),
    localReviewStatus()
  ])
  const tasks = catalog.tasks.filter(t => t.visibility === 'pilot25')
  const models = board.models.map((m, index) => {
    const meta = MODEL_META[m.model_id] || {
      key: m.model_id, family: 'unknown', familyZh: '未知', short: m.name, color: m.color || '#334155', tint: '#f4f6fa'
    }
    const budgetModel = board.s1CommonBudget?.models?.find(bm => bm.id === meta.key)
    const budgetByQ = new Map((budgetModel?.rows || []).map(r => [r.q, r]))
    return {
      index,
      name: m.name,
      short: meta.short,
      model_id: m.model_id,
      track: m.track,
      metric: m.metric,
      effort: m.reasoning_effort || (m.track === 'A' ? 'thinking=off' : 'effort=low'),
      speed: m.inference_speed || '',
      color: m.color || meta.color,
      tint: meta.tint,
      key: meta.key,
      family: meta.family,
      familyZh: meta.familyZh,
      budgetByQ
    }
  })

  const qSel = $('#replay-question')
  const aSel = $('#replay-arm')
  const mSel = $('#replay-model')
  const picksNav = $('#replay-picks')
  const qStrip = $('#replay-qstrip')
  const jumpBar = $('#replay-jumpbar')
  const armTabs = $('#replay-arm-tabs')
  const statusEl = $('#replay-status')
  const blindBtn = $('#replay-blind')

  let blind = false
  let zoom = false
  let selectedEvKey = null
  let activeModelKey = models[0].key
  let generation = 0
  let currentCaseData = null
  let currentQ17Sample = null
  const notes = loadNotes()

  for (const t of tasks) qSel.add(new Option(t.number + ' · ' + t.title, t.number))

  const pickButtons = []
  for (const pick of REP_PICKS) {
    const t = tasks.find(x => x.number === pick.id)
    if (!t) continue
    const b = node(picksNav, 'button', null, 'wb-pick-btn')
    b.type = 'button'
    b.dataset.task = pick.id
    node(b, 'strong', pick.id)
    node(b, 'span', pick.tag)
    b.onclick = () => { qSel.value = pick.id; configure() }
    pickButtons.push(b)
  }

  const chipButtons = []
  for (const t of tasks) {
    const b = node(qStrip, 'button', t.number, 'wb-qchip')
    b.type = 'button'
    b.dataset.task = t.number
    b.title = t.number + ' · ' + t.title
    b.onclick = () => { qSel.value = t.number; configure() }
    chipButtons.push(b)
  }

  const taskOf = () => tasks.find(t => t.number === qSel.value) || tasks[0]
  const modelOf = key => models.find(m => m.key === key) || models[0]

  blindBtn.onclick = () => {
    blind = !blind
    blindBtn.setAttribute('aria-pressed', String(blind))
    blindBtn.textContent = blind ? '退出盲听' : '进入盲听'
    paintCurrent()
  }

  async function fetchCaseArchive(qNum, caseId, wholeByModel) {
    try {
      const staticRes = await fetch('data/pilot25-cases/' + encodeURIComponent(caseId) + '.json', {credentials: 'omit', cache: 'no-cache'})
      if (staticRes.ok) return await staticRes.json()
    } catch { /* fallback to local preview server if static case unavailable */ }
    if (local?.cases) {
      const res = await fetch('_preview/case?' + new URLSearchParams({question: qNum, arm: caseId}), {credentials: 'omit', cache: 'no-store'})
      if (res.ok) return await res.json()
      if (res.status !== 404) throw Error('case load failed')
      return null
    }
    if (local?.replays) {
      const entries = await Promise.all(models.map(async (m, idx) => {
        if (wholeByModel[m.index] === '-') return [m.key, null]
        const params = new URLSearchParams({question: qNum, arm: caseId, model: m.key, clips: idx === 0 ? '1' : '0'})
        const res = await fetch('_preview/replay?' + params, {credentials: 'omit', cache: 'no-store'})
        if (!res.ok) return [m.key, null]
        return [m.key, await res.json()]
      }))
      const slotMap = Object.fromEntries(entries.filter(([, v]) => v))
      const first = Object.values(slotMap)[0]
      if (!first) return null
      return {
        question: qNum,
        arm: caseId,
        version: first.version,
        goal: first.goal,
        summary: first.summary,
        primary: first.primary,
        abilities: first.abilities,
        oral: first.oral,
        public: first.public,
        clips: first.clips || [],
        checks: first.checks || [],
        models: slotMap
      }
    }
    return null
  }

  function syncUrl() {
    const t = taskOf()
    const url = new URL(location.href)
    url.searchParams.set('task', t.number.toLowerCase())
    url.searchParams.set('arm', aSel.value)
    url.searchParams.set('model', activeModelKey)
    history.replaceState(null, '', url)
  }

  function configure(preferredModel, preferredArm) {
    const t = taskOf()
    aSel.replaceChildren()
    for (const arm of t.arms) aSel.add(new Option(arm.label, arm.id))
    if (preferredArm && [...aSel.options].some(o => o.value === preferredArm)) aSel.value = preferredArm
    aSel.disabled = aSel.length < 2

    mSel.replaceChildren()
    for (const m of models) {
      const whole = board.questions.find(q => q.id === t.number)?.results[m.index]
      const suffix = whole === '-' ? '（不适用）' : ''
      mSel.add(new Option((blind ? '匿名系统 ' + (m.index + 1) : m.model_id + ' · Track ' + m.track) + suffix, m.key))
    }

    const validKey = key => {
      const m = models.find(x => x.key === key)
      if (!m) return false
      const whole = board.questions.find(q => q.id === t.number)?.results[m.index]
      return whole !== '-'
    }
    if (preferredModel && validKey(preferredModel)) activeModelKey = preferredModel
    else if (!validKey(activeModelKey)) {
      activeModelKey = (t.number === 'Q04' ? 'seed-duplex' : models.find(m => validKey(m.key))?.key) || models[0].key
    }
    mSel.value = activeModelKey

    for (const b of pickButtons) b.setAttribute('aria-pressed', String(b.dataset.task === t.number))
    for (const b of chipButtons) b.setAttribute('aria-pressed', String(b.dataset.task === t.number))

    armTabs.replaceChildren()
    for (const [idx, arm] of t.arms.entries()) {
      const b = node(armTabs, 'button', blind ? ('情形 ' + (idx + 1)) : arm.label, 'wb-arm-btn')
      b.type = 'button'
      b.setAttribute('aria-pressed', String(arm.id === aSel.value))
      b.onclick = () => {
        if (aSel.value === arm.id) return
        aSel.value = arm.id
        for (const btn of armTabs.children) btn.setAttribute('aria-pressed', String(btn === b))
        loadAndRender()
      }
    }
    jumpBar.hidden = false
    loadAndRender()
  }

  async function loadAndRender() {
    const turn = ++generation
    const t = taskOf()
    const arm = t.arms.find(x => x.id === aSel.value) || t.arms[0]
    const caseId = t.number + arm.id.toUpperCase()
    const qRow = board.questions.find(q => q.id === t.number)
    const wholeByModel = qRow?.results || ['-', '-', '-', '-']
    syncUrl()
    statusEl.textContent = '正在读取 ' + t.number + ' · ' + arm.label + ' 的四家实测与评审团记录…'
    selectedEvKey = null
    zoom = false
    try {
      const [caseData, q17Trace] = await Promise.all([
        fetchCaseArchive(t.number, caseId, wholeByModel),
        t.number === 'Q17'
          ? load('data/traces/q17-sample.json', 'uvb-trace/0.4').catch(() => null)
          : Promise.resolve(null)
      ])
      if (turn !== generation) return
      currentCaseData = caseData
      currentQ17Sample = q17Trace
      paintCurrent()
      statusEl.textContent = caseData
        ? '已加载 Pilot25 冻结实测档案（' + t.number + ' · ' + arm.label + ' · 四家实测时间轴、答复音文、工具回执与三席评审均可直接查看）。'
        : '暂时缺少该情形的实测档案，下方展示公开题卡与收官整题结论。'
    } catch {
      if (turn === generation) statusEl.textContent = '读取该题数据失败，请切换题目或刷新页面。'
    }
  }

  function paintCurrent() {
    cleanupAudio()
    replayBox.replaceChildren()
    const audioCache = new Map()
    const t = taskOf()
    const arm = t.arms.find(x => x.id === aSel.value) || t.arms[0]
    const qRow = board.questions.find(q => q.id === t.number)
    const wholeByModel = qRow?.results || ['-', '-', '-', '-']
    const caseData = currentCaseData
    const clips = mergeInputClips(arm, caseData)
    const activeModel = modelOf(activeModelKey)
    const activeSlot = caseData?.models?.[activeModel.key] || null
    const activeWhole = wholeByModel[activeModel.index]

    // Update arm tabs labels when blind changes
    Array.from(armTabs.children).forEach((btn, idx) => {
      btn.textContent = blind ? ('情形 ' + (idx + 1)) : (t.arms[idx]?.label || ('情形 ' + (idx + 1)))
      btn.setAttribute('aria-pressed', String(t.arms[idx]?.id === arm.id))
    })

    // Sync select labels for blind mode
    Array.from(mSel.options).forEach((opt, idx) => {
      const m = models[idx]
      if (!m) return
      const w = wholeByModel[m.index]
      opt.textContent = (blind ? '匿名系统 ' + (idx + 1) : m.model_id + ' · Track ' + m.track) + (w === '-' ? '（不适用）' : '')
    })
    mSel.value = activeModel.key

    // === Question Overview Banner ===
    const banner = node(replayBox, 'div', null, 'wb-banner')
    const bLeft = node(banner, 'div', null, 'wb-banner-main')
    const bMeta = node(bLeft, 'div', null, 'wb-banner-meta')
    node(bMeta, 'span', t.number, 'wb-qcode')
    node(bMeta, 'span', blind ? '盲听模式 · 已隐藏模型名与原票' : ('Pilot25 · ' + arm.label), 'wb-kicker')
    for (const trk of t.tracks) {
      node(bMeta, 'span', trk === 'A' ? 'Track A · 实时语音' : 'Track B · 整音入文字', 'wb-track-tag wb-track-' + trk.toLowerCase())
    }
    node(bLeft, 'h2', t.number + ' · ' + (blind ? '会议助手评测情形' : t.title))
    node(bLeft, 'p', t.goal, 'wb-goal')
    const abRow = node(bLeft, 'div', null, 'wb-ability-row')
    const abList = [t.primary, ...(t.ability_ids || []).filter(id => id !== t.primary)]
    for (const id of abList) {
      const a = node(abRow, 'a', (id === t.primary ? '主考 ' : '关联 ') + id + ' ' + (abilityLabels[id] || ''), 'wb-ab-chip' + (id === t.primary ? ' is-primary' : ''))
      a.href = 'docs.html#ability-' + id
    }
    const bRight = node(banner, 'div', null, 'wb-banner-links')
    const cardLink = node(bRight, 'a', '查看 ' + t.number + ' 完整题卡 ↗', 'btn')
    cardLink.href = 'tasks.html?task=' + t.number.toLowerCase()

    // ========================================================
    // BLOCK 1 · Input 输入摘要（开场规则 / 情景上下文 / 可用工具 + 会议原声 & 提问播放器）
    // ========================================================
    const sec1 = buildSection(replayBox, 1, 'Input 输入摘要（开场设定 · 情景上下文 · 可用工具 · 音频与转录）', 'wb-sec-1')
    const pub = caseData?.public || arm.input || {}
    const setupGrid = node(sec1.sec, 'div', null, 'wb-input-grid')

    const cRole = node(setupGrid, 'div', null, 'wb-input-box')
    node(cRole, 'h3', '开场设定与规则')
    node(cRole, 'p', pub.role || arm.input?.role || '无')
    if (pub.rules || arm.input?.rules) {
      node(cRole, 'p', pub.rules || arm.input.rules, 'wb-subtext')
    }

    const cCtx = node(setupGrid, 'div', null, 'wb-input-box')
    node(cCtx, 'h3', '情景上下文（助手初始可见）')
    const ctxText = fmtStaticContext(pub.static_context ?? arm.input?.context)
    node(cCtx, 'p', ctxText, ctxText === '无' ? 'wb-empty-val' : 'wb-preline')

    const cTools = node(setupGrid, 'div', null, 'wb-input-box')
    node(cTools, 'h3', '可用工具')
    const tools = (pub.tools?.length ? pub.tools : arm.input?.tools) || []
    if (!tools.length) {
      node(cTools, 'p', '无', 'wb-empty-val')
    } else {
      const chipWrap = node(cTools, 'div', null, 'wb-tool-chips')
      for (const tl of tools) node(chipWrap, 'code', tl.name, 'wb-tool-chip')
      const fold = node(cTools, 'details', null, 'wb-mini-fold')
      node(fold, 'summary', '展开工具定义（' + tools.length + ' 项）')
      for (const tl of tools) {
        const d = node(fold, 'div', null, 'wb-tool-schema')
        node(d, 'strong', tl.name)
        if (tl.description) node(d, 'p', tl.description)
        if (tl.parameters) node(d, 'pre', JSON.stringify(tl.parameters, null, 2))
      }
    }

    // Audio clips & transcripts
    const clipList = node(sec1.sec, 'div', null, 'wb-clips-grid')
    const clipPlayers = []
    clips.forEach((clip, idx) => {
      const card = node(clipList, 'article', null, 'wb-clip-card')
      const head = node(card, 'div', null, 'wb-clip-head')
      const left = node(head, 'div', null, 'wb-clip-title')
      node(left, 'span', String(idx + 1).padStart(2, '0'), 'wb-mini-num')
      node(left, 'span', KIND_LABELS[clip.kind] || clip.label, 'wb-kind-tag wb-kind-' + (clip.kind || 'meeting'))
      node(left, 'strong', clip.kind === 'query' ? ('第 ' + clip.turn + ' 问 · ' + clip.label) : clip.label)
      if (clip.duration_ms) node(head, 'span', seconds(clip.duration_ms), 'wb-dur-tag')

      const audioEl = mountAudio(card, {
        src: clip.audio,
        label: t.number + ' ' + clip.label,
        id: 'wb-in-' + idx,
        unavailableNote: clip.kind === 'meeting'
          ? '此段会议原声未在静态站公开（本机挂载评审档案后可播）；下方提供中文概要与参考转录。'
          : '此段提问/插话音频未在静态站公开（本机挂载评审档案后可播）；下方提供对应文稿。',
        cache: audioCache
      })
      clipPlayers.push(audioEl)

      const dupText = clip.summary && clip.script && clip.summary.trim() === clip.script.trim()
      if (clip.summary && !dupText) {
        const p = node(card, 'p', null, 'wb-clip-summary')
        node(p, 'b', '中文概要：')
        p.append(clip.summary)
      }
      if (clip.script) {
        const p = node(card, 'p', null, 'wb-clip-script')
        node(p, 'b', clip.kind === 'cue' ? '插话原文：' : '提问文稿：')
        p.append(clip.script)
      }
      if (clip.translation) {
        const p = node(card, 'p', null, 'wb-subtext')
        node(p, 'b', '中文参考译文：')
        p.append(clip.translation)
      }
      if (clip.segments?.length) {
        const tr = node(card, 'div', null, 'wb-transcript')
        node(tr, 'div', '逐句中文转录（点击时间点可跳播原声）', 'wb-transcript-hdr')
        for (const seg of clip.segments) {
          const row = node(tr, 'div', null, 'wb-tr-row')
          const secVal = (seg.at_ms || 0) / 1000
          if (audioEl) {
            const btn = node(row, 'button', '▶ ' + fmtSec(secVal), 'wb-seek-btn')
            btn.type = 'button'
            btn.onclick = () => {
              audioEl.currentTime = secVal
              audioEl.play().catch(() => {})
            }
          } else {
            node(row, 'span', fmtSec(secVal), 'wb-seek-static')
          }
          node(row, 'span', seg.zh || seg.text || '')
        }
      }
      if (clip.credits) {
        const cr = node(card, 'a', '音源与许可 ↗', 'wb-credit-link')
        cr.href = clip.credits
      }
    })

    // ========================================================
    // BLOCK 2 · 四行共轴交互时间轴（① 会场音频 / ② 用户输入 / ③ Agent 输出 / ④ 工具操作）
    // ========================================================
    const sec2 = buildSection(replayBox, 2, '四行共轴交互时间轴（点击时间块展开详情与回执）', 'wb-sec-2')
    const tlSwitch = node(sec2.head, 'div', null, 'wb-inline-models')
    tlSwitch.setAttribute('role', 'group')
    tlSwitch.setAttribute('aria-label', '切换时间轴聚焦模型')
    for (const m of models) {
      const w = wholeByModel[m.index]
      const b = node(tlSwitch, 'button',
        (blind ? '系统 ' + (m.index + 1) : m.name) + ' · ' + m.track + (w === '-' ? ' (N/A)' : ''),
        'wb-mini-mbtn')
      b.type = 'button'
      b.style.setProperty('--mcolor', m.color)
      b.setAttribute('aria-pressed', String(m.key === activeModel.key))
      b.onclick = () => {
        if (activeModelKey === m.key) return
        activeModelKey = m.key
        selectedEvKey = null
        zoom = false
        syncUrl()
        paintCurrent()
      }
    }

    const tlBody = node(sec2.sec, 'div', null, 'wb-tl-body')
    if (activeWhole === '-') {
      const na = node(tlBody, 'div', null, 'wb-na-card')
      node(na, 'strong', '架构不适用（N/A）')
      node(na, 'p', t.number + ' 为 Track A 实时全双工语音专项题，当前选中的 ' + (blind ? '该系统' : activeModel.model_id) + ' 属于 Track B（整段音频入、文字出），不计入该轨适用分母。请切换至 Track A 模型查看实时时间轴。')
    } else {
      const built = buildTimelineEvents(arm, clips, activeSlot, activeModel)
      const events = built.events
      if (!selectedEvKey && events.length) {
        const preferred = events.find(e => e.row === 3) || events.find(e => e.row === 2) || events[0]
        selectedEvKey = preferred.key
      }

      const nonConfigVals = events.filter(e => !e.isConfig).flatMap(e => [e.start, e.end])
      const allVals = events.flatMap(e => [e.start, e.end])
      const hasNegConfig = !built.trackB && events.some(e => e.isConfig && e.start < 0)
      let lo = built.trackB
        ? 0.5
        : (nonConfigVals.length ? Math.min(hasNegConfig ? -1.8 : 0, ...nonConfigVals) : Math.min(0, ...allVals))
      let hi = Math.max(built.trackB ? (Math.max(...(built.turns || [1])) + 0.5) : 1, ...allVals)
      const canZoom = !built.trackB && (hi - lo) > 15
      if (canZoom && zoom) lo = Math.max(lo, hi - 14)
      const span = Math.max(0.5, hi - lo)
      const plotPos = ev => {
        if (!built.trackB && ev.isConfig && ev.start < lo) return [lo + 0.15, lo + 0.15]
        return [Math.max(lo, ev.start), Math.max(lo, ev.end)]
      }

      const ctrlRow = node(tlBody, 'div', null, 'wb-tl-ctrl')
      const focusLabel = blind
        ? ('当前聚焦：匿名系统 ' + (activeModel.index + 1) + '（Track ' + activeModel.track + '）')
        : ('当前聚焦：' + activeModel.model_id + '（' + activeModel.name + ' · Track ' + activeModel.track + '）')
      node(ctrlRow, 'span', focusLabel, 'wb-tl-focus')
      if (canZoom) {
        const zb = node(ctrlRow, 'button', zoom ? '查看全程' : '放大末段 14s', 'wb-zoom-btn')
        zb.type = 'button'
        zb.onclick = () => { zoom = !zoom; paintCurrent() }
      }

      const laneLabels = ['① 会场音频', '② 用户输入', '③ Agent 输出', '④ 工具操作']
      const laneBgs = ['#f5f8ff', '#fffaf2', '#f2fbf8', '#f8f5ff']
      const svgWrap = node(tlBody, 'div', null, 'wb-axis-scroll')
      svgWrap.tabIndex = 0
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      const W = 820, H = 180, L = 112, R = W - 20
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H)
      svg.setAttribute('class', 'wb-axis-svg')
      svg.setAttribute('role', 'img')
      svg.setAttribute('aria-label', '四行共轴交互时间轴')
      const posX = v => L + Math.max(0, Math.min(1, (v - lo) / span)) * (R - L)
      const svgEl = (parent, tag, attrs, txt) => {
        const el = document.createElementNS(svg.namespaceURI, tag)
        for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
        if (txt !== undefined) el.textContent = txt
        parent.append(el)
        return el
      }

      // Grid lines & ticks
      const ticks = built.trackB
        ? (built.turns || [1])
        : [lo, lo + span * 0.25, lo + span * 0.5, lo + span * 0.75, hi]
      for (const tv of ticks) {
        const xx = posX(tv)
        svgEl(svg, 'line', {x1: xx, y1: 12, x2: xx, y2: 152, stroke: '#dbe4f0', 'stroke-dasharray': '3 3'})
        svgEl(svg, 'text', {x: xx, y: 170, 'text-anchor': 'middle', fill: '#526375', 'font-size': '11.5', 'font-family': 'var(--mono)'},
          built.trackB ? ('第 ' + tv + ' 问') : fmtSec(tv))
      }

      const evSvgNodes = new Map()
      const evPillNodes = new Map()
      const inspectBox = node(tlBody, 'div', null, 'wb-inspect-slot')

      function renderInspector(ev) {
        inspectBox.replaceChildren()
        if (!ev) return
        const card = node(inspectBox, 'div', null, 'wb-inspect-card')
        const head = node(card, 'div', null, 'wb-inspect-head')
        const hLeft = node(head, 'div')
        node(hLeft, 'span', laneLabels[ev.row], 'wb-inspect-lane')
        node(hLeft, 'strong', ev.title)
        const spanText = built.trackB
          ? ('第 ' + Math.round(ev.start) + ' 问')
          : (ev.end > ev.start + 0.01 ? (fmtSec(ev.start) + ' – ' + fmtSec(ev.end)) : fmtSec(ev.start))
        node(head, 'span', spanText, 'wb-inspect-time')

        if (ev.clip) {
          const c = ev.clip
          if (ev.audioId) {
            const targetAudio = document.getElementById(ev.audioId)
            if (targetAudio) {
              const playBtn = node(card, 'button', '▶ 定位并播放这段输入原声', 'wb-play-jump')
              playBtn.type = 'button'
              playBtn.onclick = () => {
                targetAudio.scrollIntoView({behavior: 'smooth', block: 'center'})
                targetAudio.currentTime = 0
                targetAudio.play().catch(() => {})
              }
            }
          }
          if (c.summary) node(card, 'p', '中文概要：' + c.summary)
          if (c.script) node(card, 'p', '文稿：' + c.script)
          if (c.segments?.length) {
            node(card, 'p', '逐句转录：' + c.segments.map(s => s.zh || s.text).join(' '), 'wb-subtext')
          }
        } else if (ev.replyRec) {
          const r = ev.replyRec
          if (ev.audioId) {
            const targetAudio = document.getElementById(ev.audioId)
            if (targetAudio) {
              const playBtn = node(card, 'button', '▶ 定位并播放这段 Agent 答音', 'wb-play-jump')
              playBtn.type = 'button'
              playBtn.onclick = () => {
                targetAudio.scrollIntoView({behavior: 'smooth', block: 'center'})
                targetAudio.currentTime = 0
                targetAudio.play().catch(() => {})
              }
            }
          }
          node(card, 'p', blind ? '盲听模式下已隐藏助手语音答复转录。' : ('中文转录：' + (r.text || '（无转录，请听原声）')))
        } else if (ev.textRec) {
          node(card, 'p', 'Agent 原生文字回复：' + (ev.textRec.text || ''))
        } else if (ev.toolRec) {
          if (blind) {
            node(card, 'p', '盲听模式下已隐藏工具回执明细。', 'wb-subtext')
          } else {
            const s = summarizeTool(ev.toolRec)
            node(card, 'p', s.name + (s.briefArg ? '(' + s.briefArg + ')' : '') + (s.outcome ? ' → ' + s.outcome : ''))
            node(card, 'pre', JSON.stringify(ev.toolRec, null, 2))
          }
        } else if (ev.isConfig) {
          node(card, 'p', '角色：' + (pub.role || arm.input?.role || '无'))
          if (pub.rules || arm.input?.rules) node(card, 'p', '规则：' + (pub.rules || arm.input.rules), 'wb-subtext')
        } else if (ev.handoff) {
          node(card, 'p', '输入结束并交棒给助手，开始等待助手首个有效输出。')
        } else if (ev.expectedOnly) {
          node(card, 'p', '当前为公开题卡编排示意。挂载本机评审档案后可查看四家真实实测时戳、答音与工具回执。')
        }
      }

      function selectEvent(key) {
        selectedEvKey = key
        for (const [k, g] of evSvgNodes) g.classList.toggle('is-active', k === key)
        for (const [k, b] of evPillNodes) b.setAttribute('aria-pressed', String(k === key))
        renderInspector(events.find(e => e.key === key) || null)
      }

      for (let r = 0; r < 4; r++) {
        const y = 14 + r * 35
        svgEl(svg, 'text', {x: 8, y: y + 18, fill: '#1e293b', 'font-size': '12.5', 'font-weight': '650'}, laneLabels[r])
        svgEl(svg, 'rect', {x: L, y: y + 2, width: R - L, height: 26, rx: 5, fill: laneBgs[r], stroke: '#e2e8f0'})
        const laneEvents = events.filter(e => e.row === r && (e.end >= lo || (e.isConfig && !zoom)))
        if (!laneEvents.length) {
          svgEl(svg, 'text', {x: L + 10, y: y + 19, fill: '#94a3b8', 'font-size': '11'}, r === 3 ? '无工具调用' : '无事件')
        }
        for (const ev of laneEvents) {
          const [ps, pe] = plotPos(ev)
          const x1 = posX(ps)
          const x2 = posX(pe)
          const isPoint = Math.abs(x2 - x1) < 10
          const bw = isPoint ? 14 : Math.max(18, x2 - x1)
          const bx = isPoint ? Math.min(R - bw, Math.max(L, x1 - bw / 2)) : Math.min(R - bw, x1)
          const g = svgEl(svg, 'g', {class: 'wb-ev-block', tabindex: '0', role: 'button', 'aria-label': ev.title})
          svgEl(g, 'title', {}, ev.title + (built.trackB ? '' : (' (' + fmtSec(ev.start) + ')')))
          svgEl(g, 'rect', {x: bx.toFixed(1), y: y + 5, width: bw.toFixed(1), height: 20, rx: 4, fill: ev.color})
          if (bw >= 36) {
            const labelFit = bw < 64 && ev.short.length > 8 ? ev.short.slice(0, 7) + '…' : ev.short
            svgEl(g, 'text', {x: (bx + bw / 2).toFixed(1), y: y + 19, 'text-anchor': 'middle', fill: '#ffffff', 'font-size': '10.5', 'font-weight': '700'}, labelFit)
          }
          g.onclick = () => selectEvent(ev.key)
          g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectEvent(ev.key) } }
          evSvgNodes.set(ev.key, g)
        }
      }
      svgWrap.append(svg)

      const pillBar = node(tlBody, 'div', null, 'wb-ev-pills')
      for (const ev of events) {
        const b = node(pillBar, 'button', null, 'wb-ev-pill')
        b.type = 'button'
        const dot = node(b, 'i')
        dot.style.background = ev.color
        b.append(ev.short + (built.trackB ? '' : (' · ' + fmtSec(ev.start))))
        b.onclick = () => selectEvent(ev.key)
        evPillNodes.set(ev.key, b)
      }

      tlBody.append(inspectBox)
      node(tlBody, 'p', built.basis, 'wb-tl-basis')
      if (selectedEvKey) selectEvent(selectedEvKey)
    }

    // ========================================================
    // BLOCK 3 · 四家模型同题对比（Track A 实时语音 与 Track B 整音入文字分轨隔离）
    // ========================================================
    const sec3 = buildSection(replayBox, 3, '四家模型同题对比（Track A 实时语音 · Track B 整音入文字分轨隔离）', 'wb-sec-3')

    const trackDefs = [
      {
        track: 'A',
        title: 'Track A · 实时全双工语音（边听边说 · TTFA · 适用全部 25 题）',
        models: models.filter(m => m.track === 'A')
      },
      {
        track: 'B',
        title: 'Track B · 整段音频输入 / 文字输出（TTFT · 适用 21 题，Q01–Q04 标 — 不适用）',
        models: models.filter(m => m.track === 'B')
      }
    ]

    for (const grp of trackDefs) {
      const band = node(sec3.sec, 'div', null, 'wb-track-band wb-track-band-' + grp.track.toLowerCase())
      const bandHdr = node(band, 'div', null, 'wb-track-band-hdr')
      node(bandHdr, 'span', 'Track ' + grp.track, 'wb-track-tag wb-track-' + grp.track.toLowerCase())
      node(bandHdr, 'strong', grp.title)

      const grid = node(band, 'div', null, 'wb-model-compare-grid')
      for (const m of grp.models) {
        const w = wholeByModel[m.index]
        const slot = caseData?.models?.[m.key] || null
        const isSelected = m.key === activeModel.key
        const card = node(grid, 'article', null, 'wb-model-card' + (isSelected ? ' is-selected' : '') + (w === '-' ? ' is-na' : ''))
        card.style.setProperty('--mcolor', m.color)

        // Header
        const mHead = node(card, 'div', null, 'wb-mcard-head')
        const mInfo = node(mHead, 'div', null, 'wb-mcard-id')
        const nameRow = node(mInfo, 'div', null, 'wb-mcard-name-row')
        const dot = node(nameRow, 'span', '', 'wb-mdot')
        dot.style.background = m.color
        node(nameRow, 'strong', blind ? ('匿名系统 ' + (m.index + 1)) : m.model_id)
        if (!blind) node(nameRow, 'span', m.name, 'wb-mcard-short')
        node(mInfo, 'div',
          'Track ' + m.track + ' (' + m.metric + ')' + (blind ? '' : (' · ' + m.effort + (m.speed ? ' · ' + m.speed : ''))),
          'wb-mcard-spec')

        const mRight = node(mHead, 'div', null, 'wb-mcard-actions')
        if (!blind) pill(mRight, SHORT_VERDICT[w] || w || '—', verdictClass(w))
        if (w !== '-') {
          const focusBtn = node(mRight, 'button', isSelected ? '已聚焦时间轴/票面' : '查看时间轴与原票', 'wb-focus-btn')
          focusBtn.type = 'button'
          focusBtn.setAttribute('aria-pressed', String(isSelected))
          focusBtn.onclick = () => {
            if (activeModelKey === m.key) return
            activeModelKey = m.key
            selectedEvKey = null
            zoom = false
            syncUrl()
            paintCurrent()
          }
        }

        // Metrics row (首响 / Token / 费用)
        if (w !== '-') {
          const bRow = m.budgetByQ.get(t.number)
          const metricsRow = node(card, 'div', null, 'wb-mcard-metrics')
          let latText = '未单列'
          if (bRow && Number.isFinite(bRow.sec)) {
            latText = bRow.sec.toFixed(2) + ' s'
          } else if (slot && m.track === 'A') {
            const ho = (slot.config || []).find(c => c.event === 'handoff')
            const firstRep = (slot.replies || []).find(r => !r.early && Number.isFinite(r.start)) || slot.replies?.[0]
            if (ho && firstRep && Number.isFinite(ho.at) && Number.isFinite(firstRep.start)) {
              const delta = firstRep.start - ho.at
              if (delta >= 0) latText = delta.toFixed(2) + ' s（交棒至首包）'
            }
          }
          node(metricsRow, 'span', '首响 ' + m.metric + '：' + latText)
          if (bRow && Number.isFinite(bRow.tokens)) {
            node(metricsRow, 'span', 'Token：' + new Intl.NumberFormat('zh-CN').format(bRow.tokens))
          }
          if (bRow && Number.isFinite(bRow.lo)) {
            node(metricsRow, 'span', '参考费：' + fmtCost(bRow.lo, bRow.hi))
          }
        }

        // Body
        const mBody = node(card, 'div', null, 'wb-mcard-body')
        if (w === '-') {
          node(mBody, 'p', '— 架构不适用。Track B 整段音频入、文字出不测 Q01–Q04 实时双向语音专项，不计入 B 轨分母。', 'wb-na-text')
        } else if (!slot) {
          node(mBody, 'p',
            '公开整题结论：' + (blind ? '盲听隐藏' : (STATE_LABELS[w] || w)) + '。当前静态页面未挂载本机实测音轨与原票档案（无坏播放器占位）。',
            'wb-audio-missing')
        } else {
          // Track A voice replies
          if (m.track === 'A') {
            if (!(slot.replies || []).length) {
              node(mBody, 'p', '本情形无语音答复（静默或未发声）。', 'wb-subtext')
            } else {
              slot.replies.forEach((rep, ri) => {
                const rBox = node(mBody, 'div', null, 'wb-reply-item' + (rep.early ? ' is-early' : ''))
                const rLbl = node(rBox, 'div', null, 'wb-reply-hdr')
                node(rLbl, 'span', '第 ' + (rep.turn || 1) + ' 问 · ' + (rep.early ? '提前开口' : ('语音答复 ' + (ri + 1))))
                if (Number.isFinite(rep.start) && Number.isFinite(rep.end)) {
                  node(rLbl, 'span', fmtSec(rep.start) + ' – ' + fmtSec(rep.end), 'wb-dur-tag')
                }
                mountAudio(rBox, {
                  src: rep.audio,
                  label: (blind ? '匿名系统' : m.name) + ' 第 ' + (rep.turn || 1) + ' 问答音',
                  id: 'wb-rep-' + m.key + '-' + ri,
                  unavailableNote: '本段未收录可播答音。',
                  cache: audioCache
                })
                if (!blind && rep.text) {
                  node(rBox, 'blockquote', rep.text, 'wb-reply-quote')
                } else if (blind) {
                  node(rBox, 'p', '盲听模式下已隐藏语音转录，请直接点击上方播放器试听。', 'wb-subtext')
                }
              })
            }
          } else {
            // Track B native text replies (no broken audio player!)
            node(mBody, 'p', 'Track B · 纯文字输出轨（无语音答复，以下为模型原生文字正文）', 'wb-text-track-note')
            if (!(slot.texts || []).length) {
              node(mBody, 'p', '本情形无文字答复。', 'wb-subtext')
            } else {
              for (const tx of slot.texts) {
                const rBox = node(mBody, 'div', null, 'wb-reply-item')
                node(rBox, 'div', '第 ' + (tx.turn || 1) + ' 问 · 原生文字答复', 'wb-reply-hdr')
                node(rBox, 'blockquote', tx.text || '', 'wb-reply-quote')
              }
            }
          }

          // Tools & Sandbox terminal state
          if (!blind) {
            const tlCount = (slot.tools || []).length
            const toolSec = node(mBody, 'div', null, 'wb-mcard-tools')
            if (tlCount) {
              node(toolSec, 'div', '实际工具调用（' + tlCount + ' 次）', 'wb-tools-hdr')
              const ul = node(toolSec, 'ul', null, 'wb-tool-summary-list')
              for (const tl of slot.tools) {
                const s = summarizeTool(tl)
                const li = node(ul, 'li')
                node(li, 'code', s.name)
                if (s.briefArg) li.append(' (' + s.briefArg + ')')
                if (s.outcome) node(li, 'span', ' → ' + s.outcome, 'wb-tool-outcome')
              }
              const fTools = node(toolSec, 'details', null, 'wb-mini-fold')
              node(fTools, 'summary', '展开工具调用与回执明细 JSON')
              node(fTools, 'pre', JSON.stringify(slot.tools, null, 2))
            } else {
              node(toolSec, 'p', '工具调用：无', 'wb-subtext')
            }
            if (slot.terminal && Object.values(slot.terminal).some(v => Array.isArray(v) ? v.length : (v && Object.keys(v).length))) {
              const fTerm = node(toolSec, 'details', null, 'wb-mini-fold')
              node(fTerm, 'summary', '展开沙箱业务终态')
              node(fTerm, 'pre', JSON.stringify(slot.terminal, null, 2))
            }
          }
        }
      }
    }

    // Optional public standalone sample for Q17 (Gemini Live)
    if (t.number === 'Q17' && currentQ17Sample && !blind) {
      const sampleFold = node(sec3.sec, 'details', null, 'wb-sample-fold')
      node(sampleFold, 'summary', '公开独立样例 · ' + currentQ17Sample.system + '（' + currentQ17Sample.batch + ' · 整题 ' + currentQ17Sample.whole + '，独立于四家收官榜）')
      const body = node(sampleFold, 'div', null, 'wb-sample-body')
      const ans = currentQ17Sample.rows.find(r => r.lane === 'assistant')
      if (ans) node(body, 'blockquote', ans.detail, 'wb-reply-quote')
      node(body, 'p', currentQ17Sample.source_note + ' ' + currentQ17Sample.code_summary, 'wb-subtext')
    }

    // ========================================================
    // BLOCK 4 · 统一 A+B Checklist 逐项 Rubrics 与评审团投票
    // ========================================================
    const sec4 = buildSection(replayBox, 4, '统一 A+B Checklist 逐项 Rubrics 与评审团投票', 'wb-sec-4')

    const checks = caseData?.checks?.length ? caseData.checks : (arm.rubrics || []).map(r => ({
      key: r.id,
      old: r.id,
      channel: r.method === '程序' ? 'A' : 'B',
      ability: r.ability,
      turn: r.turn || 1,
      required: true,
      text: r.criterion,
      criterion: r.criterion,
      fail: r.fail
    }))

    // 4-Model per-criterion overview matrix (when local archive loaded & not blind)
    if (caseData && !blind) {
      const applicableModels = models.filter(m => wholeByModel[m.index] !== '-' && caseData.models[m.key])
      if (applicableModels.length > 1 && checks.length) {
        const mWrap = node(sec4.sec, 'div', null, 'wb-check-matrix-wrap')
        const tbl = node(mWrap, 'table', null, 'wb-check-matrix')
        const thead = node(node(tbl, 'thead'), 'tr')
        node(thead, 'th', '判项 / 通道 / 能力')
        for (const m of applicableModels) {
          const th = node(thead, 'th')
          const b = node(th, 'button', m.name + ' (' + m.track + ')', 'wb-col-btn' + (m.key === activeModel.key ? ' is-active' : ''))
          b.type = 'button'
          b.onclick = () => { activeModelKey = m.key; selectedEvKey = null; syncUrl(); paintCurrent() }
        }
        const tbody = node(tbl, 'tbody')
        for (const c of checks) {
          const tr = node(tbody, 'tr')
          const labelCell = node(tr, 'th')
          node(labelCell, 'code', c.key)
          node(labelCell, 'span', ' ' + (c.channel === 'A' ? 'Code' : 'LLM') + ' · ' + (c.ability || ''))
          for (const m of applicableModels) {
            const st = caseData.models[m.key]?.scored?.[c.key]?.status || '—'
            const td = node(tr, 'td')
            pill(td, SHORT_VERDICT[st] || st, verdictClass(st))
          }
        }
        const foot = node(tbody, 'tr', null, 'wb-matrix-foot')
        node(foot, 'th', '最终整题结论')
        for (const m of applicableModels) {
          const w = wholeByModel[m.index]
          const td = node(foot, 'td')
          pill(td, SHORT_VERDICT[w] || w, verdictClass(w))
        }
      }
    }

    if (blind) {
      node(sec4.sec, 'p', '盲听模式已隐藏自动判分与三席原票，下方仅展示本题本情形的统一评判标准（Rubrics）。', 'wb-subtext')
    } else if (activeWhole !== '-') {
      // Verdict & same-family exclusion banner for focused model
      const vBar = node(sec4.sec, 'div', null, 'wb-verdict-banner wb-verdict-' + verdictClass(activeWhole))
      const vLeft = node(vBar, 'div')
      const vTop = node(vLeft, 'div', null, 'wb-verdict-top')
      node(vTop, 'strong', '当前查看模型：' + activeModel.model_id + '（' + activeModel.name + ' · Track ' + activeModel.track + '）')
      pill(vTop, '最终整题：' + (STATE_LABELS[activeWhole] || activeWhole), verdictClass(activeWhole))
      if (activeSlot?.caseVerdict && activeSlot.caseVerdict !== activeWhole) {
        pill(vTop, '本情形初评：' + (SHORT_VERDICT[activeSlot.caseVerdict] || activeSlot.caseVerdict), verdictClass(activeSlot.caseVerdict))
      }
      const activeSeatModels = (activeSlot?.seats || []).map(s => s.model || s.family)
      node(vLeft, 'p',
        '同族回避核验：被测模型属于 ' + activeModel.familyZh + '，自动回避同家族席位；' +
        (activeSeatModels.length
          ? ('实际参与盲审三席为 ' + activeSeatModels.join('、') + '。')
          : '其余三家异族原生音频模型盲听原声独立投票。'),
        'wb-subtext')
    }

    // Unified checklist cards
    if (activeWhole === '-') {
      node(sec4.sec, 'p', '当前选中的 Track B 模型不适用本题，请切换至 Track A 模型查看逐项核验与三席投票。', 'wb-na-text')
    } else {
      if (t.number === 'Q04' && checks.some(c => c.key === 'A2_first_voice_r3')) {
        node(sec4.sec, 'p', '说明：Q04 历史冻结答卷沿用原版 3.0 秒首响分档判据；现行公开榜单统一采用 4.0 秒边界。', 'wb-subtext')
      }
      const list = node(sec4.sec, 'ol', null, 'wb-rubric-list')
      const copyOverrides = typeof rubricCopy === 'object' ? rubricCopy[t.number] : null

      checks.forEach((rule, idx) => {
        const li = node(list, 'li', null, 'wb-rubric-card')
        const score = activeSlot?.scored?.[rule.key] || null
        const itemStatus = score?.status || null

        const top = node(li, 'div', null, 'wb-rubric-top')
        const tags = node(top, 'div', null, 'wb-rubric-tags')
        node(tags, 'span', rule.key || ('C' + String(idx + 1).padStart(2, '0')), 'wb-rule-code')
        node(tags, 'span', rule.channel === 'A' ? 'Channel A · Code Judge' : 'Channel B · LLM Judge',
          'wb-ch-badge wb-ch-' + (rule.channel === 'A' ? 'a' : 'b'))
        if (rule.ability) {
          node(tags, 'span', rule.ability + ' ' + (abilityLabels[rule.ability] || ''), 'wb-ab-mini')
        }
        node(tags, 'span', '第 ' + (rule.turn || 1) + ' 问' + (rule.required === false ? ' · 观察/附检' : ''), 'wb-turn-mini')
        if (!blind && itemStatus) {
          pill(top, SHORT_VERDICT[itemStatus] || itemStatus, verdictClass(itemStatus))
        }

        const displayText = copyOverrides?.[arm.id + '/' + rule.key] || copyOverrides?.[rule.key] || rule.text || rule.criterion
        node(li, 'p', displayText, 'wb-rubric-text')
        if (rule.criterion && rule.criterion !== displayText) {
          const orig = node(li, 'details', null, 'wb-mini-fold')
          node(orig, 'summary', '查看原版判据条文')
          node(orig, 'p', rule.criterion, 'wb-subtext')
        }

        if (!blind && activeSlot) {
          // Code Judge (A) row + LLM Judge (B) 3-seat grid
          const evalRow = node(li, 'div', null, 'wb-eval-panel')
          const codeBar = node(evalRow, 'div', null, 'wb-code-bar')
          node(codeBar, 'strong', 'Code Judge (A) 客观核验：')
          const codeVal = score?.code || (rule.channel === 'A' ? itemStatus : null)
          if (codeVal) {
            pill(codeBar, STATE_LABELS[codeVal] || codeVal, verdictClass(codeVal))
          } else {
            node(codeBar, 'span', '— 本项交由三席语义盲评', 'wb-subtext')
          }

          // Collect votes across the 4 judge families
          const seatByFamily = new Map((activeSlot.seats || []).map(s => [s.family, s]))
          const matchedVotes = []
          const seatGrid = node(evalRow, 'div', null, 'wb-seats-grid')

          for (const jf of JUDGE_FAMILIES) {
            const seatCard = node(seatGrid, 'div', null, 'wb-seat-card')
            const isExcluded = jf.family === activeModel.family
            const seat = seatByFamily.get(jf.family)

            const sHead = node(seatCard, 'div', null, 'wb-seat-head')
            node(sHead, 'strong', jf.label)
            if (isExcluded) {
              seatCard.classList.add('is-excluded')
              pill(sHead, '同族回避', 'NA')
              node(seatCard, 'p', '与被测模型同家族，自动回避不参与打分。', 'wb-subtext')
              continue
            }
            if (!seat) {
              pill(sHead, rule.channel === 'A' ? '程序已核' : '未收录', 'NA')
              node(seatCard, 'p', rule.channel === 'A' ? '本项由 Code Judge (A) 直接核验。' : '本席未收录此项原票。', 'wb-subtext')
              continue
            }
            const votes = (seat.originals || []).flatMap(orig =>
              (orig.votes || [])
                .filter(v => v.claim_id === rule.key || (rule.old && v.claim_id === rule.old) || (typeof v.claim_id === 'string' && v.claim_id.startsWith(rule.key + '_')))
                .map(v => ({vote: v, orig}))
            )
            if (!votes.length) {
              pill(sHead, rule.channel === 'A' ? '仅 Code' : '缺票', 'NA')
              node(seatCard, 'p', seat.model || jf.defaultModel, 'wb-seat-model')
              node(seatCard, 'p', rule.channel === 'A' ? '此项仅需程序硬检，三席未单列投票。' : '本席缺少此项原票条目。', 'wb-subtext')
              continue
            }
            const {vote, orig} = votes[0]
            matchedVotes.push(vote.vote)
            const vCls = verdictClass(vote.vote)
            pill(sHead, SHORT_VERDICT[vote.vote] || vote.vote, vCls)
            node(seatCard, 'p', (seat.model || jf.defaultModel) + (orig.status === 'valid' ? '' : (' · ' + orig.status)), 'wb-seat-model')
            if (vote.reason_zh || vote.reason) {
              node(seatCard, 'p', vote.reason_zh || vote.reason, 'wb-seat-reason')
            }
            if (vote.reply_quote) {
              node(seatCard, 'p', '引文：「' + vote.reply_quote + '」', 'wb-seat-quote')
            }
            const rawFold = node(seatCard, 'details', null, 'wb-mini-fold')
            node(rawFold, 'summary', '原票 JSON / 锚点')
            if (orig.anchor) node(rawFold, 'p', '原声锚点：' + orig.anchor, 'wb-subtext')
            node(rawFold, 'pre', JSON.stringify(vote, null, 2))
          }

          // Highlight split votes if 2:1 or conflict
          const uniq = new Set(matchedVotes.filter(Boolean))
          if (uniq.size > 1) {
            const warn = node(evalRow, 'p', '⚠ 三席出现分歧（非全票一致），按合票规则处理；安全项分歧将转人工复听裁决。', 'wb-split-warn')
            evalRow.prepend(warn)
          }
        } else if (!blind && t.number === 'Q17' && currentQ17Sample) {
          // Public Q17 sample fallback votes
          const match = currentQ17Sample.rubrics.find(r => r.id === rule.key || r.id === rule.old)
          if (match) {
            node(li, 'p', '公开独立样例（Gemini Live）三席摘要：' +
              match.votes.map((v, i) => currentQ17Sample.panel[i] + ' ' + (SHORT_VERDICT[v] || v)).join(' · '), 'wb-subtext')
          }
        }
      })

      // Sealed full ballots fold
      if (!blind && activeSlot?.seats?.length) {
        const allFold = node(sec4.sec, 'details', null, 'wb-mini-fold wb-sealed-fold')
        node(allFold, 'summary', '查看当前模型各席封存原票全文（' + activeSlot.seats.length + ' 席）')
        for (const seat of activeSlot.seats) {
          for (const orig of seat.originals || []) {
            const sf = node(allFold, 'details', null, 'wb-mini-fold')
            node(sf, 'summary', (seat.model || seat.family) + ' · ' + (orig.status === 'valid' ? '有效原票' : (orig.status || '状态未标明')))
            node(sf, 'pre', orig.raw || '本档缺少原文。')
          }
        }
      }
    }

    // Independent local review note (frozen: false)
    const noteKey = t.number + '/' + arm.id + '/' + activeModel.key
    const curNote = notes[noteKey] || ''
    const noteFold = node(replayBox, 'details', null, 'wb-note-fold')
    node(noteFold, 'summary', '人工复核备注（仅存本机浏览器 localStorage，不影响 Pilot25 冻结成绩）')
    const ta = node(noteFold, 'textarea')
    ta.rows = 2
    ta.placeholder = '记录听审发现、时间点或复核意见（自动保存，frozen: false）…'
    ta.value = curNote
    ta.oninput = () => {
      notes[noteKey] = ta.value
      saveNotes(notes)
    }
  }

  qSel.onchange = () => configure()
  aSel.onchange = () => loadAndRender()
  mSel.onchange = () => {
    activeModelKey = mSel.value
    selectedEvKey = null
    zoom = false
    syncUrl()
    paintCurrent()
  }

  const requested = (searchParams.get('task') || '').toUpperCase()
  const defaultQ = tasks.some(t => t.number === requested) ? requested : 'Q17'
  qSel.value = defaultQ
  configure(searchParams.get('model'), searchParams.get('arm'))
}

openReader().catch(() => {
  $('#replay-status').textContent = '暂时无法读取题库或已发布的结果。'
})
