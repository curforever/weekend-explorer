// Compatibility belongs to the browser import, not to the frozen mini-program.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.OutingJournalReview=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const fail=reason=>{throw new Error(reason)};
  function fields(value,keys,reason){
    if(!isObject(value)||Object.keys(value).some(key=>!keys.includes(key)))fail(reason);
  }
  function decode(text,cards,core){
    let raw;
    try {raw=JSON.parse(text)}catch{fail('文件不是可读的 JSON，请重新选择备份。')}
    fields(raw,['version','visits','favorites','checks','filters'],'记录格式不兼容，已保留原数据。');
    if(!Array.isArray(raw.visits)||!Array.isArray(raw.favorites))fail('缺少收藏或到访列表。');
    if('version' in raw&&(!Number.isSafeInteger(raw.version)||raw.version<0))fail('记录版本格式不兼容。');
    if('filters' in raw){
      fields(raw.filters,Object.keys(core.DEFAULT_FILTERS),'旧版偏好格式不兼容。');
      const filters=core.cleanFilters(raw.filters);
      if(Object.keys(raw.filters).some(k=>raw.filters[k]!==filters[k]))fail('旧版偏好无法完整保留。');
    }
    const sizes=new Map(cards.map(c=>[c.id,c.steps.length]));
    const seen=new Set(),today=core.today();
    for(const id of raw.favorites){
      if(!sizes.has(id))fail('收藏中有当前版本不认识的地点。');
      if(seen.has(id))fail('收藏中有重复地点。');
      seen.add(id);
    }
    if('checks' in raw&&!isObject(raw.checks))fail('勾选清单格式不兼容。');
    for(const [id,list] of Object.entries(raw.checks||{})){
      if(!sizes.has(id))fail('清单中有当前版本不认识的地点。');
      if(!Array.isArray(list)||new Set(list).size!==list.length||
         list.some(i=>!Number.isInteger(i)||i<0||i>=sizes.get(id)))fail('勾选清单里有无效或重复的步骤。');
    }
    seen.clear();
    for(const [index,v] of raw.visits.entries()){
      const at='第 '+(index+1)+' 次到访';
      fields(v,['id','cardId','date','note','photo','createdAt'],at+'含有无法保留的字段。');
      if(!sizes.has(v.cardId))fail(at+'的地点不在当前版本中。');
      if(typeof v.id!=='string'||!v.id.trim()||v.id.length>100||seen.has(v.id))fail(at+'的编号无效或重复。');
      seen.add(v.id);
      for(const [key,limit] of [['note',120],['createdAt',35],['date',10],['photo',300000]]){
        if(key in v&&(typeof v[key]!=='string'||v[key].length>limit))fail(at+'的文字、日期或照片超出支持范围。');
      }
      if(v.date&&(!core.validDate(v.date)||v.date>today))fail(at+'的日期无效或晚于今天。');
      if(v.photo){
        const header='data:image/jpeg;base64,';
        const data=v.photo.slice(header.length);
        if(!v.photo.startsWith(header)||!data.startsWith('/9j/')||data.length%4||!/^[a-zA-Z0-9+/]+={0,2}$/.test(data))fail(at+'的照片格式不受支持。');
      }
    }
    // normalizeJournal keeps the most recent 1000 entries per call. Validate
    // globally first, then read in chunks to preserve *all* browser entries.
    const result=core.normalizeJournal({...raw,visits:[]},cards);
    for(let i=0;i<raw.visits.length;i+=1000){
      const part=core.normalizeJournal({visits:raw.visits.slice(i,i+1000)},cards);
      result.visits.push(...part.visits);
    }
    if(result.visits.length!==raw.visits.length||result.visits.some((v,i)=>
      Object.keys(raw.visits[i]).some(key=>raw.visits[i][key]!==v[key])))fail('部分记录无法完整保留。');
    return result;
  }
  function counts(journal){
    return {
      favorites:journal.favorites.length,visits:journal.visits.length,
      photos:journal.visits.filter(v=>v.photo?.startsWith('data:image/jpeg;base64,')).length,
      cloud:journal.visits.filter(v=>v.photo?.startsWith('cloud://')).length,
      checks:Object.values(journal.checks).reduce((sum,list)=>sum+list.length,0)
    };
  }
  return {decode,counts};
});
