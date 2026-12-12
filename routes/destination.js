(() => {
  const esc = value => String(value ?? '').replace(/[&<>'\"]/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '\"':'&quot;'
  }[char]));
  const emphasize = value => {
    const text = String(value ?? '');
    const pattern = /“[^”]{1,42}”|(?:B\d|F\d|\d+F|ALDI|奥乐齐|超盒算\s*NB|Top\s*20|3D)|\d+(?:\.\d+)?\s*(?:分钟|小时|元|条|家|层|号门|公里|枚|片|kg|g|ml|L)|(?:不要|不建议|避免|直接取消|直接跳过|找不到就跳过|以现场为准|售罄|关闭)|(?:先|再|优先|最后|核对|确认|比较|搜索|找|拍|走|带|预留|控制|核对)/gi;
    let html = '';
    let cursor = 0;
    for (const match of text.matchAll(pattern)) {
      const word = match[0];
      const start = match.index;
      html += esc(text.slice(cursor, start));
      let type = 'action';
      if (/^“|^(?:B\d|F\d|\d+F|ALDI|奥乐齐|超盒算|Top|3D)/i.test(word)) type = 'place';
      else if (/^\d/.test(word)) type = 'number';
      else if (/不要|不建议|避免|取消|跳过|现场|售罄|关闭/.test(word)) type = 'warning';
      html += `<strong class="focus-${type}">${esc(word)}</strong>`;
      cursor = start + word.length;
    }
    return html + esc(text.slice(cursor));
  };
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const item = (window.NEIGHBORHOOD.destinations || []).find(destination => destination.id === id);
  const market = item?.marketId ? window.NEIGHBORHOOD.markets.find(entry => entry.id === item.marketId) : null;
  const journal = window.JOURNEY_JOURNAL;
  const journalKey = `local:${id}`;
  const galleryEntries = item?.gallery || [];
  const inspirationLabels = {foodDate:'吃货约会',romantic:'浪漫街区',outdoor:'户外踏青',art:'艺术展览',shopping:'购物逛街',curiosity:'海洋好奇'};






  const app = document.querySelector('#detailApp');
  const storeKey = 'curforever.weekend-explorer.basket.v1';
  let flags = {};
  let showSelectedOnly = false;
  try { flags = JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch {}

  const priceRange = value => {
    const values = [...String(value || '').matchAll(/¥?\s*(\d+(?:\.\d+)?)/g)].map(match => Number(match[1])).filter(Number.isFinite);
    if (!values.length) return null;
    return [Math.min(...values), Math.max(...values)];
  };
  const money = value => Number.isInteger(value) ? String(value) : value.toFixed(1);
  const productTier = rank => rank <= 5
    ? { label:'首轮先拿', detail:'公开内容交集较高 · 第一次优先看' }
    : rank <= 12
      ? { label:'口味合适再拿', detail:'有明确使用场景再加入' }
      : { label:'按库存补货', detail:'不为凑单或低价重复囤' };
  const productRisk = product => {
    const text = `${product.pack || ''} ${(product.tags || []).join(' ')} ${product.why || ''}`;
    if (/冷冻|冷藏|鲜奶|酸奶|牛腩|豆腐/.test(text)) return '冷链品最后拿，留意保冷条件和储存空间。';
    if (/5kg|5L|大规格|家庭装|整提|体积大|重货/.test(text)) return '独行或骑车先评估重量，吃不完、带不动就跳过。';
    if (/熟食|烘焙|当日|短保|生产日期|保质期/.test(text)) return '先看日期与当天消耗量，临期折扣不等于值得囤。';
    if (/酒|鲜啤/.test(text)) return '骑车不饮酒，只在明确当天饮用时购买。';
    return '先比净含量与单位价，家里有同类库存就不重复买。';
  };
  const selectedProducts = () => market ? market.items.filter(product => flags[`${market.id}:${product.name}`]) : [];
  const basketSummary = () => {
    const selected = selectedProducts();
    let min = 0;
    let max = 0;
    let unknown = 0;
    selected.forEach(product => {
      const range = priceRange(product.price);
      if (!range) { unknown += 1; return; }
      min += range[0];
      max += range[1];
    });
    const amount = selected.length && selected.length !== unknown
      ? (min === max ? `¥${money(min)}` : `¥${money(min)}–${money(max)}`)
      : '待现场核价';
    return { selected, min, max, unknown, amount };
  };

  if (!item) {
    app.innerHTML = '<section class="not-found"><p class="eyebrow">404 / DESTINATION</p><h1>没有找到这个目的地</h1><p>地点可能已合并或链接不完整，请返回首页重新选择。</p><a href="index.html">返回目的地列表</a></section>';
    return;
  }

  const ratingMarkup = () => {
    const rating = item.rating;
    if (rating?.score === null || rating?.score === undefined || !Number.isFinite(Number(rating.score))) return '';
    const count = rating.count ? `${Number(rating.count).toLocaleString('zh-CN')} 条公开评价` : '公开地点分';
    const source = rating.sourceUrl ? `<a href="${esc(rating.sourceUrl)}" target="_blank" rel="noreferrer">查看评分来源 ↗</a>` : '';
    const label = rating.kind === 'derived' ? '样本推荐分' : rating.kind === 'editorial' ? '编辑推荐分' : '公开地点分';
    const evidence = rating.kind === 'derived' && rating.evidence?.length ? `<details class="score-breakdown" open>
      <summary><b>这 ${esc(rating.display)} 分怎么算的？</b><span>${rating.evidence.length} 家场内代表店 · ${Number(rating.count).toLocaleString('zh-CN')} 条可见评价</span></summary>
      <p>${esc(rating.method)} 每项都可点开复核，这是透明的横向筛选分，不冒充平台给商场的官方综合分。</p>
      <div>${rating.evidence.map(sample => `<a href="${esc(sample.url)}" target="_blank" rel="noreferrer"><span>${esc(sample.name)}</span><b>${Number(sample.score).toFixed(1)}</b><small>${Number(sample.count).toLocaleString('zh-CN')} 条 ↗</small></a>`).join('')}</div>
    </details>` : '';
    return `<div class="hero-score${rating.kind === 'derived' ? ' score-derived' : ''}"><em>${label}</em><b>${esc(rating.display)}</b><span>${esc(rating.platform)} · ${esc(count)}</span><small>${esc(rating.status)}</small>${source}</div>${evidence}`;
  };

  const routeSection = () => `<section class="detail-panel" id="route">
      <div class="section-index"><span>01</span><p>FIND THIS PLACE</p></div>
      <div class="panel-copy"><p class="drawer-kicker">地点与游览</p><h2>${esc(item.address)}</h2>
      <p>${esc(item.duration)} · ${item.budget?'参考预算 ¥'+item.budget+'/人':'可免费游览'}。${esc(item.minimumWin)}</p></div>
      <div class="keyword-card">
        <div><small>高德搜索词</small><strong id="mapKeyword">${esc(item.mapKeyword || item.name)}</strong></div>
        <button type="button" id="copyKeyword">复制关键词</button>
      </div>
      <div class="destination-sources">${(item.references||[]).map(ref=>`<a href="${esc(ref.url)}" target="_blank" rel="noreferrer">${esc(ref.label)} ↗</a>`).join('')}</div>
    </section>`;



































  const anchorSection = () => {
    if (!item.source?.anchors) return '';
    return `<div class="anchor-block"><p class="mini-title">商场锚点 · 到场先找这些</p><div class="anchor-list">${item.source.anchors.map(([name, text, status]) => `<article><div><b>${emphasize(name)}</b><span>${esc(status)}</span></div><p>${emphasize(text)}</p></article>`).join('')}</div></div>`;
  };

  const visitSection = () => `<section class="detail-panel" id="visit">
    <div class="section-index"><span>02</span><p>DO THIS THERE</p></div>
    <div class="panel-copy"><p class="drawer-kicker">${item.type === 'mall' ? '商场动线' : '附近玩法'}</p><h2>${item.type === 'mall' ? '到了先逛什么' : `${esc(item.name)}怎么逛`}</h2><p>${emphasize('挑几件感兴趣的事，按当天的开放情况和天气调整。')}</p></div>
    ${anchorSection()}
    <div class="tip-list">${item.tips.map((tip, index) => `<article><span>${String(index + 1).padStart(2, '0')}</span><p>${emphasize(tip)}</p></article>`).join('')}</div>
    <div class="source-note"><b>资料口径</b><span>${esc(item.rating?.platform || "公开地点资料")} · ${esc(item.verifiedDate || item.rating?.verifiedDate || "历史参考")}</span></div>
  </section>`;

  const gallerySection = () => galleryEntries.length ? `<section class="detail-panel" id="gallery">
    <div class="section-index"><span>03</span><p>REAL-WORLD VIEWS</p></div>
    <div class="panel-copy"><h2>现场实景</h2><p>照片记录了拍摄时的景象，到场时可能已有变化。</p></div>
    <div class="photo-atlas-grid">${galleryEntries.map(photo => `<figure><div class="photo-atlas-media"><img src="${esc(photo.url)}" alt="${esc(photo.caption || item.name)}" loading="lazy"><span hidden>请查看原始出处</span></div>
    <figcaption>${esc(photo.caption||item.name)}<br><a href="${esc(photo.sourceUrl)}" target="_blank" rel="noreferrer">${esc(photo.author)} ↗</a> · <a href="${esc(photo.licenseUrl)}" rel="noreferrer" target="_blank">${esc(photo.license)}</a></figcaption></figure>`).join('')}</div></section>` : '';












  const journalSection = () => {
    const personal = journal?.get(journalKey) || {};
    return `<section class="detail-panel journal-detail-panel" id="journal">
      <div class="section-index"><span>${galleryEntries.length ? '04' : '03'}</span><p>MY VISIT NOTE</p></div>
      <div class="panel-copy"><p class="drawer-kicker">只属于你的个人足迹</p><h2>去过没有，留下一句就够</h2><p>${emphasize('这里的日期、星级和短评只保存在浏览器里，不参与右上角公开评分，也不会发送到网络。')}</p></div>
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

  const inspirationSection = () => {
    const guide=item.inspiration;
    return `<section class="detail-panel" id="ideas"><div class="section-index"><span>${galleryEntries.length?'05':'04'}</span><p>WEEKEND IDEAS</p></div>
    <div class="panel-copy"><p class="drawer-kicker">${guide.themes.map(theme=>esc(inspirationLabels[theme])).join(' · ')}</p><h2>${esc(guide.headline)}</h2></div>
    ${guide.plan.map(([name,desc])=>`<p class="step-hint"><b>${esc(name)}</b>　${esc(desc)}</p>`).join('')}
    <p class="step-hint">${esc(guide.warning)}</p></section>`;
  };

























  const productMarkup = product => {
    const key = `${market.id}:${product.name}`;
    const selected = Boolean(flags[key]);
    const tier = productTier(product.rank);



    return `<article class="product-row${selected ? ' is-selected' : ''}" data-product-key="${esc(key)}">
      <div class="product-rank"><b>${String(product.rank).padStart(2, '0')}</b><small>${esc(tier.label)}</small></div>

      <div class="product-main"><div class="product-title"><div><p class="consensus-tier">${esc(tier.detail)}</p><h3>${esc(product.name)}</h3></div><strong>${esc(product.price)}</strong></div><p>${emphasize(product.pack)}</p><span>${emphasize(product.why)}</span><div class="product-guidance"><p><b>怎么用</b>${emphasize(product.use || '按完整品名与包装核对，第一次只买一个最小可用规格。')}</p><p><b>少囤 / 携带</b>${emphasize(productRisk(product))}</p></div><div class="product-tags">${(product.tags || []).slice(0, 4).map(tag => `<em>${esc(tag)}</em>`).join('')}</div><small><a href="${esc(product.sourceUrl)}" target="_blank" rel="noreferrer">参考来源 ↗</a></small></div>
      <button type="button" data-flag="${esc(key)}" aria-pressed="${selected}">${selected ? '已加入' : '加入清单'}</button>
    </article>`;
  };

  const marketSection = () => {
    if (!market) return '';


    const basket = basketSummary();
    const marketScore = market.rating ? `<div class="market-score"><b>${esc(market.rating.display)}</b><span>${esc(market.rating.platform)}${market.rating.count ? ` · ${Number(market.rating.count).toLocaleString('zh-CN')} 条` : ''}</span><a href="${esc(market.rating.sourceUrl)}" target="_blank" rel="noreferrer">门店评分来源 ↗</a></div>` : '';
    return `<section class="detail-panel market-panel" id="market">
      <div class="section-index"><span>${galleryEntries.length ? (item.inspiration ? '06' : '05') : (item.inspiration ? '05' : '04')}</span><p>SUPERMARKET LIST</p></div>
      <div class="market-heading"><div><p class="drawer-kicker">${esc(market.mall)} · ${esc(market.location)}</p><h2>${esc(market.name)} 必买 Top 20</h2><p>价格和库存以门店为准，商品名下可查看资料来源。</p></div><div class="market-audit">${marketScore}</div></div>
      <div class="market-note"><b>拿着就逛</b><span>${emphasize('先看完整品名和货架区域 → 再核对包装、规格、日期 → 找不到就跳过。')}</span></div>
      <div class="market-tier-legend" aria-label="推荐排序说明"><span><b>01–05</b>第一次先拿</span><span><b>06–12</b>口味合适再拿</span><span><b>13–20</b>按家中库存补货</span></div>
      <div class="market-toolbar" aria-label="购物篮工具">
        <button type="button" data-market-action="top5">首轮加入 Top 5</button>
        <div class="basket-summary" id="basketSummary"><small>当前购物篮</small><b>${basket.selected.length} 件 · ${esc(basket.amount)}</b><span>${basket.unknown ? `${basket.unknown} 件需现场核价` : '均有公开参考价'} · 不含门店优惠</span></div>
        <button type="button" data-market-action="selected" aria-pressed="false">只看已选</button>
        <button type="button" data-market-action="clear" class="secondary">清空</button>
      </div>
      <p class="basket-caveat">参考小计只解析页面里的公开价格区间，不叠加会员券、临期折扣或现场促销，实际结账前仍要看货架价。</p>
      <div class="shopping-list" id="shoppingList">${market.items.map(productMarkup).join('')}</div>
      <div class="market-empty-selection" id="marketEmptySelection" hidden><b>购物篮还是空的</b><span>先看 Top 5，找到当天真的需要的再加入。</span></div>
    </section>`;
  };

  const nav = `<aside class="detail-side-nav" aria-label="页内导航">
    <p>本页动线</p>
    <a href="#route"><span>01</span>地点与游览</a>
    <details open><summary><span>02</span>到了逛什么</summary><a href="#visit">${item.type === 'mall' ? '商场动线' : '附近玩法'} · ${item.tips.length} 条</a>${item.inspiration ? '<a href="#ideas">主题灵感</a>' : ''}${market ? `<a href="#market">${esc(market.name)} Top 20</a>` : ''}</details>
    ${galleryEntries.length ? '<a href="#gallery"><span>03</span>现场实景</a>' : ''}
    <a href="#journal"><span>${galleryEntries.length ? '04' : '03'}</span>我的记录</a>
    <a class="nav-back" href="index.html">← 换一个地点</a>
  </aside>`;

  app.innerHTML = `<section class="detail-hero">
    <div class="hero-main"><p class="drawer-kicker">${esc(item.kind)}</p><h1>${esc(item.name)}</h1><p>${esc(item.summary || item.plan)}</p><div class="hero-tags">${(item.tags || []).map(tag => `<span>${esc(tag)}</span>`).join('')}</div></div>
    ${ratingMarkup()}
  </section>
  <div class="detail-layout">${nav}<div class="detail-content">${routeSection()}${visitSection()}${gallerySection()}${journalSection()}${inspirationSection()}${marketSection()}</div></div>
  <div class="copy-toast" id="copyToast" role="status" aria-live="polite">已复制高德搜索词</div>`;

  document.querySelectorAll('.photo-atlas-media img').forEach(image => image.addEventListener('error', event => {
    const wrapper = event.currentTarget.parentElement;
    event.currentTarget.hidden = true;
    const fallback = event.currentTarget.nextElementSibling;
    if (fallback) fallback.hidden = false;
    wrapper?.classList.add('has-image-error');
  }, { once: true }));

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

  const saveFlags = () => {
    try { localStorage.setItem(storeKey, JSON.stringify(flags)); }
    catch { try {flags=JSON.parse(localStorage.getItem(storeKey)||'{}');} catch {flags={};} alert('购物清单未能保存，请检查浏览器存储。'); }
  };
  const renderMarketItems = () => {
    if (!market) return;
    const visible = showSelectedOnly ? selectedProducts() : market.items;
    const list = document.querySelector('#shoppingList');
    const emptySelection = document.querySelector('#marketEmptySelection');
    if (list) list.innerHTML = visible.map(productMarkup).join('');
    if (emptySelection) emptySelection.hidden = visible.length > 0;
    const basket = basketSummary();
    const summary = document.querySelector('#basketSummary');
    if (summary) summary.innerHTML = `<small>当前购物篮</small><b>${basket.selected.length} 件 · ${esc(basket.amount)}</b><span>${basket.unknown ? `${basket.unknown} 件需现场核价` : '均有公开参考价'} · 不含门店优惠</span>`;
    const selectedButton = document.querySelector('[data-market-action="selected"]');
    if (selectedButton) {
      selectedButton.setAttribute('aria-pressed', String(showSelectedOnly));
      selectedButton.textContent = showSelectedOnly ? '查看全部' : '只看已选';
    }
  };

  const copyButton = document.querySelector('#copyKeyword');
  copyButton.addEventListener('click', async () => {
    const keyword = document.querySelector('#mapKeyword').textContent;
    let copied = false;
    try { await navigator.clipboard.writeText(keyword); copied = true; } catch {}
    if (!copied) {
      const textarea = document.createElement('textarea');
      textarea.value = keyword; textarea.style.position = 'fixed'; textarea.style.opacity = '0';
      document.body.appendChild(textarea); textarea.select(); copied = document.execCommand('copy'); textarea.remove();
    }
    const toast = document.querySelector('#copyToast');
    toast.textContent = copied ? '已复制高德搜索词' : `请手动复制：${keyword}`;
    toast.classList.add('show');
    window.setTimeout(() => toast.classList.remove('show'), 1800);
  });
  app.addEventListener('click', async event => {
    const copyGuideButton = event.target.closest('[data-copy-guide]');
    if (copyGuideButton) {
      const keyword = copyGuideButton.dataset.copyGuide;
      let copied = false;
      try { await navigator.clipboard.writeText(keyword); copied = true; } catch {}
      if (!copied) {
        const textarea = document.createElement('textarea');
        textarea.value = keyword; textarea.style.position = 'fixed'; textarea.style.opacity = '0';
        document.body.appendChild(textarea); textarea.select(); copied = document.execCommand('copy'); textarea.remove();
      }
      const toast = document.querySelector('#copyToast');
      toast.textContent = copied ? `已复制：${keyword}` : `请手动复制：${keyword}`;
      toast.classList.add('show');
      window.setTimeout(() => toast.classList.remove('show'), 1800);
      return;
    }
    const actionButton = event.target.closest('[data-market-action]');
    if (actionButton && market) {
      const action = actionButton.dataset.marketAction;
      if (action === 'top5') market.items.filter(product => product.rank <= 5).forEach(product => { flags[`${market.id}:${product.name}`] = true; });
      if (action === 'selected') showSelectedOnly = !showSelectedOnly;
      if (action === 'clear') {
        market.items.forEach(product => { delete flags[`${market.id}:${product.name}`]; });
        showSelectedOnly = false;
      }
      saveFlags();
      renderMarketItems();
      return;
    }
    const button = event.target.closest('[data-flag]');
    if (!button) return;
    const key = button.dataset.flag;
    if (flags[key]) delete flags[key]; else flags[key] = true;
    saveFlags();
    renderMarketItems();
  });
})();
