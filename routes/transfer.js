/* Client-side, per-project backup. Never sends data to a server. */
(() => {
  'use strict';
  const fail = message => { throw new Error(message); };
  const assert = (ok, why = '备份中的记录格式不正确。') => { if (!ok) fail(why); };
  const parse = text => JSON.parse(text, (key, value) => {
    assert(!['constructor', '__proto__', 'prototype'].includes(key));
    return value;
  });
  const map = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const string = (x, size = 100000) => typeof x === 'string' && x.length <= size;
  const list = (x, test, max = 10000) => Array.isArray(x) && x.length <= max && x.every(v => test(v));
  const fields = (x, names) => map(x) && Object.keys(x).sort().join(' ') === names.split(' ').sort().join(' ')
    && names.split(' ').every(k => Object.hasOwn(x, k));
  const stamp = x => new Date(x).toISOString();
  function equal(x, y) {
    if (x === y) return true;
    if (Array.isArray(x)) return Array.isArray(y) && x.length === y.length && x.every((v,i) => equal(v,y[i]));
    if (!map(x) || !map(y) || Object.keys(x).length !== Object.keys(y).length) return false;
    return Object.keys(x).every(k => Object.hasOwn(y,k) && equal(x[k],y[k]));
  }
  const download = (filename, text) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], {type:'application/json;charset=UTF-8'}));
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };
  const node = (tag, text, cls = '') => {
    const item = document.createElement(tag);
    if (text != null) item.textContent = text;
    item.className = cls;
    return item;
  };
  const action = (label, handler, name) => {
    const btn = node('button', label, 'tr-button');
    btn.type = 'button';
    btn.dataset.tr = name;
    btn.onclick = handler;
    return btn;
  };
  function changes() {
    const items = [], clashes = [];
    function add(title, count = 1) { if (count) items.push([title, count]); }
    function decide(title, before, incoming, apply, format = v => String(v)) {
      if (equal(before, incoming)) return;
      clashes.push({title, before:format(before), incoming:format(incoming), apply:() => apply(incoming)});
    }
    function mergeSet(title, values, additions) {
      const merged = [...new Set([...values, ...additions])];
      add(title, merged.length - new Set(values).size);
      return merged;
    }
    function unionChecks(title, obj, values) {
      let count = 0;
      for (const [key, value] of Object.entries(values)) {
        if (value && !obj[key]) { obj[key] = true; count++; }
      }
      add(title, count);
    }
    function notes(title, obj, values, label = key => key) {
      let count = 0;
      for (const [key, value] of Object.entries(values)) {
        if (value === '') continue;
        if (!Object.hasOwn(obj, key) || obj[key] === '') { obj[key] = value; count++; }
        else decide(title + ' · ' + label(key), obj[key], value, v => { obj[key] = v; });
      }
      add(title, count);
    }
    return {items, clashes, add, decide, mergeSet, unionChecks, notes};
  }
  function register({id, title, scope, keys, validate, select, prepare, merge, inspect, restore}) {
    assert(new Set(keys).size === keys.length);
    const backupKey = 'curforever.rollback.' + id + '.v1';
    const day = () => stamp(Date.now()).slice(0,10);
    const read = () => keys.map(key => localStorage.getItem(key));
    const decode = raw => raw.map(x => x === null ? null : parse(x));
    const snapshot = raw => {
      const model = select(decode(raw));
      validate(model);
      return model;
    };
    const pack = raw => ({app:id, version:1, exportedAt:stamp(Date.now()), data:snapshot(raw)});
    function unpack(text) {
      const file = parse(text);
      assert(fields(file,'app version exportedAt data') && file.app === id, '请选择由「' + title + '」导出的 JSON 文件。');
      assert(file.version === 1, '暂不支持这个备份版本。');
      assert(string(file.exportedAt,35) && Number.isFinite(Date.parse(file.exportedAt)));
      validate(file.data);
      return file.data;
    }
    function plan(raw, incoming) {
      const next = snapshot(raw), diff = changes();
      merge(next, incoming, diff);
      validate(next);
      return {...diff, next};
    }
    const readBackup = () => {
      const file = parse(localStorage.getItem(backupKey) || 'null');
      assert(fields(file,'app version savedAt raw') && file.app === id && file.version === 1
        && Number.isFinite(Date.parse(file.savedAt)) && list(file.raw, x => x === null || string(x, 8000000))
        && file.raw.length === keys.length, '未找到有效的还原副本。');
      snapshot(file.raw);
      return file;
    };
    function write(i, value) {
      if (value === null) localStorage.removeItem(keys[i]);
      else localStorage.setItem(keys[i], value);
      assert(localStorage.getItem(keys[i]) === value, '浏览器未能保存数据。');
    }
    function commit(before, after) {
      assert(equal(before, read()), '其他页面更新了记录，请重新预览。');
      assert(after.length === keys.length && list(after, x => x === null || string(x, 8000000)));
      if (equal(before, after)) return false;
      const copy = JSON.stringify({app:id, version:1, savedAt:stamp(Date.now()), raw:before});
      try {
        localStorage.setItem(backupKey, copy);
        assert(localStorage.getItem(backupKey) === copy);
      } catch { fail('无法留下还原副本，已取消操作。请检查浏览器存储权限和可用空间。'); }
      const done = [];
      try {
        for (let i = 0; i < keys.length; i++) {
          if (before[i] === after[i]) continue;
          assert(before[i] === localStorage.getItem(keys[i]));
          write(i,after[i]);
          done.push(i);
        }
        assert(equal(read(),after));
      } catch {
        try {
          for (const i of done.reverse()) if (localStorage.getItem(keys[i]) === after[i]) write(i,before[i]);
        } catch { fail('写入中断，请从本机副本恢复。'); }
        fail('写入中断，已撤回本次更改。请检查可用空间或关闭同一作品的其他标签页。');
      }
      return true;
    }
    function open() {
      const dialog = node('dialog',null,'tr-window');
      dialog.setAttribute('aria-label',title + '备份与恢复');
      const close = action('关闭', () => dialog.close(),'close');
      const bar = node('div',null,'tr-bar');
      bar.append(node('h2', '备份与恢复'),close);
      const tools = node('div',null,'tr-row'), preview = node('div',null,'tr-compare');
      const message = node('p','文件只在此设备处理，导出文件未经加密，请妥善保管。','tr-status');
      message.setAttribute('role','status');
      const info = node('p',title + ' · ' + scope);
      dialog.append(bar,info,tools,message,preview);
      dialog.addEventListener('close', () => dialog.remove(), {once:true});
      const error = e => {
        message.textContent = e instanceof SyntaxError ? '文件不是有效的 JSON，未写入。'
          : e instanceof DOMException ? '请检查文件与浏览器存储权限。' : e.message || '无法处理此文件。';
        message.setAttribute('data-error','');
        message.scrollIntoView({block:'nearest'});
      };
      function clear() {
        preview.replaceChildren();
        message.removeAttribute('data-error');
      }
      const picker = node('input');
      picker.type = 'file';
      picker.accept = '.json,application/json';
      picker.hidden = true;
      picker.setAttribute('aria-label','选择备份文件');
      let request = 0;
      function complete(changed) {
        clear();
        message.textContent = changed ? '记录已更新。本机已保存操作前的副本，正在刷新…' : '记录没有变化。';
        if (changed) { tools.hidden = true; setTimeout(() => location.reload(), 500); }
      }
      function compare(before, data) {
        const diff = plan(before, data);
        if (!diff.items.length && !diff.clashes.length) {
          message.textContent = '没有新增或冲突，已保留全部本机记录。';
          return;
        }
        message.textContent = '差异预览 · ' + diff.clashes.length + ' 处冲突。确认前不会写入。';
        if (diff.items.length) {
          const ul = node('ul');
          for (const [name,count] of diff.items) ul.append(node('li',name + '　+' + count));
          preview.append(ul);
        }
        const selectors = [];
        const apply = action('确认导入', () => {
          try {
            const current = plan(before, structuredClone(data));
            current.clashes.forEach((clash,i) => {
              const choice = selectors[i].value;
              assert(choice === 'file' || choice === 'device','请先处理每一处冲突。');
              if (choice === 'file') clash.apply();
            });
            validate(current.next);
            if (equal(snapshot(before), current.next)) return complete(false);
            const records = prepare(current.next,decode(before));
            const raw = records.map(v => v === null ? null : JSON.stringify(v));
            assert(equal(snapshot(raw),current.next), '合并结果无法完整保存。');
            complete(commit(before,raw));
          } catch (e) { error(e); }
        },'apply');
        apply.disabled = !!diff.clashes.length;
        for (const item of diff.clashes) {
          const group = node('fieldset');
          group.append(node('legend', item.title),node('p','本机　' + item.before),node('p','文件　' + item.incoming));
          const select = node('select');
          select.setAttribute('aria-label',item.title);
          select.append(new Option('请选择保留哪份…',''),new Option('保留本机','device'),new Option('使用文件中的记录','file'));
          selectors.push(select);
          select.onchange = () => { apply.disabled = selectors.some(x => !x.value); };
          group.append(select);
          preview.append(group);
        }
        preview.append(node('p','导入会覆盖所选记录。写入前保留一份本机副本，替换上一次的副本。'),
          apply, action('取消', () => {clear();message.textContent = '已取消，未写入。';}, 'cancel'));
      }
      picker.onchange = async () => {
        const file = picker.files[0]; picker.value = '';
        if (!file) return;
        const ticket = ++request;
        clear();
        try {
          assert(/\.json$/i.test(file.name) && ['', 'application/json', 'text/json', 'text/plain', 'application/octet-stream'].includes(file.type),
            '请选择 JSON 备份文件。');
          assert(file.size && file.size <= 8 * 1024 * 1024, '文件为空或超过 8 MB。');
          const data = unpack(await file.text());
          if (inspect) await inspect(data, () => ticket === request && dialog.open);
          if (ticket !== request || !dialog.open) return;
          compare(read(), data);
        } catch (e) { if (ticket === request) error(e); }
      };
      tools.append(action('导出备份', () => {
        try {
          const backup = JSON.stringify(pack(read()));
          assert(new Blob([backup]).size <= 8 * 1024 * 1024,'备份超出 8 MB，请先另存部分照片。');
          download(title + '-' + day() + '.json', backup);
          message.removeAttribute('data-error');
          message.textContent = '已请求下载，请在下载目录核对文件。';
        } catch(e) { error(e); }
      },'export'), action('导入预览', () => picker.click(),'import'),picker);
      try {
        snapshot(read());
        if (localStorage.getItem(backupKey)) {
          tools.append(action('恢复副本', () => {
            ++request;
            clear();
            try {
              const copy = readBackup(), before = read();
              message.textContent = '将恢复至 ' + new Date(copy.savedAt).toLocaleString('zh-CN') + '，覆盖这件作品的当前记录。建议先导出。';
              preview.append(action('确认恢复',() => {
                try {
                  assert(equal(readBackup(),copy),'副本已变化，请重试。');
                  const prior = restore ? restore(copy.raw,decode(before)) : copy.raw;
                  snapshot(prior);
                  complete(commit(before,prior));
                } catch (e) { error(e); }
              },'restore'));
            } catch (e) { error(e); }
          },'recover'), action('移除副本',() => {
            if (confirm('永久移除这件作品上次保存的还原副本？当前记录不会改变。')) {
              try { localStorage.removeItem(backupKey); dialog.close(); } catch(e) {error(e);}
            }
          },'delete'));
        }
      } catch {
        tools.replaceChildren(action('另存原始数据', () => {
          try { download(title + '-原始记录-' + day() + '.json',JSON.stringify(read())); }
          catch (e) { error(e); }
        },'raw'));
        message.textContent = '本机记录异常。请先保存原始数据，避免覆盖。原始数据仅用于排查，不能直接导入。';
      }
      document.body.append(dialog);
      dialog.showModal();
    }
    return {open};
  }
  window.LocalTransfer = {register, map, equal, list, string, fields, assert};
})();
