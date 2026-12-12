(() => {
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>'\"]/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '\"':'&quot;'
  }[char]));
  const destinations = window.NEIGHBORHOOD.destinations || [];
  const journal = window.JOURNEY_JOURNAL;
  const inspirationLabels = {
    any:'全部主题', foodDate:'吃货约会', romantic:'浪漫街区', outdoor:'户外踏青',
    art:'艺术展览', shopping:'购物逛街', curiosity:'海洋好奇'
  };
  const state = { weather:'sunCloud', scene:'outdoor', motive:'walk', inspiration:'any', budget:Infinity, people:1 };
  const labels = {
    weather:{ sunCloud:'晴天 / 多云', rainWind:'雨天 / 大风' },
    scene:{ outdoor:'室外探索', indoor:'室内保底' },
    motive:{ walk:'随便走走', shopping:'采购补货', foodMovie:'吃饭电影', photoExhibit:'拍照逛展' },
    inspiration:inspirationLabels
  };
  const inspirationCombos = {
    foodDate: [['indoor', 'foodMovie'], ['outdoor', 'foodMovie'], ['outdoor', 'walk']],
    romantic: [['outdoor', 'walk'], ['indoor', 'foodMovie'], ['indoor', 'photoExhibit'], ['outdoor', 'photoExhibit']],
    outdoor: [['outdoor', 'walk'], ['outdoor', 'photoExhibit']],
    art: [['indoor', 'photoExhibit'], ['outdoor', 'photoExhibit'], ['indoor', 'walk']],
    shopping: [['indoor', 'shopping']],
    curiosity: [['indoor', 'photoExhibit']]
  };

  const scoreOnFive = item => {
    if (item.rating?.score === null || item.rating?.score === undefined) return -1;
    const score = Number(item.rating.score);
    if (!Number.isFinite(score)) return -1;
    return score / (item.rating.scale || 5) * 5;
  };
  const money = value => value === 0 ? '免费 / 几乎不花钱' : `建议 ¥${value} 起`;
  const ratingMarkup = rating => {
    if (rating?.score === null || rating?.score === undefined || !Number.isFinite(Number(rating.score))) return '';
    const count = rating.count ? `${Number(rating.count).toLocaleString('zh-CN')} 条` : rating.platform;
    const label = rating.kind === 'derived' ? '样本推荐分' : rating.kind === 'editorial' ? '编辑推荐分' : '公开地点分';
    return `<span class="rating${rating.kind === 'derived' ? ' derived' : ''}"><em>${label}</em><b>${esc(rating.display)}</b><small>${esc(count)}</small></span>`;
  };














  const matches = item => item.scene === state.scene
    && item.weather.includes(state.weather)
    && (item.motives || []).includes(state.motive)
    && (state.inspiration === 'any' || (item.inspiration?.themes || []).includes(state.inspiration))

    && (!Number.isFinite(state.budget) || item.budget <= state.budget)
    && state.people >= item.people[0]
    && state.people <= item.people[1];

  const setChoice = (filter, value) => {
    state[filter] = value;
    const group = document.querySelector(`[data-filter="${filter}"]`);
    group?.querySelectorAll('button').forEach(button => button.classList.toggle('active', button.dataset.value === value));
  };
  const alignPrimaryFiltersToInspiration = theme => {
    const combos = inspirationCombos[theme] || [];
    const viable = ([scene, motive]) => destinations.some(item => item.inspiration?.themes?.includes(theme)
      && item.scene === scene
      && item.weather.includes(state.weather)
      && (item.motives || []).includes(motive)

      && (!Number.isFinite(state.budget) || item.budget <= state.budget)
      && state.people >= item.people[0]
      && state.people <= item.people[1]);
    const [scene, motive] = combos.find(viable) || combos[0] || [];
    if (scene) setChoice('scene', scene);
    if (motive) setChoice('motive', motive);
  };

  function cardMarkup(item, index) {
    const tags = (item.tags || []).slice(0, 5).map(tag => `<span>${esc(tag)}</span>`).join('');
    const impressions = (item.impressions || []).slice(0, 3).map(text => `<span>${esc(text)}</span>`).join('');
    const fitSignals = (item.localFitSignals || []).slice(0, 3).map(text => `<span>${esc(text)}</span>`).join('');
    const platform = item.rating.kind === 'derived' ? `${item.rating.evidence.length} 家场内店加权` : item.rating.platform;
    const usefulShopping = item.shoppingLabel && !/不绑定|不安排/.test(item.shoppingLabel);
    const supportLabel = state.weather === 'rainWind' || !usefulShopping ? '雨天替代' : '顺路采购';
    const supportText = supportLabel === '顺路采购' ? item.shoppingLabel : item.rainAlternative;
    const guide = item.inspiration;
    const personal = journal?.get(`local:${item.id}`) || {};
    const personalMeta = [personal.userRating ? `我的 ${personal.userRating} 星` : '', personal.visitedAt || personal.periodLabel || ''].filter(Boolean).join(' · ');
    const guideMarkup = guide ? `<div class="inspiration-card-note">
      <small>主题灵感</small>
      <b>${esc(guide.headline)}</b>
      <span>${guide.themes.slice(0, 2).map(theme => `<em>${esc(inspirationLabels[theme] || theme)}</em>`).join('')}</span>
    </div>` : '';
    return `<article class="destination-card">
      <button class="card-main" type="button" data-open="${esc(item.id)}" aria-label="查看 ${esc(item.name)} 详情">
        <div class="rank-column"><span>${String(index + 1).padStart(2, '0')}</span><small>本次排序</small></div>
        <div class="card-body">
          <div class="card-heading">
            <div><p class="card-kind">${esc(item.kind || '上海探索')}</p><h3>${esc(item.name)}</h3><p class="card-address">${esc(item.address)}</p></div>
            ${ratingMarkup(item.rating)}
          </div>
          <div class="card-meta"><span>${money(item.budget)}</span><span>参考 · ${esc(platform)}</span></div>
          <div class="local-fit-row"><small>匹配玩法</small>${fitSignals}</div>
          <div class="local-fact-grid">
            <div><small>游览时长</small><b>${esc(item.duration)}</b></div>

            <div><small>${supportLabel}</small><b>${esc(supportText)}</b></div>
          </div>
          <div class="tag-row">${tags}</div>
          <p class="card-plan"><b>适合这样去：</b>${esc(item.summary || item.plan)}</p>
          ${guideMarkup}
          <div class="impression-row"><small>${esc(item.impressionLabel || '实用信息')}</small>${impressions}</div>
          <span class="card-action">查看高德关键词、到场清单${guide ? '与主题灵感' : ''}${item.marketId ? '、超市 Top 20' : ''}<b>→</b></span>
        </div>
      </button>
      <div class="visit-card-strip${personal.visited ? ' is-visited' : ''}">
        <button type="button" data-visit-toggle="local:${esc(item.id)}" aria-pressed="${Boolean(personal.visited)}"><span aria-hidden="true">${personal.visited ? '✓' : '+'}</span>${personal.visited ? '我去过' : '标记去过'}</button>
        <div><b>${esc(personalMeta || '还没有本机记录')}</b><span>${esc(personal.note || (personal.visited ? '去过了，点右侧补一句感受' : '去过后勾一下，慢慢积累自己的上海地图'))}</span></div>
        <a href="destination.html?id=${encodeURIComponent(item.id)}#journal">${personal.visited ? '补充评价' : '写记录'} →</a>
      </div>
    </article>`;
  }

  const setJournalStatus = message => {
    const status = $('#journalStatus');
    if (status) status.textContent = message || '';
  };

  const renderJournalSummary = () => {
    const summary = $('#journalSummary');
    if (!summary || !journal) return;
    const entries = journal.list('local:').filter(entry => entry.visited);
    const rated = entries.filter(entry => entry.userRating).length;
    const recent = entries
      .slice()
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      .slice(0, 3)
      .map(entry => destinations.find(item => `local:${item.id}` === entry.key)?.name)
      .filter(Boolean);
    const stat = summary.querySelector('.journal-summary-stats');
    if (stat) stat.innerHTML = `<small>MY WEEKEND FOOTPRINT</small><b>已去 ${entries.length} 处 · 已打分 ${rated} 处</b><span>${recent.length ? `最近记录：${recent.map(esc).join(' · ')}` : '勾选卡片，就从第一条周末记忆开始'}</span>`;
  };

  function render() {
    const results = destinations.filter(matches).sort((a, b) =>
      scoreOnFive(b) - scoreOnFive(a)
      || a.budget - b.budget

      || a.name.localeCompare(b.name, 'zh-CN')
    );
    $('#resultCount').textContent = results.length ? `${results.length} 个结果 · ${state.inspiration === 'any' ? '按条件筛选' : '主题偏好已生效'}` : '暂无完全匹配';
    $('#filterStatus').textContent = `${labels.weather[state.weather]} · ${labels.scene[state.scene]} · ${labels.motive[state.motive]}${state.inspiration === 'any' ? '' : ` · 主题 · ${labels.inspiration[state.inspiration]}`} · ${Number.isFinite(state.budget) ? `预算 ¥${state.budget} 内` : '预算不限'} · ${state.people} 人`;
    $('#destinationList').innerHTML = results.map(cardMarkup).join('');
    renderJournalSummary();
    const empty = $('#emptyState');
    empty.hidden = results.length > 0;
      if (!results.length) empty.innerHTML = '<h3>暂时没有匹配的地点</h3><p>换个场景、主题或预算再试试。</p>';
  }

  document.querySelectorAll('[data-filter]').forEach(group => {
    group.addEventListener('click', event => {
      const button = event.target.closest('button[data-value]');
      if (!button) return;
      const filter = group.dataset.filter;
      setChoice(filter, button.dataset.value);
      if (filter === 'inspiration' && button.dataset.value !== 'any') alignPrimaryFiltersToInspiration(button.dataset.value);
      render();
    });
  });

  $('#budgetSelect').addEventListener('change', event => { state.budget = event.target.value === 'unlimited' ? Infinity : Number(event.target.value); render(); });
  $('#peopleSelect').addEventListener('change', event => { state.people = Number(event.target.value); render(); });
  $('#resetButton').addEventListener('click', () => {
    Object.assign(state, { weather:'sunCloud', scene:'outdoor', motive:'walk', inspiration:'any', budget:Infinity, people:1 });
    document.querySelectorAll('[data-filter]').forEach(group => {
      const defaults = { weather:'sunCloud', scene:'outdoor', motive:'walk', inspiration:'any' };
      const expected = defaults[group.dataset.filter];
      group.querySelectorAll('button').forEach(button => button.classList.toggle('active', button.dataset.value === expected));
    });
    $('#budgetSelect').value = 'unlimited'; $('#peopleSelect').value = '1';
    render();
  });
  $('#destinationList').addEventListener('click', event => {
    const visitButton = event.target.closest('[data-visit-toggle]');
    if (visitButton) {
      const result = journal?.toggle(visitButton.dataset.visitToggle);
      setJournalStatus(result?.ok === false ? result.error || '本地保存失败，请先导出已有记录' : '足迹已自动保存');
      render();
      return;
    }
    const button = event.target.closest('[data-open]');
    if (button) location.href = `destination.html?id=${encodeURIComponent(button.dataset.open)}`;
  });













  window.addEventListener('journey-journal-change', render);
  $('#catalogCount').textContent = `${destinations.length} 个已整理地点`;
  render();
})();
