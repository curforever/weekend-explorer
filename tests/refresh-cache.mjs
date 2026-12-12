// Keep the original cache allow-list. Add new resources to SHELL explicitly.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const scope=new URL('../shanghai/',import.meta.url);
const file=new URL('sw.js',scope);
const src=readFileSync(file,'utf8');
const prefix=src.split('\n')[0];
const list=JSON.parse(prefix.split('SHELL = ')[1].slice(0,-1));
const h=createHash('sha256');
for(const entry of list) {
  const f=new URL(entry,scope);
  assert.ok(f.href.startsWith(scope.href)&&entry!=='sw.js');
  h.update(readFileSync(f));
}
const version=h.digest('hex').slice(0,16);
const result=src.replace(/^const VERSION = "[0-9a-f]{16}"/,'const VERSION = "'+version+'"');
if(src!==result)writeFileSync(file,result);
console.log(version);
