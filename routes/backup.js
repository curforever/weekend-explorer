(() => {
  'use strict';
  const {register,fields,map,string,assert,equal} = LocalTransfer;
  const journal = window.JOURNEY_JOURNAL;
  const labels = new Map([
    ...NEIGHBORHOOD.destinations.map(x=>['local:'+x.id,x.name]),
    ...ESCAPE_WEEKEND.cities.map(x=>['escape:'+x.id,x.name])
  ]);
  const known = new Set(NEIGHBORHOOD.markets.flatMap(m=>m.items.map(p=>m.id+':'+p.name)));
  function select([state,basket]) {
    if (state !== null) assert(fields(state,'schemaVersion entries') && state.schemaVersion===1);
    return {entries:state?.entries??{},basket:basket??{}};
  }
  function validate(data) {
    assert(fields(data,'entries basket') && map(data.entries) && map(data.basket));
    for (const [key,r] of Object.entries(data.entries)) {
      assert(labels.has(key) && fields(r,'id visited visitedAt userRating periodLabel note updatedAt') && r.id===key);
      assert(typeof r.visited==='boolean' && string(r.note,80) && string(r.periodLabel,32));
      assert(string(r.visitedAt,10) && (!r.visitedAt || (/^\d{4}-\d{2}-\d{2}$/.test(r.visitedAt)
        && Number.isFinite(Date.parse(r.visitedAt)) && new Date(r.visitedAt).toISOString().slice(0,10)===r.visitedAt)));
      assert([null,1,2,3,4,5].includes(r.userRating) && string(r.updatedAt,35) && Number.isFinite(Date.parse(r.updatedAt)));
    }
    assert(Object.entries(data.basket).every(([k,v])=>known.has(k) && v===true));
  }
  function merge(next,incoming,d) {
    d.unionChecks('购物清单',next.basket,incoming.basket);
    for (const [key,entry] of Object.entries(incoming.entries)) {
      const cur=next.entries[key];
      if (!cur) {next.entries[key]=entry;d.add(labels.get(key)+' · 足迹');continue;}
      const tags={visitedAt:'到访日期',note:'笔记',userRating:'星级',periodLabel:'时间段'};
      let changed=false;
      if (entry.visited && !cur.visited) {cur.visited=true;d.add(labels.get(key)+' · 已到访');changed=true;}
      for (const [id,label] of Object.entries(tags)) {
        const v=entry[id];
        if (!v || equal(cur[id],v)) continue;
        if (!cur[id]) {cur[id]=v;d.add(labels.get(key)+' · '+label); changed=true;}
        else d.decide(labels.get(key)+' · '+label,cur[id],v,value=>{cur[id]=value;cur.updatedAt=entry.updatedAt;});
      }
      if(changed)cur.updatedAt=entry.updatedAt;
    }
  }
  const transfer=register({id:'routes',title:'旅行路线选择器',keys:[journal.key,'curforever.weekend-explorer.basket.v1'],
    scope:'包含上海和周边城市的到访、星级、简评及两份购物清单。到访标记与清单合并去重，有冲突的简评可逐项选择。',
    select,validate,merge,prepare:data=>[{schemaVersion:1,entries:data.entries},data.basket]
  });
  document.querySelector('[data-route-backup]')?.addEventListener('click',transfer.open);
})();
