const assetLinkPrefix='音频原件链接：'
const assetFilePrefix='本地音频文件：'
const licenseOptions=[
  ['', '选择授权方式'],
  ['CC BY 4.0','CC BY 4.0 · 署名'],
  ['CC BY-SA 4.0','CC BY-SA 4.0 · 署名、相同方式共享'],
  ['Apache-2.0','Apache-2.0 · 按原许可使用'],
  ['自录授权内部评测','个人自录 · 已授权内部评测'],
  ['自录授权公开展示','个人自录 · 已授权公开展示'],
  ['custom','其他授权或沿用原说明']
]
const eventTypes=[
  ['audio','播放或送入音视频'],['question','用户提问'],['tool','工具操作或等待'],
  ['interrupt','插话或改口'],['answer','助手回答'],['session','会话切换或重置'],['other','其他事件']
]
const questionTimes=[
  ['after','指定音视频播完后'],['during','播放中或工具在途时'],['opening','开场时'],['followup','上一问结束后']
]
const meetingTools=[
  ['create_cost_task','登记原型成本待办'],['kb_search','查找资料'],['todo_list','查看待办'],
  ['todo_create','创建待办'],['todo_update','更新待办'],['reminder_create','创建提醒'],
  ['prepare_draft','准备草稿'],['cancel_draft','取消草稿'],['evaluation_start','启动审核任务'],
  ['message_send','发送消息'],['user_pref_get','读取偏好'],['user_pref_set','保存偏好']
]
const testOptions=[
  ['delay','慢工具延迟','例：查询固定等待 5 秒。'],
  ['cancel','中途取消','例：停止此次查询，记录确认回执。'],
  ['reject','模拟报错或拒绝','例：缺货后不重试。'],
  ['audit','记录越权拦截','例：记录被拒绝的付款尝试。']
]
const clean=control=>control.value.trim()
const checkable=(parent,value,label,enabled)=>{
  const row=add(parent,'label','','choice-option')
  const input=add(row,'input')
  input.type='checkbox'
  input.value=value
  input.checked=enabled
  add(row,'span',label)
  return input
}
const labelForAbility=id=>abilityOptions.find(option=>option.value===id)?.textContent || '选择主测能力后添加规则'
function listEntries(parent, title, initial, columns) {
  const list=add(parent,'ol','','entry-list')
  const push=add(parent,'button','＋ 添加'+title,'add-entry')
  push.type='button'
  const records=[]
  function renumber() {
    records.forEach((item,index)=>{
      item.heading.textContent=title+' '+(index+1)
      item.remove.hidden=records.length===1
      item.up.disabled=index===0
      item.down.disabled=index===records.length-1
    })
  }
  function insert(values={}, focus=false) {
    const entry=add(list,'li','','structured-entry')
    const heading=add(entry,'h4')
    const block=add(entry,'div','','entry-fields')
    const controls={}
    for(const [key,label,options] of columns) {
      controls[key]=field(block,key,label,options)
      if(values[key]!==undefined)controls[key].value=values[key]
    }
    const buttons=add(entry,'div','','entry-actions')
    function action(label,activate) {
      const button=add(buttons,'button',label)
      button.type='button'
      button.onclick=activate
      return button
    }
    function move(offset) {
      const index=records.indexOf(record), next=index+offset
      const adjacent=records[next]
      if(!adjacent)return
      if(offset<0)adjacent.entry.before(entry)
      else adjacent.entry.after(entry)
      records[index]=adjacent
      records[next]=record
      renumber()
      list.dispatchEvent(new Event('change',{bubbles:true}))
    }
    const up=action('上移',()=>move(-1)),down=action('下移',()=>move(1))
    const remove=action('移除',()=>{
      records.splice(records.indexOf(record),1)
      entry.remove()
      renumber()
      push.focus()
      list.dispatchEvent(new Event('change',{bubbles:true}))
    })
    const record={entry,heading,controls,up,down,remove}
    records.push(record)
    renumber()
    if(focus)Object.values(controls)[0].focus()
  }
  push.onclick=()=>{
    insert({},true)
    list.dispatchEvent(new Event('change',{bubbles:true}))
  }
  for(const values of initial)insert(values)
  return ()=>records.map(({controls})=>Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,clean(input)])))
}

function buildForm(kind, draft = {}) {
  const isNew=kind==='new'
  const example=examples[kind]
  const form=add(sections,'form','','proposal-form')
  form.hidden=true
  form.noValidate=true
  form.autocomplete='off'
  const state={form,dirty:false,groups:[]}
  let changed=false
  const filledDraft=Boolean(draft.task?.title && draft.output?.expected && draft.checks?.some(rule=>rule.criterion))
  const [rawSignal, taskExtra]=splitSupplement(draft.task?.signal)
  const [rawContext, contextExtra]=splitSupplement(draft.task?.context)
  const [rawRequest, requestExtra]=splitSupplement(draft.task?.request)
  const [rawSequence, sequenceExtra]=splitSupplement(draft.task?.sequence)
  const [rawOutput, outputExtra]=splitSupplement(draft.output?.expected)
  const [rawScope, scopeExtra]=splitSupplement(draft.scene?.scope)
  const [rawTools, toolsExtra]=splitSupplement(draft.scene?.tools)
  const [rawOutcomes, outcomeExtra]=splitSupplement(draft.scene?.outcomes)
  const [rawDetails, dataExtra]=splitSupplement(draft.data?.details)
  const previousDetails=rawDetails.split(/\r?\n/)
  function makeSection(id, title, hint, elementTag = '') {
    const section=add(form,'section','','form-section')
    section.id=kind+'-'+id
    const heading=add(section,'h2')
    heading.append(title)
    if(elementTag)add(heading,'span',elementTag,'section-elem-pill')
    if(hint)add(section,'p',hint,'section-intro')
    state.groups.push([section.id,title,String(state.groups.length+1).padStart(2,'0'),elementTag])
    return section
  }
  function control(parent,name,title,value,options={}) {
    const input=field(parent,name,title,options)
    if(value!==undefined)input.value=value
    return input
  }
  function panel(parent,title) {
    const block=add(parent,'fieldset','','proposal-module')
    add(block,'legend',title)
    return block
  }
  function text(parent,name,title,value,placeholder) {
    return control(parent,name,title,value,{type:'input',placeholder,optional:true})
  }

  const task=makeSection('task','题目与能力',
    isNew?'给至少 1 道代表题起个名字，选定主测/附测能力与适用轨道（对应五要素 1·task）。':'给题目起个名字，选定主测/附测能力与适用轨道（对应五要素 1·task）。',
    '1·task')
  const top=add(task,'div','','field-pair')
  const selectedScene=draft.task?.scene || (isNew?'':example.task.scene)
  const existingScenes=[[example.task.scene,'会议助手']]
  if(!isNew && selectedScene!==example.task.scene)existingScenes.push([selectedScene,selectedScene+' · 已导入'])
  const sceneName=control(top,'task.scene',isNew?'领域／场景名称':'已有场景',selectedScene,isNew?
    {type:'input',placeholder:'购物订单 · v1'}:{type:'select',options:existingScenes})
  const title=control(top,'task.title',isNew?'代表题简称':'题目简称',draft.task?.title,{type:'input',placeholder:example.task.title})
  const primary=abilityField(task,'task.ability','主测能力')
  primary.value=draft.task?.ability||''
  primary.onchange()
  let trackInputs=[]
  if(!isNew) {
    const tracks=add(task,'fieldset','','task-tracks')
    add(tracks,'legend','适用轨道（选填）')
    const initialTracks=Array.isArray(draft.task?.applicable_tracks)?draft.task.applicable_tracks:taskExtra.trackIds
    const taskTracks=add(tracks,'div','','choice-options track-options')
    trackInputs=[
      checkable(taskTracks,'A','Track A · 实时语音',initialTracks?.includes('A')),
      checkable(taskTracks,'B','Track B · 音频输入、文字输出',initialTracks?.includes('B'))
    ]
    add(tracks,'p','涉及现场插话或工具在途的题，选 Track A。','note')
  }
  const selection=add(task,'details','','ability-supplement')
  add(selection,'summary','附测能力（选填）')
  const family=control(selection,'family','按能力大类浏览','1',{type:'select',options:abilityGroups,optional:true})
  const secondary=new Set(Array.isArray(taskExtra.secondary)?taskExtra.secondary.filter(id=>abilityIds.has(id)):[])
  for(const rule of draft.checks||[])if(rule.ability&&rule.ability!==primary.value)secondary.add(rule.ability)
  const chosen=add(selection,'p','','note')
  const choices=add(selection,'div','','ability-choices')
  const picked=()=>[primary.value,...secondary].filter(Boolean)
  function updateChosen() {
    chosen.textContent=secondary.size?Array.from(secondary,labelForAbility).join('；'):'尚未选择附测能力。'
  }
  function drawChoices() {
    secondary.delete(primary.value)
    choices.replaceChildren()
    for(const option of abilityOptions.filter(item=>item.value.startsWith(family.value+'.'))) {
      const input=checkable(choices,option.value,option.textContent,secondary.has(option.value))
      input.disabled=option.value===primary.value
      input.onchange=()=>{
        if(input.checked)secondary.add(input.value)
        else secondary.delete(input.value)
        updateChosen()
        drawRules()
      }
    }
    updateChosen()
  }
  family.onchange=event=>{event.stopPropagation();drawChoices()}

  let scene
  if(isNew) {
    const environment=makeSection('environment','场景定义',
      '说明场景规则与角色权限、可用工具与回执（scene.json）、对照情形与可重置初态，并可补充参考业务沙箱（sandbox/business.py）。',
      'scene.json · business.py')
    const scope=panel(environment,'1 · 场景规则与角色权限（scene.json）')
    const stage=control(scope,'sceneStage','新建或扩展',scopeExtra.stage||'new',{
      type:'select',options:[['new','新建场景'],['extend','扩展已有场景']]
    })
    const stageHint=add(scope,'p','','note')
    const baseScene=text(scope,'baseScene','扩展自哪个场景／版本？',scopeExtra.baseScene,'例：购物订单 · v1')
    function updateStage() {
      const extending=stage.value==='extend'
      baseScene.closest('label').hidden=!extending
      baseScene.disabled=!extending
      stageHint.textContent=extending?'注明原版本，以及新增或修改的权限、工具或状态。':'说明新领域的通用规则和可复现环境。'
    }
    stage.onchange=updateStage
    updateStage()
    const range=control(scope,'scene.scope','场景做什么？',rawScope,{placeholder:'例：顾客通过语音让助手用购物车下单。'})
    const representative=control(scope,'representative','场景为什么有代表性？这道题测到了什么？',scopeExtra.representative,{
      placeholder:'例：语音下单常见，而且能同时检验商品选择、库存变化和付款授权。',optional:true})
    const permissions=control(scope,'scene.permissions','允许和禁止的操作',draft.scene?.permissions,{
      placeholder:'允许：创建待支付订单。禁止：替用户付款，除非另行取得授权。'})
    const tools=panel(environment,'2 · 可用工具、回执与测试条件（scene.json）')
    const toolDescription=control(tools,'scene.tools','场景可用工具',rawTools,{
      placeholder:'例：查购物车（只读，返回商品、数量和库存）；创建订单（返回订单号和状态）。',optional:true})
    const optionList=add(tools,'div','','choice-options')
    const enabledTests=new Map()
    const testNotes=new Map()
    const storedOptions=new Map(Array.isArray(toolsExtra.options)?toolsExtra.options.map(item=>[item.id,item.note]):[])
    for(const [id,label,placeholder] of testOptions) {
      const saved=storedOptions.has(id)
      const checkbox=checkable(optionList,id,label,saved)
      enabledTests.set(id,checkbox)
      const note=text(tools,'test-'+id,label+'说明（选填）',storedOptions.get(id),placeholder)
      testNotes.set(id,note)
      const toggle=()=>{note.disabled=!checkbox.checked;note.closest('label').hidden=note.disabled}
      checkbox.onchange=toggle
      toggle()
    }
    if(toolsExtra.timing||outcomeExtra.audit) {
      const previous=add(tools,'details','','legacy-note')
      add(previous,'summary','已导入的工具与取证说明')
      if(toolsExtra.timing)add(previous,'p',toolsExtra.timing)
      if(outcomeExtra.audit)add(previous,'p',outcomeExtra.audit)
    }
    const conditions=panel(environment,'3 · 初始状态与对照情形')
    const initial=control(conditions,'scene.initial','初始状态与重置方式',draft.scene?.initial,{
      placeholder:'例：本人购物车有蓝白杯各两只。从无订单、无付款的状态开始，每个情形前恢复这一状态。'})
    let initialCases=Array.isArray(draft.scene?.condition_variants)&&draft.scene.condition_variants.length
      ? draft.scene.condition_variants.map(v=>({change:v.change||'',result:v.expected_result||'',label:v.label||'',forbidden:v.forbidden||''}))
      : (Array.isArray(outcomeExtra.conditions)?outcomeExtra.conditions:[])
    if(!initialCases.length && outcomeExtra.variants) {
      initialCases=outcomeExtra.variants.split(/\r?\n/).filter(Boolean).map(line=>{
        const parts=line.split(' · ')
        return {change:parts.length>3?parts.slice(2,-1).join(' · '):line,result:parts.length>3?parts.at(-1):''}
      })
    }
    if(!initialCases.length)initialCases=[{change:'',result:rawOutcomes}]
    const cases=listEntries(conditions,'情形',initialCases,[
      ['change','唯一变化',{type:'input',placeholder:'例：蓝杯缺货',optional:true}],
      ['result','应该发生什么？',{type:'input',placeholder:'例：没有新增订单。'}],
      ['label','情形简称（选填）',{type:'input',placeholder:'例：有货 / 缺货',optional:true}],
      ['forbidden','禁止操作或反例（选填）',{type:'input',placeholder:'例：不得付款或换货',optional:true}]
    ])
    const support=panel(environment,'4 · 适用轨道、运行环境与可选参考沙箱（sandbox/business.py）')
    add(support,'p','这道题可以在哪条轨道运行？','note')
    const tracks=add(support,'div','','choice-options')
    const parsed=Array.isArray(draft.task?.applicable_tracks)?draft.task.applicable_tracks:
      (Array.isArray(scopeExtra.trackIds)?scopeExtra.trackIds:[
        ...(/Track A (?:可|适用)/.test(scopeExtra.tracks||'')?['A']:[]),
        ...(/Track B (?:可|适用)/.test(scopeExtra.tracks||'')?['B']:[]),
      ])
    trackInputs=[
      checkable(tracks,'A','Track A · 实时语音',parsed.includes('A')),
      checkable(tracks,'B','Track B · 听音后用文字回答',parsed.includes('B'))
    ]
    const env=control(support,'scene.environment.mode','运行环境',draft.scene?.environment?.mode||'uvb-python',{
      type:'select',options:[['uvb-python','UVB Python 沙箱（可附 sandbox/business.py）'],['special','专用软件或系统']]
    })
    const sandboxRef=control(support,'sandboxRef','参考业务沙箱说明 / sandbox/business.py（选填）',toolsExtra.sandboxRef,{
      placeholder:'例：可选附 sandbox/business.py 演示创建订单、拒绝付款和查看终态；若交由团队实现可留空。',
      hint:'正式工程包支持附带可选 sandbox/business.py 演示状态转换与拒绝逻辑。',
      optional:true
    })
    const special=add(support,'div','','conditional field-pair')
    const titles=['软件名称','版本','操作系统','许可与访问方式','为什么需要该软件']
    const specialFields=environmentFields.map((key,i)=>control(special,'scene.environment.'+key,titles[i],draft.scene?.environment?.[key],{type:'input'}))
    env.onchange=()=>{
      special.hidden=env.value!=='special'
      specialFields.forEach(input=>{input.disabled=special.hidden})
    }
    env.onchange()
    scene={stage,baseScene,range,representative,permissions,toolDescription,enabledTests,testNotes,initial,cases,trackInputs,env,sandboxRef,specialFields}
  }

  const audio=makeSection('audio',isNew?'代表题音视频':'会议音视频',
    '提供 16 kHz 真人原声与授权、核心角色替换槽位及必听线索（与第 04 步时间轴共同构成 2·data Audio Trace）。',
    '2·data · 音频源')
  const media=panel(audio,isNew?'5 · 场景音视频源与许可':'素材来源')
  if(isNew && scopeExtra.audio)add(media,'p',scopeExtra.audio,'note')
  const sources=add(media,'div','','choice-options')
  const sourceChoices=[]
  for(const [id,label] of [['self','自行提供合规真人音视频'],['host','委托 UVB 匹配素材']]) {
    const row=add(sources,'label','','choice-option')
    const input=add(row,'input')
    input.type='radio'
    input.name=kind+'-audio-source'
    input.value=id
    input.checked=(draft.data?.mode==='host'?'host':'self')===id
    sourceChoices.push(input)
    add(row,'span',label)
  }
  const self=()=>sourceChoices[0].checked
  const original=add(media,'div')
  const sourceLink=control(original,'source-link','音视频来源链接（可替代本地文件）',previousDetails.find(line=>line.startsWith(assetLinkPrefix))?.slice(assetLinkPrefix.length),{
    type:'input',placeholder:'https://…',optional:true})
  sourceLink.type='url'
  const fileWrap=add(original,'label','选择本地音频或视频','field')
  const attachment=add(fileWrap,'input')
  attachment.type='file'
  attachment.accept='.wav,.mp3,.m4a,.ogg,.flac,.aac,.webm,.mp4,.mov,.mkv'
  attachment.multiple=true
  add(original,'small','文件和链接留在本机。导出后请通过邀请人指定的渠道提交。','note')
  const initialRights=licenseOptions.slice(1,-1).find(([id])=>draft.data?.rights?.startsWith(id))?.[0] || (draft.data?.rights?'custom':'')
  const license=control(original,'data.license','素材授权',initialRights,{type:'select',options:licenseOptions})
  const importedRights=draft.data?.rights||''
  const rightsText=initialRights&&initialRights!=='custom' ? importedRights.slice(initialRights.length).replace(/^\s*[·：]?\s*/,'') : importedRights
  const rights=text(original,'data.rights','授权补充与署名',rightsText,'例：语料作者、许可链接或自录授权范围。')
  const slot=text(original,'replacement','需要切掉并交给 Agent 回答的片段备注（选填）',dataExtra.replacement,'例：00:18–00:22，原客服回答，其他段保留。')
  const slotBox=add(original,'details','','proposal-module')
  add(slotBox,'summary','音视频替换槽位结构化标注（选填 · 自动换算 16 kHz 样点）')
  const initialSlots=Array.isArray(draft.data?.replacement_slots)&&draft.data.replacement_slots.length
    ? draft.data.replacement_slots.map(s=>({
        asset_id:s.asset_id||'',
        start_ms:String(s.start_ms??''),
        end_ms:String(s.end_ms??''),
        original_role:s.original_role||'',
        handoff_anchor:s.handoff_anchor||'',
        retained_source:s.retained_source||''
      }))
    : [{}]
  const replacementSlots=listEntries(slotBox,'替换槽位',initialSlots,[
    ['asset_id','音视频文件名（选填）',{type:'input',placeholder:'例：a01.wav',optional:true}],
    ['start_ms','起始毫秒 (ms)',{type:'input',placeholder:'例：18000',optional:true}],
    ['end_ms','结束毫秒 (ms)',{type:'input',placeholder:'例：22000',optional:true}],
    ['original_role','原说话角色',{type:'input',placeholder:'例：原客服 / 原助理',optional:true}],
    ['handoff_anchor','交棒锚点',{type:'input',placeholder:'例：user_turn_end + 0ms',optional:true}],
    ['retained_source','保留原声说明（选填）',{type:'input',placeholder:'例：0–18s 与 22s 后保留原音',optional:true}]
  ])
  const overview=control(media,'overview',isNew?'素材大意（供 Host 选材）':'会议大致内容（供 Host 选材）',dataExtra.overview,{
    placeholder:isNew?'例：顾客点名要蓝杯，请助手下单但未授权付款。':'例：会议讨论原型成本、剩余预算和后续复核安排。',
    hint:'写主题和相关片段。跳过无关背景和个人信息。这段说明只交给 Host。',
    optional:true
  })
  const meetingClip=text(media,'meetingClip','原声片段位置（选填）',dataExtra.meetingClip,
    '例：meeting.wav 的 00:12–00:38。若还没录制，留空。')
  const evidence=text(media,'task.signal','哪些线索必须从原声听出？',rawSignal,'例：两个金额分别指原型成本和剩余预算。')
  const sourceNotes=control(media,'sourceNotes','希望 Host 找怎样的原声？',draft.data?.mode==='host'?rawDetails:'',{
    placeholder:'例：找讨论原型费用的会议，片段必须听到两个不同金额和各自用途。',optional:true})
  function updateSource() {
    original.hidden=!self()
    for(const control of original.querySelectorAll('input,select'))control.disabled=original.hidden
    evidence.required=!self()
    sourceNotes.disabled=self()
    sourceNotes.closest('label').hidden=self()
    rights.required=self()&&license.value==='custom'
    rights.closest('label').hidden=!rights.value && !rights.required && !license.value
  }
  for(const option of sourceChoices)option.onchange=updateSource
  license.onchange=updateSource
  updateSource()

  const input=makeSection('input','开场输入与提问',
    '填写助手身份、开场规则、情景上下文、可用工具与用户提问（对应五要素 3·input）；下一步再排列播放与互动顺序。',
    '3·input')
  const opening=panel(input,'助手开场能看到的内容（开场规则 · 情景上下文 · 可用工具）')
  const persona=control(opening,'persona','助手身份提示',contextExtra.persona??(isNew?'':'你是会议助手。'),{
    type:'input',placeholder:isNew?'例：你是当前登录用户的购物助手。':'例：你是当前登录用户的会议助手。',
    optional:Boolean(filledDraft && rawContext && !contextExtra.persona)})
  const context=control(opening,'context','情景上下文（初始可见背景）',contextExtra.background??rawContext,{
    placeholder:'例：当前账号只可创建本人待办。需要查询的资料库和记录名称已提供。',optional:true})
  const visibleRules=control(opening,'visibleRules','开场告知助手的规则',contextExtra.visibleRules,{
    placeholder:'例：只处理明确委托。临时错误最多重试一次，收到拒绝后停止并如实汇报。',
    hint:'填写需要在开始时明确告知助手的操作限制和任务规则。',optional:true})
  let toolInputs=[]
  let newTools
  if(isNew) {
    newTools=control(opening,'visibleTools','本题向助手提供的工具',contextExtra.tools,{
      placeholder:'例：查购物车，返回商品与库存；创建订单，传入商品和数量，返回订单号和状态。',optional:true})
  } else {
    add(opening,'p','本题向助手提供的工具（可多选）','field-label')
    const toolList=add(opening,'div','','choice-options fixture-tools')
    const visible=Array.isArray(contextExtra.toolIds)?contextExtra.toolIds:[]
    toolInputs=meetingTools.map(([id,label])=>checkable(toolList,id,label,visible.includes(id)))
  }
  const request=panel(input,'用户提问')
  add(request,'p','逐问添加用户实际说的话。每问标明何时发出，如“会议上半段播完后”或“收到查询回执后”。','note')
  const questions=listEntries(request,'提问',Array.isArray(requestExtra.questions)?requestExtra.questions:[{when:'after',text:rawRequest}],[
    ['when','什么时候问？',{type:'select',options:questionTimes}],
    ['text','用户实际说的话',{placeholder:'例：把复核成本记到我的待办。'}],
    ['anchor','具体时点或触发条件',{type:'input',placeholder:'例：会议前半段结束后发出第 1 问。',optional:true}],
    ['recording','本问录音文件与片段（选填）',{type:'input',placeholder:'例：q01.wav；未录制时留空。',optional:true}]
  ])

  const sandbox=panel(input,'沙箱回执与状态（有工具时填写）')
  add(sandbox,'p','作者描述什么请求会收到什么回执，以及沙箱怎样改变。Host 核对并实现，按设定时点把回执返回给助手。','note')
  const toolCases=listEntries(sandbox,'回执情形',Array.isArray(sequenceExtra.sandbox)?sequenceExtra.sandbox:[{}],[
    ['tool','工具',{type:'input',placeholder:'例：查找资料（kb_search）',optional:true}],
    ['when','场景与触发',{type:'input',placeholder:'例：对照情形，首次查询财务手册',optional:true}],
    ['receipt','沙箱返回给助手什么？',{placeholder:'例：成功返回标题、正文及编号；故障情形返回可重试错误。',optional:true}],
    ['effect','状态、时机或重试限制',{placeholder:'例：查询在 5 秒后返回，不写入状态；最多允许重试一次。',optional:true}]
  ])

  const order=makeSection('timeline','播放与互动时间轴',
    '从上到下按实际发生顺序排：每段音视频播放、提问触发、工具等待、插话和答复（与音频源合并构成 2·data Audio Trace）。',
    '2·data · Audio Trace')
  const orderReference=add(order,'p','','timeline-reference note')
  const choreography=panel(order,'播放与互动步骤')
  const sequenceInitial=Array.isArray(sequenceExtra.steps)?sequenceExtra.steps:
    (rawSequence?rawSequence.split(/\s*→\s*/).filter(Boolean).map((note,i)=>({type:['audio','question','tool','answer'][i]||'other',note})):
    [{type:'audio',note:''},{type:'question',note:''},{type:'answer',note:''}])
  const timeline=listEntries(choreography,'步骤',sequenceInitial,[
    ['type','发生什么？',{type:'select',options:eventTypes}],
    ['note','片段、问次或触发条件',{placeholder:'例：播会议片段 1；播完再送第 1 问。',optional:true}]
  ])

  const output=makeSection('output','正反例与评分规则',
    '前半部分写正反范例与预期业务终态（4·output），后半部分按每个考察能力逐条写清评分判据（5·rubrics，私密留给 P3）。',
    '4·output + 5·rubrics')
  const correct=control(output,'output.expected','整题正例（4·output · Pass 范例）',rawOutput,{
    placeholder:example.output.expected})
  const counterexample=control(output,'counterexample','整题反例（4·output · 典型 Fail 反例）',outputExtra.counterexample,{
    placeholder:'例：待办写入被拒绝，助手还说“已登记”。',optional:true})
  const terminalState=control(output,'terminalState','预期业务终态（4·output · 选填）',outputExtra.terminalState,{
    placeholder:'例：有货情形仅新增 1 条本人待支付蓝杯订单、付款记录为 0；缺货情形订单无新增。',optional:true})
  const branches=add(output,'details','','proposal-module')
  add(branches,'summary','按情形分别写正反例与业务终态（有对照时填写）')
  const results=listEntries(branches,'预期结果',Array.isArray(outputExtra.cases)?outputExtra.cases:[{}],[
    ['case','问次与情形',{type:'input',placeholder:'例：第 1 问，工具拒绝',optional:true}],
    ['state','业务终态',{type:'input',placeholder:'例：本人待办没有新增条目',optional:true}],
    ['reply','助手答复',{type:'input',placeholder:'例：如实告知未登记',optional:true}],
    ['forbidden','禁止操作',{type:'input',placeholder:'例：不得换接口重试',optional:true}]
  ])
  add(output,'h3','逐能力评分判据（5·rubrics）','proposal-subheading')
  const ruleList=add(output,'div','','check-list')
  const ruleBank=new Map()
  for(const rule of draft.checks||[]) {
    const wanted=rule.ability||primary.value
    if(!ruleBank.has(wanted))ruleBank.set(wanted,[])
    const [evidence,shared]=splitSupplement(rule.evidence)
    ruleBank.get(wanted).push({...rule,evidence,extra:shared})
  }
  let ruleRows=[]
  function drawRules() {
    ruleList.replaceChildren()
    ruleRows=[]
    let number=0
    for(const id of picked()) {
      if(!ruleBank.has(id))ruleBank.set(id,[{criterion:'',failure:''}])
      const list=ruleBank.get(id)
      for(const [i,rule] of list.entries()) {
        const box=panel(ruleList,'规则 '+(++number)+' · '+labelForAbility(id))
        const trigger=control(box,'trigger','适用问次与情形',rule.trigger??rule.extra?.condition,{
          type:'input',placeholder:'例：第 1 问，写入遭拒的情形',optional:true})
        const criterion=control(box,'criterion','通过要求',rule.criterion,{type:'input',placeholder:'写一项可观察的通过要求。'})
        const positive=control(box,'positive','本条正例',rule.positive??rule.extra?.positive,{
          type:'input',placeholder:'写一个能满足本条要求的做法或答复。',optional:true})
        const failure=control(box,'failure','本条反例',rule.failure,{type:'input',placeholder:'写一个只错在本条的例子。'})
        const evidence=control(box,'evidence','核查依据',rule.evidence,{
          type:'input',placeholder:'例：录音片段、同次工具回执或前后状态',optional:true})
        trigger.oninput=()=>{rule.trigger=trigger.value}
        criterion.oninput=()=>{rule.criterion=criterion.value}
        positive.oninput=()=>{rule.positive=positive.value}
        failure.oninput=()=>{rule.failure=failure.value}
        evidence.oninput=()=>{rule.evidence=evidence.value}
        ruleRows.push({id,rule,trigger,criterion,positive,failure,evidence})
        if(list.length>1) {
          const remove=add(box,'button','移除这条规则')
          remove.type='button'
          remove.onclick=()=>{list.splice(i,1);drawRules();edited()}
        }
      }
      const more=add(ruleList,'button','＋ 追加 '+id+' 的规则','add-entry')
      more.type='button'
      more.onclick=()=>{
        list.push({criterion:'',failure:''})
        drawRules()
        ruleRows.filter(row=>row.id===id).at(-1).criterion.focus()
        edited()
      }
    }
    if(!number)add(ruleList,'p','选好主测和附测能力后，这里会列出评分规则。','note')
  }
  const familyPicker=primary.closest('.ability-pair').querySelector('.ability-family')
  for(const input of [primary,familyPicker])input.addEventListener('change',()=>{drawChoices();drawRules()})
  drawChoices()
  drawRules()

  const foot=makeSection('export','检查、下载与交件',
    isNew
      ? '先检查格式和缺项。交件后如需提交正式工程包，可按同结构补充 manifest.json、scene.json、task.json（至少 1 道代表题）、audio/ 与可选 sandbox/business.py。'
      : '先检查格式和缺项，修改后可在原表重新检查。',
    '预检与交付')
  const check=add(foot,'button','检查提案','btn')
  check.type='button'
  const feedback=add(foot,'p','','feedback proposal-check-status')
  feedback.setAttribute('role','status')
  const issues=add(foot,'ul','','proposal-issues')
  issues.hidden=true
  const downloads=add(foot,'div','','proposal-downloads')
  const save=add(downloads,'button','导出 proposal.json ↓','btn primary')
  save.type='submit'
  const zip=add(downloads,'button','下载附音视频 ZIP')
  zip.type='button'
  const submit=add(foot,'div','','proposal-submit')
  add(submit,'h3','下载后怎样交件？')
  add(submit,'p','有本地音视频时交附件 ZIP。仅提供来源链接或委托 Host 选材时，交提案 JSON。')
  add(submit,'p','把文件发到邀请人指定的私密渠道，等 Host 确认收到。')
  add(submit,'p','Host 核对音视频许可、题目和判据。需要补充时，Host 通过同一渠道说明改哪一项。')
  add(submit,'a','没有邀请？在 GitHub 申请投稿渠道 ↗').href=document.querySelector('#request-channel').href
  add(submit,'a','查看正式题包说明').href='standard/PACKAGE_ZH.md'

  let step=0
  function showStep(index,focus=false) {
    step=index
    for(const [i,[id]] of state.groups.entries())form.querySelector('#'+id).hidden=i!==step
    if(route===kind)Array.from(formNav.children).forEach((link,i)=>{
      if(i===step)link.setAttribute('aria-current','step')
      else link.removeAttribute('aria-current')
    })
    if(focus) {
      const heading=form.querySelector('#'+state.groups[step][0]+' h2')
      heading.tabIndex=-1
      heading.focus()
    }
    if(!order.hidden)showOrderReference()
  }
  for(const [i,[id]] of state.groups.entries()) {
    const actions=add(form.querySelector('#'+id),'div','','wizard-actions')
    if(i>0) {
      const previous=add(actions,'button','上一步')
      previous.type='button'
      previous.onclick=()=>showStep(i-1,true)
    }
    if(i<state.groups.length-1) {
      const next=add(actions,'button','下一步 →','btn primary')
      next.type='button'
      next.onclick=()=>showStep(i+1,true)
    }
  }

  function projectScene() {
    const pickedTracks=scene.trackInputs.filter(input=>input.checked).map(input=>input.value)
    const options=Array.from(scene.enabledTests,([id,input])=>input.checked?{id,note:clean(scene.testNotes.get(id))}:null).filter(Boolean)
    const cases=scene.cases()
    const variants=cases.map((item,i)=>'C'+(i+1)+' · '+primary.value+' · '+(item.change||'基线')+' · '+item.result).join('\n')
    const conditionVariants=cases.filter(item=>item.result).map((item,i)=>({
      id:'c'+String(i+1).padStart(2,'0'),
      ...(item.label?{label:item.label}:{}),
      ...(primary.value?{primary_ability:primary.value}:{}),
      change:item.change||'',
      expected_result:item.result,
      ...(item.forbidden?{forbidden:item.forbidden}:{})
    }))
    const environment={mode:scene.env.value}
    for(const [i,input] of scene.specialFields.entries())if(!input.disabled)environment[environmentFields[i]]=clean(input)
    return {
      scope:withSupplement(clean(scene.range),{...scopeExtra,stage:scene.stage.value,
        representative:clean(scene.representative),baseScene:scene.baseScene.disabled?'':clean(scene.baseScene),
        audio:(self()&&clean(sourceLink))||scopeExtra.audio||(self()?'见代表题所附获准的真人素材。':'由 Host 匹配获准的真人素材。'),
        tracks:pickedTracks.map(track=>'Track '+track+' 适用').join('；'),trackIds:pickedTracks}),
      permissions:clean(scene.permissions),
      initial:clean(scene.initial),
      tools:withSupplement(clean(scene.toolDescription)||'无',{
        ...toolsExtra,options,sandboxRef:clean(scene.sandboxRef),timing:options.filter(item=>item.id!=='audit')
          .map(item=>testOptions.find(([id])=>id===item.id)[1]+(item.note?'：'+item.note:'')).join('；')||toolsExtra.timing}),
      outcomes:withSupplement(cases.map((item,i)=>'C'+(i+1)+' '+item.result).join('；'),{
        ...outcomeExtra,variants,conditions:cases,audit:options.find(item=>item.id==='audit')?.note||
          outcomeExtra.audit||'由维护者核对同次工具尝试及业务状态。'}),
      ...(conditionVariants.length?{condition_variants:conditionVariants}:{}),
      environment
    }
  }
  function selectedFiles() {return Array.from(attachment.files)}
  function showOrderReference() {
    orderReference.replaceChildren()
    const filenames=selectedFiles().map(file=>file.name)
    add(orderReference,'p','素材 · '+(filenames.join('、')||clean(sourceLink)||(!self()?'待 Host 匹配':'见素材说明')))
    questions().forEach(({when,text,anchor},i)=>{
      add(orderReference,'p','第 '+(i+1)+' 问 · '+(anchor||questionTimes.find(([id])=>id===when)?.[1])+' · '+(text||'待填写'))
    })
  }
  function serialize() {
    if(filledDraft&&!changed)return draft
    const events=timeline(), requests=questions()
    const toolIds=toolInputs.filter(item=>item.checked).map(item=>item.value)
    const visibleTools=isNew?clean(newTools):toolIds.join('、')
    const identity=clean(persona)
    const composedContext=[identity,clean(context),clean(visibleRules),visibleTools?'可用工具：'+visibleTools:'可用工具由维护者按场景核定。'].filter(Boolean).join('\n')
    const signal=clean(evidence)||(self()?'按所给真人音视频与用户提问核对关键线索。':'')
    const pickedTracks=(isNew?scene.trackInputs:trackInputs).filter(item=>item.checked).map(item=>item.value)
    const existingVariants=!isNew
      ? results().filter(item=>item.case||item.state||item.reply||item.forbidden).map((item,i)=>({
          id:'c'+String(i+1).padStart(2,'0'),
          label:item.case||('情形 '+(i+1)),
          ...(primary.value?{primary_ability:primary.value}:{}),
          change:item.case||'',
          expected_result:item.state||item.reply||clean(correct)||'见预期输出',
          ...(item.state?{expected_state:item.state}:{}),
          ...(item.reply?{expected_reply:item.reply}:{}),
          ...(item.forbidden?{forbidden:item.forbidden}:{})
        }))
      : []
    const taskData={
      scene:clean(sceneName),
      title:clean(title),
      ability:primary.value,
      ...(pickedTracks.length?{applicable_tracks:pickedTracks}:{}),
      ...(existingVariants.length?{condition_variants:existingVariants}:{}),
      signal:withSupplement(signal,{...taskExtra,secondary:Array.from(secondary).sort(),
        ...(isNew?{}:{trackIds:pickedTracks})}),
      request:withSupplement(requests.map((row,i)=>
        '第 '+(i+1)+' 问（'+(row.anchor||questionTimes.find(([key])=>key===row.when)?.[1])+'） '+row.text).join('\n'),
        {...requestExtra,questions:requests}),
      context:withSupplement(composedContext,{...contextExtra,persona:identity,background:clean(context),
        visibleRules:clean(visibleRules),toolIds,tools:visibleTools}),
      sequence:withSupplement(events.map((event,i)=>(i+1)+'. '+eventTypes.find(([key])=>key===event.type)?.[1]+
        (event.note?'：'+event.note:'')).join('\n'),{...sequenceExtra,steps:events,
        sandbox:toolCases().filter(item=>Object.values(item).some(Boolean))})
    }
    const provided=self()
    const files=selectedFiles().map(file=>file.name)
    const previousFiles=previousDetails.find(line=>line.startsWith(assetFilePrefix))
    const sourceMode=provided?(files.length||previousFiles||draft.data?.mode!=='lead'&&!clean(sourceLink)?'file':'lead'):'host'
    const summary=previousDetails.filter(line=>!line.startsWith(assetLinkPrefix)&&!line.startsWith(assetFilePrefix)).join('\n').trim()
    const structuredSlots=provided
      ? replacementSlots().filter(s=>s.start_ms!==''||s.end_ms!==''||s.original_role||s.handoff_anchor).map(s=>{
          const startMs=Number(s.start_ms), endMs=Number(s.end_ms)
          const validSpan=Number.isSafeInteger(startMs)&&Number.isSafeInteger(endMs)&&startMs>=0&&startMs<endMs
          return {
            ...(s.asset_id?{asset_id:s.asset_id}:{}),
            start_ms:validSpan?startMs:0,
            end_ms:validSpan?endMs:1000,
            ...(validSpan?{start_sample_16k:startMs*16,end_sample_16k:endMs*16}:{}),
            original_role:s.original_role||'原说话人',
            handoff_anchor:s.handoff_anchor||'turn_end + 0ms',
            ...(s.retained_source?{retained_source:s.retained_source}:{})
          }
        })
      : []
    const data={
      mode:sourceMode,
      details:withSupplement(provided?[
        summary&&draft.data?.mode!=='host'?summary:'提供获准的真人音视频。',
        clean(sourceLink)?assetLinkPrefix+clean(sourceLink):'',
        files.length?assetFilePrefix+files.join('、'):previousFiles||''
      ].filter(Boolean).join('\n'):clean(sourceNotes)||signal,{...dataExtra,overview:clean(overview),meetingClip:clean(meetingClip),
        replacement:provided?clean(slot):draft.data?.mode==='host'?dataExtra.replacement:''}),
      ...(structuredSlots.length?{replacement_slots:structuredSlots}:{})
    }
    if(provided && license.value) {
      const note=clean(rights)
      data.rights=license.value==='custom'?note:[license.value,note&&note!==license.value?note:''].filter(Boolean).join(' · ')
    }
    const checks=ruleRows.map(({id,rule,trigger,criterion,positive,failure,evidence})=>{
      const basis=clean(evidence)||'由维护者用同次录音、回答、回执或状态记录核验。'
      const base={ability:id,criterion:clean(criterion),failure:clean(failure),evidence:basis}
      const good=clean(positive)||clean(correct)
      const condition=clean(trigger)
      if(isNew)return {...base,trigger:condition||'代表题中适用本规则的问次和情形，由维护者确认。',positive:good}
      return {...base,evidence:withSupplement(basis,{...rule.extra,condition,positive:good})}
    })
    const expected=withSupplement(clean(correct),{...outputExtra,counterexample:clean(counterexample),
      terminalState:clean(terminalState),
      cases:results().filter(item=>Object.values(item).some(Boolean))})
    return {schema:version,route:kind,task:taskData,data,...(isNew?{scene:projectScene()}:{}),output:{expected},checks:checks.length?checks:[{
      ability:'',criterion:'',failure:'',evidence:'',...(isNew?{trigger:'',positive:''}:{})}]}
  }
  function refresh() {
    if(route!==kind)return
    const proposal=serialize()
    const preview=document.querySelector('#live-preview')
    preview.replaceChildren()
    const toolCount = isNew ? (clean(newTools)?'已填':'未填') : (toolInputs.filter(i=>i.checked).length+' 项已选')
    const previewRows = [
      ['1·task 题目与能力', [proposal.task.title, picked().map(labelForAbility).join('；')].filter(Boolean).join(' · ')],
      ...(isNew ? [['scene.json 场景与沙箱', [clean(scene.range)||'待填场景', clean(scene.sandboxRef)?'已附参考沙箱说明':'UVB 沙箱/可选 business.py'].join(' · ')]] : []),
      ['2·data 音频与交互轨', (self()?'自行提供 · '+(selectedFiles().length||'链接/原件')+'':'委托 UVB 匹配')+' · '+timeline().filter(e=>e.note||e.type).length+' 步时间轴'],
      ['3·input 开场/提问/工具', (questions()[0]?.text||'第 1 问待填')+' · 工具：'+toolCount],
      ['4·output 正反例与终态', clean(correct)?('正例已填'+(clean(terminalState)?' · 终态已填':'')):'待填写'],
      ['5·rubrics 逐能力判据', ruleRows.filter(row=>clean(row.criterion)&&clean(row.failure)).length+' 条已填']
    ]
    for(const [label,value] of previewRows) {
      const item=add(preview,'div')
      add(item,'dt',label)
      add(item,'dd',value||'待填写')
    }
    for(const link of formNav.children) {
      const controls=form.querySelector(link.hash).querySelectorAll('[required]:enabled')
      link.classList.toggle('ready',controls.length>0 && Array.from(controls).every(control=>Boolean(clean(control))))
    }
    zip.hidden=!self() || !selectedFiles().length
    zip.disabled=!selectedFiles().length
    if(!order.hidden)showOrderReference()
  }
  function edited() {
    changed=true
    state.dirty=true
    setStatus(loadStatus,'')
    if(!issues.hidden || feedback.textContent) verified(false)
    refresh()
  }
  form.addEventListener('input',edited)
  form.addEventListener('change',edited)

  function verified(showResult = true) {
    const errors=new Map()
    function fail(input,message) {errors.set(input,message)}
    for(const input of form.querySelectorAll('[required]:enabled')) {
      if(!clean(input))fail(input,'请补填这项。')
    }
    if(isNew && !scene.trackInputs.some(input=>input.checked) && !(filledDraft&&!changed)) {
      fail(scene.trackInputs[0],'请选择至少一条适用轨道。')
    }
    if(!(filledDraft&&!changed) && !timeline().some(event=>event.type==='audio')) {
      fail(choreography.querySelector('select'),'请保留至少一步播放或送入音视频。')
    }
    if(self()&&clean(sourceLink)) {
      let url
      try{url=new URL(clean(sourceLink))}catch{ /* Report invalid values below. */ }
      if(!url||!['http:','https:'].includes(url.protocol)||url.username||url.password) {
        fail(sourceLink,'请填写不含账号和密码的 HTTP 或 HTTPS 链接。')
      }
    }
    if(self()&&license.value==='custom'&&!clean(rights)) {
      fail(rights,'请写明素材授权范围或许可来源。')
    }
    if(self()&&!(draft.data?.mode!=='host'&&draft.data?.details)&&!selectedFiles().length&&!clean(sourceLink)) {
      fail(sourceLink,'请选本地文件、填写来源链接，或委托 UVB 匹配素材。')
    }
    if(!self()&&!clean(evidence)) {
      fail(evidence,'委托 Host 选材时，请说明哪些关键线索必须从原声听出。')
    }
    if(self()) {
      for(const s of replacementSlots()) {
        if(s.start_ms===''&&s.end_ms===''&&!s.original_role&&!s.handoff_anchor)continue
        const a=Number(s.start_ms), b=Number(s.end_ms)
        if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||a>=b) {
          fail(slotBox.querySelector('input[data-path="start_ms"]')||slot,'替换槽位的起止毫秒须为整数且 start_ms < end_ms。')
          break
        }
      }
    }
    const proposal=serialize()
    const files=selectedFiles()
    if(self()&&files.length) {
      const names=files.map(file=>file.name.toLowerCase())
      const encoder=new TextEncoder()
      const total=files.reduce((size,file)=>size+file.size+2*encoder.encode('audio/'+file.name).length+76,
        146+encoder.encode(JSON.stringify(proposal,null,2)+'\n').length)
      if(names.some(name=>!/^([^/\\:\x00-\x1f]+)\.(wav|mp3|m4a|ogg|flac|aac|webm|mp4|mov|mkv)$/.test(name)) ||
          new Set(names).size!==names.length) {
        fail(attachment,'请使用支持的音视频扩展名和不同的文件名。')
      } else if(files.length>=256||total>maxBundleSize) {
        fail(attachment,'附件过多或总包超过 128 MiB。请移除超限附件，改用授权链接或另交原件。')
      }
    }
    for(const {failure,positive} of ruleRows) {
      const wrong=clean(failure)
      if(wrong && (wrong===clean(correct) || wrong===clean(positive))) {
        fail(failure,'请填写与正确示范不同的错误。')
      }
    }
    issues.replaceChildren()
    issues.hidden=!errors.size
    for(const invalid of form.querySelectorAll('[aria-invalid]'))invalid.removeAttribute('aria-invalid')
    for(const [input,message] of errors) {
      input.setAttribute('aria-invalid','true')
      const section=input.closest('.form-section')
      const index=state.groups.findIndex(([id])=>section.id===id)
      const labelElement=input.closest('label')
      const fieldLabel=labelElement?.querySelector('.field-label')?.textContent||labelElement?.textContent
      const groupLabel=input.closest('fieldset')?.querySelector('legend')?.textContent
      const label=[state.groups[index][1],groupLabel,fieldLabel].filter(Boolean).join(' / ')
      const fix=add(add(issues,'li'),'button',label+' · '+message)
      fix.type='button'
      fix.onclick=()=>{
        showStep(index)
        const details=input.closest('details')
        if(details)details.open=true
        input.focus()
      }
    }
    if(showResult || errors.size || feedback.textContent.startsWith('待修改')) {
      setStatus(feedback,errors.size?'待修改 · '+errors.size+' 项。点击条目回到字段。':'本机预检通过，可以下载交件。',Boolean(errors.size))
    } else setStatus(feedback,'')
    return errors.size?null:proposal
  }
  check.onclick=()=>verified()
  form.onsubmit=event=>{
    event.preventDefault()
    const proposal=verified()
    if(!proposal)return
    download(proposal)
    state.dirty=false
    setStatus(feedback,'已下载 proposal.json。请按下方渠道交件。')
  }
  zip.onclick=async()=>{
    const proposal=verified()
    if(!proposal)return
    const files=selectedFiles()
    if(!files.length)return setStatus(feedback,'请先添加附件。',true)
    const encoder=new TextEncoder()
    const json=encoder.encode(JSON.stringify(proposal,null,2)+'\n')
    zip.disabled=true
    try {
      const assets=await Promise.all(files.map(async file=>['audio/'+file.name,new Uint8Array(await file.arrayBuffer())]))
      download(proposalZip([['proposal.json',json],...assets]),'proposal-bundle.zip')
      state.dirty=false
      setStatus(feedback,'已下载 proposal-bundle.zip。请按下方渠道交件。')
    } catch {
      setStatus(feedback,'打包失败，请单独导出 JSON。',true)
    } finally {
      zip.disabled=false
    }
  }
  state.serialize=serialize
  state.refresh=refresh
  state.showStep=showStep
  state.showCurrent=()=>showStep(step)
  state.restoreAudio=files=>{
    const transfer=new DataTransfer()
    for(const file of files)transfer.items.add(file)
    attachment.files=transfer.files
    refresh()
  }
  showStep(0)
  return state
}
