import {strict as assert} from 'node:assert';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(join(root,p),'utf8');
const ctx={window:{}};
for (const path of ['routes/catalog.js','routes/escape-data.js']) runInNewContext(read(path),ctx,{timeout:1000});
const {destinations,markets}=ctx.window.NEIGHBORHOOD;
const {cities}=ctx.window.ESCAPE_WEEKEND;
const catalog=JSON.parse(read('shanghai/shared/catalog.js').split('const data=')[1].split(';if(typeof module')[0]);
const cards=catalog.cards;
const required=(p)=>assert.ok(existsSync(join(root,p)),p);
assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
assert.equal(cards.filter(c=>c.book.featured).length,100);
const photos=cards.flatMap(c=>[c.photo,...c.gallery].filter(Boolean));
const credits=read('shanghai/CREDITS.md');
for(const photo of photos){
  for (const prop of ['title','author','sourceUrl','licenseUrl','license']) assert.ok(photo[prop]);
  required('shanghai/'+photo.path);
  required('shanghai/'+photo.path.replace('/card-photos/','/card-thumbs/'));
  assert.ok(credits.includes(photo.path) && credits.includes(photo.licenseUrl));
}
assert.equal(readdirSync(join(root,'shanghai/assets/card-photos')).length,photos.length);
assert.equal(readdirSync(join(root,'shanghai/assets/card-thumbs')).length,photos.length);
for(const card of cards) {
  assert.ok(!('origin' in card) && !('minutes' in card));
  if(card.book.featured)assert.ok(card.photo);
}
for(const item of destinations){
  assert.ok(!('minutes' in item)&&item.tips.length);
  for(const photo of item.gallery)required('routes/'+photo.url);
}
for(const city of cities) {
  required('routes/'+city.cover.url);
  assert.ok(read('routes/CREDITS.md').includes(city.cover.sourceUrl));
  assert.deepEqual(Object.keys(city.routes).sort(),['easy','full']);
  assert.ok(!('stationPlans' in city));
  for (const v of Object.values(city.routes)) assert.ok(v.steps.length>1);
}
for(const m of markets) {
  assert.equal(m.items.length,20);
  for (const p of m.items) assert.ok(!p.media && p.sourceUrl.startsWith('https://'));
}
assert.equal(read('routes/transfer.js'),read('shanghai/transfer.js'));
assert.equal(read('routes/transfer.css'),read('shanghai/transfer.css'));
for(const page of ['shanghai/index.html','routes/index.html','routes/destination.html','routes/escape.html','routes/escape-destination.html']){
  const source=read(page);
  for (const m of source.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g)){
    if (m[1].startsWith('data:'))continue;
    required(join(dirname(page),m[1]));
  }
  assert.doesNotMatch(source,/id="(?:time|station)Select"/);
}
const [prefix]=read('shanghai/sw.js').split('\n');
const shell=JSON.parse(prefix.split('SHELL = ')[1].slice(0,-1));
shell.forEach(f=>required('shanghai/'+f));
assert.ok(shell.includes('transfer.js')&&shell.includes('transfer.css'));
const check=createHash('sha256');
for(const f of shell)check.update(readFileSync(join(root,'shanghai',f)));
assert.equal(prefix.split('"')[1],check.digest('hex').slice(0,16),'Run node tests/refresh-cache.mjs');
console.log({places:cards.length,photos:photos.length,options:destinations.length,cities:cities.length,offlineFiles:shell.length});
