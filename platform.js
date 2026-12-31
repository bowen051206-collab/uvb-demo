'use strict'

window.UVBPlatform = (() => {
  const endpoints = Object.freeze({
    submissions: '/api/v1/submissions',
    queueStatus: '/api/v1/queue-status',
    communityLeaderboard: '/api/v1/leaderboard/community',
    officialLeaderboard: 'data/leaderboard.json'
  })
  const demo = {mode: 'static-demo', apiBaseUrl: '', pollIntervalMs: 15000, dataEndpoints: endpoints}
  const stateNames = {
    RECEIVED: '已收件', GATE0_PRECHECK: '结构与安全预检', PENDING_AUTHORING: 'Host 正在制题',
    P1_BLIND_AUDIT: '独立审题', P2_SANDBOX_RUN: '沙箱采集', P3_DUAL_EVAL: '双通道判卷',
    PUBLISHED: '已发布', NEEDS_CHANGES: '待作者补材料', REJECTED: '未接收', BLOCKED: '暂停复核'
  }
  const terminal = new Set(['PUBLISHED', 'NEEDS_CHANGES', 'REJECTED', 'BLOCKED'])
  let configRequest

  async function json(url, options = {}) {
    const response = await fetch(url, {
      cache: 'no-store', credentials: 'omit', redirect: 'error',
      signal: AbortSignal.timeout(15000), ...options
    })
    if (!response.ok) {
      const error = new Error('Platform HTTP '+response.status)
      error.status = response.status
      const header = response.headers.get('Retry-After')
      error.retryAfter = /^\d+$/.test(header || '') ? Number(header) * 1000 : 0
      throw error
    }
    return response.json()
  }

  function validateConfig(config) {
    if (!config || !['static-demo', 'platform-api'].includes(config.mode) ||
        !Number.isInteger(config.pollIntervalMs) || config.pollIntervalMs < 5000 ||
        config.pollIntervalMs > 300000 || !config.dataEndpoints ||
        Object.keys(config.dataEndpoints).length !== Object.keys(endpoints).length ||
        !Object.entries(endpoints).every(([key, path]) => config.dataEndpoints[key] === path)) return false
    if (config.mode === 'static-demo') return config.apiBaseUrl === ''
    if (typeof config.apiBaseUrl !== 'string' ||
        !/^https:\/\/[a-z0-9.-]+(?::\d{1,5})?\/?$/i.test(config.apiBaseUrl)) return false
    try { return new URL(config.apiBaseUrl).origin !== 'null' } catch { return false }
  }

  function configuration() {
    configRequest ??= json('data/platform-config.json')
      .then(config => validateConfig(config) ? config : demo)
      .catch(() => demo)
    return configRequest
  }

  function request(config, endpoint, options, subpath = '') {
    if (config.mode !== 'platform-api' || !Object.hasOwn(endpoints, endpoint) ||
        endpoint === 'officialLeaderboard') throw Error('Platform API 未启用')
    return json(new URL(config.dataEndpoints[endpoint]+subpath, config.apiBaseUrl), options)
  }

  function validateReceipt(receipt) {
    if (!receipt || receipt.schema !== 'uvb-submission/1' ||
        !/^[A-Za-z0-9_-]{16,80}$/.test(receipt.id || '') ||
        !Object.hasOwn(stateNames, receipt.state) ||
        typeof receipt.updated_at !== 'string' || !Number.isFinite(Date.parse(receipt.updated_at)) ||
        ![null,'correct_and_resubmit','respond_via_invite'].includes(receipt.next_action)) throw Error('无效回执')
    return receipt
  }

  async function intake(panel) {
    const config = await configuration()
    if (config.mode !== 'platform-api') return

    panel.hidden = false
    const form = panel.querySelector('form')
    const {token, kind, file, receipt} = form.elements
    const send = form.querySelector('[data-send]')
    const lookup = form.querySelector('[data-lookup]')
    const status = panel.querySelector('[role=status]')
    let uploading = false
    let lookupVersion = 0
    let timer
    let attempt
    let rateLimitUntil = 0

    function cancelLookup() {
      clearTimeout(timer)
      lookupVersion++
    }

    function show(row) {
      receipt.value = row.id
      const action = {correct_and_resubmit:'请修订后重新交件。', respond_via_invite:'请通过邀请渠道回复。'}
      status.textContent = stateNames[row.state]+' · '+row.id+' · '+
        new Date(row.updated_at).toLocaleString('zh-CN')+'。'+(action[row.next_action] || '')
    }

    function credentials() {
      const value = token.value.trim()
      return /^[A-Za-z0-9._~+\/=-]{16,2048}$/.test(value) ? {Authorization:'Bearer '+value} : null
    }

    async function check(id, version, watch) {
      const headers = credentials()
      if (!headers || !/^[A-Za-z0-9_-]{16,80}$/.test(id)) {
        status.textContent = '请填写邀约凭据和有效回执 ID。'
        return
      }
      try {
        const data = validateReceipt(await request(config,'submissions',{headers},'/'+id))
        if (version !== lookupVersion) return
        if (data.id !== id) throw Error('回执 ID 不一致')
        show(data)
        if (watch && !terminal.has(data.state)) timer = setTimeout(() => check(id,version,true), config.pollIntervalMs)
      } catch (error) {
        if (version !== lookupVersion) return
        status.textContent = error.status === 429 ? '查询过于频繁，稍后再查。' : '暂时无法读取回执。请核对凭据与回执 ID。'
        if (watch && (!error.status || error.status === 429 || error.status >= 500)) {
          timer = setTimeout(() => check(id,version,true), Math.max(config.pollIntervalMs,error.retryAfter||0))
        }
      }
    }

    token.addEventListener('input', () => {
      cancelLookup()
      status.textContent = ''
    })
    receipt.addEventListener('input', cancelLookup)
    lookup.addEventListener('click', () => {
      cancelLookup()
      check(receipt.value.trim(),lookupVersion,true)
    })

    form.addEventListener('submit', async event => {
      event.preventDefault()
      if (uploading) return
      if (Date.now() < rateLimitUntil) {
        status.textContent = '收件服务请求过多，请等候片刻后原样重试。'
        return
      }
      const headers = credentials()
      const selected = file.files[0]
      const route = kind.value
      if (!headers || !selected) {
        status.textContent = '请填写邀约凭据并选择文件。'
        return
      }
      const isJson = /\.json$/i.test(selected.name)
      if (!selected.size || selected.size > (isJson ? 1048576 : 67108864) ||
          !(route === 'proposal' && isJson) && !/\.zip$/i.test(selected.name)) {
        status.textContent = '请选提案 JSON（最多 1 MiB）或相应 ZIP（最多 64 MiB）。工程包只接 ZIP。'
        return
      }
      cancelLookup()
      const version = lookupVersion
      if (attempt?.file !== selected || attempt?.kind !== route) {
        attempt = {file:selected, kind:route, key:crypto.randomUUID()}
      }
      const payload = new FormData()
      payload.append('kind', route)
      payload.append('file', selected)
      uploading = send.disabled = lookup.disabled = true
      status.textContent = '正在向邀请渠道交件。'
      try {
        const data = validateReceipt(await request(config, 'submissions', {
          method:'POST', headers:{...headers,'Idempotency-Key':attempt.key}, body:payload
        }))
        if (version !== lookupVersion) return
        show(data)
        if (!terminal.has(data.state)) timer = setTimeout(() => check(data.id,version,true),config.pollIntervalMs)
      } catch (error) {
        if (version !== lookupVersion) return
        if (error.status === 429 || error.status === 503) rateLimitUntil = Date.now()+Math.max(5000,error.retryAfter||0)
        const messages = {
          400:'交件格式有误。',401:'邀约凭据无效或已过期。',403:'此邀约没有交件权限。',
          409:'已收到不同内容的同键请求，请通过邀请渠道核对。',413:'文件超出大小限制。',
          415:'收件端不支持此文件类型。',422:'未通过入口文件预检。请通过邀请渠道核对。',
          429:'请求过多，请稍后保持当前文件原样重试。',503:'服务暂不可用，请稍后保持当前文件原样重试。'
        }
        status.textContent = messages[error.status] || '暂时拿不到回执。保留本页和当前文件，原样重试以沿用同一次交件。'
      } finally {
        uploading = send.disabled = lookup.disabled = false
      }
    })
  }

  return {configuration, request, intake}
})()

const platformIntakePanel = document.querySelector('[data-platform-intake]')
if (platformIntakePanel) window.UVBPlatform.intake(platformIntakePanel)
