(() => {
  const data = window.ESCAPE_WEEKEND;
  if (!data?.cities) return;
  const journal = window.JOURNEY_JOURNAL;

  const themeLabels = { food: '美食探店', photo: '摄影出片', citywalk: 'Citywalk', nature: '自然公园', history: '历史展馆' };

  const state = { weather: 'sunCloud', budget: Infinity, theme: 'food', intensity: 'easy', people: 1 };
  const list = document.querySelector('#cityList');
  const empty = document.querySelector('#emptyState');
  const count = document.querySelector('#resultCount');
  const status = document.querySelector('#filterStatus');
  const esc = value => String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const formatReviews = value => Number(value).toLocaleString('zh-CN');

  const yuanRange = range => `¥${range[0]}–${range[1]}`;
  const addRanges = ranges => ranges.reduce((sum, range) => [sum[0] + range[0], sum[1] + range[1]], [0, 0]);

  document.querySelector('#catalogCount').textContent = `${data.cities.length} 座城市`;

  const costFor = city => ({total:addRanges([city.expenses.food,city.expenses.activities[state.intensity],city.expenses.other])});
  const fitFor = city => {
    const gap=state.budget-costFor(city).total[1];
    return gap<30 ? {level:1,label:themeLabels[state.theme],note:'接近人均预算'} :
      {level:2,label:themeLabels[state.theme],note:state.intensity==='easy'?'轻松慢逛':'多走几站'};
  };










































  const matches = city => {

    const cost = costFor(city).total;
    return city.weather.includes(state.weather)

      && cost[1] <= state.budget
      && city.themes.includes(state.theme)
      && state.people >= city.people[0]
      && state.people <= city.people[1];
  };



  const cardMarkup = (city, index) => {
    const route = city.routes[state.intensity];

    const cost = costFor(city);
    const fit = fitFor(city);

    const personal = journal?.get(`escape:${city.id}`) || {};

    return `<article class="escape-card">
      <a class="escape-card-link" href="escape-destination.html?id=${encodeURIComponent(city.id)}&mode=${state.intensity}&people=${state.people}" aria-label="查看${esc(city.name)}当天路线">
        <div class="escape-rank"><span>${String(index + 1).padStart(2, '0')}</span><small>本次排序</small></div>
        <div class="city-cover">
          <img src="${esc(city.cover.url)}" alt="${esc(city.cover.alt)}" loading="lazy" />
          <span class="city-cover-fallback" aria-hidden="true" hidden>${esc(city.name.slice(0, 1))}</span>
          <em>${esc(city.province)}</em>
        </div>
        <div class="escape-card-body">
          <div class="escape-card-heading"><div><p class="card-kind">${esc(fit.label)} · ${esc(fit.note)}</p><h3>${esc(city.name)}</h3><p>${esc(city.summary)}</p></div>
            <div class="escape-rating"><em>景点参考分</em><b>${city.rating.score.toFixed(1)}</b><span>${esc(city.rating.label)}</span><small>${formatReviews(city.rating.count)} 条</small></div>
          </div>
          <div class="escape-facts">
            <span><b>${yuanRange(cost.total)} / 人</b>游玩预算</span>
            <span><b>${yuanRange(cost.total.map(v=>v*state.people))}</b>${state.people} 人合计</span>
            <span><b>${esc(route.duration)}</b>${state.intensity === 'easy' ? '轻松版' : '充实版'}</span>
          </div>








          <div class="tag-row escape-tags">${city.tags.slice(0, 5).map(tag => `<span>${esc(tag)}</span>`).join('')}</div>

          <p class="escape-route-preview"><b>${esc(route.title)}：</b>${esc(route.steps.map(item => item.place).join(' → '))}</p>
          <div class="impression-row escape-impressions"><small>游玩提示</small>${city.impressions.map(item => `<span>${esc(item)}</span>`).join('')}</div>
          <strong class="escape-card-action">看一日路线、当地吃食和预算 <b>→</b></strong>
        </div>
      </a>
      <div class="visit-card-strip${personal.visited ? ' is-visited' : ''}">
        <button type="button" data-visit-toggle="escape:${esc(city.id)}" aria-pressed="${Boolean(personal.visited)}"><span aria-hidden="true">${personal.visited ? '✓' : '+'}</span>${personal.visited ? '我去过' : '标记去过'}</button>
        <div><b>${personal.userRating ? `我的 ${personal.userRating} 星` : personal.visited ? '已加入个人足迹' : '还没有本机记录'}</b><span>${esc(personal.note || (personal.visited ? '进详情补日期和一句感受' : '真的出发后再回来勾选'))}</span></div>
        <a href="escape-destination.html?id=${encodeURIComponent(city.id)}&mode=${state.intensity}&people=${state.people}#journal">${personal.visited ? '补充评价' : '写记录'} →</a>
      </div>
    </article>`;
  };

  const renderJournalSummary = () => {
    const summary = document.querySelector('#journalSummary');
    if (!summary || !journal) return;
    const entries = journal.list('escape:').filter(entry => entry.visited);
    const rated = entries.filter(entry => entry.userRating).length;
    const recent = entries.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))).slice(0, 3)
      .map(entry => data.cities.find(city => `escape:${city.id}` === entry.key)?.name).filter(Boolean);
    const stat = summary.querySelector('.journal-summary-stats');
    if (stat) stat.innerHTML = `<small>MY RAIL FOOTPRINT</small><b>已去 ${entries.length} 城 · 已打分 ${rated} 城</b><span>${recent.length ? `最近记录：${recent.map(esc).join(' · ')}` : '跨城出发后回来勾选，慢慢形成自己的旅行清单'}</span>`;
  };

  const setJournalStatus = message => {
    const target = document.querySelector('#journalStatus');
    if (target) target.textContent = message || '';
  };

  const filterSummary = results => {
    const weather = state.weather === 'sunCloud' ? '晴天 / 多云' : '雨天 / 大风';
    const budget = Number.isFinite(state.budget) ? `人均 ¥${state.budget} 内` : '人均预算不限';
    const intensity = state.intensity === 'easy' ? '轻松版' : '充实版';
    status.textContent = `${weather} · ${budget} · ${themeLabels[state.theme]} · ${intensity} · ${state.people} 人，共 ${results.length} / ${data.cities.length} 城`;
  };

  const render = () => {
    const results = data.cities.filter(matches).sort((a, b) => {
      const fitDelta = fitFor(b).level - fitFor(a).level;
      if (fitDelta) return fitDelta;


      const costDelta = costFor(a).total[1] - costFor(b).total[1];
      return costDelta || b.rating.score - a.rating.score;
    });
    filterSummary(results);
    count.textContent = `${results.length} 座城市 · 人均预算上限筛选`;
    list.innerHTML = results.map(cardMarkup).join('');
    renderJournalSummary();
    empty.hidden = results.length > 0;
    if (!results.length) {
      const advice=Number.isFinite(state.budget)?'试试调高人均预算。':'试试其他主题或天气。';
      empty.innerHTML = `<h3>这组条件暂时没有城市</h3><p>${advice}</p>`;
    }
    list.querySelectorAll('.city-cover img').forEach(img => {
      img.addEventListener('error', () => { img.hidden = true; img.nextElementSibling.hidden = false; }, { once: true });
    });
  };

  document.querySelectorAll('.choice-group').forEach(group => {
    group.addEventListener('click', event => {
      const button = event.target.closest('button[data-value]');
      if (!button) return;
      group.querySelectorAll('button').forEach(item => item.classList.toggle('active', item === button));
      state[group.dataset.filter] = button.dataset.value;
      render();
    });
  });


  document.querySelector('#budgetSelect').addEventListener('change', event => { state.budget = event.target.value === 'unlimited' ? Infinity : Number(event.target.value); render(); });
  document.querySelector('#themeSelect').addEventListener('change', event => { state.theme = event.target.value; render(); });
  document.querySelector('#peopleSelect').addEventListener('change', event => { state.people = Number(event.target.value); render(); });
  document.querySelector('#resetButton').addEventListener('click', () => {
    Object.assign(state, { weather: 'sunCloud', budget: Infinity, theme: 'food', intensity: 'easy', people: 1 });
    document.querySelectorAll('.choice-group').forEach(group => group.querySelectorAll('button').forEach(button => button.classList.toggle('active', button.dataset.value === state[group.dataset.filter])));


    document.querySelector('#budgetSelect').value = 'unlimited';
    document.querySelector('#themeSelect').value = 'food';
    document.querySelector('#peopleSelect').value = '1';
    render();
  });

  list.addEventListener('click', event => {
    const button = event.target.closest('[data-visit-toggle]');
    if (!button) return;
    event.preventDefault();
    const result = journal?.toggle(button.dataset.visitToggle);
    setJournalStatus(result?.ok === false ? result.error || '本地保存失败' : '跨城足迹已自动保存');
    render();
  });













  window.addEventListener('journey-journal-change', render);

  render();
})();
