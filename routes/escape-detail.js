(() => {
  const data = window.ESCAPE_WEEKEND;
  const app = document.querySelector('#escapeDetailApp');
  if (!data?.cities || !app) return;

  const params = new URLSearchParams(window.location.search);
  const city = data.cities.find(item => item.id === params.get('id'));
  let routeMode = params.get('mode') === 'full' ? 'full' : 'easy';

  let partySize = Math.min(5, Math.max(1, Math.trunc(Number(params.get('people'))) || 1));
  const esc = value => String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const reviewCount = value => Number(value).toLocaleString('zh-CN');

  const yuanRange = range => `¥${range[0]}–${range[1]}`;
  const addRanges = ranges => ranges.reduce((sum, range) => [sum[0] + range[0], sum[1] + range[1]], [0, 0]);

  if (!city) {
    app.innerHTML = `<section class="escape-not-found"><p class="escape-eyebrow">CITY NOT FOUND</p><h1>这座城市还没进入路线库</h1><p>链接可能已经失效，回到列表从现有城市重新选择。</p><a href="escape.html">返回周末逃离首页 →</a></section>`;
    return;
  }

  document.title=city.name+'一日游｜周末逃离上海';

  const journal=window.JOURNEY_JOURNAL, journalKey='escape:'+city.id;
  const costFor=()=>{
    const items=[
      {label:'餐饮',range:city.expenses.food,note:'小吃、饮品与正餐'},
      {label:'活动',range:city.expenses.activities[routeMode],note:routeMode==='easy'?'轻松版门票':'充实版门票'},
      {label:'杂费',range:city.expenses.other,note:'临时开销'}
    ];
    return {items,total:addRanges(items.map(x=>x.range))};
  };
  const journalSection = () => {
    const personal = journal?.get(journalKey) || {};
    return `<section class="escape-panel journal-detail-panel" id="journal">
      <div class="section-index"><span>06</span><p>MY VISIT NOTE</p></div>
      <div class="panel-copy"><p class="drawer-kicker">只属于你的个人足迹</p><h2>去过没有，留下一句就够</h2><p>${esc('这里的日期、星级和短评只保存在浏览器里，不参与右上角公开评分，也不会发送到网络。')}</p></div>
      <form class="journal-form" id="journalForm">
        <label class="journal-visited-toggle"><input type="checkbox" name="visited" ${personal.visited ? 'checked' : ''}><span><b>${personal.visited ? '我去过这里' : '还没标记去过'}</b><small>取消勾选不会删除已写日期、星级和短评</small></span></label>
        ${personal.periodLabel && !personal.visitedAt ? `<p class="journal-period-hint"><b>已有时间线索</b>${esc(personal.periodLabel)} · 以后想起日期再补</p>` : ''}
        <div class="journal-form-grid">
          <label><span>去的日期 <small>可不填</small></span><input type="date" name="visitedAt" value="${esc(personal.visitedAt || '')}"></label>
          <fieldset><legend>我的星级 <small>与平台分分开</small></legend><div class="journal-stars" role="group" aria-label="我的星级">${[1,2,3,4,5].map(value => `<button type="button" data-journal-rating="${value}" aria-pressed="${personal.userRating === value}">${value}<span aria-hidden="true">★</span></button>`).join('')}</div></fieldset>
        </div>
        <label class="journal-note"><span>一句短评 <small><output id="journalNoteCount">${String(personal.note || '').length}</output>/80</small></span><textarea name="note" maxlength="80" rows="3" placeholder="例如：傍晚人不多，最喜欢靠河那一段">${esc(personal.note || '')}</textarea></label>
        <div class="journal-form-actions"><button type="submit">保存这条记录</button><button type="button" data-journal-clear class="secondary">清空本地点记录</button><p class="journal-save-status" id="journalSaveStatus" role="status" aria-live="polite">${personal.updatedAt ? `上次保存：${esc(String(personal.updatedAt).replace('T', ' ').slice(0, 16))}` : '填写后会保存在当前浏览器'}</p></div>
      </form>
    </section>`;
  };




































  const syncUrl = () => {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('mode', routeMode);

    nextUrl.searchParams.set('people', String(partySize));
    history.replaceState(null, '', nextUrl);
  };

  const copyText = async (text, message) => {
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch {}
    if (!copied) {
      const area = document.createElement('textarea');
      area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
      document.body.appendChild(area); area.select(); copied = document.execCommand('copy'); area.remove();
    }
    const toast = document.querySelector('#escapeToast');
    if (!toast) return;
    toast.textContent = copied ? message : `请手动复制：${text}`;
    toast.classList.add('show');
    window.setTimeout(() => toast.classList.remove('show'), 1800);
  };

  const sectionHeading = (index, kicker, title, intro) => `<div class="escape-section-heading"><div><p class="escape-eyebrow">${esc(kicker)}</p><h2>${esc(title)}</h2>${intro ? `<p>${esc(intro)}</p>` : ''}</div><span>${index}</span></div>`;

  const routeMarkup = mode => {
    const route = city.routes[mode];
    return `<div class="escape-route-content" data-route-content="${mode}" ${mode === routeMode ? '' : 'hidden'}>
      <div class="route-summary"><div><small>${mode === 'easy' ? 'EASY DAY' : 'FULL DAY'}</small><h3>${esc(route.title)}</h3><p>${esc(route.description)}</p></div><b>${esc(route.duration)}</b></div>
      <div class="escape-timeline">${route.steps.map((item, index) => `<article><div class="timeline-time"><span>${esc(item.time)}</span><small>${String(index + 1).padStart(2, '0')}</small></div><div><h4>${esc(item.place)}</h4><strong>${esc(item.action)}</strong><p>${esc(item.note)}</p></div></article>`).join('')}</div>
    </div>`;
  };

  const foodMarkup = (item, index) => `<article class="escape-food-row"><div class="food-number">${String(index + 1).padStart(2, '0')}</div><div class="food-copy"><div><h3>${esc(item.name)}</h3><b>${esc(item.price)}</b></div><p><strong>${esc(item.area)}</strong>${esc(item.why)}</p><small>${esc(item.tip)}</small></div></article>`;

  const nav = `<aside class="escape-side-nav" aria-label="本页动线">
    <p>本页动线</p>
    <a href="#cost"><span>01</span>预算与地点</a>
    <a href="#routes"><span>02</span>选当天动线</a>
    <a href="#food"><span>03</span>到了先吃什么</a>
    <a href="#tips"><span>04</span>拍什么 / 逛什么</a>
    <a href="#fallback"><span>05</span>雨天方案</a><a href="#journal"><span>06</span>我的记录</a>
    <a class="nav-back" href="escape.html">← 换一座城市</a>
  </aside>`;



  const render = () => {

    const cost = costFor();




    app.innerHTML = `<section class="escape-detail-hero">
      <div class="escape-hero-image"><img src="${esc(city.cover.url)}" alt="${esc(city.cover.alt)}" /><span hidden>${esc(city.name.slice(0, 1))}</span><a href="${esc(city.cover.sourceUrl)}" target="_blank" rel="noreferrer">摄影 · ${esc(city.cover.author)} ↗</a></div>
      <div class="escape-hero-copy"><p class="escape-eyebrow">${esc(city.province)} · 一日路线</p><h1>${esc(city.name)}</h1>
      <p>${esc(city.summary)}</p><div class="escape-hero-facts"><span><b>${esc(city.routes[routeMode].duration)}</b>游览时长</span>
      <span><b>${yuanRange(cost.total)} / 人</b>人均预算</span><span><b>${yuanRange(cost.total.map(v=>v*partySize))}</b>${partySize} 人合计</span></div></div>
      <a class="escape-hero-rating" href="${esc(city.rating.sourceUrl)}" target="_blank" rel="noreferrer"><em>景点参考分</em><b>${city.rating.score.toFixed(1)}</b><span>${esc(city.rating.label)}</span><small>${esc(city.rating.platform)} · ${reviewCount(city.rating.count)} 条</small><i>查看来源 ↗</i></a>
    </section>
    <div class="escape-detail-layout">${nav}<div class="escape-detail-content">
      <section class="escape-panel" id="cost">
        ${sectionHeading('01','A DAY OUT','游玩预算与地点','按人数和活动安排计算当天餐饮、门票与杂费。交通和住宿请另外预留。')}
        <div class="day-party"><span>同行人数</span><div class="context-button-group">${[1,2,3,4,5].map(v=>`<button type="button" data-party="${v}" class="${partySize===v?'active':''}" aria-pressed="${partySize===v}">${v} 人</button>`).join('')}</div></div>
















        <div class="cost-panel"><div class="cost-panel-heading"><div><small>PER-PERSON COST</small><h3>${partySize} 人同行的人均成本拆分</h3></div><b>${yuanRange(cost.total)} / 人</b></div><div class="cost-items">${cost.items.map(item => `<article><small>${esc(item.label)}</small><b>${yuanRange(item.range)}</b><p>${esc(item.note)}</p></article>`).join('')}</div><p>价格以场馆和商家当日公示为准。</p></div>
        <div class="map-keywords"><div><small>高德可直接搜索这些目的地</small><p>点击复制单个关键词，页面不自动跳走。</p></div><div>${city.mapKeywords.map(keyword => `<button type="button" data-copy="${esc(keyword)}" data-message="已复制高德关键词">${esc(keyword)} <span>复制</span></button>`).join('')}</div></div>
      </section>

      <section class="escape-panel" id="routes">
        ${sectionHeading('02','CHOOSE ONE ROUTE','选一条当天动线','两条路线各有节奏。切换时同步重算活动预算。')}
        <div class="route-mode-switch" role="tablist" aria-label="路线强度"><button type="button" data-route="easy" class="${routeMode === 'easy' ? 'active' : ''}" role="tab">轻松版 <span>${esc(city.routes.easy.title)}</span></button><button type="button" data-route="full" class="${routeMode === 'full' ? 'active' : ''}" role="tab">充实版 <span>${esc(city.routes.full.title)}</span></button></div>
        ${routeMarkup('easy')}${routeMarkup('full')}
      </section>

      <section class="escape-panel" id="food">
        ${sectionHeading('03','EAT THE CITY','到了先吃什么','看看特色吃食与常见街区。营业时间、排队和价格请提前核实。')}
        <div class="escape-food-list">${city.foods.map(foodMarkup).join('')}</div>
      </section>

      <section class="escape-panel" id="tips">
        ${sectionHeading('04','DO THIS THERE','拍什么 / 逛什么','出门前看看预约要求，路上给喜欢的地方多留点时间。')}
        <div class="escape-tip-list">${city.tips.map((tip, index) => `<article><span>${String(index + 1).padStart(2, '0')}</span><p>${esc(tip)}</p></article>`).join('')}</div>
        <div class="impression-board"><small>游玩提示</small>${city.impressions.map(item => `<p>${esc(item)}</p>`).join('')}</div>
      </section>

      <section class="escape-panel" id="fallback">
        ${sectionHeading('05','RAIN PLAN','雨天方案','天气变化时，优先选择室内场馆。')}
        <article class="rain-plan"><h3>${esc(city.rain.title)}</h3><ol>${city.rain.steps.map(item=>`<li>${esc(item)}</li>`).join('')}</ol></article>
        <div class="source-panel"><div><b>资料与署名</b><p>景点评分收录于 ${esc(city.rating.verifiedDate)}，请核实最新情况。</p>
        <p>封面摄影 <a href="${esc(city.cover.sourceUrl)}" target="_blank" rel="noreferrer">${esc(city.cover.author)}</a> · <a href="${esc(city.cover.licenseUrl)}" target="_blank" rel="noreferrer">${esc(city.cover.license)}</a></p></div>
        <div>${city.sources.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noreferrer">${esc(x.label)} ↗</a>`).join('')}</div></div>
      </section>
      ${journalSection()}




    </div></div>
    <div class="copy-toast" id="escapeToast" role="status" aria-live="polite">已复制</div>`;

    const heroImage = document.querySelector('.escape-hero-image img');
    heroImage?.addEventListener('error', event => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.hidden = false; }, { once: true });
  const journalForm = document.querySelector('#journalForm');
  const journalStatus = document.querySelector('#journalSaveStatus');
  const setJournalStatus = message => { if (journalStatus) journalStatus.textContent = message; };
  const formRecord = () => {
    const selectedRating = journalForm?.querySelector('[data-journal-rating][aria-pressed="true"]');
    return {
      visited: Boolean(journalForm?.elements.visited.checked),
      visitedAt: journalForm?.elements.visitedAt.value || null,
      userRating: selectedRating ? Number(selectedRating.dataset.journalRating) : null,
      note: journalForm?.elements.note.value.trim() || ''
    };
  };
  const saveJournal = () => {
    if (!journal || !journalForm) return { ok:false, error:'本机记录模块未载入' };
    const result = journal.set(journalKey, formRecord());
    setJournalStatus(result?.ok && result?.persisted ? '已自动保存 · 不参与公开评分' : '本机保存失败，请检查浏览器存储权限和可用空间');
    return result;
  };
  journalForm?.addEventListener('submit', event => { event.preventDefault(); saveJournal(); });
  journalForm?.addEventListener('change', event => {
    if (event.target.matches('input[type="checkbox"], input[type="date"], textarea')) saveJournal();
  });
  journalForm?.elements.note?.addEventListener('input', event => {
    const count = document.querySelector('#journalNoteCount');
    if (count) count.textContent = String(event.target.value.length);
  });
  journalForm?.addEventListener('click', event => {
    const ratingButton = event.target.closest('[data-journal-rating]');
    if (ratingButton) {
      const wasPressed = ratingButton.getAttribute('aria-pressed') === 'true';
      journalForm.querySelectorAll('[data-journal-rating]').forEach(button => button.setAttribute('aria-pressed', 'false'));
      if (!wasPressed) ratingButton.setAttribute('aria-pressed', 'true');
      saveJournal();
      return;
    }
    if (event.target.closest('[data-journal-clear]')) {
      const result = journal?.remove(journalKey);
      if (result?.ok === false) { setJournalStatus(result.error || '清空失败'); return; }
      journalForm.reset();journalForm.elements.visited.checked=false;journalForm.elements.visitedAt.value='';journalForm.elements.note.value='';
      journalForm.querySelectorAll('[data-journal-rating]').forEach(button => button.setAttribute('aria-pressed', 'false'));
      const count = document.querySelector('#journalNoteCount');
      if (count) count.textContent = '0';
      setJournalStatus('本地点本机记录已清空');
    }
  });

  };

  app.addEventListener('click', event => {
    const copyButton = event.target.closest('[data-copy]');
    if (copyButton) copyText(copyButton.dataset.copy, copyButton.dataset.message || '已复制');

    const routeButton = event.target.closest('[data-route]');
    if (routeButton) {
      routeMode = routeButton.dataset.route;
      syncUrl(); render(); document.querySelector('[data-route="'+routeMode+'"]').focus({preventScroll:true});
    }







    const partyButton = event.target.closest('[data-party]');
    if (partyButton) {
      partySize = Number(partyButton.dataset.party);
      syncUrl(); render(); document.querySelector('[data-party="'+partySize+'"]').focus({preventScroll:true});
    }
  });

  syncUrl();
  render();
  if(location.hash==='#journal')document.getElementById('journal').scrollIntoView();
})();
