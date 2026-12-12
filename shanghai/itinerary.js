// One interpretation of time, cost and the first map search for both site layouts.
(function(root, factory) {
  const api=factory();
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.OutingTrip=api;
})(typeof globalThis!=='undefined'?globalThis:this, function() {
  'use strict';
  const cleanKeyword=word=>String(word||'').replace(/（(?:参观)?入口(?:现场|出发前)核对）$/,'').trim();
  const scene=card=>!card.available?'':card.scene==='mixed'?'室内＋室外':card.scene==='indoor'?'室内':'室外';
  function plan(card) {
    if(!card?.available)return null;
    const b=card.book||card, day=b.timeKind==='day';
    const destination=cleanKeyword(card.keyword);
    const span=b.span||card.duration;
    const amount=span.replace(/^(?:停留|现场|约)\s*/,'').trim();
    const duration=day||span==='游览时间自定'||/^(馆内|店内|园内|老街|公共区域|现场)/.test(span)?span:'停留 '+amount;
    const timeNote=day?'建议预留一天':'仅指在目的地停留的时间';
    const budget=b.cost||(card.budget==null?'费用待核对':card.budget===0?'不预留消费':(b.optionalSpend?'可选消费 ¥':'预算约 ¥')+card.budget+'/人');
    const estimate=b.station||card.district;
    const access=b.access||b.station||'';
    const cue=b.cue||'';
    const steps=b.walk?b.walk.map(([name])=>name).join(' → '):(card.steps||[]).join(' → ');
    // Deliberate allow-list. No browser URL, home address, checkmarks, photos or private notes.
    const text=[
      b.name+' · '+card.district,
      '地图搜「'+destination+'」',
      access?'到达　'+access:'',
    duration+' · '+budget,
      steps,cue
    ].filter(Boolean).join('\n');
    return {duration,timeNote,budget,destination,estimate,access,cue,text};
  }

  function encode(text,encoder){
    // An explicit UTF-8 ECI avoids different guesses for Chinese on scanners.
    const {QrCode,QrSegment}=encoder;
    const bytes=Array.from(new TextEncoder().encode(text));
    return QrCode.encodeSegments([QrSegment.makeEci(26),QrSegment.makeBytes(bytes)],QrCode.Ecc.MEDIUM);
  }
  function draw(canvas,text,encoder) {
    const code=encode(text,encoder);
    const border=4, units=code.size+border*2, scale=6;
    canvas.width=canvas.height=units*scale;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#091d1b';
    for(let y=0;y<code.size;y++)for(let x=0;x<code.size;x++){
      if(code.getModule(x,y))ctx.fillRect((x+border)*scale,(y+border)*scale,scale,scale);
    }
    const available=Math.min(370,canvas.parentElement.clientWidth);
    canvas.style.width=(units*Math.max(2,Math.floor(available/units)))+'px';
  }
  function slip(card) {
    const info=plan(card);
    if(!info)return null;
    const node=document.createElement('details');
    node.className='outing-slip';
    node.innerHTML=`<summary>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3z" fill="none" stroke="currentColor" stroke-width="1.8"/><path fill="currentColor" stroke="none" d="M5.5 5.5h2v2h-2zm11 0h2v2h-2zm-11 11h2v2h-2zM13 13h3v3h-3zm5 0h3v5h-3zm-5 5h3v3h-3zm4 1h4v2h-4z"/></svg>
      <strong>带走行程</strong><span>扫码或复制文字</span><i aria-hidden="true"></i></summary>
      <div class="slip-content">
        <div class="slip-image"><canvas aria-label="行程文字二维码，内容与下方相同" role="img"></canvas></div>
        <p class="slip-note">用手机扫码读取下方文字。二维码在本机生成，不含个人记录。</p>
        <textarea readonly aria-label="行程文字" rows="6" spellcheck="false"></textarea>
        <button type="button" class="slip-copy">复制整段行程</button>
        <p class="slip-status" role="status"></p>
      </div>`;
    const q=sel=>node.querySelector(sel);
    const field=q('textarea'),copy=q('button'),status=q('.slip-status');
    field.value=info.text;
    let ready=false;
    node.addEventListener('toggle',()=>{
      if(!node.open||!node.isConnected)return;
      if(!ready){
        ready=true;
        try {draw(q('canvas'),info.text,globalThis.qrcodegen);}
        catch {
          q('.slip-image').hidden=true;
          q('.slip-note').textContent='二维码暂不可用，仍可复制下方行程。';
        }
      }
      node.querySelector('summary').scrollIntoView({block:'start',behavior:'instant'});
    });
    field.addEventListener('focus',()=>field.select());
    copy.addEventListener('click',async()=>{
      if(copy.disabled)return;
      copy.disabled=true;
      try {
        await navigator.clipboard.writeText(info.text);
        if(node.isConnected&&node.open)status.textContent='已复制，可粘贴到备忘录。';
      } catch {
        if(!node.isConnected||!node.open)return;
        field.focus();field.select();status.textContent='已选中整段文字，请手动复制。';
      } finally {copy.disabled=false}
    });
    return node;
  }
  return {cleanKeyword,plan,scene,encode,draw,slip};
});
