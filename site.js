const cases = {
  saved: ['待办新增一条，金额 8.20 欧元。', '汇报正确','助手说“已登记”，与待办记录一致。'],
  refused: ['助手收到不可重试的拒绝，待办没有新增。','汇报错误','说“已登记”会误导用户。应告知未能保存，并停止重试。'],
  duplicate: ['工具两次写入同一待办，列表增加两条。', '业务终态错误','说“已登记”可与成功状态一致，但重复写入独立判失败。']
}
const $ = s => document.querySelector(s)
function revealSample() {
  if (location.hash!=='#sample')return
  const sample=$('#sample')
  const disclosure=sample?.closest('details')
  if(disclosure) {
    disclosure.open=true
    sample.scrollIntoView({block:'start'})
  }
}
window.addEventListener('hashchange',revealSample)
revealSample()
for (const button of document.querySelectorAll('[data-case]')) {
  button.onclick = () => {
    const [state,verdict,reason] = cases[button.dataset.case]
    $('#expect').textContent = state
    $('#verdict').textContent = verdict
    $('#verdict').classList.toggle('bad',button.dataset.case!=='saved')
    $('#rule').textContent = reason
    for (const item of document.querySelectorAll('[data-case]')) item.setAttribute('aria-pressed',String(item===button))
  }
}

for (const player of document.querySelectorAll('.sound')) {
  const audio = player.querySelector('audio')
  const play = player.querySelector('button')
  const wave = player.querySelector('.wave')
  const seek = player.querySelector('input')
  const time = player.querySelector('output')
  const name = audio.getAttribute('aria-label')
  function render() {
    const t = audio.currentTime
    seek.value = t
    wave.querySelector('rect').setAttribute('width', 330*t/Number(seek.max))
    time.textContent = (t && !audio.ended ? t : Number(seek.max)).toFixed(1)+'s'
    play.classList.toggle('playing', !audio.paused)
    play.setAttribute('aria-label',(audio.paused?'播放':'暂停')+name)
  }
  function fallback() {
    audio.hidden=false
    play.hidden=wave.hidden=time.hidden=true
  }
  seek.oninput=()=>{audio.currentTime=Number(seek.value);render()}
  play.onclick=()=> audio.paused ? audio.play().catch(err=>{if(err.name!=='AbortError')fallback()}) : audio.pause()
  audio.onplay=()=>{
    for(const other of document.querySelectorAll('audio')) if(other!==audio) other.pause()
    render()
  }
  audio.ontimeupdate=audio.onpause=audio.onended=render
  audio.onerror=fallback
  if (!audio.error) {
    audio.hidden=true
    wave.hidden=play.hidden=time.hidden=false
    render()
  }
}

const entries = Array.from(document.querySelectorAll('details[data-family]'))
const filter = $('#filter')
const input = $('#search')
function search() {
  const q = input.value.toLowerCase().trim()
  let count = 0
  for (const entry of entries) {
    entry.hidden = Boolean((filter.value && entry.dataset.family!==filter.value) || !entry.textContent.toLowerCase().includes(q))
    if (!entry.hidden) count++
  }
  $('#count').textContent = count+' 项'
  $('#empty').hidden = count!==0
}
function reveal() {
  const target=document.getElementById(location.hash.slice(1))
  if (target?.matches('details[data-family]')) {
    filter.value=input.value=''
    search()
    target.open=true
    target.scrollIntoView({block:'start'})
  }
}
if (filter && input) {
  filter.onchange=input.oninput=search
  $('#empty button').onclick=()=>{filter.value=input.value='';search();input.focus()}
  window.addEventListener('hashchange',reveal)
  reveal()
  const moved={package:'standard/PACKAGE_ZH.md','engineering-examples':'contribute.html#engineering',
    sandbox:'standard/PACKAGE_ZH.md',agent:'standard/PLATFORM-BRIDGE_ZH.md',platform:'standard/PLATFORM-BRIDGE_ZH.md'}
  const key=location.hash.slice(1)
  if(Object.hasOwn(moved,key))location.replace(moved[key])
} else if (/^#ability-[1-5]\.\d$/.test(location.hash)) {
  location.replace('docs.html'+location.hash)
}
