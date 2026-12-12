(function(r){
  const data = typeof module==='object'&&module.exports ? require('./library-data') : r.OutingLibraryData;
  const all = data.rows.map(([id,name,district,address,source,category,cardId])=>({id,name,district,address,source,category,cardId}));
  const search = (query='',limit=40) => {
    const words=String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches=all.filter(p=>words.every(w=>(p.name+' '+p.district+' '+p.category+' '+p.address).toLowerCase().includes(w)));
    return { total:matches.length, places:matches.slice(0,Math.max(1,Math.min(all.length,limit))) };
  };
  const get = id => all.find(p=>p.id===id);
  const result={search,get,total:all.length,sources:data.sources,updatedAt:data.updatedAt,note:data.note};
  if(typeof module==='object'&&module.exports)module.exports=result;else r.OutingLibrary=result;
})(typeof globalThis!=='undefined'?globalThis:this);
