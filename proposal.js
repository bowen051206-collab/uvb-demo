const version = 'voice-proposal/0.3.1'
const taskFields = ['scene', 'title', 'ability', 'signal', 'request', 'context', 'sequence']
const sceneFields = ['scope', 'permissions', 'initial', 'tools', 'outcomes']
const environmentFields = ['software', 'version', 'os', 'access', 'reason']
const checkFields = ['ability', 'criterion', 'failure', 'evidence']
const abilityOptions = Array.from(document.querySelector('#capabilities').options)
const abilityGroups = Array.from(document.querySelectorAll('#capabilities optgroup'))
  .map(group=>[group.dataset.family,group.label])
const abilityIds = new Set(abilityOptions.map(option => option.value))
const maxBundleSize = 128*1024*1024
const supplementPrefix = '\nUVB 表单补充：'
function withSupplement(value, entries) {
  const fields = Object.fromEntries(Object.entries(entries).filter(([,value])=>value?.length))
  return Object.keys(fields).length ? value+supplementPrefix+JSON.stringify(fields) : value
}
function splitSupplement(value = '') {
  const marker = value.lastIndexOf(supplementPrefix)
  if (marker>=0) {
    try {
      const fields=JSON.parse(value.slice(marker+supplementPrefix.length))
      if (fields && typeof fields==='object' && !Array.isArray(fields)) return [value.slice(0,marker),fields]
    } catch { /* A legacy note can contain arbitrary text. */ }
  }
  return [value,{}]
}
const examples = Object.fromEntries(['existing', 'new'].map(kind => [
  kind, JSON.parse(document.querySelector('#example-' + kind).textContent)
]))
const routeHelp = {
  existing: '沿用已有会议场景（工具与权限已登记）。左侧 6 步与五要素标准题卡（1·task / 2·data Audio Trace / 3·input / 4·output / 5·rubrics）一一对应。',
  new: '新建或扩展场景：写清场景规则与权限、工具回执（scene.json）、对照情形、至少 1 道代表题（五要素），以及可选参考业务沙箱（sandbox/business.py）。'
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
  const pair = add(parent,'div','','field-pair ability-pair')
  const familyLabel = add(pair,'label','','field')
  add(familyLabel,'span',title+' · 能力大类','field-label')
  const family = add(familyLabel,'select','','ability-family')
  for (const [id,label] of [['','选择能力大类'],...abilityGroups]) family.add(new Option(label,id))
  const select = field(pair, name, title+' · 细分能力', {
    type: 'select',
    options: [['', '选择细分能力'], ...abilityOptions.map(option => [option.value, option.textContent])]
  })
  const link=add(parent,'a','查看能力定义与判据 ↗','guide')
  link.target='_blank'
  link.rel='noopener'
  function updateSelection() {
    for (const option of Array.from(select.options).slice(1)) {
      option.hidden = option.disabled = !option.value.startsWith(family.value+'.')
    }
    link.href='docs.html#'+(select.value?'ability-'+select.value:'criteria')
    link.textContent=select.value ? select.selectedOptions[0].textContent+' · 查看判据 ↗' : '查看能力定义与判据 ↗'
  }
  family.onchange=()=>{
    select.value=''
    updateSelection()
  }
  select.onchange=()=>{
    if (select.value) family.value=select.value.split('.')[0]
    updateSelection()
  }
  select.onchange()
  return select
}

function setStatus(node, message, error = false) {
  node.textContent = message
  node.classList.toggle('error', error)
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
  fields(proposal.task, isNew ? taskFields : taskFields.slice(0, -1), isNew ? ['applicable_tracks', 'condition_variants'] : ['sequence', 'applicable_tracks', 'condition_variants'], 'task', ['applicable_tracks', 'condition_variants'])
  fields(proposal.data, ['mode', 'details'], ['rights', 'replacement_slots'], 'data', ['replacement_slots'])
  fields(proposal.output, ['expected'], [], 'output')
  if (!['', 'host', 'lead', 'file'].includes(proposal.data.mode)) throw Error('素材来源编号无效。')
  if (Object.hasOwn(proposal.task, 'applicable_tracks')) {
    if (!Array.isArray(proposal.task.applicable_tracks) || !proposal.task.applicable_tracks.every(t => t === 'A' || t === 'B')) {
      throw Error('task.applicable_tracks 应为由 A 或 B 组成的数组。')
    }
  }
  if (Object.hasOwn(proposal.data, 'replacement_slots')) {
    if (!Array.isArray(proposal.data.replacement_slots)) throw Error('data.replacement_slots 应为数组。')
    proposal.data.replacement_slots.forEach((slot, i) => {
      if (!slot || typeof slot !== 'object' || Array.isArray(slot)) throw Error('data.replacement_slots[' + i + '] 应为对象。')
      if (!Number.isSafeInteger(slot.start_ms) || !Number.isSafeInteger(slot.end_ms) || slot.start_ms < 0 || slot.start_ms >= slot.end_ms) {
        throw Error('data.replacement_slots[' + i + '] 起止毫秒无效。')
      }
    })
  }
  if (isNew) {
    fields(proposal.scene, [...sceneFields, 'environment'], ['condition_variants'], 'scene', ['environment', 'condition_variants'])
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
  for (const [index,[id,title,ordinal,elementTag]] of current.groups.entries()) {
    const link = add(formNav,'a')
    link.href = '#'+id
    link.dataset.step=ordinal
    const labelWrap = add(link,'span','','nav-step-text')
    add(labelWrap,'span',title)
    if (elementTag) add(labelWrap,'small',elementTag,'nav-elem-tag')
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
    if (file.size>maxBundleSize) throw Error('文件超过本机导入上限（128 MiB）。请单独导入 proposal.json。')
    const bytes=await file.arrayBuffer()
    const bundle=/\.zip$/i.test(file.name) ? readProposalZip(bytes) :
      {text:new TextDecoder('utf-8',{fatal:true}).decode(bytes),files:[]}
    let draft
    try {
      draft = parseFile(bundle.text)
    } catch (error) {
      if (error.message.startsWith('重复字段')) throw error
      throw Error('无法读取 JSON，请检查文件格式。')
    }
    validateDraft(draft)
    if (bundle.files.length && draft.data.mode!=='file') throw Error('附音频的 ZIP 应将素材方式设为提供音频原件。')
    if (loadForm(draft.route, draft, '已导入 ' + file.name + '，请核对内容后导出。', true) && bundle.files.length) {
      forms.get(draft.route).restoreAudio(bundle.files)
    }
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
else {
  selectRoute(initialRoute)
  if (params.get('view') === 'starter') {
    let starter
    try {
      starter = JSON.parse(sessionStorage.getItem('uvb-proposal-starter'))
      sessionStorage.removeItem('uvb-proposal-starter')
    } catch { /* The form is still available if browser storage is unavailable. */ }
    if (starter?.route === initialRoute && typeof starter.context === 'string' && starter.context.trim()) {
      const draft = initialRoute === 'new'
        ? {scene: {scope: starter.context}}
        : {data: {details: withSupplement('', {overview: starter.context})}}
      const destination = initialRoute === 'new' ? 'scene.scope' : 'overview'
      const label = initialRoute === 'new' ? '场景规则' : '会议音视频'
      loadForm(initialRoute, draft, '已将梗概填入「'+label+'」，请继续填写题目。', true)
      const link = add(loadStatus, 'a', ' 查看已填梗概')
      link.href = '#'+(initialRoute === 'new' ? 'new-environment' : 'existing-audio')
      link.onclick = event => {
        event.preventDefault()
        const current = forms.get(initialRoute)
        const field = current.form.querySelector('[data-path="'+destination+'"]')
        const sectionId = field.closest('.form-section').id
        current.showStep(current.groups.findIndex(([id]) => id === sectionId))
        field.focus()
      }
    }
    history.replaceState(null,'','?route='+initialRoute)
  }
}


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
