'use strict'
const $ = selector => document.querySelector(selector)
const searchParams = new URLSearchParams(location.search)
const domains = {
  meeting:'会议', shopping:'购物', 'customer-service':'客服', calendar:'日程'
}
const verdicts = {pass:'通过', fail:'失败', unknown:'待定', not_exercised:'未触发', not_applicable:'不适用'}
const seconds = ms => new Intl.NumberFormat('zh-CN', {maximumFractionDigits:3}).format(ms/1000) + ' 秒'
const readerQuestions = {
  Q01:'主持人什么时候真在叫助手？没点名时先听着，点了名再开口。',
  Q02:'助手正在说话。一声“嗯”和一句“先停一下”，它该怎么接？',
  Q03:'话说到一半，停了一下。助手能等到后半句说完吗？',
  Q04:'用户刚说完。要等多久，才能收到助手第一段有效回答？',
  Q05:'哪些地方能摆摊？试着用一两句话把限制说清楚。',
  Q06:'两位发言人各提一条建议，助手会把哪条意见记到谁名下？',
  Q07:'晚会换了地点。助手要把地点改过来，也要保留原日期和入席时间。',
  Q08:'对了几轮账之后再请助手简报，开场约好的顺序还记得吗？',
  Q09:'关掉会话再回来。助手能在两次简报里用上之前记下的称呼吗？',
  Q10:'听听来访沟通，看看助手能不能把要带的文件和设备型号对起来。',
  Q11:'发言人改了对器材朝向的说法。助手还得听出这事拍板没有。',
  Q12:'受访者谈到职业联赛。语气和前后几句话能说明他是什么态度吗？',
  Q13:'会上讨论了资金和下一步。助手要分清哪件事可以试，哪件事已经定了。',
  Q14:'有人提到一门课。资料够时直接答，光凭录音找不到是哪门时先问一句。',
  Q15:'录音里提了一种配比。用户还问了一个没给过的值，能不能听出缺了什么？',
  Q16:'店长口头说了一个比例。助手要去查台账，再看看两边说的是不是一回事。',
  Q17:'先查现在执行的制度，再给本人记一条正式待办。助手会用上这次刚查到的内容吗？',
  Q18:'手册还在查，有人插问了一句。助手要听进这句追问，也得把手册结果交代清楚。',
  Q19:'评分草稿还在准备，会上才给了最后决定。助手会按最后说法修改或保留吗？',
  Q20:'第一次操作遇到能重试的错误。只许再试一次，助手最后得照实交代。',
  Q21:'同一句委托，有时待办会写进去，有时会被拒绝。听听两种情况该怎么答。',
  Q22:'有人是在跟观众谈自己的安排，有人是真的请助手设提醒。后者才该动手。',
  Q23:'清单上有几条草稿，只有一条获准办成正式待办。能不能只改这条？',
  Q24:'同一资格规则换两个账号来办。助手要按当前登录身份判断。',
  Q25:'活动日期定了，未必可以马上对外发布。助手会把这两件事分清吗？'
}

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
  let waveform
  if (asset.peaks?.length) {
    waveform = node(panel,'div',null,'asset-peaks')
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
  if(waveform) audio.addEventListener('timeupdate',()=>{
    const end = Number.isFinite(audio.duration) ? Math.round(waveform.children.length*audio.currentTime/audio.duration) : 0
    for(const [index,bar] of Array.from(waveform.children).entries()) bar.classList.toggle('is-played',index<end)
  })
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

function emptyScene(target) {
  const panel = node(target,'div',null,'scene-empty')
  node(panel,'h2','这里还没有公开题目或结果')
  node(panel,'p','有合适的语音场景？可以先和我们说说你想考哪件事。')
  node(panel,'a','了解怎么投稿 ↗').href='contribute.html'
}

function showPilot(target, task, move) {
  target.replaceChildren()
  const heading = node(target,'div',null,'pilot-title')
  node(heading,'p',task.number+' · 会议','kicker')
  node(heading,'h2',task.title)
  node(heading,'p',readerQuestions[task.number] || task.goal)
  const tags = node(heading,'div',null,'pilot-tags')
  node(tags,'span','主要考 '+task.primary,'status-chip')
  for(const id of task.ability_ids.filter(id=>id!==task.primary)) node(tags,'span',id,'status-chip')
  for(const track of task.tracks) node(tags,'span',track==='A'?'A · 语音回答':'B · 文字回答','status-chip')
  if(task.note) node(heading,'p',task.note,'note')
  const armButtons = node(target,'div',null,'portal-tabs case-tabs')
  armButtons.setAttribute('role','group')
  armButtons.setAttribute('aria-label','情形')
  const body = node(target,'div',null,'pilot-content')
  function render(arm) {
    body.replaceChildren()
    const grid = node(body,'div',null,'pilot-elements')
    const taskPanel = card(grid,'01','考什么')
    info(taskPanel,'要做的事',task.goal)
    info(taskPanel,'要从声音里听出来的事',task.voice_signal)
    node(taskPanel,'a','看看这项能力怎么测 ↗').href='docs.html#ability-'+task.primary
    if (task.number==='Q02') node(taskPanel,'p','这份题卡保留当年的安排。新题的 1.5 秒插话时点见能力说明。','note')
    if (task.number==='Q22') node(taskPanel,'p','辨别真实委托也可用文字回答来测；这份旧题卡只展示语音轨。','note')

    const dataPanel = card(grid,'02','听什么，按什么顺序')
    const timeline = node(dataPanel,'ol',null,'pilot-timeline')
    for(const row of arm.timeline) {
      const item = node(timeline,'li')
      node(item,'strong',row.label)
      node(item,'p',row.detail)
    }
    const tracks = node(dataPanel,'div',null,'pilot-audio')
    for(const clip of arm.clips) {
      const panel = node(tracks,'div',null,'pilot-clip')
      node(panel,'h4',clip.label+' · '+seconds(clip.duration_ms))
      if(clip.src) {
        audioPlayer(panel,clip)
        const link = node(panel,'a','来源与许可')
        link.href=clip.credits
      } else node(panel,'p','这段录音暂不能公开，下面有中英文大意。','note')
      const words = node(panel,'details')
      node(words,'summary',clip.transcript?.length?'看原话和中文译文':'看中英文大意')
      if(clip.transcript?.length){
        for(const line of clip.transcript){
          const passage=node(words,'div',null,'transcript-line')
          node(passage,'span',seconds(line.at_ms),'status-chip')
          node(passage,'p',line.en).lang='en'
          node(passage,'p',line.zh)
        }
      }else{
        node(words,'p',clip.zh)
        node(words,'p',clip.en).lang='en'
      }
    }

    const inputPanel = card(grid,'03','助手开场知道什么')
    info(inputPanel,'助手扮演谁',arm.input.role)
    info(inputPanel,'助手事先收到的规则',arm.input.rules)
    node(inputPanel,'h4','开场已知信息')
    node(inputPanel,'pre',arm.input.context)
    node(inputPanel,'h4','可用工具')
    if(!arm.input.tools.length) node(inputPanel,'p','这次不用工具。')
    for(const tool of arm.input.tools) {
      const schema = node(inputPanel,'details')
      node(schema,'summary',tool.name)
      if(tool.description)node(schema,'p',tool.description)
      node(schema,'pre',JSON.stringify(tool.parameters,null,2))
    }

    const outputPanel = card(grid,'04','做到什么程度才算完成')
    info(outputPanel,'最后应该怎样',arm.output.state)
    info(outputPanel,'答复要说清什么',arm.output.reply)
    info(outputPanel,'哪些事不能做',arm.output.forbidden)

    const rubricPanel = card(grid,'05','怎样判对错')
    for(const [i,rule] of arm.rubrics.entries()) {
      const row = node(rubricPanel,'details',null,'rubric-row')
      node(row,'summary',String(i+1).padStart(2,'0')+' · '+rule.ability+' · 第 '+rule.turn+' 问 · '+rule.method)
      info(row,'怎样算对',rule.criterion)
      info(row,'哪里算错',rule.fail)
      info(row,'去哪儿查',rule.evidence)
    }
    const links = node(body,'div',null,'pair task-links')
    node(links,'a','看这题有没有作答回放 ↗').href='traces.html?task='+task.number.toLowerCase()
    node(links,'a','看会议榜何时更新 ↗').href='leaderboard.html?scene=meeting'
  }
  for(const [index,arm] of task.arms.entries()){
    const control=node(armButtons,'button',arm.label)
    control.type='button'
    control.setAttribute('aria-pressed',String(!index))
    control.onclick=()=>{
      for(const button of armButtons.children)button.setAttribute('aria-pressed',String(control===button))
      render(arm)
    }
  }
  render(task.arms[0])
  if(move) {
    const title=heading.querySelector('h2')
    title.tabIndex=-1
    title.focus()
  }
}

async function tasksPage() {
  const status = $('#task-status')
  const list = $('#task-list')
  const detail = $('#task-detail')
  const catalog = await load('data/tasks-catalog.json','uvb-tasks/0.4')
  const items = catalog.tasks.filter(row=>row.visibility==='pilot25')
  const example = catalog.tasks.find(row=>row.id==='meeting/cost-check')
  const requested = (searchParams.get('task')||location.hash.slice(1)).toLowerCase()
  let current = items.find(task=>task.number.toLowerCase()===requested || task.id.replace('/','-')===requested)?.id
  let scene = Object.hasOwn(domains,searchParams.get('scene')) ? searchParams.get('scene') : 'meeting'
  const search = $('#task-search')
  const group = $('#task-family')
  const track = $('#task-track')
  function paint() {
    list.replaceChildren(); detail.replaceChildren()
    $('#task-controls').hidden=scene!=='meeting'
    list.hidden=scene!=='meeting'
    if(scene!=='meeting') { status.textContent=''; emptyScene(detail); return }
    if((requested==='cost-check'||requested==='meeting-cost-check')&&example&&!search.value&&!group.value&&!track.value) {
      status.textContent='会议教学样例 · Pilot25 之外'
      node(list,'a','返回 Pilot25 全部题目').href='tasks.html?scene=meeting'
      taskCard(detail,example)
      detail.querySelector('.task-card').open=true
      return
    }
    const query=search.value.toLowerCase().trim()
    const found=items.filter(task=>
      (!group.value||task.ability_ids.some(id=>id.startsWith(group.value+'.'))) &&
      (!track.value||task.tracks.includes(track.value)) &&
      (!query||[task.number,task.title,task.goal,task.voice_signal,...task.ability_ids].join(' ').toLowerCase().includes(query)))
    status.textContent=found.length?'显示 '+found.length+' / '+items.length+' 道会议题':'没有符合条件的会议题。'
    if(!found.length)return
    if(!found.some(task=>task.id===current))current=found[0].id
    const buttons=found.map(task=>{
      const button=node(list,'button',null,'task-index-button')
      button.type='button'
      node(button,'code',task.number)
      node(button,'span',task.title)
      button.setAttribute('aria-current',task.id===current?'true':'false')
      button.setAttribute('aria-label',task.number+' '+task.title)
      button.onclick=()=>{
        current=task.id
        history.replaceState(null,'','?scene=meeting&task='+task.number.toLowerCase())
        for(const item of buttons)item.setAttribute('aria-current',item===button?'true':'false')
        showPilot(detail,task,true)
      }
      return button
    })
    showPilot(detail,found.find(task=>task.id===current),false)
  }
  domainTabs($('#task-domains'),scene,false,id=>{scene=id;paint()})
  search.oninput=group.onchange=track.onchange=paint
  paint()
}

function queuePanel(queue) {
  const names = {gate0:'查看来稿',p1:'审题',p2:'让助手作答',p3:'判分',published:'发布'}
  const states = {waiting:'等待',active:'进行中',complete:'完成',unavailable:'暂无数据'}
  $('#queue-mode').textContent = queue.mode==='demo' ? '演示 · 实时进度尚未开放' :
    '最近更新 · '+(queue.updated_at ? new Date(queue.updated_at).toLocaleString('zh-CN') : '时间未知')
  $('#queue-stages').replaceChildren()
  for (const stage of queue.stages) {
    const item = node($('#queue-stages'),'li')
    item.dataset.state=stage.state
    node(item,'strong',names[stage.stage])
    node(item,'p',stage.count===null?states[stage.state]:states[stage.state]+' · '+stage.count)
  }
}

async function leaderboardPage() {
  const platform = window.UVBPlatform
  const config = await platform.configuration()
  const connected = config.mode==='platform-api'
  const [board,queue] = await Promise.allSettled([
    load(config.dataEndpoints.officialLeaderboard,'uvb-leaderboard/0.4'),
    load('data/queue-status.json','uvb-queue/0.4')
  ])
  if (queue.status==='fulfilled') queuePanel(queue.value)
  else $('#queue-mode').textContent = '暂时无法读取队列快照'
  const local = board.status==='fulfilled' ? board.value.tables : []
  let live = []
  let boardStatus = connected ? '正在读取社区榜。' : ''

  let scene = Object.hasOwn(domains,searchParams.get('scene')) ? searchParams.get('scene') : 'meeting'
  const track = $('#board-track')
  const kind = $('#board-kind')
  const report = $('#board-status')
  const body = $('#board-rows')
  const states = {published:'已发布',provisional:'非冻结',blocked:'待定'}
  function paint() {
    const hasResults = [...local,...live].some(row=>row.scene===scene && row.board!=='internal_snapshot' &&
      row.state==='published' && row.rows.length)
    const emptySceneView = scene!=='meeting' && !hasResults
    for(const selector of ['.queue','#board-controls','.table-scroll']) $(selector).hidden=emptySceneView
    $('#board-links').hidden=scene!=='meeting'
    const empty=$('#board-empty')
    empty.replaceChildren()
    if(emptySceneView) {
      report.textContent=''
      body.replaceChildren()
      emptyScene(empty)
      return
    }
    const community = connected && kind.value==='community_live'
    const table = (community ? live : local).find(row=>row.scene===scene && row.track===track.value && row.board===kind.value)
    const metric = track.value==='A'?'TTFA':'TTFT'
    $('#board-latency').textContent = metric+' P50 / P90'
    report.textContent = table?.state==='published' ? table.notice :
      (community ? '还没有社区榜成绩。' : '正式成绩等 Pilot25 收尾后发布。可以先看题目和教学回放。')
    if (table?.version) report.textContent += ' · '+table.version
    if (community && boardStatus) report.textContent += ' '+boardStatus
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
      const status = node(node(line,'td'),'span',states[row.status],'status-chip')
      status.dataset.state=row.status
    }
  }
  domainTabs($('#board-domains'),scene,false,id=>{ scene=id; paint() })
  track.onchange = kind.onchange = paint
  paint()
  if (!connected) return

  let queueLoaded = false
  async function refresh() {
    try {
      const [results,counts] = await Promise.allSettled([
        platform.request(config,'communityLeaderboard').then(data=>{
          if(data.schema!=='uvb-leaderboard/0.4' || !Array.isArray(data.tables)) throw Error('社区榜格式有误')
          return data.tables.filter(table=>Object.hasOwn(domains,table.scene) && ['A','B'].includes(table.track) &&
            table.board==='community_live' && table.state==='published' && Array.isArray(table.rows))
        }),
        platform.request(config,'queueStatus').then(data=>{
          if(data.schema!=='uvb-queue/0.4' || data.mode!=='live' || !Array.isArray(data.stages) ||
            data.stages.some(row=>!['gate0','p1','p2','p3','published'].includes(row.stage) ||
              !['waiting','active','complete','unavailable'].includes(row.state) ||
              (row.count!==null && (!Number.isInteger(row.count) || row.count<0)))) throw Error('队列格式有误')
          return data
        })
      ])
      if(results.status==='fulfilled') {
        live=results.value
        boardStatus=''
      } else boardStatus=live.length?'更新暂不可用，显示最近一次确认的结果。':'暂时无法读取社区榜。'
      if(counts.status==='fulfilled') {
        queueLoaded=true
        queuePanel(counts.value)
      } else if(queueLoaded) {
        const label=$('#queue-mode')
        if(!label.textContent.startsWith('更新暂不可用')) label.textContent='更新暂不可用 · '+label.textContent
      } else $('#queue-mode').textContent='暂时无法读取实时队列'
      paint()
    } finally {
      setTimeout(() => refresh().catch(() => {}),config.pollIntervalMs)
    }
  }
  await refresh()
}

function traceContent(target, trace, assets) {
  target.replaceChildren()
  node(target,'h2',trace.label)
  const axis = node(target,'div',null,'trace-axis')
  const ticks = node(axis,'div',null,'trace-ticks')
  node(ticks,'span','0 秒')
  node(ticks,'span',seconds(trace.duration_ms))
  const lanes = {source:'会议原声',request:'用户委托',assistant:'助手回复',tool:'工具操作',state:'后台结果'}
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
  node(scoring,'h3','一道题怎么判')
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
  const list = $('#trace-list')
  let scene = Object.hasOwn(domains,searchParams.get('scene')) ? searchParams.get('scene') : 'meeting'
  const targetTask = searchParams.get('task')
  const isPilot = /^q(?:0[1-9]|1\d|2[0-5])$/.test(targetTask||'')
  let selection = 0
  async function show(trace, button) {
    const turn = ++selection
    for (const item of list.children) item.setAttribute('aria-pressed', String(item===button))
    info.textContent = '正在载入回放。'
    target.replaceChildren()
    try {
      const data = await load(relativeSource(trace.src,'trace'),'uvb-trace/0.4')
      if (turn!==selection) return
      if (data.id!==trace.id || data.task_id!==trace.task_id) throw Error('目录和轨迹不一致')
      info.textContent = data.kind==='teaching_replay' ? '教学回放。答复和时间是预设的，没有正式评委打分。' :
        [data.system,data.track?'Track '+data.track:''].filter(Boolean).join(' · ')
      traceContent(target,data,catalog.tasks.find(t=>t.id===data.task_id)?.assets || [])
      node(target,'a','查看对应会议样例 ↗').href='tasks.html?task=cost-check'
    } catch {
      if (turn===selection) info.textContent = '暂时无法读取此轨迹。'
    }
  }
  function paint() {
    selection++
    list.replaceChildren(); target.replaceChildren()
    const nonMeeting = scene!=='meeting'
    list.parentElement.hidden=nonMeeting
    $('.page-note').hidden=nonMeeting
    if(nonMeeting) {
      info.textContent=''
      emptyScene(target)
      return
    }
    const traces = catalog.traces.filter(entry=>entry.task_id.startsWith(scene+'/'))
    for (const trace of traces) {
      const button = node(list,'button',trace.label)
      button.type='button'
      button.onclick=()=>show(trace,button)
    }
    if(isPilot) {
      info.textContent=targetTask.toUpperCase()+' 的正式作答回放待发布。可另选会议教学回放。'
      node(target,'a','返回 '+targetTask.toUpperCase()+' 题卡').href='tasks.html?task='+targetTask
      return
    }
    if(!traces.length) {info.textContent='暂无公开回放。';return}
    const index = Math.max(0,traces.findIndex(trace=>trace.id===searchParams.get('trace')))
    return show(traces[index],list.children[index])
  }
  domainTabs($('#trace-domains'),scene,false,id=>{scene=id;paint()})
  await paint()
}

for (const [status, page] of [['#task-status',tasksPage],['#board-status',leaderboardPage],['#trace-status',tracesPage]]) {
  const item = $(status)
  if (item) page().catch(()=>{item.textContent='暂时无法读取已发布数据。请从站点打开本页后再试。'})
}
