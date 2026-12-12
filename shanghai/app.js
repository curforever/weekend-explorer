/* Keep demo journals separate from the personal application. */
(() => {
  'use strict';
  const C = window.OutingCore;
  const T = window.OutingTrip;
  const data = window.OutingCatalog;
  const cards = data.cards;
  const KEY = 'curforever.weekend-explorer.outing.v1';
  const app = document.querySelector('#app');
  const sheet = document.querySelector('#sheet');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  let journal = C.emptyJournal(), selected = null, toastTimer, draftPhoto = '', photoBusy = false;
  let detailReturn = history.state?.outingDetailReturn === '#mine' ? '#mine' : '#draw';
  const failedPhotos = new Set();
  const Review=window.OutingJournalReview;
  let loadWarning='', snapshot, selection=0;
  function readJournal(){
    snapshot=undefined;
    try{
      snapshot=localStorage.getItem(KEY);
      journal=snapshot===null?C.emptyJournal():Review.decode(snapshot,cards,C);
      loadWarning='';
    }catch{
      journal=C.emptyJournal();
      loadWarning=snapshot===undefined?'浏览器存储不可用，暂时无法保存或恢复。':'本机记录无法完整读取。原数据已保留，请从记录设置导出原始备份。';
    }
  }
  readJournal();
  function problem(text){
    const field=sheet.open&&sheet.querySelector('#form-error,#import-error');
    if(field)field.textContent=text;
    else toast(text);
    return false;
  }
  function unchanged(){
    if(snapshot===undefined)return problem(loadWarning);
    if(localStorage.getItem(KEY)!==snapshot)return problem('其他页面已更新记录，请重新核对后再操作。');
    return true;
  }
  function save(next) {
    if(loadWarning)return problem(loadWarning);
    try{
      const text=JSON.stringify(next);
      if(!unchanged())return false;
      localStorage.setItem(KEY,text);snapshot=text;journal=next;loadWarning='';return true;
    }catch{return problem('本机存储空间不足或被禁用。原记录未改动，请先导出备份。')}
  }
  function toast(message) { const el = document.querySelector('#toast'); el.textContent = message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 3500); }
  function photoHtml(card, cls = 'photo-wrap', thumb = false) {
    const failed = failedPhotos.has(card?.photo?.path);
    const localPath = card?.photo?.path.replace('assets/card-photos/', thumb ? 'assets/card-thumbs/' : 'assets/card-photos/');
    const hd = classic && !thumb && card?.photo?.hdPath ? ` srcset="./${esc(card.photo.hdPath)} 1x"` : '';
    const image = card?.photo && !failed ? `<img src="./${esc(localPath)}"${hd} decoding="async" data-photo-id="${card.id}" data-photo-key="${esc(card.photo.path)}" alt="${esc(photoSubject(card,card.photo))}历史实拍" style="object-position:${esc(card.photo.position || '50% 50%')}" ${cls === 'photo-wrap' ? 'fetchpriority="high"' : ''}>` : `<div class="no-photo">${icon('pin')}<b>${esc(card?.name || '下一站，还未揭晓')}</b><p>${failed ? '照片加载失败，翻面仍可看玩法。' : '暂未收录这处的实拍'}</p></div>`;
    return `<div class="${cls}">${cls === 'detail-image' && card?.photo && !failed ? `<button class="photo-preview" data-action="photo" data-id="${card.id}" aria-label="查看${esc(card.name)}完整照片">${image}<span class="photo-preview-label">${icon('expand')}</span></button>` : image}${cls === 'photo-wrap' ? `<span class="photo-label">${card ? `${esc(card.district || '门店待确认')} / ${T.scene(card)}` : 'YOUR NEXT LITTLE ADVENTURE'}</span>` : ''}</div>`;
  }
  function photoDate(p,compact=false) {
    if(p.capturedAt)return compact?p.capturedAt.slice(0,7).replace('-','.')+' 实拍':p.capturedAt.slice(0,10)+' 拍摄';
    if(p.uploadedAt)return compact?p.uploadedAt.slice(0,7).replace('-','.')+' 上传':p.uploadedAt+' 上传，拍摄日期未记录';
    if(p.capturedBefore)return compact?'历史实拍':'拍摄于 '+p.capturedBefore+' 之前，具体日期未记录';
    return compact?'历史实拍':'拍摄日期未记录';
  }
  const photoSubject=(card,p)=>p.stop?'顺路可选 · '+p.stop:p.file&&p.label?(card.book?.name||card.name)+' · '+p.label:p.place||card.name;
  function photoCredit(card) {
    const p = card.photo;
    if (!p) return '<p class="photo-credit">没有许可明确的地点实拍。到访后可以留下你自己的照片。</p>';
    return `<div class="photo-credit"><p>${esc(p.author)} · ${esc(p.license)}</p><p class="photo-date">${esc(photoDate(p))} · 非今日现场</p><details class="photo-provenance"><summary>照片说明与来源</summary><p>${esc(p.note)}</p><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">查看实拍来源 ↗</a>${p.licenseUrl ? ` · <a href="${esc(p.licenseUrl)}" target="_blank" rel="noopener">许可条款 ↗</a>` : ''}</details></div>`;
  }
  function purposeEvidence(card) {
    if (!card.picksCheckedAt) return '';
    return `<details class="dialog-section purpose-evidence"><summary>这几项怎么选的？</summary><p>目标核对：${esc(card.picksCheckedAt)}。${esc(card.reviewNote)}</p>${card.evidence.map(e => `<p><a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.label)} ↗</a></p>`).join('')}</details>`;
  }
  function favoriteButton(card) { const saved = journal.favorites.includes(card.id); return `<button class="heart-button ${saved ? 'saved' : ''}" data-action="favorite" data-id="${card.id}" aria-label="${saved ? '取消收藏' : '收藏'}${esc(card.name)}" aria-pressed="${saved}">${icon('star')}</button>`; }
  const skyline = `<svg class="bund" aria-hidden="true" viewBox="0 0 190 98" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">
    <circle cx="120" cy="47" r="29" fill="var(--sun)" stroke="none"/>
    <g class="river-line">
      <path d="M1 84H189M23 89h35m9 0h68m10 0h29M55 94h40m10 0h9"/>
      <path d="M6 84V72h9v-5h11v17m-7-13v8m3-8v8m7 5V60h4v-3h3v-9h4v9h3v3h4v24m-14-20h10m-10 4h10m-10 4h10m-10 4h10m6 8V68h7v16"/>
      <path d="M57 84l11-19m-6 19 9-17m3 0 9 17m-5-19 10 19M69 54l1-23m4 0 1 23m-3-1V31m0-9V5m-1 17V14h2v8"/>
      <circle cx="72" cy="60" r="7"/><circle cx="72" cy="27" r="4.5"/>
      <path d="M65 60h14m-11-33h8m12 57V53h7v31m4 0V35l12-13v62m-9-49 6-6v6h-6Zm13 49V56h3v-7h3v-7h2v-7h2v-6l2 6h2v7h2v7h3v7h3v28m-14-38v32m5-32v32M141 84c1-22 10-45 4-71l11-6c10 32 1 49 6 77m-16-68 10-6m-13 60q12-25 13-60M168 84V64h8v7h7v13"/>
    </g>
  </svg>`;
  function detailGallery(card, album) {
    const number = n => String(n).padStart(2,'0');
    return `<div class="gallery-window">
      ${photoHtml(card,'detail-image')}
      ${album.length > 1 ? `<div class="gallery-controls">
        <span class="frame-count" aria-live="polite"><b>01</b> / ${number(album.length)}</span>
        <button data-shift="-1" aria-label="上一张照片">${icon('arrow')}</button>
        <button data-shift="1" aria-label="下一张照片">${icon('arrow')}</button></div>` : ''}
    </div>
    <div class="gallery-index">
      ${album.length > 1 ? `<div class="contact-strip" role="group" aria-label="地点相册">${album.map((p,i)=>
        `<button data-slide="${i}" aria-label="查看第 ${i+1} 张照片" aria-pressed="${i===0}"><img alt="" src="./${esc(p.path.replace('/card-photos/','/card-thumbs/'))}"></button>`
      ).join('')}</div>` : ''}
      <span class="film-colors" aria-label="照片取色"></span>
    </div>
    <details class="film-credits"><summary>实拍档案与来源</summary>
      ${album.map(p=>`<p><strong>${esc(photoSubject(card,p))}</strong> · ${esc(p.author)} · ${esc(photoDate(p))}<br>
        <a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">原图出处</a> · ${p.licenseUrl ? `<a href="${esc(p.licenseUrl)}" target="_blank" rel="noopener">${esc(p.license)}</a>` : esc(p.license)}<br>${esc(p.note)}</p>`).join('')}
    </details>`;
  }
  function bindGallery(card,album) {
    if(!album.length) return;
    const host = app.querySelector('.detail-visual');
    const slides = host.querySelectorAll('[data-slide]');
    const count = host.querySelector('.frame-count b');
    const frame = host.querySelector('.gallery-window');
    let current = 0;
    function select(i) {
      const p = album[i];
      if (i !== current) {
        const old = host.querySelector('.detail-image');
        const previous = old.querySelector('img');
        old.outerHTML = photoHtml({...card,photo:p},'detail-image');
        const preview = host.querySelector('.photo-preview');
        if(preview) preview.dataset.index = i;
        // Keep the last decoded frame in place until the new photo is ready.
        const image = preview?.querySelector('img');
        if (previous && image && previous.naturalWidth && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
          previous.className = 'frame-fade';
          previous.alt = '';
          previous.removeAttribute('data-photo-id');
          image.after(previous);
          image.decode().then(() => {
            if (!previous.isConnected) return;
            const fade = previous.animate([{opacity:1},{opacity:0}],{duration:330,easing:'ease-out',fill:'forwards'});
            fade.onfinish = () => previous.remove();
          }).catch(()=>previous.remove());
        }
        slides.forEach((s,n)=>s.setAttribute('aria-pressed', n===i));
        count.textContent = String(i+1).padStart(2,'0');
        current=i;
      }
      host.querySelector('.film-colors').innerHTML = p.palette.map(hex=>`<i style="background:${esc(hex)}"></i>`).join('');
      host.querySelector('summary').textContent = (p.capturedAt?p.capturedAt.slice(0,10)+' 实拍':photoDate(p,true))+' · 照片来源与许可';
      if(!classic && location.hash==='#guide/'+card.id){
        guideFrame={id:card.id,index:i};
        history.replaceState({...history.state,outingFrame:guideFrame},'');
        book.retainFrame(card.id,i);
      }
    }
    const entry=guideFrame?.id===card.id && album[guideFrame.index]?guideFrame.index:0;
    select(entry);
    if(album.length<2) return;
    const shift = d => select((current+d+album.length)%album.length);
    host.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if (b?.dataset.shift) shift(Number(b.dataset.shift));
      if (b?.dataset.slide!=null) select(Number(b.dataset.slide));
    });
    host.addEventListener('keydown',e=>{
      if (!['ArrowLeft','ArrowRight'].includes(e.key) || !e.target.closest('button')) return;
      e.preventDefault();
      const preview=e.target.closest('.photo-preview');
      shift(e.key==='ArrowLeft'?-1:1);
      if (preview) frame.querySelector('.photo-preview')?.focus({preventScroll:true});
      else if (e.target.closest('[data-slide]')) slides[current].focus({preventScroll:true});
    });
    let start;
    frame.addEventListener('pointerdown',e=>{
      start=null;
      if(e.isPrimary && !e.button && e.target.closest('.photo-preview')) start={x:e.clientX,y:e.clientY,id:e.pointerId};
    });
    frame.addEventListener('dragstart',e=>e.preventDefault());
    frame.addEventListener('pointercancel',()=>{start=null;});
    frame.addEventListener('pointerup',e=>{
      if(start?.id!==e.pointerId) return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      start=null;
      if(Math.abs(dx)>Math.max(35,Math.abs(dy)*1.3)) shift(dx<0?1:-1);
    });
  }
  function renderDetail(id) {
    const card = cards.find(c => c.id === id);
    if (!card) { location.hash = '#draw'; return; }
    const album = window.OutingFeed.photos(card);
    const checks = journal.checks[id] || [];
    const back = detailReturn === '#mine' ? '返回我的' : !classic ? '回到漫游' : detailReturn === '#draw/result' ? '返回本次抽签' : '回到抽签';
    if(!card.available){
      app.innerHTML=`<section class="detail-page pending-guide">
        <div class="place-nav"><a class="back-button" href="${detailReturn}">${icon('arrow')}${back}</a></div>
        <div class="detail-copy"><header class="place-title long-title"><h1>${esc(card.name)}</h1>${skyline}</header>
        <aside class="walk-note">${icon('note')}<span>${esc(card.warning)} 已有个人记录会保留，暂不提供路线和预算。</span></aside>
        </div></section>`;
      return;
    }
    const info = T.plan(card);
    const walk=card.book?.walk||card.steps.map(text=>['',text]);
    const intro=`
          <header class="place-title ${card.name.length>6?'long-title':card.name.length===6?'six-title':''}">
            <h1>${esc(card.name)}</h1>
            <p>${esc(card.tagline)}</p>
            ${skyline}
          </header>
          <div class="trip-line">
            <span>${icon('train')}${esc(card.book?.station||info.estimate||'请核对目的地')}</span>
            <span title="${esc(info.timeNote)}">${icon('clock')}${esc(info.duration)}</span>
            <span>${icon('wallet')}${esc(info.budget)}</span>
          </div>
          <div class="destination-line">${icon('pin')}
            <strong>${esc(info.destination)}</strong>
            <button data-action="copy" data-id="${id}" aria-label="复制地图关键词" title="复制后，在高德或微信地图搜索">${icon('copy')}复制</button>
          </div>
          <div class="trip-brief">
            <small>${esc(info.timeNote)}，预算不含交通费</small>
            ${info.access&&info.access!==card.book?.station?'<p>'+esc(info.access)+'</p>':''}
            <p class="brief-cue">${esc(info.cue)}</p>
          </div>`;
    app.innerHTML = `<section class="detail-page">
      <div class="place-nav">
        <a class="back-button" href="${detailReturn}">${icon('arrow')}${back}</a>
        <span>${icon('pin')}${esc(card.district||'门店待确认')}<i></i>${T.scene(card)}</span>
      </div>
      <div class="detail-grid${album.length?'':' text-guide'}">
        ${album.length?`<div class="detail-visual">${detailGallery(card,album)}</div>`:
          `<div class="detail-copy text-intro"><div class="guide-type">文字攻略<span>${esc(card.book?.tab||card.tags[0])}</span></div>${intro}</div>`}
        <div class="detail-copy">
          ${album.length?intro:''}
          <div class="walk-heading"><h2>漫游清单</h2>
            <span aria-live="polite"><b>${checks.length}</b> / ${walk.length}</span>
          </div>
          <ol class="checklist">${walk.map(([title,text],i)=>{
            const checked=checks.includes(i);
            return `<li><button class="check-item ${checked?'checked':''}" data-action="check" data-id="${id}" data-index="${i}" aria-pressed="${checked}">
              <span class="step-number" aria-hidden="true">0${i+1}</span><span class="check-text">${title?`<strong>${esc(title)}</strong>`:''}${esc(text)}</span>
              <span class="check-box">${icon('check')}</span>
            </button></li>`;
          }).join('')}</ol>
          <aside class="walk-note">${icon('note')}<span>${esc(card.warning)}</span></aside>
          <div class="detail-buttons">
            <button class="primary" data-action="visit" data-id="${id}">${icon('stamp')}我去过了，盖个章</button>
            ${favoriteButton(card)}
          </div>
          <details class="trip-note">
            <summary>出行参考与资料来源</summary>
            ${card.book?.note?`<p>${esc(card.book.note)}</p>`:''}
            <p>行程和预算为建议值。勾选按步骤序号保留，路线更新后请核对。勾选不会自动记录到访。</p>
            <p>攻略整理于 ${esc(card.verifiedAt)}，非实时信息，价格、营业和预约请在出发前复核。
              </p><div class="guide-sources">${(card.book?.references || [{url:card.sourceUrl,label:'查看资料来源'}]).filter(r=>/^https?:/.test(r.url)).map(r=>`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.label)} ↗</a>`).join(' ')}</div>
          </details>
          ${purposeEvidence(card)}${groceryHtml(card)}
        </div>
      </div>
    </section>`;
    app.querySelector('.trip-brief').after(T.slip(card));
    bindGallery(card,album);
  }
  function groceryHtml(card) {
    const products = data.products[card.grocery] || [];
    if (!products.length) return '';
    return `<details class="dialog-section"><summary class="text-button">顺手买什么？看 5 件参考单品</summary>${products.map(p => `<div class="product-row">${p.image ? `<img src="./${esc(p.image)}" alt="${esc(p.name)}包装" loading="lazy">` : ''}<div><strong><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.name)} ↗</a></strong><p>${esc(p.price || '价格以门店为准')}</p></div></div>`).join('')}<p class="info-note">点击商品名可查看参考来源。价格和库存请以门店为准。</p></details>`;
  }
  const geography = window.OutingMap;
  function mapHtml(stats) {
    const counts = Object.fromEntries(geography.regions.map(r => [r.name, stats.visitedIds.filter(id => cards.find(c => c.id === id)?.district === r.name).length]));
    return `<div class="stamp-book"><div class="map-heading"><span>上海 · 我的足迹</span><span class="map-progress">${stats.districts} / 16 区</span></div>
      <div class="stamp-grid" role="group" aria-label="各区到访记录">${geography.regions.map(r => `<button class="stamp-cell ${counts[r.name]?'visited':''}" data-action="district" data-district="${r.name}" aria-label="${r.name}，去过${counts[r.name]}个地点">
      <span>${r.label}</span><small>${counts[r.name]?counts[r.name]+' 处':'未到访'}</small></button>`).join('')}</div>
      <p class="stamp-tip">点击区名查看到访记录 · 手动记录，仅存本机</p></div>`;
  }
  function renderMine() {
    const s = C.stats(journal, cards);
    const memories = journal.visits.slice().reverse().slice(0, 6);
    const prints = memories.map(v => {
      const c = cards.find(c => c.id === v.cardId);
      const localPhoto=v.photo.startsWith('data:image/jpeg;')?v.photo:'';
      return `<a class="memory-print" href="#card/${v.cardId}">${localPhoto || c.photo ? `<img src="${esc(localPhoto || './' + c.photo.path.replace('assets/card-photos/','assets/card-photos/'))}" alt="${esc(localPhoto ? '我的到访照片' : c.name + '参考实拍，非我的照片')}" loading="lazy">` : '<span class="memory-empty"></span>'}<b>${esc(c.name)}</b><small>${esc(v.date || '日期未记')}${!localPhoto && c.photo ? ' / 地点参考图' : ''}</small></a>`;
    }).join('');
    app.innerHTML = `<section class="my-page"><div class="page-heading"><h1>我的出门相册</h1><button class="round-button" data-action="settings" aria-label="记录与设置">⋯</button></div><div class="mine-grid"><div>${mapHtml(s)}<div class="stats-bar"><div class="stat"><strong>${s.places}</strong><p>去过</p></div><div class="stat"><strong>${s.districts}</strong><p>点亮的区</p></div><div class="stat"><strong>${s.outings}</strong><p>次出门</p></div></div><div class="my-links"><button class="outline-button" data-action="favorites">${icon('star')}想去清单 ${journal.favorites.length}</button></div></div><div class="milestone-column"><div class="section-label">留下的片刻</div>${prints ? `<div class="memory-gallery">${prints}</div>` : '<p class="empty-note">还没有足迹。<br>到访后记一张照片，这里就是你的相册。</p>'}${s.milestones.length ? `<details class="mine-footer"><summary>里程碑 ${s.milestones.length}</summary>${s.milestones.map(m => `<div class="milestone"><time>${m.date || '日期未记'}</time><h3>${esc(m.title)}</h3><p>${esc(m.subtitle)}</p></div>`).join('')}</details>` : ''}${memories.length ? `<details class="mine-footer"><summary>管理到访记录</summary>${historyHtml(journal.visits.slice().reverse())}</details>` : ''}<p class="info-note">仅保存在此浏览器，可在设置中导出备份。</p></div></div></section>`;
  }
  function historyHtml(visits) {
    return visits.map(v => { const card = cards.find(c => c.id === v.cardId); return `<div class="history-row"><a class="stamp" href="#card/${v.cardId}">去过</a><div class="history-text"><time>${v.date || '日期未记录'}</time><a href="#card/${v.cardId}"><h3>${esc(card.name)}</h3></a>${v.note ? `<p>${esc(v.note)}</p>` : ''}</div>${v.photo.startsWith('cloud://') ? '<span class="info-note">旧云端引用</span>' : v.photo ? `<img class="record-photo" src="${esc(v.photo)}" alt="我的到访照片">` : ''}<button class="history-delete" data-action="delete-visit" data-id="${esc(v.id)}" aria-label="删除这次${esc(card.name)}到访">删除</button></div>`; }).join('');
  }
  const F = window.OutingFeed;
  const url = new URL(location.href);
  const requested = url.searchParams.get('place');
  const classic = url.searchParams.has('classic') || !data.edition;
  // City book and classic feed have the same local keys, but only one keyboard listener.
  const feed = classic ? window.createOutingFeed({ cards, app, esc, icon, photoHtml, favoriteButton, openSheet, onSelect: card => { selected = card; } }) : null;
  let guideFrame = history.state?.outingFrame || null, recentWarning = false;
  function getRecent() {
    try { return F.cleanHistory(JSON.parse(localStorage.getItem(F.HISTORY_KEY) || '[]'),cards); }
    catch { recentWarning=true; return []; }
  }
  // Rapid swipes still update the journal immediately. Coalesce replaceState
  // calls so fast keyboard browsing cannot crowd out a real tab navigation.
  let addressJob=null,addressTimer=0,lastAddress=-Infinity;
  function flushAddress(){
    clearTimeout(addressTimer);addressTimer=0;
    const job=addressJob;addressJob=null;
    if(!job||location.href!==job.from||job.to===job.from)return;
    history.replaceState(history.state,'',job.to);
    lastAddress=performance.now();
  }
  window.addEventListener('pagehide',flushAddress);
  document.querySelector('.tabbar').addEventListener('click',flushAddress,true);
  function record(card) {
    const recent=getRecent();
    if(!recentWarning) {
      try { localStorage.setItem(F.HISTORY_KEY,JSON.stringify(F.remember(recent,card.id,cards))); }
      catch { recentWarning=true;toast('无法保存浏览历史，仍可继续翻看。'); }
    }
    if(location.hash.startsWith('#card/') || new URL(location.href).searchParams.has('place')) {
      const dst=new URL(location.href);
      dst.searchParams.delete('place');
      dst.hash='#card/'+card.id;
      addressJob={from:location.href,to:dst.href};
      const pause=500-(performance.now()-lastAddress);
      if(pause<=0)flushAddress();
      else if(!addressTimer)addressTimer=setTimeout(flushAddress,pause);
    }
  }
  function clearRecent(){
    try { localStorage.removeItem(F.HISTORY_KEY);recentWarning=false;return true; }
    catch { toast('清除历史失败，请检查浏览器存储权限。');return false; }
  }
  function setFavorite(id) {
    const favorites = journal.favorites.includes(id) ? journal.favorites.filter(i => i !== id) : [...journal.favorites,id];
    return save({...journal,favorites});
  }
  function showGuide(id, index=0) {
    guideFrame={id,index}; location.hash='#guide/'+id;
  }
  const book = !classic && window.createCityBook({
    cards:cards.map(c=>({...c,fullName:c.name,...c.book,photos:F.photos(c)})),
    startId:requested||getRecent()[0]?.id||'new-fuxing',
    getJournal:()=>journal,record,getRecent,clearRecent,setFavorite,showGuide,photoDate,flushAddress
  });
  const bookStart = !classic && requested && cards.find(c=>c.id===requested&&!c.photo);
  if(bookStart){
    url.searchParams.delete('place');
    url.hash='#guide/'+bookStart.id;
    history.replaceState(history.state,'',url.href);
  }
  const discovery = window.createDiscoveryLibrary({openSheet,esc,classic});
  function render() {
    const hash = location.hash || '#draw', mine = hash === '#mine', guide = hash.startsWith('#guide/');
    const id = guide ? hash.slice(7) : hash.startsWith('#card/') ? hash.slice(6) : '';
    const target = cards.find(c=>c.id===id);
    const detail = guide || !!id && (classic || !target?.photo || !target.available);
    const reading = !classic && !mine && !detail;
    document.body.classList.toggle('reading', reading);
    if (reading) { app.replaceChildren(); book.show(id); }
    else if (book) book.hide();
    const mineContext = mine || (detail && detailReturn === '#mine');
    app.dataset.page = mine ? 'mine' : detail ? 'detail' : 'draw';
    document.querySelector('#tab-draw').setAttribute('aria-current', mineContext ? 'false' : 'page');
    document.querySelector('#tab-mine').setAttribute('aria-current', mineContext ? 'page' : 'false');
    const topAction = document.querySelector('.preview-badge');
    const browsing = !mine && !detail;
    topAction.classList.toggle('history-icon', browsing);
    topAction.hidden = mine;
    topAction.dataset.action = browsing ? 'browse-history' : 'settings';
    topAction.setAttribute('aria-label', browsing ? '浏览历史' : '本机记录与设置');
    topAction.innerHTML = browsing ? icon('history') + '<span class="wide-label">浏览历史</span>' : '记录设置';
    if (reading) return;
    if (mine) { renderMine();
      if(data.edition)app.querySelector('.my-links').insertAdjacentHTML('beforeend','<a class="outline-button" href="pocket.html" download="上海出门签-随身攻略.html" title="保存可离线查阅的全部路线，不含个人记录">下载随身攻略</a>');
      app.querySelector('.my-links').insertAdjacentHTML('beforeend', classic ? '<a class="outline-button" href="./index.html#draw">城市漫游</a>' : '<a class="outline-button" href="?classic=1#draw">经典翻签</a>'); app.querySelector('.my-links').insertAdjacentHTML('beforeend', '<button class="outline-button" data-action="library">去处线索库 '+window.OutingLibrary.total+'</button>'); }
    else if (detail) renderDetail(id); else feed.render();
  }
  function openSheet(title, body) {

    selection++;
    document.querySelector('#sheet-content').innerHTML = `<div class="sheet-heading"><h2>${title}</h2><button class="close-button" data-action="close" aria-label="关闭">${icon('close')}</button></div>${body}`;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop=0;
  }
  sheet.addEventListener('close',()=>{
    if(sheet.open)return;
    selection++;draftPhoto='';photoBusy=false;
  });
  function visitSheet(id) {
    const card = cards.find(c => c.id === id); draftPhoto = ''; photoBusy = false;
    openSheet('给这次出门，盖个章。', `<p class="sheet-copy">${esc(card.name)} · 日期、短评、照片都可以留空。</p><form id="visit-form" data-id="${id}"><div class="fields"><div class="field full"><label for="visit-date">哪天去的？</label><input id="visit-date" name="date" type="date" value="${C.today()}" max="${C.today()}"></div><div class="field full"><label for="visit-note">留一句自己的感受</label><textarea id="visit-note" name="note" maxlength="120" placeholder="例如：下次还想来，只逛超市就很满足。"></textarea></div><div class="field full"><label>留一张自己的照片（可选）</label><label class="upload" for="visit-photo" id="photo-label">＋ 选一张照片 · 压缩后仅存本机</label><input id="visit-photo" type="file" accept="image/*" hidden></div></div><p class="form-error" id="form-error" role="alert"></p><button class="primary dialog-section" type="submit">记录这次到访 ${icon('check')}</button></form>`);
  }
  function settingsSheet() {
    openSheet('记录与设置',`<p class="sheet-copy">收藏、到访、清单和照片只存在此浏览器。换设备或清除网站数据前，请先导出备份。浏览历史单独保留。</p>
      <p class="form-error" id="import-error" role="alert">${esc(loadWarning)}</p>
      <div class="settings-actions">
        <button class="outline-button" data-action="backup">备份与恢复</button>
        <button class="outline-button danger" data-action="clear">删除此浏览器的收藏与足迹</button>
      </div><p class="info-note">导入前可核对差异。备份含个人短评和照片，请妥善保管。</p>`);
  }
function setupOutingBackup() {
  const {register,assert,map,fields,string,list} = LocalTransfer;
  const byId = new Map(cards.map(c => [c.id,c]));
  const select = ([local]) => {
    const {favorites,visits,checks} = local || C.emptyJournal();
    return {favorites,visits,checks};
  };
  function validate(data) {
    assert(fields(data,'favorites visits checks') && list(data.favorites,x => byId.has(x)));
    assert(list(data.visits, v => fields(v,'id cardId date note photo createdAt') && byId.has(v.cardId)
      && string(v.id,100) && /^[a-z0-9_-]+$/i.test(v.id) && string(v.date,10) && (!v.date || (C.validDate(v.date) && v.date <= C.today()))
      && string(v.note,120) && string(v.photo,300000) && (!v.photo || /^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+={0,2}$/i.test(v.photo))
      && string(v.createdAt,35) && Number.isFinite(Date.parse(v.createdAt)), 10000),
      '到访记录有误，或合并后超过 10000 条。未写入。');
    assert(new Set(data.visits.map(v=>v.id)).size === data.visits.length,'到访记录编号重复，未写入。');
    assert(map(data.checks) && Object.entries(data.checks).every(([key, values]) => byId.has(key)
      && list(values, v => Number.isInteger(v) && v>=0 && v<byId.get(key).steps.length)));
  }
  function merge(next,input,d) {
    next.favorites = d.mergeSet('想去清单',next.favorites,input.favorites);
    for (const [key, values] of Object.entries(input.checks)) {
      if (values.length) next.checks[key]=d.mergeSet(byId.get(key).name+' · 已完成',next.checks[key]||[],values);
    }
    const index = new Map(next.visits.map((v,i)=>[v.id,i]));
    let count = 0;
    for (const v of input.visits) {
      if (!index.has(v.id)) { next.visits.push(v); count++; continue; }
      const i = index.get(v.id);
      d.decide('到访记录 · '+byId.get(v.cardId).name,next.visits[i],v,value=>{next.visits[i]=value;},
        x=>[byId.get(x.cardId).name,x.date,x.note||'无笔记',x.photo?'含照片':'无照片'].join(' · '));
    }
    d.add('到访记录',count);
  }
  return register({id:'shanghai',title:'上海出门签',keys:[KEY],
    scope:'包含想去清单、到访日期、笔记、照片和步骤勾选。收藏合并去重，浏览历史和筛选设置留在本机。',
    select, validate, merge, inspect:checkImportPhotos,
    prepare:(model,[local]) => [{...C.emptyJournal(),...local,...model}]
  });
}
const outingBackup = setupOutingBackup();

  async function checkImportPhotos(next,current) {
    // Only inspect local JPEGs from the chosen backup. Some decoders silently
    // render the upper half of a truncated photo, so also check for an end marker.
    for(const [i,visit] of next.visits.entries()){
      if(!current())return;
      if(!visit.photo?.startsWith('data:image/jpeg;base64,'))continue;
      try{
        const photo=new Image();
        photo.src=visit.photo;
        await photo.decode();
        if(!atob(visit.photo.split(',')[1]).includes('\xff\xd9'))throw new Error();
      }catch{
        throw new Error('第 '+(i+1)+' 次到访的照片残缺或无法读取。请重新导出备份。');
      }
    }
  }
  async function compress(file) {
    if (file.size > 20 * 1024 * 1024 || !file.type.startsWith('image/')) throw new Error('请选择 20MB 以内的图片');
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1,Math.round(bitmap.width * ratio)); canvas.height = Math.max(1,Math.round(bitmap.height * ratio));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    let quality = .72, result = canvas.toDataURL('image/jpeg', quality);
    while (result.length > 220000 && quality > .25) { quality -= .1; result = canvas.toDataURL('image/jpeg', quality); }
    if (result.length > 280000) throw new Error('照片压缩后仍偏大，请选择小一点的图片');
    return result;
  }
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]'); if (!button) return;
    const { action, id } = button.dataset;
    if (action === 'close') sheet.close();
    else if (action === 'photo') {
      const source = cards.find(c => c.id === id);
      const card = { ...source, photo: window.OutingFeed.photos(source)[Number(button.dataset.index || 0)] };
      if (!card?.photo || failedPhotos.has(card.photo.path)) { toast('照片暂时无法打开，玩法仍可查看'); return; }
      openSheet(card.name, `<div class="photo-dialog"><img src="./${esc(card.photo.hdPath || card.photo.path)}" data-photo-id="${card.id}" alt="${esc(photoSubject(card,card.photo))}完整实拍">${photoCredit(card)}</div>`);
    }
    else if (action === 'library') discovery.open();
    else if (action === 'browse-history') feed.showHistory();
    else if (action === 'restore-sign') { sheet.close(); feed.restore(id); }
    else if (action === 'clear-browse') feed.clear();
    else if (action === 'favorite') {
      const favorites = journal.favorites.includes(id) ? journal.favorites.filter(i => i !== id) : [...journal.favorites, id];
      if (save({ ...journal, favorites })) {
        const active = favorites.includes(id);
        for (const star of app.querySelectorAll('[data-action="favorite"]')) {
          star.classList.toggle('saved', active);
          star.setAttribute('aria-pressed', String(active));
          star.setAttribute('aria-label', (active ? '取消收藏' : '收藏') + cards.find(c => c.id === id).name);
        }
        toast(favorites.includes(id) ? '已放进想去清单 · 仅本机保存' : '已取消收藏'); }
    } else if (action === 'check') {
      const i = Number(button.dataset.index), list = journal.checks[id] || [];
      const checked = !list.includes(i);
      const next = checked ? [...list,i] : list.filter(v=>v!==i);
      if (save({ ...journal, checks: { ...journal.checks, [id]: next } })) {
        button.classList.toggle('checked',checked);
        button.setAttribute('aria-pressed',String(checked));
        app.querySelector('.walk-heading b').textContent = next.length;
      }
    } else if (action === 'copy') {
      const keyword = T.cleanKeyword(cards.find(c => c.id === id).keyword);
      try { await navigator.clipboard.writeText(keyword); toast('已复制，打开高德或微信地图搜索'); }
      catch { openSheet('复制目的地关键词', `<p class="sheet-copy">浏览器未允许自动复制，请长按或手动选择。</p><div class="field"><input readonly value="${esc(keyword)}" aria-label="目的地关键词"></div>`); }
    } else if (action === 'visit') visitSheet(id);
    else if (action === 'settings') settingsSheet();
    else if (action === 'favorites') openSheet(`想去清单 · ${journal.favorites.length}`, journal.favorites.length ? journal.favorites.map(id => { const c = cards.find(c => c.id === id); return `<a href="#card/${id}" data-action="close" class="history-row"><span class="stamp">想去</span><div class="history-text"><h3>${esc(c.name)}</h3><p>${esc(c.tagline)}</p></div>${icon('arrow')}</a>`; }).join('') : '<p class="empty-note">抽到喜欢的签，点星星放在这里。</p>');
    else if (action === 'district') {
      const visits = journal.visits.filter(v => cards.find(c => c.id === v.cardId)?.district === button.dataset.district).slice().reverse();
      openSheet(button.dataset.district + '的小小片刻', visits.length ? historyHtml(visits) : '<p class="empty-note">这里还没有你的印章。下次，有机会去看看。</p>');
    } else if (action === 'delete-visit') {
      if (confirm('删除这一次到访？同一地点的其他到访和收藏会保留。') && save({ ...journal, visits: journal.visits.filter(v => v.id !== id) })) { sheet.close(); render(); toast('这次到访已删除，可通过之前的导出备份恢复'); }
    } else if(action==='backup'){
      sheet.close(); outingBackup.open();
    } else if (action === 'clear') {
      if (confirm('删除此浏览器的收藏与足迹？浏览历史和还原副本保留，可另行移除。建议先导出备份。')) {
        try { if(!unchanged())return;localStorage.removeItem(KEY);readJournal();sheet.close();render();toast('已删除本机记录，浏览历史可单独清空。'); } catch { problem('删除失败，浏览器存储不可访问。'); }
      }
    }
  });
  document.addEventListener('submit', event => {
    if (event.target.id === 'visit-form') {
      event.preventDefault(); if (photoBusy) { document.querySelector('#form-error').textContent = '照片正在压缩，请稍等。'; return; }
      const form = event.target, values = Object.fromEntries(new FormData(form));
      try { const next = C.addVisit(journal, form.dataset.id, values.date, values.note, draftPhoto); if (save(next)) { sheet.close(); location.hash = '#mine'; render(); toast('已盖章 · 这次出门仅保存在本机'); } }
      catch (e) { document.querySelector('#form-error').textContent = e.message; }
    }
  });
  document.addEventListener('change', async event => {
    const input=event.target;
    if(input.id!=='visit-photo'||!sheet.contains(input)||!sheet.open)return;
    const file=input.files[0];if(!file)return;
    input.value='';
    const token=++selection;
    const current=()=>token===selection&&input.isConnected&&sheet.open;
    if(input.id==='visit-photo'){
      const label=sheet.querySelector('#photo-label');
      photoBusy=true;draftPhoto='';label.textContent='正在压缩照片…';
      try{
        const result=await compress(file);
        if(!current())return;
        draftPhoto=result;
        label.innerHTML='<img src="'+esc(result)+'" alt="所选到访照片预览"><span>已压缩 · 仅本机保存，点击可重选</span>';
      }catch(error){if(current())label.textContent=error.message}
      finally{if(current())photoBusy=false}
    }
  });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-action]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  document.addEventListener('error', e => {
    const id = e.target.dataset?.photoId, key = e.target.dataset?.photoKey || cards.find(c=>c.id===id)?.photo?.path;
    if (!id || !key || failedPhotos.has(key)) return;
    if (e.target.closest('.photo-dialog')) { sheet.close(); toast('完整照片暂时无法打开'); return; }
    if (e.target.hasAttribute('srcset')) { e.target.removeAttribute('srcset'); return; }
    failedPhotos.add(key); render();
  }, true);
  window.addEventListener('hashchange', event => {
    const from = new URL(event.oldURL).hash;
    const to = new URL(event.newURL).hash;
    if (to === location.hash && (to.startsWith('#card/')||to.startsWith('#guide/'))) {
      const remembered = history.state?.outingDetailReturn;
      if (['#mine', '#draw/result', '#draw'].includes(remembered)) detailReturn = remembered;
      else {
        if (to.startsWith('#guide/') || !from.startsWith('#card/')) detailReturn = from === '#mine' ? '#mine' : '#draw';
        history.replaceState({ ...history.state, outingDetailReturn: detailReturn }, '', location.href);
      }
    }
    if (sheet.open) sheet.close();
    render();
    window.scrollTo(0, 0);
    if(!document.body.classList.contains('reading'))app.focus({ preventScroll: true });
  });
  window.addEventListener('storage', e => {
    if(e.key!==KEY&&e.key!==null)return;
    readJournal();
    if(sheet.open&&!sheet.querySelector('#visit-form')){
      sheet.close();toast('其他页面已更改记录，请重新核对。');
    }
    if(book&&document.body.classList.contains('reading'))book.sync();
    else render();
    if(loadWarning)problem(loadWarning);
  });
  window.addEventListener('storage', e => { if (e.key === window.OutingFeed.HISTORY_KEY) { try { feed?.refreshHistory(JSON.parse(e.newValue || '[]')); } catch {} } });
  render(); if (loadWarning) toast(loadWarning);
})();
