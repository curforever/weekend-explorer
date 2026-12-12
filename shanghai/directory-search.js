// Keep editorial order for browsing. Once a person types, an actual place
// should come before a walk that only mentions it as an optional stop.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.OutingDirectorySearch=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const compact=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[\s·•()（）「」‘’'"【】._/、，,－–—-]/g,'');
  const tokens=query=>String(query??'').normalize('NFKC').trim()
    .replace(/(?:地铁|轨交|轨道交通)\s*(?=\d+\s*号\s*线)/g,' ')
    .replace(/(\d+)\s*号\s*线/g,' $1号线 ').split(/\s+/).map(compact).filter(Boolean);
  function transitHint(card,query){
    if(!card.available||!tokens(query).some(t=>/\d号线|站$|金山铁路/.test(t)))return '';
    const b=card.book||card, access=b.access||b.station||'';
    const first=access.split('，')[0];
    if(!first.includes('站'))return '';
    if(/步行或转公交/.test(access))return first+' · 步行或转车';
    if(!first.includes('转车')&&/接驳|换乘|公交|查.*\d+\s*路/.test(access))return first+' · 再接驳';
    return first;
  }
  // Specific first stops on a walk, not aliases for district-wide matching.
  const entrances={
    'sh-guangqi':['徐光启纪念馆','徐光启墓'],
    'sh-rainbow':['青浦彩虹桥'],
    'new-peace':['和平书院综合馆']
  };
  function build(cards,library=[]){
    const rowsById=new Map();
    for(const [,name,district,,,,id] of library){
      if(!id||!name)continue;
      if(!rowsById.has(id))rowsById.set(id,[]);
      rowsById.get(id).push({name,district});
    }
    return cards.map((c,i)=>{
      const b=c.book||c;
      const names=[b.name,c.fullName||c.name];
      if(c.available){
        const linked=(rowsById.get(c.id)||[]).filter(r=>r.district===c.district);
        names.push(...linked.map(r=>r.name),...(entrances[c.id]||[]),b.latin);
      }
      const primary=[...new Set(names.map(compact).filter(Boolean))];
      const address=[c.keyword,b.station,b.access].map(compact).filter(Boolean);
      const details=[...(c.tags||[]),b.tab,c.district,...b.walk.flat()].map(compact).filter(Boolean);
      const fields=[...primary,...address,...details];
      const lines=new Set();
      // Only search the recommended arrival, never an incidental stop on a walk.
      for(const item of [b.access,b.station]){
        const groups=String(item||'').replace(/\s/g,'').match(/(?:\d{1,2}、)*\d{1,2}号线/g)||[];
        for(const group of groups)for(const n of group.slice(0,-2).split('、'))lines.add(n);
      }
      return {i,card:c,order:b.sort??i,primary,address,fields,lines};
    }).sort((a,b)=>a.order-b.order||a.i-b.i);
  }
  function rank(entry,words){
    if(!words.length)return 0;
    const {primary,address,fields,lines,card}=entry;
    let score=0;
    for(const word of words){
      const metro=word.match(/^(?:地铁|轨交)?(\d{1,2})号线$/);
      if(metro){if(!lines.has(metro[1]))return null;continue}
      if(word==='雨天'){if(!card.available||!card.rain)return null;continue}
      if(word==='室内'||word==='室外'||word==='室内+室外'){
        if(!card.available||!({indoor:'室内',outdoor:'室外',mixed:'室内+室外'}[card.scene]||'').includes(word))return null;
        if(card.scene==='mixed')score+=1;
        continue;
      }
      if(primary.includes(word))continue;
      if(primary.some(s=>s.startsWith(word))){score+=1;continue}
      if(primary.some(s=>s.includes(word))){score+=2;continue}
      if(address.some(s=>s.includes(word))){score+=3;continue}
      if(fields.some(s=>s.includes(word))){score+=4;continue}
      return null;
    }
    return score;
  }
  function find(index,query='',scope='all'){
    const words=tokens(query);
    return index.filter(e=>scope!=='picks'||e.card.book.featured)
      .map(entry=>({entry,score:rank(entry,words)}))
      .filter(hit=>hit.score!==null)
      .sort((a,b)=>a.score-b.score)
      .map(hit=>hit.entry.i);
  }
  return {build,find,transitHint};
});
