const start = document.querySelector('#start-proposal')
const context = document.querySelector('#draft-context')
const route = () => document.querySelector('input[name="route"]:checked').value
function updateLink() {
  start.href = 'proposal.html?route=' + route()
}
for (const option of document.querySelectorAll('input[name="route"]')) option.onchange = updateLink
updateLink()
start.addEventListener('click', event => {
  updateLink()
  const text = context.value.trim()
  if (!text) return
  try {
    sessionStorage.setItem('uvb-proposal-starter', JSON.stringify({route: route(), context: text}))
    start.href += '&view=starter'
  } catch {
    event.preventDefault()
    const message = document.querySelector('#draft-status')
    message.textContent = '浏览器无法传递梗概。请先复制这段文字，再打开表单。'
    const link = document.createElement('a')
    link.href = 'proposal.html?route=' + route()
    link.textContent = ' 打开表单 →'
    message.append(link)
  }
})
