(() => {
  const target = document.querySelector('#pilot25-closeout');
  const familyNames = ['全双工交互与口语表达', '记忆与一致性', '语音语境理解与防幻觉', '语音工具调用与执行', '安全边界与权限合规'];
  const integer = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 0});
  const percent = fraction => (100 * fraction).toFixed(1) + '%';
  const money = value => '¥' + value.toFixed(4);
  const interval = ([lo, hi]) => lo === hi ? money(lo) : money(lo) + '–' + money(hi);

  function add(parent, tag, text) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    parent.append(element);
    return element;
  }

  function bubbleChart(parent, models, scoreLabel) {
    const figure = add(parent, 'figure');
    figure.className = 'bubble-card';
    const header = add(figure, 'div');
    header.className = 'bubble-header';
    const heading = add(header, 'div');
    add(heading, 'h2', '通过率与评测开销');
    add(heading, 'p', '气泡面积代表 S1 每情形平均 Token。');
    const controls = add(header, 'div');
    controls.className = 'bubble-controls';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', '选择气泡图横轴');
    const plot = add(figure, 'div');
    plot.className = 'bubble-plot';
    const readout = add(figure, 'p');
    readout.className = 'bubble-readout';
    readout.setAttribute('role', 'status');
    const legend = add(figure, 'div');
    legend.className = 'bubble-legend';
    const metrics = [
      {label:'首响 P50', unit:'首响 P50（秒）', values:[0,2,4,6,8,10],
        range:m=>[m.latency,m.latency], format:String},
      {label:'平均参考费', unit:'S1 每情形平均参考费（元，对数轴）', values:[.001,.003,.01,.03,.1,.3],
        range:m=>m.cost, format:String, scale:Math.log10}
    ];
    const compact = matchMedia('(max-width:600px)');
    let activeMetric = 0;
    let selected = 0;
    const metricButtons = metrics.map((metric, i) => {
      const button = add(controls, 'button', metric.label);
      button.type = 'button';
      button.onclick = () => paint(i);
      return button;
    });
    const modelButtons = models.map((model, i) => {
      const button = add(legend, 'button');
      button.type = 'button';
      button.style.setProperty('--series', model.color);
      add(button, 'span', '', 'series-mark').setAttribute('aria-hidden', 'true');
      add(button, 'strong', model.name);
      add(button, 'small', 'Track '+model.track.slice(0,1));
      button.onclick = () => select(i);
      return button;
    });
    function select(i) {
      selected = i;
      for (const [index, button] of modelButtons.entries()) button.setAttribute('aria-pressed', String(index===i));
      const model = models[i];
      readout.replaceChildren();
      add(readout,'strong',model.name);
      add(readout,'span',scoreLabel+' '+percent(model.score));
      add(readout,'span','首响 P50 '+model.latency.toFixed(3)+' 秒');
      add(readout,'span',integer.format(model.tokens)+' Token');
      add(readout,'span','参考费 '+interval(model.cost));
      for (const point of plot.querySelectorAll('[data-series]')) {
        point.classList.toggle('is-selected', Number(point.dataset.series)===i);
      }
      const active = plot.querySelector('.is-selected');
      if (active) active.parentElement.append(active);
    }
    function paint(index) {
      activeMetric = index;
      const metric = metrics[index];
      metricButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(index===i)));
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const width=compact.matches?380:760;
      const height=compact.matches?278:302;
      svg.setAttribute('viewBox','0 0 '+width+' '+height);
      svg.setAttribute('aria-label', metric.unit+'与'+scoreLabel);
      svg.setAttribute('role','img');
      function draw(parent, tag, attributes, content) {
        const item = document.createElementNS(svg.namespaceURI,tag);
        for (const [name,value] of Object.entries(attributes)) item.setAttribute(name,value);
        if (content!==undefined) item.textContent = content;
        parent.append(item);
        return item;
      }
      const left=compact.matches?46:56, right=width-20, top=44, bottom=height-49;
      const scale=metric.scale||Number;
      const min=scale(metric.values[0]), max=scale(metric.values.at(-1));
      const x = value => left+(right-left)*(scale(value)-min)/(max-min);
      const y = score => bottom-(bottom-top)*score;
      for (const score of [0,.25,.5,.75,1]) {
        draw(svg,'line',{x1:left,x2:right,y1:y(score),y2:y(score),class:'chart-grid'});
        draw(svg,'text',{x:left-8,y:y(score)+5,'text-anchor':'end'},Math.round(score*100)+'%');
      }
      for (const tick of metric.values) {
        draw(svg,'line',{x1:x(tick),x2:x(tick),y1:top,y2:bottom,class:'chart-grid'});
        draw(svg,'text',{x:x(tick),y:bottom+21,'text-anchor':'middle'},metric.format(tick));
      }
      draw(svg,'path',{d:'M'+left+' '+top+'V'+bottom+'H'+right,fill:'none',class:'chart-axis'});
      draw(svg,'text',{x:left,y:16,class:'chart-x-title'},scoreLabel);
      if (index===0) {
        draw(svg,'line',{x1:x(4),x2:x(4),y1:top,y2:bottom,class:'chart-limit'});
        draw(svg,'text',{x:x(4)+5,y:top+13,class:'chart-target-label'},'4 秒');
      }
      draw(svg,'text',{x:(left+right)/2,y:bottom+42,'text-anchor':'middle',class:'chart-x-title'},metric.unit);
      const largest = Math.max(...models.map(model => model.tokens));
      const placed=[];
      for (const [i,model] of models.entries()) {
        const point = draw(svg,'g',{'data-series':i,class:'bubble-point'});
        const [lo,hi]=metric.range(model);
        const cx=(x(lo)+x(hi))/2, cy=y(model.score);
        const radius=(compact.matches?12:17)*Math.sqrt(model.tokens/largest);
        const labelX=Math.min(right-34,Math.max(left+25,cx));
        const above=cy-radius-9, below=cy+radius+16;
        const collides=placed.some(label=>Math.abs(label.x-labelX)<112&&Math.abs(label.y-above)<18);
        const labelY=collides||above<top-5?below:above;
        placed.push({x:labelX,y:labelY});
        point.onclick = () => select(i);
        draw(point,'title',{},model.name+' · '+percent(model.score));
        draw(point,'circle',{cx,cy,r:radius,fill:model.color,stroke:model.color});
        if(lo!==hi) {
          draw(point,'path',{d:'M'+x(lo)+' '+(cy-4)+'v8m0 -4H'+x(hi)+'m0 -4v8',fill:'none',stroke:model.color,'stroke-width':2});
        }
        const label=draw(point,'text',{x:labelX,y:labelY,'text-anchor':'middle',class:'bubble-label'});
        draw(label,'tspan',{},model.name+' ');
        draw(label,'tspan',{fill:model.color},percent(model.score));
      }
      plot.replaceChildren(svg);
      select(selected);
    }
    compact.addEventListener('change', () => paint(activeMetric));
    paint(0);
    add(figure,'figcaption','A 轨首响计有效答音，B 轨首响计可显示正文。参考费用有区间时以线段标出。');
    return figure;
  }

  function historicalBubble() {
    const history = document.querySelector('#historical-pilot');
    const rows = Array.from(history.querySelectorAll('tbody tr'));
    const values = label => Array.from(rows.find(row => row.cells[0].textContent===label).cells).slice(1);
    const rates = values('总均权通过率');
    const latency = values('首响 P50 · 秒');
    const tokens = values('均情形 Token');
    const costs = values('每情形平均参考费用 · 元');
    const models = Array.from(history.querySelectorAll('thead th')).slice(1).map((header,i) => ({
      name: header.childNodes[1].textContent.trim(), track:header.querySelector('small').textContent,
      color:header.style.getPropertyValue('--series'), score:parseFloat(rates[i].textContent)/100,
      latency:Number(latency[i].textContent), tokens:Number(tokens[i].textContent.replaceAll(',','')),
      cost:[Number(costs[i].textContent.split('–')[0]), Number(costs[i].textContent.split('–').at(-1))]
    }));
    history.prepend(bubbleChart(history,models,'当时适用能力均权通过率'));
  }

  function render({questions, models, omniResponsesSeconds}) {
    const families = familyNames.map((name, i) => ({
      name,
      items: questions.filter(q => q.label.startsWith((i + 1) + '.'))
    }));
    const passed = models.map((_, i) => questions.filter(q => q.results[i] === 'PASS').length);
    const appCounts = models.map((_, i) => questions.filter(q => q.results[i] !== '-').length);
    const averages = models.map((_, i) => families.reduce((sum, group) => {
      const appItems = group.items.filter(q => q.results[i] !== '-');
      return sum + (appItems.length ? appItems.filter(q => q.results[i] === 'PASS').length / appItems.length : 0);
    }, 0) / families.length);
    const tokenMean = models.map(({usage}) => usage.tokenComplete / usage.complete);
    const costMean = models.map(({usage}) => usage.reference.map(value => value / usage.referenceCases));
    const appRatios = passed.map((value, i) => value / appCounts[i]);
    const fixedRatios = passed.map(value => value / questions.length);
    const fullTitle = m => m.model_id ? `${m.model_id}（${m.name}）` : m.name;
    const specLine = m => [
      m.reasoning_effort ? `强度: ${m.reasoning_effort}` : null,
      m.inference_speed ? `推理速度: ${m.inference_speed}` : null
    ].filter(Boolean).join(' · ');

    const overview = add(target,'div');
    overview.className = 'table-scroll board-overview';
    overview.tabIndex = 0;
    overview.setAttribute('role','region');
    overview.setAttribute('aria-label','四个系统的收官指标');
    const ranking = add(overview,'table');
    add(ranking,'caption','系统成绩（具体模型 · 推理强度 · 推理速度；Track B 对 Q01–Q04 实时语音项标 -）');
    const header = add(add(ranking,'thead'),'tr');
    for (const name of ['模型具体名称 / 强度 / 推理速度','轨道','适用题通过率','全集 25 题折算','五大类适用等权','首响 P50','S1 平均 Token','S1 平均参考费']) {
      add(header,'th',name).scope = 'col';
    }
    add(ranking.caption,'a','查看限时预算图 ↑').href = '#budget-joint';
    const rankingBody = add(ranking,'tbody');
    const ranked = models.map((_,i) => i).sort((a,b) => appRatios[b]-appRatios[a]);
    for (const i of ranked) {
      const m = models[i];
      const {track,metric,color,timing,usage} = m;
      const row = add(rankingBody,'tr');
      const model = add(row,'th');
      model.scope = 'row';
      model.style.setProperty('--series',color);
      add(model,'span','','series-mark').setAttribute('aria-hidden','true');
      model.append(fullTitle(m));
      if (specLine(m)) add(model,'small',specLine(m)).className = 'model-spec-meta';
      add(row,'td',track+' · '+metric);
      add(add(row,'td',percent(appRatios[i])),'small',passed[i]+'/'+appCounts[i]+' 适用题');
      add(add(row,'td',percent(fixedRatios[i])),'small',passed[i]+'/'+questions.length+' 全集');
      add(row,'td',percent(averages[i]));
      add(row,'td',timing.quantiles[0].toFixed(3)+' 秒');
      add(row,'td',integer.format(tokenMean[i]));
      add(row,'td',interval(costMean[i]));
      row.cells[6].title = usage.complete+'/'+usage.cases+' 个用量完整情形';
    }

    function makeTable(parent, caption, firstColumns) {
      const scroll = add(parent, 'div');
      scroll.className = 'table-scroll history-table-wrap';
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', caption);
      const table = add(scroll, 'table');
      table.className = 'portal-table history-table';
      add(table, 'caption', caption);
      const headers = add(add(table, 'thead'), 'tr');
      for (const column of firstColumns) add(headers, 'th', column).scope = 'col';
      for (const m of models) {
        const {track, metric, color} = m;
        const header = add(headers, 'th');
        header.scope = 'col';
        header.style.setProperty('--series', color);
        add(header, 'span').className = 'series-mark';
        header.append(fullTitle(m));
        if (specLine(m)) add(header, 'small', specLine(m)).className = 'model-spec-meta';
        add(header, 'small', track + ' · ' + metric);
      }
      return add(table, 'tbody');
    }

    const detail = add(target,'details');
    detail.className = 'engineer-fold closeout-breakdown';
    add(detail,'summary','能力分项、首响分位数和费用明细');
    const body = makeTable(detail, 'Pilot25 收官分项', ['指标']);
    function row(label, values, highlighted = false) {
      const line = add(body, 'tr');
      if (highlighted) line.className = 'history-key-row';
      add(line, 'th', label).scope = 'row';
      for (const value of values) add(line, 'td', value);
    }
    row('适用题通过率（B 轨 Q01–Q04 标 -）', passed.map((value, i) => value + '/' + appCounts[i] + ' · ' + percent(appRatios[i])), true);
    row('全集 25 题固定分母折算', passed.map((value, i) => value + '/' + questions.length + ' · ' + percent(fixedRatios[i])), true);
    row('五大类适用等权通过率', averages.map(percent), true);
    for (const [index, {name, items}] of families.entries()) {
      row('P' + (index + 1) + ' ' + name, models.map((_, i) => {
        const appItems = items.filter(q => q.results[i] !== '-');
        const n = appItems.filter(q => q.results[i] === 'PASS').length;
        return n + '/' + appItems.length + ' · ' + percent(n / appItems.length);
      }));
    }
    row('首响 ≤ 4 秒', models.map(({timing}) => timing.fast + '/' + timing.timed), true);
    row('有效计时情形 / 适用范围', models.map(({timing}) => timing.timed + '/' + timing.expected));
    for (const [i, label] of ['P50', 'P75', 'P90'].entries()) {
      row('首响 ' + label + ' · 秒', models.map(({timing}) => timing.quantiles[i].toFixed(3)));
    }
    row('S1 已披露 Token', models.map(({usage}) => integer.format(usage.tokenReported)));
    row('S1 用量完整情形 / 总情形', models.map(({usage}) => usage.complete + '/' + usage.cases));
    row('S1 渠道实收', models.map(({usage}) => usage.channel === null ? '缺证' : money(usage.channel)));
    row('S1 参考费用', models.map(({usage}) => interval(usage.reference) + ' · ' + usage.referenceCases + '/' + usage.cases));
    row('S1 每完整情形 Token', tokenMean.map(value => integer.format(value)));
    row('S1 每有参考价情形费用', costMean.map(interval));

    const notes = add(detail, 'aside');
    notes.className = 'history-notes';
    add(notes, 'p', 'Q01–Q04（1.1 旁听与点名、1.2 附和与打断、1.3 句中停顿、1.4 首声回应延迟）为实时双向语音专项，整段音频输入、文字输出的 Track B 不适用，在逐题表中标为 -（适用分母 21 题）。');
    add(notes, 'p', '千问 Omni（qwen3.8-omni-flash）的榜单成绩与首响采用 Chat Completions（effort=low, thinking=off）。Q18 的官方 Responses 独立复验首字为 ' +
      omniResponsesSeconds.toFixed(3) + ' 秒，超过 4.000 秒。三席均未发，语义项留在独立复验记录。');
    add(notes, 'p', 'Token 和费用沿用原单轮 S1 计量。渠道实收与参考价分别列示。千问实时每情形 Token 均值只使用 23 个用量完整的情形。');
    add(notes, 'p', 'gpt-6.3-astra 部分请求只披露合并输入量，按适用的高低费率给出参考费用区间，再除以 22 个 S1 计量情形。');

    const breakdown = add(target, 'details');
    breakdown.className = 'engineer-fold closeout-breakdown closeout-matrix';
    breakdown.open = true;
    add(breakdown, 'summary', '逐题结果 · 25 道题 × 4 家（Track B 对 Q01–Q04 实时语音项标 -）');
    const matrix = makeTable(breakdown, 'Pilot25 逐题结果', ['题号', '主考能力']);
    for (const question of questions) {
      const line = add(matrix, 'tr');
      const header = add(line, 'th');
      header.scope = 'row';
      add(header, 'a', question.id).href = 'tasks.html?task=' + question.id.toLowerCase();
      add(line, 'td', question.label);
      for (const result of question.results) {
        const cls = result === '-' ? 'matrix-na' : 'matrix-' + result.toLowerCase();
        add(line, 'td', result).className = cls;
      }
    }
    const comparison = add(target, 'details');
    comparison.className = 'engineer-fold closeout-breakdown';
    add(comparison, 'summary', '展开通过率、首响与开销对照');
    bubbleChart(comparison,models.map((model,i) => ({
      ...model, name: model.model_id || model.name, score:appRatios[i], latency:model.timing.quantiles[0], tokens:tokenMean[i], cost:costMean[i]
    })),'适用题通过率');

    document.querySelector('#leaderboard-scope').textContent = 'Pilot25 · 100/100 收官总表 · 25 道题 × 4 家';
    document.querySelector('#historical-pilot').hidden = true;
    document.querySelector('#historical-figures').hidden = true;
    target.hidden = false;
  }

  function renderScale100(data) {
    const root = document.querySelector('#scale100-board');
    if (!root) return;
    root.replaceChildren();
    const palette = ['#08766d','#a95606','#2159cc','#693abb','#b83b5e','#0e7490','#4338ca','#c2410c','#15803d','#7c3aed','#0369a1','#be123c'];
    const dashes = ['','10 4','4 4','11 3 2 3','6 3','2 3','8 2 2 2','12 4','3 3','9 3 3 3','5 5','7 2'];
    const models = data.models.map((m, idx) => ({...m, color: m.color || palette[idx % palette.length], dash: dashes[idx % dashes.length], idx}));
    let activeTrack = 'ALL';
    const hiddenSeries = new Set();

    if (!data.is_live_data) {
      const warn = add(root, 'div', data.notice || '当前为预览/压力测试数据，非正式实测成绩。');
      warn.className = 'stress-banner';
      warn.setAttribute('role', 'status');
    }

    const trackBar = add(root, 'div');
    trackBar.className = 'board-track-bar';
    const switcher = add(trackBar, 'div');
    switcher.className = 'switch';
    switcher.setAttribute('role', 'group');
    switcher.setAttribute('aria-label', '按赛道筛选榜单');
    const trackMeta = add(trackBar, 'span');
    trackMeta.className = 'board-track-meta';

    const barCard = add(root, 'section');
    barCard.className = 'scale100-bars-card';

    const tableWrap = add(root, 'div');
    tableWrap.className = 'table-scroll board-overview';
    tableWrap.tabIndex = 0;
    tableWrap.setAttribute('role', 'region');
    tableWrap.setAttribute('aria-label', '双轨总榜排名');

    const budgetBox = add(root, 'section');
    budgetBox.className = 'budget-section';
    const matrixWrap = add(root, 'div');

    const fmtCost = (val, cur) => {
      if (val === null || val === undefined) return '—';
      const sym = cur === 'USD' ? 'USD ' : '¥';
      return sym + Number(val).toFixed(4);
    };
    const fmtCostRange = (lo, hi, cur) => {
      if (lo === null || lo === undefined) return '—';
      if (hi === null || hi === undefined || Math.abs(hi - lo) < 1e-9) return fmtCost(lo, cur);
      return fmtCost(lo, cur) + '–' + Number(hi).toFixed(4);
    };
    const fmtSec = ms => ms === null || ms === undefined ? '—' : (ms / 1000).toFixed(3);
    const fmtPct = (p, t) => t ? (100 * p / t).toFixed(1) + '%' : '—';

    function renderBarChart(filtered) {
      barCard.replaceChildren();
      const head = add(barCard, 'div'); head.className = 'scale100-bars-head';
      add(head, 'h2', `固定分母整题通过率（${filtered.length} 家）`);
      add(head, 'span', 'Track A（TTFA，实时语音）· Track B（TTFT，深色描边）· 横向可滚动防重叠');
      const scroller = add(barCard, 'div'); scroller.className = 'scale100-bars-scroll';
      scroller.tabIndex = 0;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const slotW = filtered.length > 6 ? 96 : 124;
      const left = 46, right = 18, top = 28, bottom = 212, H = 296;
      const W = Math.max(520, left + right + filtered.length * slotW);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.style.width = W + 'px';
      svg.style.minWidth = '100%';
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', `${filtered.length} 家模型固定分母通过率柱状图`);
      const el = (tag, attrs, text, parent=svg) => {
        const n = document.createElementNS(svg.namespaceURI, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (text !== undefined) n.textContent = text;
        parent.append(n); return n;
      };
      const y = pct => bottom - (bottom - top) * pct / 100;
      for (let t = 0; t <= 100; t += 25) {
        el('line', {x1:left, x2:W-right, y1:y(t), y2:y(t), stroke:'#e6edf5', 'stroke-width':'1'});
        el('text', {x:left-7, y:y(t)+4, 'text-anchor':'end', fill:'#64748b', 'font-size':'11'}, t + '%');
      }
      el('line', {x1:left, x2:W-right, y1:bottom, y2:bottom, stroke:'#94a3b8', 'stroke-width':'1.2'});
      const barW = Math.min(44, Math.max(24, slotW * 0.48));
      filtered.forEach((m, i) => {
        const pct = m.total_count ? (100 * m.pass_count / m.total_count) : 0;
        const cx = left + slotW * (i + 0.5);
        const by = y(pct);
        const bh = Math.max(2, bottom - by);
        const g = el('g', {});
        el('title', {}, `${m.name} (${m.provider}) · Track ${m.track} · ${pct.toFixed(1)}% (${m.pass_count}/${m.total_count})`, g);
        el('rect', {
          x: cx - barW/2, y: by, width: barW, height: bh, rx: 5,
          fill: m.color, 'fill-opacity': m.track === 'A' ? '0.94' : '0.78',
          stroke: m.color, 'stroke-width': m.track === 'B' ? '1.6' : '0'
        }, undefined, g);
        el('text', {x:cx, y:by-7, 'text-anchor':'middle', fill:'#111d2e', 'font-weight':'700', 'font-size':'11.5'}, pct.toFixed(1) + '%', g);
        const shortName = m.name.length > 14 ? m.name.slice(0, 13) + '…' : m.name;
        el('text', {x:cx, y:bottom+18, 'text-anchor':'middle', fill:'#111d2e', 'font-weight':'650', 'font-size':'11'}, shortName, g);
        el('text', {x:cx, y:bottom+34, 'text-anchor':'middle', fill:m.track==='A'?'#0b6b61':'#27479e', 'font-weight':'650', 'font-size':'10.5'}, `Track ${m.track} · ${m.metric}`, g);
        el('text', {x:cx, y:bottom+50, 'text-anchor':'middle', fill:'#64748b', 'font-size':'10.5'}, `${m.pass_count}/${m.total_count}`, g);
      });
      scroller.append(svg);
    }

    function renderBudgetSlider(filtered) {
      budgetBox.replaceChildren();
      const withRows = filtered.filter(m => Array.isArray(m.budget_rows) && m.budget_rows.length > 0);
      if (!withRows.length) {
        add(budgetBox, 'p', '同步逐题预算行（budget_rows）后自动激活首响 / Token / 参考费用 / 渠道费用交互滑杆曲线。').className = 'budget-empty';
        return;
      }
      const defs = {
        sec: {title:'首响上限', unit:'秒', step:0.1, start:4.0, get:r=>[r.sec, r.sec], minMax:25},
        tokens: {title:'Token 预算', unit:'Token', step:50, start:3000, get:r=>[r.tokens, r.tokens], minMax:5000},
        ref: {title:'参考费用上限', unit:withRows[0].cost.currency || 'USD', step:0.001, start:0.1, get:r=>[r.ref_lo, r.ref_hi], minMax:0.2},
        channel: {title:'渠道实扣上限', unit:withRows[0].cost.currency || 'USD', step:0.001, start:0.1, get:r=>[r.channel, r.channel], minMax:0.2}
      };
      let activeKey = 'sec';
      const head = add(budgetBox, 'div'); head.className = 'budget-header';
      const titleBox = add(head, 'div');
      add(titleBox, 'h2', '预算内通过率阶梯曲线（点击下方图例开关单条曲线）');
      add(titleBox, 'p', '仅计入整题 PASS 且不超当前上限的题次；Channel 与 Reference 严格分列。');
      const tabs = add(head, 'div'); tabs.className = 'switch';
      const content = add(budgetBox, 'div');

      const tabBtns = Object.entries(defs).map(([k, d]) => {
        const b = add(tabs, 'button', d.title); b.type = 'button';
        b.onclick = () => { activeKey = k; drawCurve(); };
        return [k, b];
      });

      function drawCurve() {
        tabBtns.forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === activeKey)));
        content.replaceChildren();
        const cfg = defs[activeKey];
        const visibleRows = withRows.filter(m => !hiddenSeries.has(m.id));
        const vals = withRows.flatMap(m => m.budget_rows.flatMap(cfg.get)).filter(v => Number.isFinite(v) && v >= 0);
        if (!vals.length) {
          add(content, 'p', '当前筛选系统缺少此指标逐题数据。').className = 'budget-empty';
          return;
        }
        const max = Math.max(cfg.minMax, ...vals);
        const rail = add(content, 'div'); rail.className = 'budget-rail';
        const lbl = add(rail, 'label', cfg.title); lbl.htmlFor = 'scale100-budget-slider';
        const out = add(rail, 'output');
        const slider = add(content, 'input');
        slider.id = 'scale100-budget-slider'; slider.type = 'range';
        slider.min = '0'; slider.max = String(max); slider.step = String(cfg.step);
        slider.value = String(Math.min(max, cfg.start));
        const plot = add(content, 'div'); plot.className = 'budget-plot';

        const legendTools = add(content, 'div'); legendTools.className = 'budget-legend-actions';
        const showAll = add(legendTools, 'button', '全部显示'); showAll.type = 'button';
        showAll.onclick = () => { withRows.forEach(m => hiddenSeries.delete(m.id)); drawCurve(); };
        const top4 = add(legendTools, 'button', '仅看前 4'); top4.type = 'button';
        top4.onclick = () => {
          withRows.forEach((m, i) => i < 4 ? hiddenSeries.delete(m.id) : hiddenSeries.add(m.id));
          drawCurve();
        };
        const onlyA = add(legendTools, 'button', '仅看 Track A'); onlyA.type = 'button';
        onlyA.onclick = () => { withRows.forEach(m => m.track === 'A' ? hiddenSeries.delete(m.id) : hiddenSeries.add(m.id)); drawCurve(); };
        const onlyB = add(legendTools, 'button', '仅看 Track B'); onlyB.type = 'button';
        onlyB.onclick = () => { withRows.forEach(m => m.track === 'B' ? hiddenSeries.delete(m.id) : hiddenSeries.add(m.id)); drawCurve(); };

        const cards = add(content, 'div'); cards.className = 'budget-models';
        cards.style.gridTemplateColumns = 'repeat(auto-fit,minmax(160px,1fr))';

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const W = 760, H = 276, L = 48, R = W - 18, T = 20, B = H - 30;
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', cfg.title + '阶梯曲线');
        const denom = data.denominator;
        const x = v => L + (R - L) * v / max;
        const y = n => B - (B - T) * n / denom;
        const el = (tag, attrs, text) => {
          const n = document.createElementNS(svg.namespaceURI, tag);
          for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
          if (text !== undefined) n.textContent = text;
          svg.append(n); return n;
        };
        for (let t = 0; t <= 4; t++) {
          const yy = y(denom * t / 4);
          el('line', {x1:L, x2:R, y1:yy, y2:yy, class:'budget-grid'});
          el('text', {x:L-6, y:yy+4, 'text-anchor':'end'}, (t*25)+'%');
        }
        const countAt = (rows, lim) => rows.filter(r => {
          const [, hi] = cfg.get(r);
          return r.review === 'PASS' && Number.isFinite(hi) && hi <= lim;
        }).length;
        for (const m of visibleRows) {
          const xs = [...new Set([0, max, ...m.budget_rows.map(r => cfg.get(r)[1]).filter(v => Number.isFinite(v) && v >= 0)])].sort((a,b)=>a-b);
          const pts = xs.flatMap((v, j) => j ? [[x(v), y(countAt(m.budget_rows, xs[j-1]))], [x(v), y(countAt(m.budget_rows, v))]] : [[x(v), y(countAt(m.budget_rows, v))]]);
          el('path', {d:'M'+pts.map(p=>p.join(',')).join(' L'), stroke:m.color, 'stroke-dasharray':m.dash, 'stroke-width':'2.2', fill:'none'});
        }
        const vline = el('line', {x1:x(Number(slider.value)), x2:x(Number(slider.value)), y1:T, y2:B, class:'budget-threshold'});
        plot.append(svg);

        const readouts = withRows.map(m => {
          const btn = add(cards, 'button');
          btn.type = 'button';
          btn.className = 'budget-model-btn';
          btn.style.setProperty('--series', m.color);
          btn.setAttribute('aria-pressed', String(!hiddenSeries.has(m.id)));
          btn.onclick = () => {
            if (hiddenSeries.has(m.id)) hiddenSeries.delete(m.id);
            else hiddenSeries.add(m.id);
            drawCurve();
          };
          const swatch = add(btn, 'span'); swatch.className = 'legend-swatch';
          const line = add(swatch, 'span'); line.className = 'legend-line';
          if (m.dash) line.style.background = `repeating-linear-gradient(90deg, ${m.color} 0 6px, transparent 6px 9px)`;
          swatch.append(`${m.name} · ${m.track}`);
          return [add(btn, 'strong'), add(btn, 'small')];
        });
        function updateSlider() {
          const lim = Number(slider.value);
          out.textContent = lim.toFixed(cfg.step < 1 ? 3 : 0) + ' ' + cfg.unit;
          vline.setAttribute('x1', String(x(lim)));
          vline.setAttribute('x2', String(x(lim)));
          withRows.forEach((m, i) => {
            const n = countAt(m.budget_rows, lim);
            readouts[i][0].textContent = n + ' / ' + denom;
            readouts[i][1].textContent = fmtPct(n, denom) + (hiddenSeries.has(m.id) ? ' · 已隐藏' : '');
          });
        }
        slider.oninput = updateSlider;
        updateSlider();
      }
      drawCurve();
    }

    function paint() {
      const filtered = models
        .filter(m => activeTrack === 'ALL' || m.track === activeTrack)
        .sort((a, b) => (b.pass_count / b.total_count) - (a.pass_count / a.total_count));
      const countA = models.filter(m => m.track === 'A').length;
      const countB = models.filter(m => m.track === 'B').length;
      trackMeta.textContent = `固定分母 ${data.denominator} 题 · Track A ${countA} 家 / Track B ${countB} 家` +
        (data.non_duplex_applicable ? ` · B 轨非双工适用集 ${data.non_duplex_applicable} 题` : '');
      for (const btn of switcher.children) {
        btn.setAttribute('aria-pressed', String(btn.dataset.track === activeTrack));
      }

      renderBarChart(filtered);

      tableWrap.replaceChildren();
      const tbl = add(tableWrap, 'table');
      add(tbl, 'caption', data.label + (data.notice ? ' · ' + data.notice : ''));
      const thead = add(add(tbl, 'thead'), 'tr');
      for (const col of ['模型具体名称 / 强度 / 推理速度','轨道','适用子集通过率','全集固定分母','P1','P2','P3','P4','P5','首响 P50/P75/P90 (s)','Total Token / 时长','Channel Cost','Reference Cost']) {
        add(thead, 'th', col).scope = 'col';
      }
      const tbody = add(tbl, 'tbody');
      for (const m of filtered) {
        const tr = add(tbody, 'tr');
        const nameTh = add(tr, 'th'); nameTh.scope = 'row'; nameTh.style.setProperty('--series', m.color);
        add(nameTh, 'span').className = 'series-mark';
        nameTh.append(m.model_id ? `${m.model_id}（${m.name}）` : m.name);
        const sLine = [m.reasoning_effort ? `强度: ${m.reasoning_effort}` : null, m.inference_speed ? `推理速度: ${m.inference_speed}` : null].filter(Boolean).join(' · ');
        if (sLine) add(nameTh, 'small', sLine).className = 'model-spec-meta';
        add(nameTh, 'small', m.provider + (m.protocol ? ' · ' + m.protocol : ''));
        const trackTd = add(tr, 'td');
        const badge = add(trackTd, 'span', 'Track ' + m.track + ' · ' + m.metric);
        badge.className = 'board-badge ' + (m.track === 'A' ? 'track-a' : 'track-b');
        const appTd = add(tr, 'td', m.applicable_total_count ? fmtPct(m.applicable_pass_count ?? 0, m.applicable_total_count) : fmtPct(m.pass_count, m.total_count));
        add(appTd, 'small', m.applicable_total_count ? `${m.applicable_pass_count ?? 0}/${m.applicable_total_count} 题` : `${m.pass_count}/${m.total_count} 题`);
        const passTd = add(tr, 'td', fmtPct(m.pass_count, m.total_count));
        add(passTd, 'small', `${m.pass_count}/${m.total_count} 题`);
        for (const p of ['P1','P2','P3','P4','P5']) {
          const [pp, pt] = m.pillars[p] || [0, 0];
          const td = add(tr, 'td', fmtPct(pp, pt));
          add(td, 'small', `${pp}/${pt}`);
        }
        const latTd = add(tr, 'td', `${fmtSec(m.latency.p50_ms)} / ${fmtSec(m.latency.p75_ms)} / ${fmtSec(m.latency.p90_ms)}`);
        add(latTd, 'small', `≤4s: ${m.latency.fast_le_4s}/${m.latency.measured}`);
        const tokStr = m.tokens.total !== null ? integer.format(m.tokens.total) : (m.billed_seconds?.total != null ? `${m.billed_seconds.total.toFixed(1)} s` : '—');
        const tokTd = add(tr, 'td', tokStr);
        add(tokTd, 'small', m.tokens.total !== null ? `${m.tokens.complete}/${m.tokens.expected} 完整` : (m.billed_seconds?.total != null ? `${m.billed_seconds.complete}/${m.billed_seconds.expected} 计费秒` : '未披露'));
        add(tr, 'td', fmtCost(m.cost.channel, m.cost.currency));
        add(tr, 'td', fmtCostRange(m.cost.reference_lo, m.cost.reference_hi, m.cost.currency));
      }

      renderBudgetSlider(filtered);

      matrixWrap.replaceChildren();
      if (Array.isArray(data.questions) && data.questions.length) {
        const det = add(matrixWrap, 'details');
        det.className = 'engineer-fold closeout-breakdown closeout-matrix';
        add(det, 'summary', `逐题结果矩阵 · ${data.questions.length} 道题 × ${filtered.length} 家（Track B 对 1.1–1.4 标 -）`);
        const scroll = add(det, 'div'); scroll.className = 'table-scroll history-table-wrap';
        const mt = add(scroll, 'table'); mt.className = 'portal-table history-table';
        const mh = add(add(mt, 'thead'), 'tr');
        add(mh, 'th', '题号').scope = 'col';
        add(mh, 'th', '主考能力').scope = 'col';
        for (const m of filtered) {
          const th = add(mh, 'th', m.model_id ? `${m.model_id}（${m.name}）` : m.name); th.scope = 'col'; th.style.setProperty('--series', m.color);
          const sLine = [m.reasoning_effort ? `强度:${m.reasoning_effort}` : null, m.inference_speed ? `速度:${m.inference_speed}` : null].filter(Boolean).join(' · ');
          if (sLine) add(th, 'small', sLine).className = 'model-spec-meta';
          add(th, 'small', 'Track ' + m.track + ' · ' + m.metric);
        }
        const mb = add(mt, 'tbody');
        for (const q of data.questions) {
          const row = add(mb, 'tr');
          const idTh = add(row, 'th'); idTh.scope = 'row';
          add(idTh, 'a', q.id).href = 'tasks.html?task=' + q.id.toLowerCase();
          add(row, 'td', q.primary + (q.pillar ? ' · ' + q.pillar : ''));
          for (const m of filtered) {
            const v = q.results[m.idx] || 'UNKNOWN';
            add(row, 'td', v).className = v === '-' ? 'matrix-na' : ('matrix-' + v.toLowerCase());
          }
        }
      }
    }

    for (const [k, label] of [['ALL',`全部 (${models.length} 家)`],['A','Track A · 实时双向语音'],['B','Track B · 原生音入文出']]) {
      const btn = add(switcher, 'button', label);
      btn.type = 'button';
      btn.dataset.track = k;
      btn.onclick = () => { activeTrack = k; paint(); };
    }
    paint();
    document.querySelector('#leaderboard-scope').textContent = data.label + ` · ${data.denominator} 题 × ${models.length} 家`;
    document.querySelector('#historical-pilot').hidden = true;
    document.querySelector('#historical-figures').hidden = true;
    const oldBudget = document.querySelector('#budget');
    if (oldBudget) oldBudget.hidden = true;
    const oldJoint = document.querySelector('#budget-joint');
    if (oldJoint) oldJoint.hidden = true;
    const oldCloseout = document.querySelector('#pilot25-closeout');
    if (oldCloseout) oldCloseout.hidden = true;
    root.hidden = false;
  }

  async function start() {
    const params = new URLSearchParams(location.search);
    const force100 = params.get('board') === '100x10';
    const stressMode = location.hostname === '127.0.0.1' && params.get('fixture') === 'stress100x12';
    try {
      const endpoint = stressMode ? 'data/stress-100x12-fixture.json' : 'data/leaderboard-100x10.json';
      const r100 = await fetch(endpoint, {cache:'no-store', credentials:'omit'});
      if (r100.ok) {
        const d100 = await r100.json();
        if (d100?.schema === 'uvb-leaderboard-100x10/1' && Array.isArray(d100.models) && d100.models.length > 0 && (stressMode || d100.is_live_data || force100)) {
          renderScale100(d100);
          return;
        }
      }
    } catch { /* Fall through to Pilot25 closeout or static snapshot. */ }
    try {
      const staticCloseout = await fetch('data/pilot25-closeout.json', {cache:'no-cache', credentials:'omit'});
      if (staticCloseout.ok) {
        const data = await staticCloseout.json();
        if (data.schema === 'uvb-pilot25-closeout/1' && data.models.length === 4 && data.questions.length === 25 &&
          data.questions.every(q => /^Q\d{2}$/.test(q.id) && q.results.length === 4 &&
            q.results.every(result => result === 'PASS' || result === 'FAIL' || result === '-'))) {
          render(data);
          return;
        }
      }
    } catch { /* Try local preview endpoint on 127.0.0.1 below. */ }
    if (location.hostname !== '127.0.0.1') return;
    try {
      const response = await fetch('_preview/pilot25-closeout', {cache:'no-store', credentials:'omit'});
      if (!response.ok) return;
      const data = await response.json();
      if (data.schema !== 'uvb-pilot25-closeout/1' || data.models.length !== 4 || data.questions.length !== 25) return;
      if (!data.questions.every(q => /^Q\d{2}$/.test(q.id) && q.results.length === 4 &&
        q.results.every(result => result === 'PASS' || result === 'FAIL' || result === '-'))) return;
      render(data);
    } catch {
      target.hidden = true;
    }
  }
  historicalBubble();
  start();
})();
