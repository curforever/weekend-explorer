/* Optional research library. It never enters the curated draw deck by itself. */
window.createDiscoveryLibrary = function({openSheet,esc,classic=false}) {
  const L=window.OutingLibrary; let query='',limit=40;
  function results(){
    const result=L.search(query,limit), list=document.querySelector('#library-results');if(!list)return;
    document.querySelector('#library-count').textContent=result.total+' 条线索';
    list.innerHTML=result.places.map(p=>`<button class="library-row" data-library="place" data-id="${p.id}"><b>${esc(p.name)}</b><small>${esc(p.district)} / ${esc(p.category)}${p.cardId?' / 有玩法卡':''}</small></button>`).join('') || '<p class="empty-note">没找到，试试区名或地点名。</p>';
    document.querySelector('#library-more').hidden=result.places.length>=result.total;
  }
  function open(){
    openSheet('上海去处线索库',`<p class="browse-note">${L.total} 条公开地点线索，不是口碑 Top 榜。<br>部分名录较旧，营业、预约和评价需再核实。</p><div class="field"><label for="library-query">搜地点、区或类型</label><input id="library-query" type="search" value="${esc(query)}" placeholder="例如：宝山 公园"></div><p id="library-count" class="browse-note"></p><div id="library-results" class="library-results"></div><button id="library-more" class="text-button" data-library="more">再看 40 条</button>`);
    results();
  }
  document.addEventListener('input',e=>{if(e.target.id==='library-query'){query=e.target.value;limit=40;results();}});
  document.addEventListener('click',async e=>{
    const button=e.target.closest('[data-library]');if(!button)return;
    const action=button.dataset.library;
    if(action==='more'){limit+=40;results();}
    if(action==='back')open();
    if(action==='place'){
      const p=L.get(button.dataset.id);if(!p)return;const s=L.sources[p.source];
      openSheet(esc(p.name),`<button class="text-button" data-library="back">← 返回结果</button><p class="sheet-copy">${esc(p.district)} / ${esc(p.category)}</p><div class="field"><label for="library-keyword">复制后到高德搜索</label><input id="library-keyword" readonly value="${esc(p.name+' '+(p.address||p.district))}"></div><button class="text-button" data-library="copy">复制目的地关键词</button><p class="info-note">依据：${esc(s.kind)}公开资料。原文日期：${esc(s.date)}。<br>只确认出处，不等同于现时开放或好评保证。</p><a class="text-button" href="${esc(s.url)}" target="_blank" rel="noopener">查看原始来源 ↗</a>${p.cardId?`<p class="dialog-section"><a class="outline-button" href="#${classic?'card':'guide'}/${p.cardId}">看完整玩法</a></p>`:''}`);
    }
    if(action==='copy'){
      const input=document.querySelector('#library-keyword');input.select();
      try{await navigator.clipboard.writeText(input.value);button.textContent='已复制';}catch{button.textContent='请长按或手动复制上方文字';}
    }
  });
  return {open};
};
