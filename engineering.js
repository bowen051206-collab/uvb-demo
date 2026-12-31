'use strict'

const engineeringPanels = [...document.querySelectorAll('[data-engineering]')]
const stepRecords = [
  ['tree','目录树'], ['manifest.json','manifest.json'], ['scene.json','scene.json'],
  ['task.json','task.json'], ['sandbox/business.py','sandbox/business.py'],
  ['agent-manifest.json','agent-manifest.json'], ['credits','CREDITS.md'], ['commands','命令']
]

async function getExamples() {
  const response = await fetch('data/engineering-examples.json', {credentials:'omit',cache:'no-cache'})
  if (!response.ok) throw Error('示例读取失败')
  return response.json()
}

function drawEngineering(panel, examples) {
  const toolbar = document.createElement('div')
  toolbar.className = 'code-toolbar'
  const label = document.createElement('label')
  label.append('查看文件')
  const select = document.createElement('select')
  for (const [id, text] of stepRecords) select.add(new Option(text,id))
  label.append(select)
  const copy = document.createElement('button')
  copy.type = 'button'
  copy.textContent = '复制代码'
  const heading = document.createElement('span')
  heading.className = 'code-file'
  toolbar.append(label,heading,copy)
  const pre = document.createElement('pre')
  const code = document.createElement('code')
  pre.append(code)
  pre.tabIndex=0
  pre.setAttribute('aria-label','代码示例')
  const status = document.createElement('p')
  status.className = 'note code-status'
  status.setAttribute('role','status')
  function show() {
    heading.textContent = stepRecords.find(([id])=>id===select.value)[1]
    code.textContent = examples[select.value]
    pre.scrollTop = pre.scrollLeft = 0
    status.textContent = select.value==='sandbox/business.py' ?
      '在终端运行 python -B sandbox/business.py，验证样例的成功、拒绝、权限与重置。' : ''
  }
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code.textContent)
      status.textContent = '已复制 '+heading.textContent+'。'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(code)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      status.textContent = '代码已选中，请用系统复制命令。'
    }
  }
  select.addEventListener('change',show)
  copy.addEventListener('click',copyCode)
  panel.replaceChildren(toolbar,pre,status)
  show()
}

if (engineeringPanels.length) getExamples().then(examples => {
  for (const panel of engineeringPanels) drawEngineering(panel,examples)
}).catch(() => {
  for (const panel of engineeringPanels) panel.querySelector('[role=status]').textContent = '暂时无法载入示例，可下载工程模板。'
})

const docsNavigation = document.querySelector('.docs-nav')
if (docsNavigation) {
  const links = [...docsNavigation.querySelectorAll('a')]
  const sections = links.map(link=>document.getElementById(link.hash.slice(1)))
  function highlight() {
    const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3
    const index = bottom ? sections.length - 1 :
      sections.findLastIndex(section=>section.getBoundingClientRect().top <= 120)
    for (const [i,link] of links.entries()) {
      if(i===Math.max(index,0)) link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    }
  }
  let frame
  function scheduleHighlight() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(highlight)
  }
  window.addEventListener('scroll',scheduleHighlight,{passive:true})
  window.addEventListener('resize',scheduleHighlight)
  window.addEventListener('hashchange',scheduleHighlight)
  function openEngineeringLink() {
    const target = document.getElementById(location.hash.slice(1))
    for (let fold = target?.closest('details.engineer-fold'); fold; fold = fold.parentElement.closest('details.engineer-fold')) {
      fold.open = true
    }
    if (target?.closest('details.engineer-fold')) target.scrollIntoView({block:'start'})
  }
  window.addEventListener('hashchange',openEngineeringLink)
  openEngineeringLink()
  highlight()
}
