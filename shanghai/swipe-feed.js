/* Real photo stack: one interactive card, two inert photos behind it. */
window.createOutingFeed = function({ cards, app, esc, icon, photoHtml, favoriteButton, openSheet, onSelect }) {
  const F = window.OutingFeed;
  const T = window.OutingTrip;
  let history = [], warning = '', lastRecorded = null, current = 0, flipped = false, timer, drag = null, busy = false;
  try { history = F.cleanHistory(JSON.parse(localStorage.getItem(F.HISTORY_KEY) || '[]'), cards); }
  catch { warning = '本机历史暂时不可读，本次仍可浏览'; }
  const url = new URL(location.href);
  const requested = url.searchParams.get('place');
  const start = cards.some(c=>c.id===requested && c.available && c.photo?.path) ? requested : history[0]?.id;
  if (requested) {
    url.searchParams.delete('place');
    window.history.replaceState(window.history.state, '', url.href);
  }
  const deck = F.createDeck(cards, start);
  // Keep the last place, then interleave the shuffled highlights with the rest of the city.
  const highlights = new Set(['route-sh-hp','walk-aquarium-lujiazui','new-ifc','spot-glass','new-thousandtrees','new-qiantan','new-gongqing','new-fuxing','new-taikoohui','corner-jiangwan','route-sh-jd']);
  const first = start && deck[0]?.id === start ? 1 : 0;
  const featured = deck.slice(first).filter(c=>highlights.has(c.id));
  const lead = featured.find(c=>['route-sh-hp','walk-aquarium-lujiazui','new-ifc'].includes(c.id));
  if (lead) featured.unshift(...featured.splice(featured.indexOf(lead),1));
  for (const [i,c] of featured.entries()) {
    deck.splice(deck.indexOf(c),1);
    deck.splice(first + (i < 3 ? i : 3*i-4),0,c);
  }
  function keypress(e) {
    if (!e.defaultPrevented) handleKeys?.(e);
  }
  let handleKeys;
  document.addEventListener('keydown', keypress);
  const photoIndices = new Map();
  let wheelLast = 0, wheelUntil = 0, wheelDistance = 0;
  const view = c => ({ ...c, photo: F.photos(c)[photoIndices.get(c.id) || 0] || null });
  const currentCard = () => deck[current];
  const motionPreference = matchMedia('(prefers-reduced-motion:reduce)');
  const reduced = () => motionPreference.matches;
  document.addEventListener('error', e => {
    if (e.target.tagName !== 'IMG' || !e.target.closest('.browse-row')) return;
    const fallback = document.createElement('span'); fallback.className = 'browse-placeholder'; fallback.textContent = '实拍暂缺';
    e.target.replaceWith(fallback);
  }, true);
  function record() {
    const card = currentCard(); if (!card || card.id === lastRecorded) return;
    lastRecorded = card.id; history = F.remember(history, card.id, cards);
    try { localStorage.setItem(F.HISTORY_KEY, JSON.stringify(history)); warning = ''; }
    catch { warning = '本次历史仅临时保留，未能写入本机'; }
  }
  const colors = card => card.photo?.palette?.length === 6 ? `<span class="photo-palette" aria-label="从这张照片提取的六种颜色">${card.photo.palette.map(c => `<i style="background:${esc(c)}"></i>`).join('')}</span>` : '';
  function albumPanel(card, album, index) {
    const info = T.plan(card);
    const thumbs = album.length > 1 ? album.map((p, i) =>
      `<button data-frame="${i}" aria-label="查看第 ${i+1} 张照片" aria-pressed="${index === i}">
        <img alt="" loading="lazy" src="./${esc(p.path.replace('/card-photos/', '/card-thumbs/'))}">
      </button>`).join('') : '';
    return `<section class="album-panel" aria-label="地点信息">
      <h1 aria-live="polite">${esc(card.name)}</h1>
      <p class="place-line">${icon('pin')}${esc(card.district)}<span>${T.scene(card)}</span></p>
      <p class="place-why">${esc(card.tagline)}</p>
      <div class="place-facts"><span>${esc(card.book?.station || info.estimate || '查看目的地')}</span>
        <span>${esc(info.duration)}</span><span>${esc(info.budget)}</span></div>
      ${thumbs ? `<div class="album-strip" role="group" aria-label="同地点照片">${thumbs}</div>` : ''}
      <div class="place-tools">
        <a href="#card/${card.id}">看看怎么玩</a>${favoriteButton(card)}
        <button data-action="photo" data-id="${card.id}" data-index="${index}">查看大图</button>
      </div>
      <div class="place-paging">
        <button data-place="-1" aria-label="上一个地点" title="上一个地点">${icon('arrow')}</button>
        <button data-place="1" aria-label="下一个地点" title="下一个地点">${icon('arrow')}</button>
        <span>上下键换地点${thumbs ? '，左右键看照片' : ''}</span>
      </div>
    </section>`;
  }
  let cancelMotion;
  function render(landedPhoto) {
    cancelMotion?.();
    clearTimeout(timer); drag = null; busy = false;
    if (!deck.length) { app.innerHTML = '<section class="feed-empty">地点暂未准备好，请稍后再来。</section>'; return; }
    record(); onSelect(currentCard());
    const card = currentCard(), album = F.photos(card);
    const info = T.plan(card), stops = card.book?.walk?.map(([name])=>name) || F.brief(card);
    let photoIndex = photoIndices.get(card.id) || 0;
    const adjacent = delta => deck[(current + delta + deck.length) % deck.length];
    const photo = (c,thumb=false) => photoHtml(view(c),'photo-wrap',thumb).replace('fetchpriority="high"', 'fetchpriority="high" draggable="false"');
    const under = offset => [2,1].filter(n => n < deck.length).map(n =>
      `<div class="stack-under depth-${n}">${photo(adjacent(offset+n),true).replace('fetchpriority="high"','fetchpriority="low"')}</div>`
    ).join('');
    const front = c => {
      const count = F.photos(c).length;
      return `<span class="gallery-stage">${photo(c)}${count > 1 ? `<span class="gallery-count" aria-live="polite">${(photoIndices.get(c.id)||0) + 1} / ${count}</span>` : ''}</span><span class="photo-caption"><span class="photo-name">${esc(c.name)}</span><span class="flip-caption">${icon("draw")}点击翻面看亮点</span>${colors(view(c))}</span>`;
    };
    app.innerHTML = `<section class="swipe-feed"><div class="photo-stack feed-reel" tabindex="0" role="region" aria-label="上下换地点，左右看照片，点击翻面" data-count="${deck.length}" data-photo-index="${photoIndex}">
      <div class="print-pile" aria-hidden="true">${under(0)}</div>
      <article class="stack-card feed-sign is-current" data-id="${card.id}">
        <div class="stack-turn ${flipped ? 'is-flipped' : ''}">
          <button class="stack-face stack-front" aria-label="翻面查看${esc(card.name)}" ${flipped ? 'inert' : ''}>
            ${front(card)}
          </button>
          <section class="stack-face stack-back" aria-label="${esc(card.name)}玩法" ${flipped ? '' : 'inert'}>
            <div class="back-top"><span>${esc(card.district)} / ${T.scene(card)}</span><button class="turn-back" aria-label="翻回照片">${icon('arrow')}照片</button></div>
            <div class="back-scroll"><h1>${esc(card.name)}</h1>
            <ul class="back-steps">${stops.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
            <p class="back-practical">${esc(card.book?.station || info.estimate || '查看目的地')}<span>${esc(info.budget)}</span></p>
            <p class="back-note">${esc(info.duration)} · ${esc(info.timeNote)}</p></div>
            <div class="feed-actions"><a class="feed-detail-link" href="#card/${card.id}">看看怎么玩 ${icon('arrow')}</a>${favoriteButton(card)}</div>
          </section>
        </div>
      </article></div>${albumPanel(card, album, photoIndex)}<p class="feed-hint">上下换地点${album.length > 1 ? '，左右看照片' : ''} · 点击翻面</p><p class="feed-warning" ${warning ? '' : 'hidden'}>${esc(warning)}</p></section>`;
    const reel = app.querySelector('.photo-stack'), face = reel.querySelector('.stack-card'), turn = reel.querySelector('.stack-turn');
    function warm(p) {
      if (!p || navigator.connection?.saveData) return;
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = './' + (p.hdPath || p.path.replace('/card-photos/', '/card-photos/'));
      image.decode().catch(() => {});
    }
    function warmAlbum() {
      if (album.length > 1) warm(album[(photoIndex+1)%album.length]);
      if (album.length > 2) warm(album[(photoIndex+album.length-1)%album.length]);
    }
    warmAlbum();
    if (deck.length > 1) {
      for (const d of [-1,1]) warm(view(deck[(current+d+deck.length)%deck.length]).photo);
    }
    let suppressClick = false;
    const valid = () => reel.isConnected && app.dataset.page === 'draw' && !document.querySelector('#sheet').open;
    function flip() {
      if (busy || !valid() || drag) return;
      flipped = !flipped; turn.classList.toggle('is-flipped', flipped);
      reel.querySelector('.stack-front').inert = flipped; reel.querySelector('.stack-back').inert = !flipped;
      (flipped ? reel.querySelector('.turn-back') : reel.querySelector('.stack-front')).focus({ preventScroll: true });
    }
    // Vertical motion owns both the paper print and the desktop place information.
    const panel = app.querySelector('.album-panel');
    const stage = face.querySelector('.gallery-stage');
    const pile = reel.querySelector('.print-pile');
    if (landedPhoto) stage.firstElementChild.replaceWith(landedPhoto);
    let pending = null;
    const show = (el, transform, opacity, duration) => {
      el.style.transition = duration ? 'transform ' + duration + 'ms cubic-bezier(.2,.7,.22,1),opacity ' + duration + 'ms ease' : 'none';
      el.style.transform = reduced() ? '' : transform;
      el.style.opacity = opacity;
    };
    function resetMotion() {
      if (!pending) return;
      pending.animations?.forEach(a => a.cancel());
      pending.nextPile?.remove();
      pile.style.opacity = '';
      reel.classList.remove('changing-place');
      pending.print.remove();
      pending.info?.remove();
      for (const el of [face,panel,stage.firstElementChild]) {
        el.style.removeProperty('transform');
        el.style.removeProperty('opacity');
        el.style.removeProperty('transition');
      }
      pending = null;
      panel.inert = false;
    }
    function prepare(axis, delta) {
      if (pending?.axis === axis && pending.delta === delta) return;
      resetMotion();
      const print = document.createElement('div');
      print.inert = true;
      let info, nextPile;
      if (axis === 'y') {
        const next = adjacent(delta);
        print.className = 'incoming-print stack-front';
        print.dataset.id = next.id;
        print.innerHTML = front(next);
        nextPile = pile.cloneNode(false);
        nextPile.innerHTML = under(delta);
        pile.after(nextPile);
        face.before(print);
        reel.classList.add('changing-place');
        const template = document.createElement('template');
        template.innerHTML = albumPanel(next,F.photos(next),photoIndices.get(next.id)||0);
        info = template.content.firstElementChild;
        info.classList.add('incoming-info');
        info.inert = true;
        info.removeAttribute('aria-label');
        info.querySelector('h1').removeAttribute('aria-live');
        panel.after(info);
        panel.inert = true;
      } else {
        print.className = 'incoming-frame';
        print.innerHTML = photoHtml({...card, photo:album[(photoIndex + delta + album.length) % album.length]});
        stage.append(print);
      }
      pending = { axis, delta, print, info, nextPile, progress: 0 };
      track(0, 0);
    }
    // The drag and the compositor animation sample the same path. No second
    // "start" pose when the pointer lifts, even halfway through a long pull.
    const ramp = x => Math.max(0, Math.min(1, x));
    function placePose(p) {
      const d = pending.delta, rest = 1-p, still = reduced();
      const layer = (transform, opacity) => ({transform: still ? 'none' : transform, opacity});
      const lift = rest * rest;
      const swap = ramp((p-.18)/.62);
      return [
        layer(`translate3d(0,${-102*d*p}%,0) rotate(${-2.6*d*p}deg) scale(${1-.036*p})`, still ? rest : ramp(rest/.38)),
        layer(`translate3d(0,${1.2*d*lift}%,0) rotate(${1.8*d*lift}deg) scale(${1-.047*rest})`, still ? p : 1),
        layer(`translateY(${-d*p*74}px)`, ramp(1-p/.45)),
        layer(`translateY(${d*rest*64}px)`, ramp((p-.35)/.58)),
        {opacity:1-swap}, {opacity:swap}
      ];
    }
    function placeLayers() {
      return [face,pending.print,panel,pending.info,pile,pending.nextPile];
    }
    function settlePlace(commit, velocity = 0) {
      busy = true;
      const motion = pending, from = motion.progress, to = commit ? 1 : 0;
      const distance = Math.abs(to-from);
      const done = () => {
        if (pending !== motion) return;
        busy = false;
        if (!commit || !valid()) { resetMotion(); return; }
        const landed = motion.print.querySelector('.gallery-stage').firstElementChild;
        current = (current + motion.delta + deck.length) % deck.length;
        flipped = false;
        render(landed);
        app.querySelector('.photo-stack').focus({preventScroll:true});
      };
      if (reduced() || !face.animate || distance < .001) { done(); return; }
      // Velocity is in card heights/ms. Match the initial tangent on release,
      // then decelerate to a stop. A short flick spends less time in flight.
      const duration = commit ? Math.round(170 + 200*distance - Math.min(100*distance,velocity*42000)) : 170 + 100*distance;
      const slope = commit ? (from ? Math.min(3,velocity*duration/distance) : .48) : 1.35;
      const easing = `cubic-bezier(.26,${.26*slope},.28,1)`;
      const poses = Array.from({length:17},(_,i)=>placePose(from + (to-from)*i/16));
      motion.animations = placeLayers().map((el,i) => el.animate(poses.map(pose=>pose[i]), {duration,easing,fill:'forwards'}));
      motion.animations[0].onfinish = done;
    }
    function track(amount, ms) {
      const { axis, delta, print } = pending;
      const rest = 1 - amount;
      if (axis === 'x') {
        // Only the photograph rides the horizontal filmstrip. The mount stays still.
        show(stage.firstElementChild, 'translate3d(' + (-100 * delta * amount) + '%,0,0)', reduced() ? rest : 1, ms);
        show(print, 'translate3d(' + (100 * delta * rest) + '%,0,0)', reduced() ? amount : 1, ms);
        return;
      }
      pending.progress = amount;
      const pose = placePose(amount);
      placeLayers().forEach((el,i)=>Object.assign(el.style,pose[i]));
    }
    function finish(ms, done) {
      busy = true;
      // The horizontal filmstrip also supports a direct thumbnail jump.
      void pending.print.offsetWidth;
      track(1, ms);
      timer = setTimeout(() => {
        busy = false;
        if (!valid()) { resetMotion(); return; }
        done();
      }, ms);
    }
    function move(delta, velocity) {
      if (busy || !valid() || deck.length < 2) return;
      prepare('y',delta);
      settlePlace(true,velocity);
    }
    function movePhoto(delta) {
      if (busy || flipped || !valid() || album.length < 2) return;
      prepare('x',delta);
      finish(reduced() ? 70 : 210, () => {
        photoIndex = (photoIndex + delta + album.length) % album.length;
        photoIndices.set(card.id,photoIndex);
        const image = pending.print.firstElementChild;
        resetMotion();
        stage.firstElementChild.replaceWith(image);
        reel.dataset.photoIndex = photoIndex;
        stage.querySelector('.gallery-count').textContent = (photoIndex+1) + ' / ' + album.length;
        face.querySelector('.photo-palette').outerHTML = colors(view(card));
        panel.querySelectorAll('[data-frame]').forEach((b,i)=>b.setAttribute('aria-pressed', String(i===photoIndex)));
        panel.querySelector('[data-action=photo]').dataset.index = photoIndex;
        warmAlbum();
      });
    }
    function rollback() {
      if (!pending) return;
      if (pending.axis === 'y') return settlePlace(false);
      busy = true;
      track(0,reduced() ? 0 : 180);
      timer = setTimeout(() => { resetMotion(); busy=false; }, reduced() ? 0 : 185);
    }
    cancelMotion = resetMotion;
    panel.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button || busy || drag || !valid()) return;
      if (button.dataset.place) move(Number(button.dataset.place));
      if (button.dataset.frame != null) {
        const delta = Number(button.dataset.frame) - photoIndex;
        if (flipped) flip();
        if (delta) movePhoto(delta);
      }
    });
    handleKeys = e => {
      if (!valid() || drag || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.target.closest('input,textarea,select')) return;
      if (flipped && e.target.closest('.back-scroll') && e.target.scrollHeight > e.target.clientHeight) return;
      if (['ArrowUp','ArrowDown'].includes(e.key)) { e.preventDefault(); move(e.key === 'ArrowUp' ? -1 : 1); }
      else if (['ArrowLeft','ArrowRight'].includes(e.key)) { e.preventDefault(); if (flipped && panel.offsetWidth && album.length > 1) flip(); movePhoto(e.key === 'ArrowLeft' ? -1 : 1); }
      else if (e.target === reel && ['Enter',' '].includes(e.key)) { e.preventDefault(); flip(); }
    };
    reel.addEventListener('pointerdown', e => {
      if (!valid() || busy || !e.isPrimary || e.button !== 0 || e.target.closest('a, .heart-button, .turn-back')) return;
      const scroll = flipped && e.target.closest('.back-scroll');
      drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, started: performance.now(), axis: '', pointer: e.pointerId,
        height: reel.clientHeight, width: stage.clientWidth, last: e.timeStamp, speed: 0,
        scroll: scroll && scroll.scrollHeight>scroll.clientHeight+1 ? scroll : null, scrollTop: scroll?.scrollTop || 0 };
    });
    reel.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.pointer) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      const dt = Math.max(1,e.timeStamp-drag.last);
      const weight = 1 - Math.exp(-dt/36);
      drag.speed += weight*((dy-drag.dy)/dt-drag.speed);
      drag.last = e.timeStamp;
      drag.dx=dx;drag.dy=dy;
      if (!drag.axis)drag.axis = F.gesture(dx,dy);
      if (!drag.axis)return;
      if (!reel.hasPointerCapture(e.pointerId)) reel.setPointerCapture(e.pointerId);
      e.preventDefault();
      if(drag.scroll && drag.axis==='y'){drag.scroll.scrollTop=drag.scrollTop-dy;return;}
      const horizontal = drag.axis === 'x';
      if (horizontal ? (flipped || album.length < 2) : deck.length < 2) return;
      const distance = horizontal ? dx : dy;
      prepare(drag.axis, distance < 0 ? 1 : -1);
      track(Math.min(.98,Math.abs(distance)/(horizontal ? drag.width : drag.height)),0);
    });
    function release(cancel) {
      if (!drag) return;
      const d = drag; drag = null; suppressClick = !!d.axis || Math.max(Math.abs(d.dx),Math.abs(d.dy))>10;
      const speed = Math.sign(d.dy)*d.speed*Math.exp(-Math.max(0,performance.now()-d.last-30)/50);
      const enough = Math.abs(d.dy)>Math.min(80,d.height*.22) || (Math.abs(d.dy)>28 && speed>.55);
      if (!cancel && d.axis === 'y' && !d.scroll && enough && deck.length>1) move(d.dy < 0 ? 1 : -1, Math.max(0,speed)/d.height);
      else if(!cancel && d.axis==='x' && F.enough(d.dx,performance.now()-d.started,d.width) && !flipped && album.length>1)movePhoto(d.dx < 0 ? 1 : -1);
      else rollback();
      setTimeout(() => { suppressClick = false; }, 100);
    }
    reel.addEventListener('pointerup', () => release(false)); reel.addEventListener('pointercancel', () => release(true)); reel.addEventListener('lostpointercapture', e => { if (e.target === reel) release(true); });
    reel.addEventListener('click', e => {
      if (suppressClick || busy) { e.preventDefault(); e.stopPropagation(); return; }
      if (e.target.closest('.stack-back') && !e.target.closest('a,button,input,select,textarea') && !window.getSelection()?.toString()) flip();
      else if (e.target.closest('.stack-front,.turn-back')) flip();
    }, true);
    reel.addEventListener('dragstart', e => e.preventDefault());
    reel.addEventListener('wheel', e => {
      if (drag || e.ctrlKey || (flipped && e.target.closest('.back-scroll'))) return;
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      // A trackpad sends many small deltas, including a long tail after release.
      if (now-wheelLast > 170) wheelDistance = 0;
      wheelLast = now;
      if (busy || now < wheelUntil || wheelDistance === null) {
        wheelDistance = null;
        return;
      }
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? reel.clientHeight : 1);
      wheelDistance = wheelDistance*dy < 0 ? dy : wheelDistance+dy;
      if (Math.abs(wheelDistance) < 36) return;
      const direction = Math.sign(wheelDistance);
      wheelDistance = null;
      wheelUntil = now+600;
      move(direction);
    },{passive:false});
  }
  function showHistory() {
    clearTimeout(timer); busy = false; drag = null;
    cancelMotion?.();
    openSheet('刚刚看过', `<p class="browse-note">仅此浏览器 · 不计入足迹 · 点一下找回</p>${warning ? `<p class="feed-warning">${esc(warning)}</p>` : ''}<div class="browse-list">${history.map(v => {
      const c = cards.find(c => c.id === v.id);
      return `<button class="browse-row" data-action="restore-sign" data-id="${c.id}">${c.photo ? `<img src="./${esc(c.photo.path.replace('assets/card-photos/','assets/card-thumbs/'))}" alt="${esc(c.name)}" loading="lazy">` : `<span class="browse-placeholder">${esc(c.district)}</span>`}<span class="browse-text"><b>${esc(c.name)}</b><small>${c.id === currentCard()?.id ? '正在看' : c.photo?.path ? esc(c.district) + ' · 返回这张签' : '待配图 · 查看玩法资料'}</small></span></button>`;
    }).join('') || '<p class="empty-note">还没有浏览记录</p>'}</div>${history.length ? '<button class="text-button" data-action="clear-browse">清空浏览历史</button>' : ''}`);
  }
  function restore(id) { const index = deck.findIndex(c => c.id === id); if (index >= 0) { current = index; flipped = false; render(); } else if (cards.some(c => c.id === id && c.available)) location.hash = '#card/' + id; }
  function clear() {
    if (!confirm('清空本机浏览历史？不会删除收藏或足迹。')) return;
    try { localStorage.removeItem(F.HISTORY_KEY); history = []; lastRecorded = null; warning = ''; }
    catch { warning = '清空失败，原记录仍保留，请稍后重试'; }
    showHistory();
  }
  function refreshHistory(raw) { history = F.cleanHistory(raw, cards); }
  return { render, showHistory, restore, clear, refreshHistory };
};
