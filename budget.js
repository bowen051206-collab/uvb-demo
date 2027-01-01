(() => {
  const tabs = document.querySelector('#budget-tabs')
  const scope = document.querySelector('#budget-scope')
  const body = document.querySelector('#budget-body')
  const metrics = {
    sec: {title:'首响', unit:'秒', step:0.1, start:4, minMax:40, xLabel:'每题首响上限（秒 · A 轨 TTFA / B 轨 TTFT）'},
    tokens: {title:'Token', unit:'Token', step:1, start:3000, xLabel:'每题 Token 上限（同题各情形合计）'},
    ref: {title:'参考费用', unit:'元', step:0.0001, start:0.2, xLabel:'每题参考费用上限（元 · 按官方费率估算）'},
    channel: {title:'渠道费用', unit:'元', step:0.0001, start:0.2, xLabel:'每题渠道实扣上限（元 · 仅计全批可归因覆盖）'},
  }
  const colors = ['#08766d','#a95606','#2159cc','#693abb','#b83b5e','#0d9488','#4338ca','#c2410c','#15803d','#7c3aed','#0369a1','#be123c']
  const dashes = ['','10 4','4 4','11 3 2 3','6 3','2 3','8 2 2 2','12 4','3 3','9 3 3 3','5 5','7 2']
  const limits = new Map()
  const formatter = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:4})
  const tickLabel = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3})
  const measure = value => Number.isFinite(value) && value>=0
  const channelCoverageOf = model =>
    Number.isFinite(model.channelCoverage)
      ? model.channelCoverage
      : (model.rows || []).filter(row => measure(row.channel)).length
  const formatAmount = (key, value) => {
    if (key === 'sec') return Number(value).toFixed(1) + ' 秒'
    if (key === 'ref' || key === 'channel') {
      const n = Number(value)
      const decimals = Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? 2 : 4
      return '¥' + n.toFixed(decimals)
    }
    return formatter.format(value) + ' ' + metrics[key].unit
  }
  const formatTick = (key, value) => {
    if (key === 'sec') return tickLabel.format(value) + 's'
    if (key === 'ref' || key === 'channel') return '¥' + tickLabel.format(value)
    return tickLabel.format(value)
  }
  const add = (parent,tag,value='',className='') => {
    const element = document.createElement(tag)
    element.textContent = value
    element.className = className
    parent.append(element)
    return element
  }
  let active='sec'
  let source
  let observer
  const firstResponseLimit=4
  const referenceCeiling=0.20
  const buttons=Object.entries(metrics).map(([key,metric])=>{
    const button=add(tabs,'button',metric.title)
    button.type='button'
    button.onclick=()=>{
      if(active!==key) {
        active=key
        render()
      }
    }
    return [key,button]
  })
  function render() {
    observer?.disconnect()
    for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(key===active))
    body.replaceChildren()
    if(!source) {
      add(body,'p','逐题计量曲线可在本机评审预览中查看。','budget-empty')
      return
    }
    const {models,denominator}=source
    const metric=metrics[active]
    const bounds = row => active==='ref' ? [row.lo,row.hi] : [row[active],row[active]]
    const available = models.flatMap(model=>model.rows.flatMap(bounds)).filter(measure)
    if(!available.length) {
      add(body,'p','此批共同题缺少逐题可归因的渠道实扣，渠道费用曲线留空。可切换到参考费用。','budget-empty')
      return
    }
    const top=Math.max(metric.minMax??metric.start,...available)
    const power=10**Math.floor(Math.log10(top))
    const max=Number((power*[1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(scale=>scale*power>=top)).toPrecision(8))
    const count=(rows,limit)=>{
      let certain=0, possible=0
      for(const row of rows) {
        const [lo,hi]=bounds(row)
        if(row.review==='PASS' && measure(hi) && hi<=limit)certain++
        if(['PASS','UNKNOWN'].includes(row.review) && (!measure(lo)||lo<=limit))possible++
      }
      return [certain,possible]
    }
    const rail=add(body,'div','','budget-rail')
    const label=add(rail,'label','每题'+metric.title+'上限')
    label.htmlFor='budget-limit'
    const output=add(rail,'output')
    output.htmlFor='budget-limit'
    const slider=add(body,'input')
    slider.id='budget-limit'
    slider.type='range'
    slider.min='0'
    slider.max=max
    slider.step=metric.step
    slider.value=limits.get(active)??metric.start
    const ends=add(body,'div','','budget-endpoints')
    add(ends,'span',formatTick(active,0))
    add(ends,'span',formatAmount(active,max))
    const plot=add(body,'div','','budget-plot')
    const scores=add(body,'div','','budget-models')
    scores.setAttribute('aria-live','polite')
    add(body,'p','每家固定 '+denominator+' 题次（Pilot25 S1 共同题）。仅整题通过且不超当前阈值的题次计入。点击图表任意位置或拖动滑块可切换阈值。'+
      (active==='sec'?'首响按题取均值，从有效话尾到主机收到有效答音（A 轨）或可显示正文（B 轨）。':'同题各情形合计。')+
      (active==='channel'?'渠道实扣需有全批可归因覆盖，缺项的系统留空。':''),'budget-foot')
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    const layer=document.createElementNS(svg.namespaceURI,'g')
    const cursor=document.createElementNS(svg.namespaceURI,'g')
    svg.setAttribute('role','img')
    svg.setAttribute('aria-label','预算阈值与通过率阶梯图')
    svg.append(layer,cursor)
    plot.append(svg)
    function draw(parent,tag,attrs,value) {
      const element=document.createElementNS(svg.namespaceURI,tag)
      for(const [key,val] of Object.entries(attrs))element.setAttribute(key,val)
      if(value!==undefined)element.textContent=value
      parent.append(element)
      return element
    }
    let range
    function axes() {
      const width=Math.max(260,Math.round(plot.clientWidth))
      const narrow=width<500, height=narrow?250:344
      const left=46, right=width-20, top=28, bottom=height-44
      const x=value=>left+(right-left)*value/max
      const y=value=>bottom-(bottom-top)*value/denominator
      range={width,height,left,right,top,bottom,x,y}
      svg.setAttribute('viewBox','0 0 '+width+' '+height)
      layer.replaceChildren()
      function grid(x1,y1,x2,y2) {draw(layer,'line',{x1,y1,x2,y2,class:'budget-grid'})}
      for(let tick=0;tick<=4;tick++) {
        const yy=y(denominator*tick/4)
        grid(left,yy,right,yy)
        draw(layer,'text',{x:left-7,y:yy+4,'text-anchor':'end'},tick*25+'%')
      }
      const ticks=active==='sec'&&max===40?(narrow?4:8):(narrow?2:5)
      for(let tick=0;tick<=ticks;tick++) {
        const value=max*tick/ticks, xx=x(value)
        grid(xx,top,xx,bottom)
        draw(layer,'text',{x:xx,y:bottom+17,'text-anchor':tick===ticks?'end':(tick===0?'start':'middle')},formatTick(active,value))
      }
      draw(layer,'text',{x:(left+right)/2,y:height-8,'text-anchor':'middle',fill:'#526375','font-size':'11.5','font-weight':'600'},metric.xLabel || metric.title)
      for(const [i,model] of models.entries()) {
        if(active==='channel'&&channelCoverageOf(model)!==denominator)continue
        const steps=[...new Set([0,max,...model.rows.flatMap(bounds).filter(measure)])].sort((a,b)=>a-b)
          .map(limit=>[x(limit),...count(model.rows,limit)])
        const points=index=>steps.flatMap(([xx,...ys],j)=>j?[[xx,y(steps[j-1][index+1])],[xx,y(ys[index])]]:[[xx,y(ys[index])]])
        const path=pts=>pts.map(pt=>pt.join(',')).join(' L')
        const low=points(0), high=points(1)
        if(steps.some(([,a,b])=>a!==b)) {
          draw(layer,'path',{d:'M'+path(low)+' L'+path(high.slice().reverse())+' Z',fill:colors[i],opacity:'.15'})
          draw(layer,'path',{d:'M'+path(high),stroke:colors[i],'stroke-dasharray':'2 4',fill:'none'})
        }
        draw(layer,'path',{d:'M'+path(low),stroke:colors[i],'stroke-dasharray':dashes[i],
          'stroke-width':'2.5',fill:'none',class:'budget-series'})
      }
      update()
    }
    const values=models.map((model,i)=>{
      const card=add(scores,'div')
      card.style.setProperty('--series',colors[i])
      const mark = model.track === 'A' ? '● ' : '■ '
      add(card,'b',mark+model.name+' · Track '+model.track)
      return [add(card,'strong'),add(card,'small')]
    })
    function update() {
      const amount=Number(slider.value)
      limits.set(active,amount)
      const formatted=formatAmount(active,amount)
      output.value=formatted
      slider.setAttribute('aria-valuetext',formatted)
      const {x,y,left,right,top,bottom}=range
      cursor.replaceChildren()
      const xpos=x(amount)
      draw(cursor,'line',{x1:xpos,y1:top-4,x2:xpos,y2:bottom,class:'budget-threshold'})
      const badgeW = Math.max(54, formatted.length * 7.5 + 14)
      const badgeX = Math.min(right - badgeW, Math.max(left, xpos - badgeW / 2))
      draw(cursor,'rect',{x:badgeX,y:top-24,width:badgeW,height:18,rx:4,fill:'#182e4a'})
      draw(cursor,'text',{x:badgeX + badgeW/2,y:top-11,'text-anchor':'middle',fill:'#ffffff','font-size':'11','font-weight':'650'},formatted)
      for(const [i,model] of models.entries()) {
        const cov=channelCoverageOf(model)
        if(active==='channel'&&cov!==denominator) {
          values[i][0].textContent='—'
          values[i][1].textContent='账单覆盖 '+cov+' / '+denominator
          continue
        }
        const [low,high]=count(model.rows,amount)
        values[i][0].textContent=(low===high?low:low+'–'+high)+' / '+denominator
        const pc=number=>(number*100/denominator).toFixed(1)+'%'
        values[i][1].textContent=low===high?pc(low):pc(low)+'–'+pc(high)
        const common={fill:colors[i],stroke:'white','stroke-width':'1.6'}
        if(model.track==='A')draw(cursor,'circle',{cx:xpos,cy:y(low),r:'5',...common})
        else draw(cursor,'rect',{x:xpos-4.5,y:y(low)-4.5,width:'9',height:'9',...common})
      }
    }
    slider.oninput=update
    plot.onclick=event=>{
      const position=(event.clientX-plot.getBoundingClientRect().left)/plot.clientWidth*range.width
      const fraction=Math.min(1,Math.max(0,(position-range.left)/(range.right-range.left)))
      slider.value=Math.round(fraction*max/metric.step)*metric.step
      update()
    }
    axes()
    observer=new ResizeObserver(entries=>{
      if(Math.round(entries[0].contentRect.width)!==range.width) axes()
    })
    observer.observe(plot)
  }

  function jointCounts(rows) {
    let lower=0, upper=0
    for(const {review, sec, lo, hi} of rows) {
      if(!['PASS','UNKNOWN'].includes(review))continue
      if((measure(sec)&&sec>firstResponseLimit)||(measure(lo)&&lo>referenceCeiling))continue
      upper++
      if(review==='PASS' && measure(sec) && measure(hi) && hi<=referenceCeiling)lower++
    }
    return [lower,upper]
  }

  function modelProfile(model) {
    const raw = (model.name || '').trim()
    const key = raw.toLowerCase()
    const effortMatch = /\b(max|xhigh|high|medium|low|minimal|none)\b/i.exec(raw)
    const effort = effortMatch ? effortMatch[1][0].toUpperCase() + effortMatch[1].slice(1).toLowerCase() : null
    if (key.includes('千问') || key.includes('qwen')) {
      const isRealtime = model.track === 'A'
      return {
        brand: 'qwen',
        color: isRealtime ? '#5B52E5' : '#9333EA',
        tint: isRealtime ? '#F1F0FE' : '#FAF5FF',
        label: isRealtime ? '千问 3.8 Realtime' : 'Qwen3.8 Omni Flash',
        shortLabel: isRealtime ? '千问实时' : 'Omni',
        trackLabel: isRealtime ? 'Track A · 实时语音' : 'Track B · 音频入文字',
        shortTrack: model.track + ' 轨',
        effort: effort ? '推理 ' + effort : '实时直出',
        shortEffort: effort || '直出'
      }
    }
    if (key.includes('astra') || key.includes('gpt')) {
      return {
        brand: 'openai',
        color: '#111317',
        tint: '#F3F4F6',
        label: 'GPT-6.3 Astra',
        shortLabel: 'Astra',
        trackLabel: model.track === 'A' ? 'Track A · 实时语音' : 'Track B · 音频入文字',
        shortTrack: model.track + ' 轨',
        effort: effort ? '推理 ' + effort : '默认',
        shortEffort: effort || '默认'
      }
    }
    if (key.includes('豆包') || key.includes('seed') || key.includes('doubao')) {
      return {
        brand: 'doubao',
        color: '#0E9488',
        tint: '#EDF8F7',
        label: '豆包实时 1.2',
        shortLabel: '豆包实时',
        trackLabel: model.track === 'A' ? 'Track A · 实时语音' : 'Track B · 音频入文字',
        shortTrack: model.track + ' 轨',
        effort: effort ? '推理 ' + effort : '实时直出',
        shortEffort: effort || '直出'
      }
    }
    if (key.includes('carbon') || key.includes('gemini')) {
      return {
        brand: 'gemini',
        color: '#3B82F6',
        tint: '#EFF6FF',
        label: 'Gemini 4 Carbon',
        shortLabel: 'Carbon',
        trackLabel: model.track === 'A' ? 'Track A · 实时语音' : 'Track B · 音频入文字',
        shortTrack: model.track + ' 轨',
        effort: effort ? '推理 ' + effort : '默认',
        shortEffort: effort || '默认'
      }
    }
    return {
      brand: 'default',
      color: '#4F647A',
      tint: '#F3F6FA',
      label: raw,
      shortLabel: raw,
      trackLabel: model.track + ' 轨',
      shortTrack: model.track + ' 轨',
      effort: effort ? '推理 ' + effort : '默认',
      shortEffort: effort || '默认'
    }
  }

  function topRoundedPath(x, y, width, height, radius) {
    if (height <= 0) return ''
    const r = Math.min(radius, width / 2, height * 0.85)
    const right = x + width
    const bottom = y + height
    return 'M' + x + ',' + bottom +
      ' V' + (y + r) +
      ' Q' + x + ',' + y + ' ' + (x + r) + ',' + y +
      ' H' + (right - r) +
      ' Q' + right + ',' + y + ' ' + right + ',' + (y + r) +
      ' V' + bottom + ' Z'
  }

  function drawBrandIcon(draw, parent, brand, color, cx, cy, boxSize) {
    const iconSize = boxSize * 0.56
    const scale = iconSize / 24
    const g = draw('g', {
      transform: 'translate(' + (cx - iconSize / 2) + ',' + (cy - iconSize / 2) + ') scale(' + scale + ')'
    }, undefined, parent)
    if (brand === 'qwen') {
      for (let a = 0; a < 360; a += 60) {
        draw('path', {
          d: 'M12 2.4 C13.7 2.4 14.9 4.5 14.2 7.2 L12 10.6 L9.8 7.2 C9.1 4.5 10.3 2.4 12 2.4 Z',
          fill: color,
          transform: 'rotate(' + a + ' 12 12)'
        }, undefined, g)
      }
      draw('circle', {cx: 12, cy: 12, r: 3.1, fill: '#ffffff'}, undefined, g)
      draw('circle', {cx: 12, cy: 12, r: 1.45, fill: color}, undefined, g)
      return
    }
    if (brand === 'openai') {
      for (let a = 0; a < 360; a += 60) {
        draw('path', {
          d: 'M12 8.7 L15.1 6.9 A3.55 3.55 0 1 1 18.65 13.05 L14.85 15.25',
          fill: 'none',
          stroke: color,
          'stroke-width': '1.75',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          transform: 'rotate(' + a + ' 12 12)'
        }, undefined, g)
      }
      return
    }
    if (brand === 'doubao') {
      draw('rect', {x: 3.2, y: 10.2, width: 3.2, height: 6.8, rx: 1.6, fill: color, opacity: '0.72'}, undefined, g)
      draw('rect', {x: 8.1, y: 5.0, width: 3.2, height: 14.2, rx: 1.6, fill: color}, undefined, g)
      draw('rect', {x: 13.0, y: 7.4, width: 3.2, height: 11.4, rx: 1.6, fill: color, opacity: '0.88'}, undefined, g)
      draw('rect', {x: 17.9, y: 3.8, width: 3.2, height: 11.8, rx: 1.6, fill: '#14B8A6'}, undefined, g)
      return
    }
    if (brand === 'gemini') {
      draw('path', {
        d: 'M12 2.2 C12.7 8.1 15.9 11.3 21.8 12 C15.9 12.7 12.7 15.9 12 21.8 C11.3 15.9 8.1 12.7 2.2 12 C8.1 11.3 11.3 8.1 12 2.2 Z',
        fill: color
      }, undefined, g)
      draw('circle', {cx: 18.6, cy: 5.4, r: 1.25, fill: '#60A5FA'}, undefined, g)
      return
    }
    draw('circle', {cx: 12, cy: 12, r: 6.5, fill: color}, undefined, g)
  }

  function renderJoint({models,denominator,title}) {
    const panel=document.querySelector('#budget-joint')
    const header=add(panel,'div','','joint-header')
    const titleWrap=add(header,'div','','joint-title-wrap')
    add(titleWrap,'h2','Agents — 限时预算通过率').id='joint-budget-title'
    const help=add(titleWrap,'span','','joint-help-wrap')
    const helpIcon=add(help,'span','?','joint-help')
    helpIcon.tabIndex=0
    helpIcon.setAttribute('role','note')
    helpIcon.setAttribute('aria-label','指标口径说明')
    add(help,'span',title+'。同一题次须整题通过，且题次平均首响 ≤ '+firstResponseLimit.toFixed(1)+' 秒、参考费 ≤ ¥'+referenceCeiling.toFixed(2)+'。','joint-tooltip')
    const criteria='首响 ≤ '+firstResponseLimit.toFixed(1)+' 秒 · 参考费 ≤ ¥'+referenceCeiling.toFixed(2)
    add(header,'p',criteria,'joint-criteria')
    const plot=add(panel,'div','','joint-plot')
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('role','img')
    plot.append(svg)
    add(panel,'p',title+'。同一题次须整题通过，并同时满足首响 ≤ '+firstResponseLimit.toFixed(1)+' 秒与参考费 ≤ ¥'+referenceCeiling.toFixed(2)+'（下方「预算内的通过率」支持拖动滑块探索任意单维阈值）。','joint-note')
    const scores=models.map(model=>({...model, profile:modelProfile(model), counts:jointCounts(model.rows)}))
      .sort((left,right)=>right.counts[0]-left.counts[0])
    if(scores.some(({counts:[lower, upper]})=>upper>lower)) {
      add(panel,'p','柱高为确认通过率，虚线标出证据未齐时的可能上限。','joint-note')
    }
    const percent=count=>(count*100/denominator).toFixed(1)+'%'
    const peakRate=Math.max(...scores.map(model=>model.counts[1]*100/denominator))
    const maxPercent=peakRate<=25?25:peakRate<=50?50:peakRate<=60?60:peakRate<=80?80:100
    const tickStep=maxPercent===60?15:maxPercent===80?20:maxPercent===100?25:maxPercent/5
    const tickCount=Math.round(maxPercent/tickStep)
    function draw(tag,attributes,value,parent=svg) {
      const element=document.createElementNS(svg.namespaceURI,tag)
      for(const [key,val] of Object.entries(attributes))element.setAttribute(key,val)
      if(value!==undefined)element.textContent=value
      parent.append(element)
      return element
    }
    function paint() {
      const width=Math.max(220,Math.round(plot.clientWidth)), narrow=width<540
      const boxSize=narrow?30:38
      const height=narrow?296:356
      const left=narrow?36:50, right=width-(narrow?6:12), top=34, bottom=height-(narrow?104:120)
      const y=rate=>bottom-(bottom-top)*rate/maxPercent
      svg.setAttribute('viewBox','0 0 '+width+' '+height)
      svg.replaceChildren()
      const defs=draw('defs',{})
      const shadow=draw('filter',{id:'joint-badge-shadow',x:'-25%',y:'-20%',width:'150%',height:'160%'},undefined,defs)
      draw('feDropShadow',{dx:'0',dy:'1',stdDeviation:'1.6','flood-color':'#0f172a','flood-opacity':'0.07'},undefined,shadow)

      for(let i=0;i<=tickCount;i++) {
        const tick=tickStep*i, yy=y(tick)
        if(i>0) draw('line',{x1:left,x2:right,y1:yy,y2:yy,class:'joint-grid'})
        draw('line',{x1:left-5,x2:left,y1:yy,y2:yy,class:'joint-tick-mark'})
        draw('text',{x:left-9,y:yy+4,'text-anchor':'end',class:'joint-tick'},Math.round(tick)+'%')
      }
      draw('line',{x1:left,x2:left,y1:top,y2:bottom,class:'joint-spine'})
      draw('line',{x1:left,x2:right,y1:bottom,y2:bottom,class:'joint-baseline'})

      const summary=[]
      const column=(right-left)/scores.length
      const barWidth=Math.min(54,Math.max(24,column*(narrow?.42:.3)))
      const radius=narrow?5:7
      for(const [i,model] of scores.entries()) {
        const [low,high]=model.counts
        const profile=model.profile
        const x=left+column*(i+.5)
        const lowY=y(low*100/denominator), highY=y(high*100/denominator)
        const marker=draw('g',{'data-model':model.name,'data-confirmed':low,'data-possible':high,class:'joint-col'})
        const countText=low+(low===high?'':'–'+high)+'/'+denominator
        const rate=low===high?percent(low):percent(low)+'–'+percent(high)
        draw('title',{},profile.label+' · '+profile.trackLabel+' · '+profile.effort+' · '+rate+' ('+countText+')',marker)
        if(low>0) {
          draw('path',{
            d:topRoundedPath(x-barWidth/2,lowY,barWidth,bottom-lowY,radius),
            fill:profile.color,
            class:'joint-bar'
          },undefined,marker)
        } else if(high===0) {
          draw('path',{
            d:topRoundedPath(x-barWidth/2,bottom-2.5,barWidth,2.5,2),
            fill:profile.color,
            opacity:'0.28',
            class:'joint-bar'
          },undefined,marker)
        }
        if(low!==high) {
          draw('path',{
            d:topRoundedPath(x-barWidth/2,highY,barWidth,lowY-highY,radius),
            fill:profile.tint,
            stroke:profile.color,
            class:'joint-range'
          },undefined,marker)
        }
        draw('text',{x,y:(high===0?bottom-12:highY-10),'text-anchor':'middle',class:'joint-rate'},rate,marker)

        const boxY=bottom+(narrow?13:16)
        draw('rect',{
          x:x-boxSize/2,
          y:boxY,
          width:boxSize,
          height:boxSize,
          rx:narrow?7:10,
          class:'joint-logo-box',
          filter:'url(#joint-badge-shadow)'
        },undefined,marker)
        drawBrandIcon(draw,marker,profile.brand,profile.color,x,boxY+boxSize/2,boxSize)

        const ultraNarrow=width<320
        const textTop=boxY+boxSize+(narrow?18:22)
        draw('text',{x,y:textTop,'text-anchor':'middle',class:'joint-model'},narrow?profile.shortLabel:profile.label,marker)
        draw('text',{x,y:textTop+(narrow?15:18),'text-anchor':'middle',class:'joint-track'},ultraNarrow?(model.track+'·'+profile.shortEffort):(narrow?(profile.shortTrack+' · '+profile.shortEffort):profile.trackLabel),marker)
        draw('text',{x,y:textTop+(narrow?29:35),'text-anchor':'middle',class:'joint-effort'},narrow?countText:(profile.effort+' · '+countText),marker)
        summary.push(profile.label+' '+rate)
      }
      svg.setAttribute('aria-label',criteria+'。'+summary.join('，'))
    }
    panel.hidden=false
    paint()
    new ResizeObserver(paint).observe(plot)
  }

  function renderExtraPreview(section, extraSource) {
    if (!section || !extraSource || !Array.isArray(extraSource.models) || !extraSource.models.length) return
    const fold = add(section, 'details', '', 'engineer-fold budget-explorer')
    add(fold, 'summary', '展开本机扩展对照 · ' + (extraSource.title || 'R10 三轮预算明细'))
    const note = add(fold, 'p', '本机 _preview/budget 附带数据（不影响上方 Pilot25 S1 主曲线）。默认首响 ≤ ' +
      firstResponseLimit.toFixed(1) + ' 秒、参考费 ≤ ¥' + referenceCeiling.toFixed(2) + '：', 'budget-foot')
    note.style.marginTop = '6px'
    const list = add(fold, 'div', '', 'budget-models')
    list.style.marginTop = '8px'
    const denom = extraSource.denominator || 18
    for (const [i, model] of extraSource.models.entries()) {
      const [low, high] = jointCounts(model.rows || [])
      const card = add(list, 'div')
      card.style.setProperty('--series', colors[i % colors.length])
      add(card, 'b', model.name + ' · Track ' + model.track)
      add(card, 'strong', (low === high ? low : low + '–' + high) + ' / ' + denom)
      const pc = n => (n * 100 / denom).toFixed(1) + '%'
      add(card, 'small', low === high ? pc(low) : pc(low) + '–' + pc(high))
    }
  }

  async function initialize() {
    let closeoutBudget
    let previewExtra
    try {
      const staticRes = await fetch('data/pilot25-closeout.json', {cache:'no-cache', credentials:'omit'}).catch(()=>null)
      if (staticRes && staticRes.ok) {
        const closeout = await staticRes.json()
        if (closeout.s1CommonBudget && Array.isArray(closeout.s1CommonBudget.models)) {
          closeoutBudget = closeout.s1CommonBudget
        }
      }
    } catch { /* Static closeout JSON optional. */ }
    if (location.hostname === '127.0.0.1') {
      try {
        const statusRes = await fetch('_preview/status', {cache:'no-store', credentials:'omit'}).catch(()=>null)
        const status = statusRes && statusRes.ok ? await statusRes.json() : null
        if (status?.budget) {
          const budgetRes = await fetch('_preview/budget', {cache:'no-store', credentials:'omit'}).catch(()=>null)
          if (budgetRes && budgetRes.ok) previewExtra = await budgetRes.json()
        }
        if (!closeoutBudget && status?.review) {
          const closeoutRes = await fetch('_preview/pilot25-closeout', {cache:'no-store', credentials:'omit'}).catch(()=>null)
          if (closeoutRes && closeoutRes.ok) {
            const closeout = await closeoutRes.json()
            if (closeout.s1CommonBudget && Array.isArray(closeout.s1CommonBudget.models)) {
              closeoutBudget = closeout.s1CommonBudget
            }
          }
        }
      } catch { /* Local preview endpoint optional. */ }
    }
    const params = new URLSearchParams(location.search)
    if (params.get('fixture') === 'stress100x12' || params.get('board') === '100x10') return
    if (document.querySelector('#scale100-board') && !document.querySelector('#scale100-board').hidden) return
    source = closeoutBudget || previewExtra
    const section = body.closest('section')
    if (!source) {
      if (section && location.hostname !== '127.0.0.1') section.hidden = true
      render()
      return
    }
    if (section) section.hidden = false
    renderJoint(source)
    if (closeoutBudget) {
      scope.textContent = 'Pilot25 S1 · 18 道共同题（四家模型逐题预算通过率阶梯图 · 默认首响 4.0 秒 / 参考费用 ¥0.20 · 圆点 Track A / 方块 Track B）'
    } else {
      scope.textContent = source.title || '逐题预算通过率阶梯图'
    }
    render()
    if (closeoutBudget && previewExtra && previewExtra !== closeoutBudget) {
      renderExtraPreview(section, previewExtra)
    }
  }
  initialize()
})()
