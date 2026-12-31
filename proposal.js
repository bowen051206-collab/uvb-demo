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
  existing: '沿用现有场景的工具、权限和状态。业务顺序留空时，Host 拟定后请你确认。',
  new: '提交场景定义和一道完整的代表题。扩展时注明原版本及改动。'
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
  return field(parent, name, title, {
    type: 'select',
    options: [['', '请选择能力'], ...abilityOptions.map(option => [option.value, option.textContent])]
  })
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

function download(proposal) {
  const contents = JSON.stringify(proposal, null, 2) + '\n'
  const url = URL.createObjectURL(new Blob([contents], {type: 'application/json'}))
  const link = document.createElement('a')
  link.href = url
  link.download = 'proposal.json'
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
  form.autocomplete = 'off'
  const state = {form, dirty: false}
  const groups = []
  function group(id, title, hint) {
    const section = add(form, 'section', '', 'form-section')
    section.id = kind + '-' + id
    add(section, 'h2', title)
    if (hint) add(section, 'p', hint, 'section-intro')
    groups.push([section.id, title])
    return section
  }
  state.groups = groups

  const task = group('task', '题目和用户委托', '未标选填的字段均为必填。')
  const fieldPair = add(task, 'div', '', 'field-pair')
  field(fieldPair, 'task.scene', isNew ? '场景名与原版本（如扩展）' : '沿用哪个场景与版本？', {type: 'input', placeholder: example.task.scene})
  field(fieldPair, 'task.title', isNew ? '代表题简称' : '题目简称', {type: 'input', placeholder: example.task.title})
  abilityField(task, 'task.ability', '主考能力')
  field(task, 'task.signal', '必须听到的关键声音、事实或时机', {placeholder: example.task.signal})
  field(task, 'task.request', '用户会怎么说？', {hint: '有追问时按轮次写原话。', placeholder: example.task.request})
  field(task, 'task.context', '助手开场知道什么？', {hint: '写可见的身份、资料、规则和工具。', placeholder: example.task.context})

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

  const audio = group('audio', '录音来源与业务顺序')
  const source = field(audio, 'data.mode', '录音从哪里来？', {
    type: 'select', options: [['', '请选择素材来源'], ['host', '请 Host 选材'], ['lead', '提供素材线索'], ['file', '提供音频原件']]
  })
  const details = field(audio, 'data.details', '素材说明')
  const rights = field(audio, 'data.rights', '使用依据及范围', {
    hint: '提供原件时必填。说明是否允许内部评测、第三方处理或公开播放。', optional: true
  })
  const refreshSource = () => {
    details.placeholder = sourceHelp[source.value] || ''
    rights.required = source.value === 'file'
    rights.setCustomValidity('')
  }
  source.addEventListener('change', refreshSource)
  field(audio, 'task.sequence', isNew ? '逐问的业务顺序与分支' : '业务顺序（选填）', {
    hint: isNew ? '说明何时开始、以什么触发、没触发怎么办、等到何时。Host 制作实际播放时间轴。' : '有追问、插话或改口时注明触发事件。留空时由 Host 拟定后交你确认。',
    placeholder: example.task.sequence, optional: !isNew
  })

  const output = group('output', '预期输出与逐项判据')
  const expected = field(output, 'output.expected', '按情形写正确结果', {
    hint: '写业务终态、可接受的答复和禁止动作。',
    placeholder: example.output.expected
  })
  add(output, 'p', isNew
    ? '每条判据给出适用条件和正反例。逐情形核对预期输出中的独立要求是否都有判据。'
    : '每条判据单独核一个行为。正例写在上面的预期输出中，再逐条写单项错误例和证据。', 'section-intro check-intro')
  const checks = add(output, 'div', '', 'check-list')
  const more = add(output, 'button', '＋ 添加判据')
  more.type = 'button'
  const foot = add(form, 'div', '', 'export-panel')
  add(foot, 'button', '导出 proposal.json', 'primary').type = 'submit'
  add(foot, 'p', '导出后把文件与获准的附件交给 Host。')
  const exportStatus = add(foot, 'p', '', 'feedback')
  exportStatus.setAttribute('role', 'status')

  function edited() {
    state.dirty = true
    setStatus(loadStatus, '')
    setStatus(exportStatus, '')
    for (const control of form.querySelectorAll('[data-path]:invalid')) control.setCustomValidity('')
  }
  form.addEventListener('input', edited)
  more.onclick = () => {
    makeCheck(checks, kind, {}, example.checks[0], edited).focus()
    edited()
  }

  for (const control of form.querySelectorAll('[data-path]')) {
    const value = control.dataset.path.split('.').reduce((data, key) => data?.[key], draft)
    if (value !== undefined) control.value = value
  }
  refreshSource()
  refreshEnvironment()
  for (const rule of draft.checks || [{}]) makeCheck(checks, kind, rule, example.checks[0], edited)

  form.addEventListener('submit', event => {
    event.preventDefault()
    const fail = (control, message) => {
      control.setCustomValidity(message)
      control.reportValidity()
      setStatus(exportStatus, message, true)
    }
    for (const control of form.querySelectorAll('[data-path][required]:enabled')) {
      if (!control.value.trim()) return fail(control, '请填写具体内容。')
    }
    if (rights.value && !rights.value.trim()) return fail(rights, '请填写使用范围，或留空。')
    const {task, data, scene, output} = formValues(form)
    if (!isNew && !task.sequence && !Object.hasOwn(draft.task || {}, 'sequence')) delete task.sequence
    const rules = Array.from(checks.children, group => formValues(group))
    const mismatch = rules.findIndex(rule => rule.failure.trim() === (isNew ? rule.positive : expected.value).trim())
    if (mismatch !== -1) {
      return fail(checks.children[mismatch].querySelector('[data-path="failure"]'), '请让这一条的正例和错误例能区分。')
    }
    if (!rules.some(rule => rule.ability === task.ability)) {
      return fail(checks.querySelector('select'), '至少一条判据要对应主考能力。')
    }
    download({schema: version, route: kind, task, data, ...(isNew ? {scene} : {}), output, checks: rules})
    state.dirty = false
    setStatus(exportStatus, '已生成 proposal.json，请在浏览器下载列表查看。')
  })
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
  for (const [id, title] of forms.get(kind).groups) add(formNav, 'a', title).href = '#' + id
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

const picker = document.querySelector('#import-file')
document.querySelector('#import').onclick = () => picker.click()
picker.onchange = async () => {
  const file = picker.files[0]
  if (!file) return
  try {
    let draft
    try {
      draft = JSON.parse((await file.text()).replace(/^\uFEFF/, ''))
    } catch {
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
  button.onclick = () => selectRoute(button.dataset.route)
}
const params = new URLSearchParams(location.search)
const initialRoute = params.get('route') === 'new' ? 'new' : 'existing'
if (params.get('view') === 'example') loadForm(initialRoute, examples[initialRoute], '当前显示教学示例，可以查看或编辑。')
else selectRoute(initialRoute)
