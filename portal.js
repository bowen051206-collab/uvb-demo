'use strict'
const $ = selector => document.querySelector(selector)
const searchParams = new URLSearchParams(location.search)
const domains = {
  meeting:'会议', shopping:'购物', 'customer-service':'客服', calendar:'日程'
}
const verdicts = {pass:'通过', fail:'失败', unknown:'待定', not_exercised:'未触发', not_applicable:'不适用'}
const seconds = ms => new Intl.NumberFormat('zh-CN', {maximumFractionDigits:3}).format(ms/1000) + ' 秒'

function node(parent, tag, value, className) {
  const element = document.createElement(tag)
  if (value !== undefined && value !== null) element.textContent = value
  if (className) element.className = className
  parent.append(element)
  return element
}

function relativeSource(value, type) {
  const rules = {
    wav:/^audio\/(?:[a-z0-9-]+\/)?[a-z0-9_-]+\.wav$/i,
    trace:/^data\/traces\/[a-z0-9-]+\.json$/
  }
  if (typeof value !== 'string' || !rules[type].test(value)) throw Error('无法使用当前资源路径')
  return value
}

async function load(path, schema) {
  const response = await fetch(path, {cache:'no-cache', credentials:'omit'})
  if (!response.ok) throw Error('无法读取已经发布的数据')
  const data = await response.json()
  if (data.schema !== schema) throw Error('数据版本无法识别')
  return data
}

function domainTabs(parent, initial, all, onSelect) {
  const choices = Object.entries(all ? {'':'全部场景', ...domains} : domains)
  const buttons = choices.map(([id,label]) => {
    const button = node(parent,'button',label)
    button.type = 'button'
    button.dataset.scene = id
    button.setAttribute('aria-pressed', String(id===initial))
    return button
  })
  for (const button of buttons) button.onclick = () => {
    for (const candidate of buttons) candidate.setAttribute('aria-pressed', String(candidate===button))
    onSelect(button.dataset.scene)
  }
}

function audioPlayer(parent, asset) {
  const panel = node(parent,'div',null,'media-preview')
  node(panel,'strong',asset.label)
  if (asset.peaks?.length) {
    const waveform = node(panel,'div',null,'asset-peaks')
    waveform.setAttribute('aria-hidden','true')
    for (const peak of asset.peaks) node(waveform,'i').style.height = Math.max(1,Math.min(100,Number(peak)||0))+'%'
  }
  const audio = node(panel,'audio')
  audio.controls = true
  audio.preload = 'none'
  audio.src = relativeSource(asset.src,'wav')
  audio.setAttribute('aria-label',asset.label)
  audio.onplay = () => {
    for (const other of document.querySelectorAll('audio')) if (other !== audio) other.pause()
  }
}

function info(parent, title, text) {
  const row = node(parent,'p',null,'detail-row')
  node(row,'strong',title)
  node(row,'span',text)
}

function card(grid, title, subtitle) {
  const panel = node(grid,'section',null,'element-card')
  const heading = node(panel,'h3')
  node(heading,'code',title)
  node(heading,'span',subtitle)
  return panel
}

function taskCard(parent, task) {
  const detail = node(parent,'details',null,'task-card')
  detail.id = task.id.replace('/','-')
  const summary = node(detail,'summary')
  node(summary,'strong',task.title)
  node(summary,'span',domains[task.scene]+' · '+task.primary+' · '+task.tracks.join(' / '))
  const grid = node(detail,'div',null,'element-grid')
  const taskPanel = card(grid,'task','考什么')
  info(taskPanel,'目标',task.goal)
  info(taskPanel,'为什么要听声音',task.voice_signal)
  info(taskPanel,'主考能力',task.primary)
  const guide = node(taskPanel,'a','查看主考能力 ↗')
  guide.href = 'docs.html#ability-'+task.primary
  if (task.visibility === 'released_index') {
    node(taskPanel,'p','仅展示获准公开的题目摘要。','note')
    return
  }
  const dataPanel = card(grid,'data','声音与顺序')
  for (const asset of task.assets) audioPlayer(dataPanel,asset)
  if (task.assets.length) {
    const credits = node(dataPanel,'a','音频来源与署名 ↗')
    credits.href = task.scene==='meeting'?'audio/CREDITS.md':'audio/'+task.scene+'/CREDITS.md'
  }
  for (const turn of task.timeline) info(dataPanel,turn.label+' · 第 '+turn.turn+' 问',turn.sequence.join('，'))
  const inputPanel = card(grid,'input','助手能看到什么')
  for (const setup of task.input) {
    info(inputPanel,'角色',setup.role)
    info(inputPanel,'可见规则',setup.rules)
    info(inputPanel,'开场资料',setup.context)
    for (const tool of setup.tools) {
      const tree = node(inputPanel,'details')
      node(tree,'summary',tool.name)
      node(tree,'p',tool.description)
      node(tree,'pre',JSON.stringify(tool.parameters,null,2))
    }
  }
  const outputPanel = card(grid,'output','结果怎样算对')
  for (const result of task.output) {
    node(outputPanel,'h4',result.case)
    info(outputPanel,'业务终态',result.state)
    info(outputPanel,'可接受答复',result.reply)
    info(outputPanel,'错误或禁止动作',result.forbidden)
  }
  const scoring = card(grid,'rubrics','怎样逐项核对')
  scoring.classList.add('wide-card')
  for (const rule of task.rubrics) {
    const row = node(scoring,'details',null,'rubric-row')
    node(row,'summary',rule.ability+' · '+rule.criterion)
    info(row,'适用情形',rule.condition)
    info(row,'正例',rule.pass)
    info(row,'单错例',rule.fail)
    info(row,'证据',rule.evidence)
  }
}

async function tasksPage() {
  const label = $('#task-status')
  const list = $('#task-list')
  const catalog = await load('data/tasks-catalog.json','uvb-tasks/0.4')
  let scene = Object.hasOwn(domains,searchParams.get('scene')) ? searchParams.get('scene') : ''
  const inputs = ['task-family','task-track','task-visibility'].map(id=>$('#'+id))
  function paint() {
    const [group, track, visibility] = inputs.map(input=>input.value)
    list.replaceChildren()
    if (visibility === 'held_out') {
      label.textContent = catalog.held_out.notice
      if (catalog.held_out.count !== null) node(list,'p','已公布数量 '+catalog.held_out.count)
      return
    }
    const items = catalog.tasks.filter(task =>
      (!scene || task.scene===scene) && (!track || task.tracks.includes(track)) &&
      (!group || task.ability_ids.some(code=>code.startsWith(group+'.'))) && (!visibility || task.visibility===visibility))
    label.textContent = items.length ? '找到 '+items.length+' 道任务' :
      visibility==='released_index' ? catalog.pilot25.notice : '当前条件下没有公开任务。'
    for (const task of items) taskCard(list,task)
    const linked = document.getElementById(location.hash.slice(1))
    if (linked?.matches('.task-card')) {
      linked.open = true
      linked.scrollIntoView()
    }
  }
  domainTabs($('#task-domains'),scene,true,id=>{ scene=id; paint() })
  for (const input of inputs) input.onchange = paint
  node($('#task-pools'),'p',catalog.pilot25.notice)
  node($('#task-pools'),'p',catalog.held_out.notice)
  paint()
}

function queuePanel(queue) {
  const names = {gate0:'Gate 0 · 预检',p1:'P1 · 审题',p2:'P2 · 采集',p3:'P3 · 合议',published:'发布'}
  const states = {waiting:'等待',active:'进行中',complete:'完成',unavailable:'暂无数据'}
  $('#queue-mode').textContent = queue.mode==='demo' ? '演示 · 实时队列待接' :
    '实时快照 · '+(queue.updated_at ? new Date(queue.updated_at).toLocaleString('zh-CN') : '时间未知')
  for (const stage of queue.stages) {
    const item = node($('#queue-stages'),'li')
    node(item,'strong',names[stage.stage])
    node(item,'p',stage.count===null?states[stage.state]:states[stage.state]+' · '+stage.count)
  }
}

async function leaderboardPage() {
  const [board,queue] = await Promise.allSettled([
    load('data/leaderboard.json','uvb-leaderboard/0.4'), load('data/queue-status.json','uvb-queue/0.4')
  ])
  if (queue.status==='fulfilled') queuePanel(queue.value)
  else $('#queue-mode').textContent = '暂时无法读取队列快照'
  if (board.status==='rejected') throw board.reason

  let scene = Object.hasOwn(domains,searchParams.get('scene')) ? searchParams.get('scene') : 'meeting'
  const track = $('#board-track')
  const kind = $('#board-kind')
  const report = $('#board-status')
  const body = $('#board-rows')
  const states = {published:'已发布',provisional:'非冻结',blocked:'待定'}
  function paint() {
    const table = board.value.tables.find(row=>row.scene===scene && row.track===track.value && row.board===kind.value)
    const metric = track.value==='A'?'TTFA':'TTFT'
    $('#board-latency').textContent = metric+' P50 / P90'
    report.textContent = table?.notice || '此筛选组合暂无发布记录。'
    if (table?.version) report.textContent += ' · '+table.version
    body.replaceChildren()
    if (table?.state!=='published' || !table.rows.length) {
      node(node(body,'tr'),'td','暂无可展示结果').colSpan = 8
      return
    }
    const show = value => value ?? '—'
    for (const row of table.rows) {
      const line = node(body,'tr')
      const name = node(line,'th',row.system)
      name.scope='row'
      node(name,'small',row.harness)
      node(line,'td',(row.pass.passed/row.pass.total*100).toFixed(1)+'% · '+row.pass.passed+'/'+row.pass.total)
      node(line,'td',row.abilities.map(a=>a.id+' '+a.passed+'/'+a.total).join('，') || '—')
      node(line,'td',show(row.latency.p50_ms)+' / '+show(row.latency.p90_ms)+' ms · '+row.latency.measured+'/'+row.latency.total)
      const tokens = node(line,'td',show(row.tokens.total)+' · '+row.tokens.complete+'/'+row.tokens.expected)
      if (row.tokens.breakdown.length) node(tokens,'small',row.tokens.breakdown.map(x=>x.label+' '+show(x.tokens)).join(' / '))
      for (const charge of ['reference','channel']) node(line,'td',row.cost[charge]===null?'—':row.cost.currency+' '+row.cost[charge])
      node(node(line,'td'),'span',states[row.status],'status-chip')
    }
  }
  domainTabs($('#board-domains'),scene,false,id=>{ scene=id; paint() })
  track.onchange = kind.onchange = paint
  paint()
}

function traceContent(target, trace, assets) {
  target.replaceChildren()
  node(target,'h2',trace.label)
  const axis = node(target,'div',null,'trace-axis')
  const ticks = node(axis,'div',null,'trace-ticks')
  node(ticks,'span','0 秒')
  node(ticks,'span',seconds(trace.duration_ms))
  const lanes = {source:'会议原声',request:'用户委托',assistant:'助手回复',tool:'工具调用',state:'沙箱终态'}
  for (const row of trace.rows) {
    const lane = node(target,'div',null,'trace-lane lane-'+row.lane)
    node(lane,'strong',lanes[row.lane])
    const timing = node(lane,'div',null,'trace-timing')
    const line = node(timing,'div',null,'timeline-line')
    const mark = node(line,'span')
    mark.style.left=(100*row.start_ms/trace.duration_ms)+'%'
    mark.style.width=Math.max(0.6,100*(row.end_ms-row.start_ms)/trace.duration_ms)+'%'
    node(timing,'p',seconds(row.start_ms)+' 至 '+seconds(row.end_ms)+' · '+row.label)
    const detail = node(lane,'div',null,'trace-detail')
    node(detail,'p',row.detail)
    if (row.audio) {
      const asset = assets.find(a=>a.src===row.audio)
      audioPlayer(detail, asset || {label:row.label,src:row.audio})
    }
  }
  const scoring = node(target,'section',null,'trace-scoring')
  node(scoring,'h3','逐条判据')
  const frame = node(scoring,'div',null,'table-scroll')
  frame.setAttribute('role','region'); frame.setAttribute('aria-label','轨迹判据表'); frame.tabIndex=0
  const table = node(frame,'table',null,'portal-table')
  const header = node(node(table,'thead'),'tr')
  for (const label of ['判据','程序','席位 1 / 2 / 3','合议','证据']) node(header,'th',label).scope='col'
  const body = node(table,'tbody')
  for (const rule of trace.rubrics) {
    const line = node(body,'tr')
    node(line,'th',rule.ability+' · '+rule.criterion).scope='row'
    node(line,'td',verdicts[rule.program])
    node(line,'td',rule.votes.map(v=>v===null ? '—' : verdicts[v]).join(' / '))
    node(line,'td',verdicts[rule.result])
    node(line,'td',rule.evidence)
  }
}

async function tracesPage() {
  const catalog = await load('data/tasks-catalog.json','uvb-tasks/0.4')
  const info = $('#trace-status')
  const target = $('#trace-view')
  if (!catalog.traces.length) { info.textContent='暂无可展示轨迹。'; return }
  let selection = 0
  async function show(trace, button) {
    const turn = ++selection
    for (const item of $('#trace-list').children) item.setAttribute('aria-pressed', String(item===button))
    info.textContent = '正在加载轨迹。'
    target.replaceChildren()
    try {
      const data = await load(relativeSource(trace.src,'trace'),'uvb-trace/0.4')
      if (turn!==selection) return
      if (data.id!==trace.id || data.task_id!==trace.task_id) throw Error('目录和轨迹不一致')
      info.textContent = data.kind==='teaching_replay' ? '教学回放 · 时间为演示编排，三席未投票。' :
        [data.system,data.track?'Track '+data.track:''].filter(Boolean).join(' · ')
      traceContent(target,data,catalog.tasks.find(t=>t.id===data.task_id)?.assets || [])
    } catch {
      if (turn===selection) info.textContent = '暂时无法读取此轨迹。'
    }
  }
  for (const trace of catalog.traces) {
    const button = node($('#trace-list'),'button',trace.label)
    button.type='button'
    button.onclick=()=>show(trace,button)
  }
  const index = catalog.traces.findIndex(trace=>trace.id===searchParams.get('trace'))
  const active = Math.max(0,index)
  await show(catalog.traces[active],$('#trace-list').children[active])
}

for (const [status, page] of [['#task-status',tasksPage],['#board-status',leaderboardPage],['#trace-status',tracesPage]]) {
  const item = $(status)
  if (item) page().catch(()=>{item.textContent='暂时无法读取已发布数据。请从站点打开本页后再试。'})
}
