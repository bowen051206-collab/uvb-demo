const draftStarter = document.querySelector('#draft-starter');
const draftForm = document.querySelector('#start-draft');
const draftContext = document.querySelector('#draft-context');
const draftRoute = document.querySelector('#draft-route');
const draftStatus = document.querySelector('#draft-status');
const sampleContexts = {
  existing: '成本例会里有两笔金额。参会人要求把原型成本登记到自己的待办，助手需要确认金额并汇报登记结果。',
  new: '顾客语音委托购物助手创建订单。助手可以创建待付款订单。客户另行授权后，助手才可以发起付款。'
};

draftStarter.hidden = false;
for (const sample of draftStarter.querySelectorAll('[data-draft-example]')) {
  sample.onclick = () => {
    const kind = sample.dataset.draftExample;
    if (draftContext.value.trim() && draftContext.value !== sampleContexts[kind] &&
        !confirm('用这段示例替换当前梗概？')) return;
    draftRoute.value = kind;
    draftContext.value = sampleContexts[kind];
    draftContext.focus();
  };
}
draftForm.onsubmit = event => {
  event.preventDefault();
  const context = draftContext.value.trim();
  if (!context) {
    draftStatus.textContent = '请写一两句场景梗概。';
    draftContext.focus();
    return;
  }
  try {
    sessionStorage.setItem('uvb-proposal-starter', JSON.stringify({route: draftRoute.value, context}));
  } catch {
    draftStatus.textContent = '当前浏览器无法传递草稿。可以复制梗概，再直接打开提案表单。';
    return;
  }
  location.assign('proposal.html?route=' + draftRoute.value + '&view=starter');
};
