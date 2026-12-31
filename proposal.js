const version = 'voice-proposal/0.3.1'
const taskFields = ['scene', 'title', 'ability', 'signal', 'request', 'context', 'sequence']
const sceneFields = ['scope', 'permissions', 'initial', 'tools', 'outcomes']
const environmentFields = ['software', 'version', 'os', 'access', 'reason']
const checkFields = ['ability', 'criterion', 'failure', 'evidence']
const abilityOptions = Array.from(document.querySelector('#capabilities').options)
const abilityIds = new Set(abilityOptions.map(option => option.value))
const examples = Object.fromEntries(['existing', 'new'].map(kind => [
  kind, JSON.parse(document.querySelector('#example-' + kind).textContent)
]))
const sourceHelp = {
  host: '写必须听见的事实或时机，以及哪些片段不合适。',
  lead: '写公开出处、可能的时间范围和要听的内容。',
  file: '写文件名、来源和关键片段。音频原件另走受限渠道。'
}
const routeHelp = {
  existing: '写一件想让助手办的事。没有录音也可以，请在录音一栏说明需要听见什么。',
  new: '说明要增加的业务规则，再用一道完整的题展示规则怎样影响结果。我们负责搭建模拟环境。'
}
const sections = document.querySelector('#questionnaires')
const loadStatus = document.querySelector('#load-status')
const formNav = document.querySelector('#form-nav')
const forms = new Map()
let route

function add(parent, tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = className
  parent.append(node)
  return node
}

function field(parent, name, title, {hint, placeholder, type = 'textarea', options, optional = false} = {}) {
  const label = add(parent, 'label', '', 'field')
  add(label, 'span', title, 'field-label')
  if (hint) add(label, 'small', hint)
  const control = add(label, type)
  control.dataset.path = name
  control.required = !optional
  if (placeholder) control.placeholder = placeholder
  for (const [value, text] of options || []) control.add(new Option(text, value))
  return control
}

function abilityField(parent, name, title) {
  const select = field(parent, name, title, {
    type: 'select',
    options: [['', '请选择能力'], ...abilityOptions.map(option => [option.value, option.textContent])]
  })
  const link=add(parent,'a','查看能力说明和例子 ↗','guide')
  link.target='_blank'
  link.rel='noopener'
  select.onchange=()=>link.href='docs.html#'+(select.value?'ability-'+select.value:'criteria')
  select.onchange()
  return select
}

function setStatus(node, message, error = false) {
  node.textContent = message
  node.classList.toggle('error', error)
}

function formValues(container) {
  const result = {}
  for (const control of container.querySelectorAll('[data-path]')) {
    if (control.disabled) continue
    const path = control.dataset.path.split('.')
    let target = result
    for (const part of path.slice(0, -1)) target = target[part] ??= {}
    const key = path.at(-1)
    if (control.value || key !== 'rights') target[key] = control.value
  }
  return result
}

function download(proposal, filename = 'proposal.json') {
  const contents = proposal instanceof Blob ? proposal :
    new Blob([JSON.stringify(proposal, null, 2) + '\n'], {type: 'application/json'})
  const url = URL.createObjectURL(contents)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

function makeCheck(list, kind, values, example, onChange) {
  const group = add(list, 'fieldset', '', 'check')
  add(group, 'legend', '业务判据', 'check-title')
  const remove = add(group, 'button', '移除此条', 'remove')
  remove.type = 'button'
  const select = abilityField(group, 'ability', '对应能力')
  const textField = (name, caption) => field(group, name, caption, {placeholder: example[name]})
  if (kind === 'new') textField('trigger', '什么情形下适用？')
  textField('criterion', '达到什么要求算通过？')
  if (kind === 'new') textField('positive', '可接受的正例')
  textField('failure', '单项错误例（其他都做对时，这一项怎样会错？）')
  textField('evidence', '看什么证据能辨别对错？')
  for (const control of group.querySelectorAll('[data-path]')) control.value = values[control.dataset.path] || ''
  remove.onclick = () => {
    const next = group.nextElementSibling || group.previousElementSibling
    group.remove()
    updateCheckLabels(list)
    next.querySelector('select').focus()
    onChange()
  }
  select.onchange()
  updateCheckLabels(list)
  return select
}

function updateCheckLabels(list) {
  const groups = Array.from(list.children)
  groups.forEach((group, index) => {
    const name = '业务判据 ' + (index + 1)
    group.querySelector('legend').textContent = name
    const button = group.querySelector('button')
    button.hidden = groups.length === 1
    button.setAttribute('aria-label', '移除' + name)
  })
}

function buildForm(kind, draft = {}) {
  const isNew = kind === 'new'
  const example = examples[kind]
  const form = add(sections, 'form', '', 'proposal-form')
  form.hidden = true
  form.noValidate = true
  form.autocomplete = 'off'
  const state = {form, dirty: false}
  const groups = []
  function group(id, title, hint) {
    const section = add(form, 'section', '', 'form-section')
    section.id = kind + '-' + id
    const heading = add(section, 'h2')
    add(heading,'span', String(groups.length+1).padStart(2,'0'))
    heading.append(title)
    if (hint) add(section, 'p', hint, 'section-intro')
    groups.push([section.id, title])
    return section
  }
  state.groups = groups

  const task = group('task', 'Task · 考什么', '先想一件现实中会委托语音助手的事，再选最想考的一项能力。')
  const fieldPair = add(task, 'div', '', 'field-pair')
  const sceneName = field(fieldPair, 'task.scene', isNew ? '场景名与原版本（如扩展）' : '沿用哪个场景与版本？', {type: 'input', placeholder: example.task.scene})
  field(fieldPair, 'task.title', isNew ? '代表题简称' : '题目简称', {type: 'input', placeholder: example.task.title})
  const primary = abilityField(task, 'task.ability', '你最想考哪项能力？')
  field(task, 'task.signal', '必须听到的关键声音、事实或时机', {placeholder: example.task.signal})

  let refreshEnvironment = () => {}
  if (isNew) {
    const scene = group('environment', '场景与运行环境', '用业务语言定义可重置的环境。代表题应覆盖新增规则。')
    const description = (key, label, hint) => field(scene, 'scene.' + key, label, {hint, placeholder: example.scene[key]})
    description('scope', '角色、业务范围与扩展内容')
    description('permissions', '账号权限与禁止事项')
    description('initial', '起始数据与重置', '说明各情形从哪些数据起步，下一次恢复到哪里。')
    description('tools', '可用操作与回执', '逐个写操作的输入、返回字段、读写效果。没有工具可填“无”。')
    description('outcomes', '业务状态及取证办法', '例如已下单与已付款分别用什么记录证明。')
    const mode = field(scene, 'scene.environment.mode', '运行方式', {
      type: 'select', options: [['uvb-python', '由 UVB 提供 Python 沙箱'], ['special', '需要专用软件或系统']]
    })
    const special = add(scene, 'div', '', 'conditional')
    const titles = ['软件或系统名称', '版本或兼容范围', '操作系统', '许可与访问条件', '依赖原因']
    const hints = ['', '', '无平台限制可写“跨平台”。', '写许可类型、适用人员和取得方式。', '说明哪个业务行为或证据依赖专用环境。']
    const specialFields = environmentFields.map((name, index) =>
      field(special, 'scene.environment.' + name, titles[index], {hint: hints[index]}))
    refreshEnvironment = () => {
      special.hidden = mode.value !== 'special'
      for (const control of specialFields) control.disabled = special.hidden
    }
    mode.addEventListener('change', refreshEnvironment)
  }

  const audio = group('audio', 'Data · 听什么', isNew
    ? '告诉我们要听见什么，以及哪一步必须先发生。UVB 根据你的说明做音轨和播放时间轴。'
    : '说明要听见什么即可。UVB 负责设计播放顺序和时间轴；只有时机影响题意时才需补充。')
  const source = field(audio, 'data.mode', '录音从哪里来？', {
    type: 'select', options: [['', '请选择素材来源'], ['host', '请 UVB 找录音'], ['lead', '提供素材线索'], ['file', '提供音频原件']]
  })
  const details = field(audio, 'data.details', '素材说明')
  const rights = field(audio, 'data.rights', '使用依据及范围', {
    hint: '提供原件时必填。说明是否允许内部评测、第三方处理或公开播放。', optional: true
  })
  const refreshSource = () => {
    details.closest('label').querySelector('span').textContent = ({host:'需要我们找什么样的录音？', lead:'从哪里可以找到这段录音？',file:'文件名、来源和关键片段'})[source.value] || '录音需要包含什么？'
    rights.closest('label').querySelector('span').textContent = '使用依据及范围' + (source.value==='file'?'（必填）':'（选填）')
    details.placeholder = sourceHelp[source.value] || ''
    rights.required = source.value === 'file'
    rights.setCustomValidity('')
  }
  source.addEventListener('change', refreshSource)
  field(audio, 'task.sequence', isNew ? '这些事按什么顺序发生？' : '先后时机有什么讲究？（选填）', {
    hint: isNew ? '说清用户何时开口、要等到什么、遇到拒绝或没等到又怎么办。具体时间轴由 UVB 制作。' : '例如“助手还在查手册时，用户插问一句”。日常问答可以留空，UVB 拟好后请你确认。',
    placeholder: example.task.sequence, optional: !isNew
  })

  const input = group('input', 'Input · 委托和开场信息')
  field(input, 'task.request', '用户怎么说？', {hint: '写下用户会说的原话。后续追问可另起一行，注明是哪一问。', placeholder: example.task.request})
  field(input, 'task.context', '开场时，助手已经知道什么？', {hint: '例如当前登录的是谁、提前给它的资料、允许的操作、可用工具。', placeholder: example.task.context})
  add(input, 'p', '工具调用之后才查出的库存、手册条目或回执，不属于开场信息。请在预期结果或场景规则里说明。', 'field-note')
  const output = group('output', 'Output · 什么结果算完成')
  const expected = field(output, 'output.expected', '按情形写正确结果', {
    hint: '写业务终态、可接受的答复和禁止动作。',
    placeholder: example.output.expected
  })
  const metrics = group('metrics', 'Rubrics · 如何逐项判断')
  add(metrics, 'p', isNew
    ? '每条判据给出适用条件和正反例。逐情形核对预期输出中的独立要求是否都有判据。'
    : '每条判据单独核一个行为。正例写在上面的预期输出中，再逐条写单项错误例和证据。', 'section-intro check-intro')
  const checks = add(metrics, 'div', '', 'check-list')
  const more = add(metrics, 'button', '＋ 继续添加一条判据')
  more.type = 'button'
  const foot = group('export', '提交与交件去向', '先在本机检查并下载。通过邀请人的私密渠道交给 UVB；没有邀请人时，可用 GitHub 申请收件渠道。')
  const missing = add(foot, 'p', '', 'remaining')
  add(foot, 'button', '导出 proposal.json ↓', 'btn primary').type = 'submit'
  const attach = add(foot, 'fieldset', '', 'audio-bundle')
  add(attach, 'legend', '另附获准分享的音频（选填）')
  add(attach, 'p', '把文件名写入素材说明。ZIP 包含 proposal.json 和 audio/ 原件，随交件另附逐轨许可或署名说明。', 'note')
  const attachmentLabel = add(attach, 'label', '选择 WAV、MP3、M4A、OGG、FLAC、AAC 或 WebM')
  const attachment = add(attachmentLabel, 'input')
  attachment.type = 'file'
  attachment.accept = '.wav,.mp3,.m4a,.ogg,.flac,.aac,.webm'
  attachment.multiple = true
  const zip = add(attach, 'button', '检查并下载附音频 ZIP')
  zip.type = 'button'
  const simulation = add(foot, 'button', '模拟导入 Pipeline')
  simulation.type = 'button'
  const simulationResult = add(foot, 'div', '', 'simulation-result')
  simulationResult.setAttribute('aria-live', 'polite')
  const handoff = add(foot, 'div', '', 'form-handoff')
  const instructions = add(handoff, 'a', '查看交件方式与 GitHub 申请入口 ↗')
  instructions.href = '#handoff'
  const online = add(handoff, 'a', '查看受邀渠道 ↗')
  online.href = 'contribute.html#handoff'
  add(handoff, 'p', '本页只在本机读写。Platform 启用后，可用上一步导出的文件在 Contribute 交件和查询。','note')
  const exportStatus = add(foot, 'p', '', 'feedback')
  exportStatus.setAttribute('role', 'status')
  let step = 0
  function showStep(index, focus = false) {
    step = index
    for (const [number,[id]] of groups.entries()) {
      form.querySelector('#'+id).hidden = number !== step
    }
    if (route === kind) {
      for (const [number,link] of Array.from(formNav.querySelectorAll('a')).entries()) {
        if (number === step) link.setAttribute('aria-current','step')
        else link.removeAttribute('aria-current')
      }
    }
    if (focus) {
      const heading = form.querySelector('#'+groups[step][0]+' h2')
      heading.tabIndex = -1
      heading.focus()
    }
  }
  for (const [index,[id]] of groups.entries()) {
    const bar = add(form.querySelector('#'+id), 'div', '', 'wizard-actions')
    add(bar, 'span', '第 '+(index+1)+' 步 / 共 '+groups.length+' 步', 'wizard-progress')
    if (index > 0) {
      const previous = add(bar, 'button', '上一步')
      previous.type = 'button'
      previous.onclick = () => showStep(index-1,true)
    }
    if (index < groups.length-1) {
      const next = add(bar, 'button', '下一步 →', 'btn primary')
      next.type = 'button'
      next.onclick = () => showStep(index+1,true)
    }
  }

  function serialize() {
    const {task, data, scene, output} = formValues(form)
    if (!isNew && !task.sequence && !Object.hasOwn(draft.task || {}, 'sequence')) delete task.sequence
    const rules = Array.from(checks.children, group => formValues(group))
    return {schema: version, route: kind, task, data, ...(isNew ? {scene} : {}), output, checks: rules}
  }
  function refresh() {
    const data=serialize()
    const unresolved = node=>Array.from(node.querySelectorAll('[data-path][required]:enabled')).filter(c=>!c.value.trim())
    const incomplete=unresolved(form)
    if (route===kind) {
      for (const link of formNav.querySelectorAll('a')) {
        const group=form.querySelector(link.hash)
        if (group) link.classList.toggle('ready',group===foot?incomplete.length===0:unresolved(group).length===0)
      }
      const preview = document.querySelector('#live-preview')
      preview.replaceChildren()
      const label = {file:'音频原件', host:'请 Host 选材', lead:'素材线索'}
      const rows = [
        ['task', [data.task.title,data.task.ability].filter(Boolean).join(' · ')],
        ['data', [label[data.data.mode],data.data.details,data.task.sequence].filter(Boolean).join('\n')],
        ['input', [data.task.request,data.task.context].filter(Boolean).join('\n')],
        ['output', data.output.expected],
        ['rubrics', data.checks.filter(c=>c.criterion).map(c=>(c.ability||'待选能力')+' · '+c.criterion).join('\n')]
      ]
      for (const [key,value] of rows) {
        const item = add(preview,'div')
        add(item,'dt',key)
        add(item,'dd',value||'待填写')
      }
    }
    attach.hidden = source.value !== 'file'
    missing.textContent=incomplete.length?'还有 '+incomplete.length+' 个必填项未完成。':'必填项已填。请检查上面的任务和判据。'
  }
  state.serialize=serialize
  state.refresh=refresh
  state.showStep=showStep
  state.showCurrent=()=>showStep(step)
  function edited() {
    state.dirty = true
    setStatus(loadStatus, '')
    setStatus(exportStatus, '')
    for (const control of form.querySelectorAll('[data-path]:invalid')) control.setCustomValidity('')
    refresh()
  }
  form.addEventListener('input', edited)
  form.addEventListener('change', edited)
  form.addEventListener('invalid', event => {
    const label=event.target.closest('label')?.querySelector('.field-label')
    if (label && !exportStatus.textContent) setStatus(exportStatus,'请核对「'+label.textContent+'」。',true)
  },true)
  more.onclick = () => {
    makeCheck(checks, kind, {}, example.checks[0], edited).focus()
    edited()
  }

  for (const control of form.querySelectorAll('[data-path]')) {
    const value = control.dataset.path.split('.').reduce((data, key) => data?.[key], draft)
    if (value !== undefined) control.value = value
  }
  if(!isNew && !draft.task) sceneName.value=example.task.scene
  primary.onchange()
  refreshSource()
  refreshEnvironment()
  for (const rule of draft.checks || [{}]) makeCheck(checks, kind, rule, example.checks[0], edited)
  showStep(0)

  primary.addEventListener('change',()=>{
    const first=checks.querySelector('select')
    if (!first.value && primary.value) { first.value=primary.value;first.onchange();refresh() }
  })
  function verified() {
    const fail = (control, message) => {
      const section = control.closest('.form-section')
      showStep(groups.findIndex(([id])=>section.id===id))
      control.setCustomValidity(message)
      control.reportValidity()
      setStatus(exportStatus, message, true)
    }
    for (const control of form.querySelectorAll('[data-path][required]:enabled')) {
      if (!control.value.trim()) return fail(control, '请填写具体内容。')
    }
    if (rights.value && !rights.value.trim()) return fail(rights, '请填写使用范围，或留空。')
    const proposal=serialize()
    const {task, checks:rules}=proposal
    const mismatch = rules.findIndex(rule => rule.failure.trim() === (isNew ? rule.positive : expected.value).trim())
    if (mismatch !== -1) {
      return fail(checks.children[mismatch].querySelector('[data-path="failure"]'), '请让这一条的正例和错误例能区分。')
    }
    if (!rules.some(rule => rule.ability === task.ability)) {
      return fail(checks.querySelector('select'), '至少一条判据要对应主考能力。')
    }
    return proposal
  }
  form.addEventListener('submit', event => {
    event.preventDefault()
    const proposal = verified()
    if (!proposal) return
    download(proposal)
    state.dirty = false
    setStatus(exportStatus, '已生成 proposal.json。请从下载列表取出文件，按下方说明交件。')
  })
  zip.onclick = async () => {
    const proposal = verified()
    if (!proposal) return
    const files = Array.from(attachment.files)
    const names = files.map(file=>file.name.toLowerCase())
    if (!files.length || names.some(name=>!/^([^/\\:]+)\.(wav|mp3|m4a|ogg|flac|aac|webm)$/.test(name)) || new Set(names).size !== names.length) {
      setStatus(exportStatus,'请选择有授权、文件名互不重复的支持音频。',true)
      return
    }
    zip.disabled = true
    try {
      const prepared = await Promise.all(files.map(async file=>['audio/'+file.name,new Uint8Array(await file.arrayBuffer())]))
      prepared.unshift(['proposal.json',new TextEncoder().encode(JSON.stringify(proposal,null,2)+'\n')])
      download(proposalZip(prepared),'proposal-bundle.zip')
      state.dirty=false
      setStatus(exportStatus,'已下载 proposal-bundle.zip，请经受限渠道交件。')
    } catch {
      setStatus(exportStatus,'ZIP 生成失败。可先导出 JSON，把原件另附。',true)
    } finally {
      zip.disabled = false
    }
  }
  simulation.onclick = () => {
    const proposal = verified()
    if (!proposal) return
    simulationResult.replaceChildren()
    add(simulationResult,'strong','本机模拟 · 无上传、无派发')
    const steps = add(simulationResult,'ol')
    for (const description of [
      'Gate 0 · 表单结构检查通过，素材授权和题意等待 Host 复核。',
      'P1 · 公开投影包括助手口径、可见资料和授权音轨。业务顺序会编入播放时间轴。',
      'P2 · 运行投影保留初态、分支、工具与回执。'+(proposal.route==='new'?'先核新场景适配。':'绑定既有场景版本。'),
      'P3 · 私有投影保留预期结果与 '+proposal.checks.length+' 条作者判据，核验后再审签。',
      '模拟状态 · PENDING_AUTHORING。实际收件等 Host 确认。'
    ]) add(steps,'li',description)
  }
  return state
}

function validateDraft(proposal) {
  function record(value, required, optional, label) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(label + ' 应为 JSON 对象。')
    const extra = Object.keys(value).find(key => !required.includes(key) && !optional.includes(key))
    if (extra) throw Error(label + ' 有未识别字段 ' + extra + '。')
    const missing = required.find(key => !Object.hasOwn(value, key))
    if (missing) throw Error(label + ' 缺少 ' + missing + '。')
  }
  function fields(value, required, optional, label, nested = []) {
    record(value, required, optional, label)
    for (const [key, content] of Object.entries(value)) {
      if (!nested.includes(key) && typeof content !== 'string') throw Error(label + '.' + key + ' 应为字符串。')
    }
  }
  if (proposal?.schema !== version) throw Error('请选择 voice-proposal/0.3.1 的 JSON 文件。')
  const kind = proposal.route
  if (kind !== 'existing' && kind !== 'new') throw Error('route 应为 existing 或 new。')
  const isNew = kind === 'new'
  record(proposal, ['schema', 'route', 'task', 'data', 'output', 'checks', ...(isNew ? ['scene'] : [])], [], '提案')
  fields(proposal.task, isNew ? taskFields : taskFields.slice(0, -1), isNew ? [] : ['sequence'], 'task')
  fields(proposal.data, ['mode', 'details'], ['rights'], 'data')
  fields(proposal.output, ['expected'], [], 'output')
  if (!['', 'host', 'lead', 'file'].includes(proposal.data.mode)) throw Error('素材来源编号无效。')
  if (isNew) {
    fields(proposal.scene, [...sceneFields, 'environment'], [], 'scene', ['environment'])
    const environment = proposal.scene.environment
    const mode = environment?.mode
    if (mode !== 'uvb-python' && mode !== 'special') throw Error('运行方式无效。')
    fields(environment, ['mode', ...(mode === 'special' ? environmentFields : [])], [], 'scene.environment')
  }
  if (!Array.isArray(proposal.checks) || proposal.checks.length === 0) throw Error('checks 至少应有一条判据。')
  const allowed = isNew ? [...checkFields, 'trigger', 'positive'] : checkFields
  proposal.checks.forEach((check, index) => fields(check, allowed, [], 'checks[' + index + ']'))
  const abilities = [proposal.task.ability, ...proposal.checks.map(check => check.ability)]
  if (abilities.some(ability => ability && !abilityIds.has(ability))) throw Error('有未识别的能力编号。')
}

function selectRoute(kind) {
  route = kind
  if (!forms.has(kind)) forms.set(kind, buildForm(kind))
  for (const [key, entry] of forms) entry.form.hidden = key !== kind
  for (const button of document.querySelectorAll('[data-route]')) {
    button.setAttribute('aria-pressed', String(button.dataset.route === kind))
  }
  document.querySelector('#route-hint').textContent = routeHelp[kind]
  document.querySelector('#blank-package').href = 'templates/' + kind + '/proposal.json'
  document.querySelector('#example-file').href = 'examples/' + kind + '.json'
  document.querySelector('#instructions').href = 'templates/' + kind + '/README.md'
  formNav.replaceChildren()
  const current = forms.get(kind)
  for (const [index,[id,title]] of current.groups.entries()) {
    const link = add(formNav,'a',title)
    link.href = '#'+id
    link.onclick = event => { event.preventDefault(); current.showStep(index,true) }
  }
  current.showCurrent()
  forms.get(kind).refresh()
  setStatus(loadStatus, '')
}

function loadForm(kind, draft, message, dirty = false) {
  const current = forms.get(kind)
  if (current?.dirty && !window.confirm('此类表单有未导出的更改。要替换它吗？')) return false
  const next = buildForm(kind, draft)
  current?.form.remove()
  next.dirty = dirty
  forms.set(kind, next)
  selectRoute(kind)
  setStatus(loadStatus, message)
  return true
}

// Keep the browser and Host parser in agreement on duplicate field names.
function parseFile(text) {
  const value=JSON.parse(text)
  const stack=[]
  for (const m of text.matchAll(/"(?:\\.|[^"\\])*"|[{}]/g)) {
    if (m[0]==='{') stack.push(new Set())
    else if (m[0]==='}') stack.pop()
    else if (/^\s*:/.test(text.slice(m.index+m[0].length))) {
      const key=JSON.parse(m[0])
      if(stack.at(-1).has(key)) throw Error('重复字段 '+key)
      stack.at(-1).add(key)
    }
  }
  return value
}
const picker = document.querySelector('#import-file')
document.querySelector('#import').onclick = () => picker.click()
picker.onchange = async () => {
  const file = picker.files[0]
  if (!file) return
  try {
    let draft
    try {
      draft = parseFile(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
    } catch (error) {
      if (error.message.startsWith('重复字段')) throw error
      throw Error('无法读取 JSON，请检查文件格式。')
    }
    validateDraft(draft)
    loadForm(draft.route, draft, '已导入 ' + file.name + '，请核对内容后导出。', true)
  } catch (error) {
    setStatus(loadStatus, '导入失败。' + error.message, true)
  } finally {
    picker.value = ''
  }
}
document.querySelector('#sample').onclick = () => loadForm(route, examples[route], '已填入教学示例，可以查看或编辑。')
document.querySelector('#clear').onclick = () => loadForm(route, {}, '已清空此类表单。')
for (const button of document.querySelectorAll('[data-route]')) {
  button.onclick = () => {
    selectRoute(button.dataset.route)
    if(location.protocol.startsWith('http')) history.replaceState(null,'','?route='+route)
  }
}
const params = new URLSearchParams(location.search)
const initialRoute = params.get('route') === 'new' ? 'new' : 'existing'
if (params.get('view') === 'example') loadForm(initialRoute, examples[initialRoute], '当前显示教学示例，可以查看或编辑。')
else selectRoute(initialRoute)


document.querySelector('#save').onclick = () => {
  const current=forms.get(route)
  download(current.serialize(),'uvb-'+route+'-draft.json')
  current.dirty=false
  setStatus(loadStatus,'已生成本机草稿。下次选择“导入草稿或提案”，继续填写。正式交件前请检查并导出。')
}
document.querySelector('#copy').onclick=async()=>{
  const p=forms.get(route).serialize()
  const message='你好，我想给 Ultimate Voice Bench '+(route==='new'?'提交场景和代表题':'提交一道题')+'。'+(p.task.title?'题名是“'+p.task.title+'”。':'')+'随附 proposal.json'+(p.data.mode==='file'?' 和授权录音':'')+'，请确认收到。'
  const feedback=document.querySelector('#copy-result')
  try { await navigator.clipboard.writeText(message);feedback.textContent='交件说明已复制，发送前请附上文件。' }
  catch { feedback.textContent=message }
}
window.addEventListener('beforeunload',event=>{
  if([...forms.values()].some(x=>x.dirty)){event.preventDefault();event.returnValue=true}
})
