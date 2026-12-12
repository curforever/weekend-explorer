// Shanghai city book. Encapsulate the approved print layout while sharing the site's journal.
'use strict';
window.createCityBook=function({cards, startId, getJournal, setFavorite, showGuide, record, getRecent, clearRecent, photoDate, flushAddress}){
const host=document.getElementById('roam');
const root=host.attachShadow({mode:'open'});
root.append(document.getElementById('roam-template').content.cloneNode(true));
const F=window.OutingFeed, {gesture,enough}=F;
const order=F.createDeck(cards,startId);
const places=[...order,...cards.filter(c=>!order.includes(c))];
const deckSize=order.length;
const saved=new Set(),dial=root.querySelector('dialog');
const idOf=id=>places.findIndex(p=>p.id===id);
let visible=false,night=true,active=0,current=0,s;
const $=sel=>root.querySelector(sel),button=(sel,fn)=>$(sel).onclick=fn;
const imgUrl=(p,thumb=false)=>'./'+p.path.replace('/card-photos/',thumb?'/card-thumbs/':'/card-photos/');
const fullUrl=p=>'./'+(p.hdPath||p.path);
const finder=window.OutingDirectorySearch;
const directory=finder.build(places,window.OutingLibraryData.rows);
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const fan='<svg viewBox="0 0 120 64" aria-hidden="true">'+Array.from({length:31},(_,n)=>'<path transform="rotate('+(n-15)*5.6+' 60 55)" d="M60 41V'+(3+Math.abs(n-15)*1.45+(n%2?5:0))+'"/>').join('')+'<path d="M4 56h112M21 60h78M49 55a11 11 0 0 1 22 0M55 54l5-7 5 7"/></svg>';
$('#logo').innerHTML=fan;
try{night=localStorage.getItem('curforever.weekend-explorer.paper')!=='day'}catch{}
$('.finial').innerHTML=fan;
const make=(tag,content,fn)=>{const b=document.createElement(tag);b.innerHTML=content;b.onclick=fn;return b};
const story=$('.story');
const positions=places.map(()=>0);
const wrap=(n,total)=>(n+total)%total;
const two=n=>String(n).padStart(2,'0');
const T=window.OutingTrip;
function still(p,thumb=false){
  const img=new Image();
  img.alt=thumb?'':p.label+'，'+p.caption;img.draggable=false;
  if(thumb)img.loading='lazy';
  img.dataset.file=p.file;
  img.style.setProperty('--focus',p.position||'50% 50%');
  img.src=imgUrl(p,thumb);
  if(!thumb)img.onerror=()=>{img.onerror=null;img.src=imgUrl(p,true)};
  return img;
}
function syncSaved(){
  saved.clear();
  for (const id of getJournal().favorites){
    const index=idOf(id);
    if(index>=0)saved.add(index);
  }
  if(s)updateSaved();
  if(dial.open&&dial.classList.contains('collection')&&$('#wishlist'))savedList();
}
function toggle(i){
  if(!setFavorite(places[i].id))return false;
  syncSaved();return true;
}
const omitPhotos=where=>where>=deckSize;
function warm(){
  const currentSet=[s.photos[wrap(current-1,s.photos.length)],s.photos[wrap(current+1,s.photos.length)]];
  for(const step of [-1,1]){
    const i=wrap(active+step,deckSize);
    currentSet.push(places[i].photos[positions[i]]);
  }
  for(const photo of new Set(currentSet)){
    if(!photo||photo===s.photos[current])continue;
    const img=new Image();img.fetchPriority='low';img.src=imgUrl(photo);
  }
}
function paintLike(root,idx){
  const liked=saved.has(idx),like=root.querySelector('.like');
  like.innerHTML=icon('star')+(liked?'已收藏':'想去');
  like.setAttribute('aria-pressed',liked);
}
function paintFrame(root,place,n){
  const p=place.photos[n];
  root.querySelector('figure').classList.toggle('single',place.photos.length===1);
  const picture=root.querySelector('.picture');
  picture.setAttribute('aria-label','放大'+place.name+'照片，'+(n+1)+' / '+place.photos.length+'，'+p.label);
  picture.replaceChildren(still(p));
  root.querySelector('.index').innerHTML='<b>'+two(n+1)+'</b> / '+two(place.photos.length);
  const caption=root.querySelector('.caption');
  caption.textContent=p.caption;
  if(p.stop){
    const tag=document.createElement('strong');
    tag.className='optional-stop';tag.textContent='顺路可选';
    caption.prepend(tag);
  }
  root.querySelectorAll('.experiences button').forEach((el,j)=>el.setAttribute('aria-pressed',n===j));
}
function paintStory(root,i){
  const place=places[i];
  const node=sel=>root.querySelector(sel);
  node('h1').textContent=place.name;
  node('h1').className=place.name.length>9?'wide hero-long':place.name.length>5?'wide':'';
  node('.experiences').style.setProperty('--count',place.photos.length);
  node('.experiences').classList.toggle('compact',place.photos.length>3);
  const latin=node('.latin');
  latin.classList.toggle('long',place.latin.length>22);
  const subtitle=document.createElement('span');
  subtitle.lang='en';subtitle.textContent=place.latin;latin.replaceChildren(subtitle);
  node('.why').textContent=place.why;
  node('.experiences').replaceChildren(...place.photos.map((p,j)=>make('button',icon(p.icon)+p.label,()=>goToFrame(j))));
  const info=T.plan(place);
  node('.info').innerHTML='<span>'+icon('metro')+escapeText(place.station||place.district)+'</span><span>'+icon('time')+info.duration+'</span><span>'+icon('yuan')+info.budget+'</span>';
  paintLike(root,i);paintFrame(root,place,positions[i]);
}
function change(i){
  const focus=[...$('.experiences').children].indexOf(root.activeElement);
  active=i;s=places[active];current=positions[active];
  paintStory(story,i);
  story.dataset.place=s.id;
  record(s);warm();updateSaved();
  if(focus!==-1)$('.experiences').children[focus]?.focus({preventScroll:true});
  $('#previous').title='上一站：'+places[wrap(i-1,deckSize)].name+' (↑)';
  $('#next').title='下一站：'+places[wrap(i+1,deckSize)].name+' (↓)';
  $('#area').innerHTML=icon('pin')+s.district;
  updateSource();
}
function frame(i){
  current=positions[active]=wrap(i,s.photos.length);
  paintFrame(story,s,current);warm();
  if(dial.open&&dial.classList.contains('big'))renderFull();
  updateSource();
}
function updateSource(){
  const p=s.photos[current];
  $('#source').textContent=photoDate(p,true)+' · 查看出处';
  $('.swatches').innerHTML=p.palette.map(hex=>'<i style="background:'+hex+'"></i>').join('');
}
function theme(){
  host.classList.toggle('day',!night);
  $('#mode').innerHTML=icon(night?'sun':'moon');
  $('#mode').title=night?'切换浅色':'切换深色';
  $('#mode').setAttribute('aria-label',$('#mode').title);
}
function updateSaved(){
  paintLike(story,active);
  $('#saved').innerHTML=icon('star')+'想去清单'+(saved.size?'<span class="count">'+saved.size+'</span>':'');
}
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link=(url,label)=>!/^https?:\/\//.test(url||'')?'':'<a href="'+escapeText(url)+'" target="_blank" rel="noopener">'+escapeText(label)+icon('link-out')+'</a>';
function title(name,subtitle){
  const ornament=name.length<=5&&subtitle.length<=15?fan:'';
  return '<div class="mast"><h2 id="sheet-title">'+escapeText(name)+'</h2><span lang="en">'+escapeText(subtitle)+'</span>'+ornament+'</div>';
}
// One entry per modal. Back closes it without leaving the current place.
const panels={trip:'#plan',directory:'#directory',collection:'#saved',credits:'#source',big:'#photo',recent:'#history'};
let leaving=null;
function openPanel(kind,html){
  flushAddress();
  if(!dial.open&&!history.state?.outingPanel)history.pushState({...history.state,outingPanel:kind},'');
  host.setAttribute('data-panel','');
  dial.className=kind;
  $('#panel').innerHTML=html;
  if(!dial.open)dial.showModal();
  else $('.exit').focus({preventScroll:true});
  $('#panel').scrollTop=0;
  dial.scrollTop=0;
}
function closePanel(next){
  if(!dial.open||leaving)return;
  if(!history.state?.outingPanel){dial.close();next?.();return}
  leaving={next};
  history.back();
}
function reopenPanel(){
  const trigger=panels[history.state?.outingPanel];
  if(trigger&&visible&&!dial.open)$(trigger).click();
}
window.addEventListener('popstate',()=>{
  if(!visible)return;
  if(dial.open&&!history.state?.outingPanel){
    const job=leaving;leaving=null;
    dial.close();job?.next?.();
  }else if(!dial.open)reopenPanel();
});
button('.exit',()=>closePanel());
dial.oncancel=e=>{e.preventDefault();closePanel()};
let outside=false;
dial.onpointerdown=e=>{outside=e.target===dial};
dial.onclick=e=>{if(outside&&e.target===dial)closePanel();outside=false};
button('#mode',()=>{night=!night;theme();try{localStorage.setItem('curforever.weekend-explorer.paper',night?'night':'day')}catch{}});
button('#like',()=>toggle(active));

button('#plan',()=>{
  const info=T.plan(s),{destination}=info;
  const steps=s.walk.map(([name,hint])=>'<li><strong>'+escapeText(name)+'</strong><span>'+escapeText(hint)+'</span></li>').join('');
  openPanel('trip',title(s.name,s.latin)+`
    <div class="sheet">
      <div class="journey">${icon('metro')}${s.station?'附近车站':'目的地'}<span class="track"></span>${escapeText(s.station||s.name)}<span class="track"></span>${icon('pin')}${escapeText(s.district)}</div>
      <div class="destination">
        <div><span id="feedback" role="status">地图搜索 · 第一站</span><div id="keyword" tabindex="0" aria-label="地图搜索词">${escapeText(destination)}</div></div>
        <button id="copy">${icon('duplicate')}复制地点</button>
      </div>
      <div class="trip-brief">
        <p class="brief-time"><b>${escapeText(info.duration)}</b> · ${escapeText(info.budget)}</p>
        <small>${escapeText(info.timeNote)}，预算不含交通费</small>
        ${info.access!==s.station?'<p>'+escapeText(info.access)+'</p>':''}
        <p class="brief-cue">${escapeText(info.cue)}</p>
      </div>
      <ol class="walk" aria-label="到达后建议路线">${steps}</ol>
      <details class="preflight">
        <summary>${icon('hint')}出发前提醒<time datetime="${s.verifiedAt}">攻略 · ${s.verifiedAt.replaceAll('-','.')}</time>${icon('down')}</summary>
        <p>${escapeText(s.warning)}</p>${s.note?'<p>'+escapeText(s.note)+'</p>':''}
        <p>行程和预算为建议值，不含交通费。营业、预约与票价请在出发前核对。</p>
        <div class="reference-links">${s.references.map(item=>link(item.url,item.label)).join('')}</div>
      </details>
      <button id="tips">完整攻略与打卡 ${icon('arrow')}</button>
      <p class="notice">查看路线细节、勾选清单或记录到访。</p>
    </div>`);
  $('.walk').before(T.slip(s));
  button('#tips',()=>closePanel(()=>showGuide(s.id,current)));
  const copy=$('#copy'),field=$('#keyword'),status=$('#feedback');
  field.onfocus=()=>window.getSelection().selectAllChildren(field);
  button('#copy',async()=>{
    if(copy.hasAttribute('aria-busy'))return;
    copy.setAttribute('aria-busy','true');
    try{
      await navigator.clipboard.writeText(destination);
      if(!dial.open||!copy.isConnected)return;
      copy.innerHTML=icon('done')+'已复制';
      status.textContent='去地图粘贴搜索';
    }catch{
      if(!dial.open||!copy.isConnected)return;
      copy.innerHTML=icon('duplicate')+'重新复制';
      field.focus();
      window.getSelection().selectAllChildren(field);
      status.textContent='已选中，请手动复制';
    }finally{
      copy.removeAttribute('aria-busy');
    }
  });
});

function placeRow(idx,detail){
  const place=places[idx];
  const show=make('button','<span><strong>'+escapeText(place.name)+'</strong><small>'+escapeText(detail)+'</small></span>',()=>{
    closePanel(()=>{
      if(omitPhotos(idx)){showGuide(place.id);return}
      if(active!==idx)change(idx);
      $('h1').focus({preventScroll:true});
      if($('h1').getBoundingClientRect().top<0||$('h1').getBoundingClientRect().bottom>innerHeight)$('h1').scrollIntoView({block:'center'});
    });
  });
  show.className='visit';
  show.dataset.id=place.id;
  if(place.photos.length)show.prepend(still(place.photos[0],true));
  else show.classList.add('entry-plain');
  return show;
}
button('#directory',()=>{
  openPanel('directory',title('地点目录','Shanghai Index')+`
    <div class="find">${icon('search')}<input type="search" aria-label="搜索地点、区名、车站或主题" placeholder="搜地点、区名、车站或主题" autocomplete="off" enterkeyhint="search">
    <span role="status"></span></div>
    <div class="scope" aria-label="目录范围">
      <button data-scope="picks" aria-pressed="true">精选 100</button><button data-scope="all" aria-pressed="false">全部地点</button>
      <button class="about-picks" aria-label="精选依据">入选说明</button>
    </div>
    <div class="sheet"><ul class="entries"></ul><p class="nav-op"><a href="../routes/index.html">旅行路线选择器 ↗</a> · <a href="../../web-lab/index.html">网页实验室 ↗</a></p></div>`);
  const field=$('.find input'),list=$('.entries');
  const initial=omitPhotos(active)||!s.featured?'all':'picks';
  let scope=initial,manual=false;
  const tabs=[...root.querySelectorAll('[data-scope]')];
  tabs.forEach(tab=>{tab.onclick=()=>{manual=true;scope=tab.dataset.scope;results()}});
  button('.about-picks',()=>{
    const panel=$('#panel'),children=[...panel.childNodes],scroll=$('.directory .sheet').scrollTop;
    openPanel('about',title('这一百站','Shanghai Selection')+'<div class="sheet about-copy"><p>从老街、商场到郊区的森林，上海 16 个区各有一站。优先选有实拍、有具体玩法、能用公共交通到达的地方。</p><p>这是编辑选集，不是平台评分榜。公开游记用来寻找可体验的细节，场馆和区级资料用来核对地点。推广套餐、无细节的赞美不作口碑依据。</p><p>相片可能早于攻略。点照片下方的「查看出处」看拍摄时间；「怎么去」里可查出发提醒与资料来源。</p><button class="return-list">返回目录</button></div>');
    button('.return-list',()=>{
      dial.className='directory';panel.replaceChildren(...children);
      $('.directory .sheet').scrollTop=scroll;
      $('.about-picks').focus({preventScroll:true});
    });
  });
  function results(){
    const q=field.value.trim().toLowerCase();
    const rows=[];
    for(const tab of tabs)tab.setAttribute('aria-pressed',tab.dataset.scope===scope);
    finder.find(directory,q,scope).forEach(i=>{
      const p=places[i];
      const row=document.createElement('li');
      const show=placeRow(i,p.available?p.district+' · '+(finder.transitHint(p,q)||p.tab):'暂不提供路线');
      if(i===active)show.setAttribute('aria-current','true');
      const end=document.createElement('span');end.className='indicator';
      end.innerHTML=i===active?'当前':!p.available?'待确认':omitPhotos(i)?'攻略':icon('arrow');
      show.append(end);row.append(show);rows.push(row);
    });
    $('.find span').textContent=rows.length+' 站';
    list.replaceChildren(...rows);
    if(!rows.length){
      const more=scope==='picks'&&q&&finder.find(directory,q).length;
      list.innerHTML='<li class="empty"><strong>'+(more?'精选里没有匹配的地点':'没找到这个地方')+'</strong><p>'+(more?'切换到「全部地点」能找到 '+more+' 条。':'试试区名或车站，也可以把关键词用空格隔开。')+'</p></li>';
    }
    $('.directory .sheet').scrollTop=0;
  }
  field.oninput=()=>{if(!manual)scope=field.value.trim()?'all':initial;results()};
  field.onkeydown=e=>{
    if(!e.isComposing&&e.key==='Enter'&&field.value.trim())list.querySelector('button')?.click();
  };
  results();
  if(matchMedia('(pointer:fine)').matches)field.focus();
});

function savedList(focusIndex){
  const list=$('#wishlist');
  list.replaceChildren();
  if(!saved.size){
    list.innerHTML='<li class="empty">'+icon('star')+'<strong>想去的地方，留在这里。</strong><p>在地点页点「想去」，就能加入清单。</p></li>';
    if(focusIndex!=null)$('.exit').focus();
    return;
  }
  [...saved].forEach((idx,n)=>{
    const place=places[idx],row=document.createElement('li');
    const info=T.plan(place);
    const show=placeRow(idx,info?[place.district,info.duration,info.budget].join(' · '):'门店待确认');
    const remove=make('button',icon('star'),()=>{
      if(toggle(idx))savedList(n);
    });
    remove.className='remove';
    remove.title='从想去清单移除'+place.name;
    remove.setAttribute('aria-label',remove.title);
    row.append(show,remove);list.append(row);
  });
  if(focusIndex!=null)list.children[Math.min(focusIndex,list.children.length-1)].querySelector('.remove').focus();
}
button('#saved',()=>{
  openPanel('collection',title('想去清单','My Shanghai')+'<div class="sheet"><ul id="wishlist"></ul><p class="fine">想去清单仅保存在此浏览器。</p></div>');
  savedList();
});
button('#source',()=>{
  const p=s.photos[current];
  openPanel('credits',title(p.label,'Photograph')+`
    <div class="sheet">
      <div class="credit"><img src="${imgUrl(p)}" alt="${p.label}">
      <div><strong>${escapeText(p.author)}</strong><time>${escapeText(photoDate(p))}</time></div></div>
      <div class="links">${link(p.sourceUrl,'原始照片')}${link(p.licenseUrl,p.license)}</div>
      <p class="fine">${escapeText(p.note||'历史实拍，非今日现场。版面按需裁切，沿用原许可。')}</p>
    </div>`);
});

function renderFull(){
  const p=s.photos[current];
  const full=$('#uncropped img');
  full.onerror=()=>{full.onerror=null;full.src=imgUrl(p)};
  full.src=fullUrl(p);
  $('#uncropped img').alt=p.label;
  $('.full-caption').textContent=(current+1)+' / '+s.photos.length+'　'+(p.stop?'顺路 · '+p.stop:p.label);
}
button('#photo',()=>{
  finishMotion();
  openPanel('big',`<div class="viewer">
    <div id="uncropped"><img draggable="false"></div>
    <div class="viewer-bar">
      <h2 id="sheet-title">${s.name}</h2>
      <span class="full-caption" aria-live="polite"></span>
      <div class="turn">${$('.turn').innerHTML}</div>
    </div>
  </div>`);
  button('.big .turn button',()=>navigate('x',-1));
  button('.big .turn button:last-child',()=>navigate('x',1));
  $('.big .turn').hidden=s.photos.length<2;
  bindSurface($('#uncropped'),true);renderFull();
});
// The real, focusable controls stay mounted. Only the adjacent page is a temporary proof.
const blank=story.cloneNode(true);
blank.inert=true;
blank.setAttribute('aria-hidden','true');
blank.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let slide=null,drag=null;
function targetIndex(axis,step){
  return axis==='y'?wrap(active+step,deckSize):wrap(current+step,s.photos.length);
}
function makeSlide(axis,step,index=targetIndex(axis,step)){
  const vertical=axis==='y';
  const surface=vertical?$('main'):dial.open?$('#uncropped'):$('#photo');
  const from=vertical?story:surface.querySelector('img');
  const to=vertical?blank.cloneNode(true):still(s.photos[index]);
  if(vertical)paintStory(to,index);
  else if(dial.open)to.src=fullUrl(s.photos[index]);
  to.classList.add('incoming');
  to.setAttribute('aria-hidden','true');
  surface.classList.add('moving');
  surface.append(to);
  return {axis,step,index,from,to,surface,quiet:reduced.matches,progress:0};
}
function pose(m,p){
  // Keep a visual response even without system animations; never move a large page in reduced mode.
  if(m.quiet)return [{opacity:1-p},{opacity:p}];
  const y=m.axis==='y';
  const shift=n=>y?'translate3d(0,'+n+'%,0)':'translate3d('+n+'%,0,0)';
  // The next spread comes up over the previous one. Photos slide inside a stationary frame.
  if(y)return [
    {transform:shift(-m.step*100*p)+' scale('+(1-.045*p)+')'},
    {transform:shift(m.step*100*(1-p))+' scale('+(1-.03*(1-p))+')'}
  ];
  return [{transform:shift(-m.step*100*p)},{transform:shift(m.step*100*(1-p))}];
}
function track(m,p){
  m.progress=p;
  const [a,b]=pose(m,p);
  Object.assign(m.from.style,a);Object.assign(m.to.style,b);
}
function finishMotion(commit=slide?.commit){
  const m=slide;
  if(!m)return;
  slide=null;
  if(m.from){
    m.animations?.forEach(a=>a.cancel());
    m.from.style.removeProperty('transform');
    m.from.style.removeProperty('opacity');
    m.to.remove();
    m.surface.classList.remove('moving');
  }
  if(commit){
    if(m.axis==='y')change(m.index);
    else frame(m.index);
  }
}
function settle(commit){
  const m=slide;
  if(!m)return;
  m.commit=commit;
  const end=commit?1:0;
  if(!m.from||reduced.matches||Math.abs(end-m.progress)<.005||!m.from.animate){
    finishMotion();return;
  }
  const start=pose(m,m.progress),stop=pose(m,end);
  const duration=commit?Math.round((m.axis==='y'?470:340)*(1-.43*m.progress)):190;
  m.animations=[m.from,m.to].map((el,i)=>el.animate(
    [start[i],stop[i]],
    {duration,easing:commit?'cubic-bezier(.22,.76,.18,1)':'cubic-bezier(.21,.86,.3,1)',fill:'forwards'}
  ));
  m.animations[0].onfinish=()=>{if(m===slide)finishMotion()};
}
function navigate(axis,step,index){
  if(drag||(dial.open&&(axis==='y'||!dial.classList.contains('big'))))return;
  finishMotion();
  if(axis==='x'&&(s.photos.length<2||(index!=null&&!s.photos[index])))return;
  slide=makeSlide(axis,step,index);
  settle(true);
}
function goToFrame(i){
  if(drag||dial.open)return;
  finishMotion();
  if(i!==current)navigate('x',Math.sign(i-current),i);
}
button('#previous',()=>navigate('y',-1));
button('#next',()=>navigate('y',1));
button('.turn button',()=>navigate('x',-1));
button('.turn button:last-child',()=>navigate('x',1));

function cancelDrag(){
  if(drag){delete drag.surface.dataset.drag;drag=null;settle(false)}
}
function bindSurface(surface,full=false){

  surface.onpointerdown=e=>{
    if(!e.isPrimary){moved=true;cancelDrag();return}
    if(e.button!==0||drag||window.visualViewport?.scale>1.01)return;
    finishMotion();
    if(!full&&e.target.closest('.actions,.turn,a,input'))return;
    const picture=full?surface:$('#photo');
    drag={x:e.clientX,y:e.clientY,time:e.timeStamp,id:e.pointerId,axis:'',surface,width:picture.clientWidth,height:picture.clientHeight,spread:story.offsetHeight};
    (e.target.closest('button')||surface).setPointerCapture(e.pointerId);
  };
  const update=e=>{
    if(!drag||drag.id!==e.pointerId||drag.surface!==surface)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    moved=moved||Math.max(Math.abs(dx),Math.abs(dy))>=10;
    drag.axis=drag.axis||gesture(dx,dy);
    const axis=drag.axis;
    if(!axis||(axis==='x'&&s.photos.length<2)||(full&&axis==='y'))return;
    surface.dataset.drag=axis;
    const distance=axis==='y'?dy:dx;
    const step=distance<0?1:-1;
    if(slide?.step!==step){
      finishMotion(false);
      slide=makeSlide(axis,step);
    }
    const size=axis==='x'?drag.width:drag.spread;
    track(slide,Math.min(.98,Math.abs(distance)/size));
    return enough(distance,e.timeStamp-drag.time,axis==='x'?drag.width:drag.height);
  };
  surface.onpointermove=update;
  surface.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId||drag.surface!==surface)return;
    const commit=update(e);
    delete surface.dataset.drag;drag=null;settle(!!commit);
  };
  surface.onpointercancel=surface.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId)cancelDrag();
  };

  let last=-Infinity,axis='',distance=0,consumed=false;
  surface.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||window.visualViewport?.scale>1.01)return;
    const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.shiftKey;
    if(!horizontal&&(full||e.target.closest('.info,.actions,.experiences')))return;
    e.preventDefault();
    if(drag)return;
    const now=e.timeStamp;
    if(now-last>180){distance=0;axis='';consumed=false}
    last=now;
    if(consumed)return;
    axis=axis||(horizontal?'x':'y');
    const delta=(axis==='y'?e.deltaY:e.deltaX||e.deltaY)*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    distance=(distance*delta<0?0:distance)+delta;
    if(Math.abs(distance)<36)return;
    consumed=true;
    navigate(axis,Math.sign(distance));
  },{passive:false});
}

bindSurface($('main'));
window.addEventListener('blur',cancelDrag);
// Swiping may synthesize a click. Stop it before button handling or finishing the new motion.
let moved=false;
root.addEventListener('pointerdown',()=>{moved=false},true);
root.addEventListener('click',e=>{
  if(moved&&e.detail){moved=false;e.preventDefault();e.stopImmediatePropagation();return}
  if(!drag)finishMotion();
},true);
dial.addEventListener('close',()=>{
  if(dial.open)return;
  host.removeAttribute('data-panel');
  if(drag?.surface.id==='uncropped')cancelDrag();
  if(slide?.surface?.id==='uncropped')finishMotion(false);
});
document.addEventListener('keydown',e=>{
  if(!visible||host.hidden||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.defaultPrevented||drag)return;
  if(dial.open&&!dial.classList.contains('big'))return;
  const arrows={ArrowLeft:['x',-1],ArrowRight:['x',1],ArrowUp:['y',-1],ArrowDown:['y',1]};
  if(Object.hasOwn(arrows,e.key)){
    if(dial.open&&arrows[e.key][0]==='y')return;
    e.preventDefault();
    if(!slide||!e.repeat)navigate(...arrows[e.key]);
  }
  if(!dial.open&&/^[1-9]$/.test(e.key)&&Number(e.key)<=deckSize){
    finishMotion();change(Number(e.key)-1);
  }
});
button('#mine',()=>{flushAddress();location.hash='#mine'});
button('#history',showRecent);
function showRecent(){
  const recent=getRecent();
  openPanel('recent',title('刚刚看过','Recent Places')+'<div class="sheet"><ul class="entries"></ul><div class="history-clear">仅本机，不计入足迹。<button>清空历史</button></div></div>');
  for(const row of recent){
    const i=idOf(row.id);if(i<0)continue;
    const place=places[i],li=document.createElement('li');
    li.append(placeRow(i,place.district+' · '+(active===i?'正在看':place.tab)));
    $('.entries').append(li);
  }
  if(!recent.length)$('.entries').innerHTML='<li class="empty">还没有浏览记录。</li>';
  button('.history-clear button',()=>{if(clearRecent())showRecent()});
}
return {
  show(id){
    host.hidden=false;visible=true;
    const i=idOf(id);
    if(!s||i>=0&&i<deckSize&&i!==active)change(i>=0&&i<deckSize?i:0);
    else if(positions[active]!==current)frame(positions[active]);
    syncSaved();theme();
    reopenPanel();
  },
  retainFrame(id,index){
    const i=idOf(id);
    if(i>=0&&i<deckSize&&places[i].photos[index])positions[i]=index;
  },
  hide(){
    visible=false;host.hidden=true;
    leaving=null;
    cancelDrag();finishMotion(false);
    if(dial.open)dial.close();
  },
  sync:syncSaved,
  currentId:()=>s?.id
};
};
