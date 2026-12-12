/*
 * Personal journey journal for both Shanghai-local and weekend-escape pages.
 *
 * The journal is deliberately separate from catalogue ratings and shopping-list
 * flags. Records are private browser data, keyed by a namespaced stable id such
 * as `local:mall-wanda` or `escape:suzhou`.
 */
(() => {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const STORAGE_KEY = 'curforever.weekend-explorer.routes.v1';
  const SCHEMA_VERSION = 1;
  const EVENT_NAME = 'journey-journal-change';
  const NOTE_LIMIT = 80;
  const PERIOD_LIMIT = 32;


















  const CORRUPT_BACKUP_KEY = `${STORAGE_KEY}-corrupt-backup`;

  const blankEnvelope = () => ({
    schemaVersion: SCHEMA_VERSION,

    entries: {}
  });

  const health = {
    storageAvailable: true,
    persistent: true,
    corrupt: false,
    recovered: false,
    lastError: null
  };

  let state = blankEnvelope();

  const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const nowIso = () => new Date().toISOString();
  const errorInfo = (code, error) => ({
    code,
    message: String(error?.message || error || code)
  });
  const setError = (code, error) => {
    health.lastError = errorInfo(code, error);
    return health.lastError;
  };

  const normalizeId = value => {
    const id = String(value ?? '').trim();
    if (!/^(local|escape):[a-zA-Z0-9_-]+$/.test(id) || id.length > 180 || /[\u0000-\u001f\u007f]/.test(id)) {
      throw new TypeError('足迹记录需要有效的命名空间 ID。');
    }
    return id;
  };

  const normalizeText = (value, limit) => String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, limit);

  const normalizeVisited = value => value === true || value === 1 || value === '1' || value === 'true';

  const normalizeDate = value => {
    const date = String(value ?? '').trim();
    if (!date) return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
    const parsed = new Date(`${date}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : '';
  };

  const normalizeRating = value => {
    if (value === '' || value === null || value === undefined) return null;
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    return Math.min(5, Math.max(1, Math.round(number)));
  };

  const normalizeTimestamp = value => {
    const timestamp = String(value ?? '').trim();
    if (!timestamp) return '';
    const parsed = new Date(timestamp);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : '';
  };

  const normalizeRecord = (idValue, input = {}, options = {}) => {
    const id = normalizeId(idValue ?? input.id);
    const dateCandidate = input.visitedAt ?? input.visitDate ?? input.date;
    const ratingCandidate = input.userRating ?? input.rating ?? input.stars;
    return {
      id,
      visited: normalizeVisited(input.visited),
      visitedAt: normalizeDate(dateCandidate),
      userRating: normalizeRating(ratingCandidate),
      periodLabel: normalizeText(input.periodLabel, PERIOD_LIMIT),
      note: normalizeText(input.note, NOTE_LIMIT),
      updatedAt: options.touch ? nowIso() : normalizeTimestamp(input.updatedAt)
    };
  };

  const normalizeEnvelope = input => {
    const envelope = blankEnvelope();
    if (!input || typeof input !== 'object' || Array.isArray(input)) return envelope;


    const entries = input.entries && typeof input.entries === 'object' && !Array.isArray(input.entries)
      ? input.entries
      : {};
    for (const [key, value] of Object.entries(entries)) {
      try {
        const record = normalizeRecord(key, value || {});
        envelope.entries[record.id] = record;
      } catch {}
    }
    return envelope;
  };

  const storage = () => {
    try {
      if (!root.localStorage) throw new Error('localStorage unavailable');
      return root.localStorage;
    } catch (error) {
      health.storageAvailable = false;
      health.persistent = false;
      setError('storage-unavailable', error);
      return null;
    }
  };

  const persist = (next, reason = 'update') => {
    if (health.corrupt) return { ok:false, persisted:false, error:'本地记录异常，请先备份。' };
    const normalized = normalizeEnvelope(next);
    const target = storage();
    if (!target) return { ok: false, persisted: false, reason, warning: clone(health.lastError) };
    try {
      target.setItem(STORAGE_KEY, JSON.stringify(normalized));
      state = normalized;
      health.storageAvailable = true;
      health.persistent = true;
      if (health.lastError?.code === 'write-failed' || health.lastError?.code === 'storage-unavailable') health.lastError = null;
      return { ok: true, persisted: true, reason };
    } catch (error) {
      health.persistent = false;
      return { ok: false, persisted: false, reason, warning: setError('write-failed', error) };
    }
  };

  const parseStored = raw => {
    if (!raw) return blankEnvelope();
    try {
      return normalizeEnvelope(JSON.parse(raw));
    } catch (error) {
      health.corrupt = true;
      health.recovered = true;
      setError('corrupt-json', error);
      const target = storage();
      if (target) {
        try { target.setItem(CORRUPT_BACKUP_KEY, raw); } catch {}
      }
      return blankEnvelope();
    }
  };

  const load = () => {
    const target = storage();
    if (!target) return blankEnvelope();
    try {
      return parseStored(target.getItem(STORAGE_KEY));
    } catch (error) {
      health.storageAvailable = false;
      health.persistent = false;
      setError('read-failed', error);
      return blankEnvelope();
    }
  };















  const emit = detail => {
    if (typeof root.dispatchEvent !== 'function') return;
    const payload = { ...detail, summary: summary(), status: status() };
    let event;
    try {
      event = typeof root.CustomEvent === 'function'
        ? new root.CustomEvent(EVENT_NAME, { detail: payload })
        : { type: EVENT_NAME, detail: payload };
      root.dispatchEvent(event);
    } catch {}
  };

  const mutationFailure = (code, error) => ({
    ok: false,
    persisted: false,
    error: setError(code, error)
  });

  function get(idValue) {
    try {
      const id = normalizeId(idValue);
      return own(state.entries, id) ? { key: id, ...clone(state.entries[id]) } : null;
    } catch {
      return null;
    }
  }

  function set(idOrRecord, patch) {
    try {
      const input = typeof idOrRecord === 'object' && idOrRecord !== null && patch === undefined
        ? idOrRecord
        : { ...(patch || {}), id: idOrRecord };
      const id = normalizeId(input.id);
      const previous = state.entries[id] || { id, visited: false, visitedAt: '', userRating: null, periodLabel: '', note: '', updatedAt: '' };
      const record = normalizeRecord(id, { ...previous, ...input }, { touch: true });
      const next = clone(state);
      next.entries[id] = record;
      const saved = persist(next, 'set');
      const result = { ...saved, record: { key: id, ...clone(record) } };
      emit({ action: 'set', key: id, id, success: true, record: { key: id, ...clone(record) }, persisted: saved.persisted });
      return result;
    } catch (error) {
      return mutationFailure('invalid-record', error);
    }
  }

  function toggle(idValue, nextValue) {
    try {
      const id = normalizeId(idValue);
      const previous = state.entries[id] || { id, visited: false };
      const visited = nextValue === undefined ? !normalizeVisited(previous.visited) : normalizeVisited(nextValue);
      // set() merges with the existing entry, so unchecking never erases the date,
      // personal rating, period label or note.
      return set(id, { visited });
    } catch (error) {
      return mutationFailure('invalid-record', error);
    }
  }

  function remove(idValue) {
    try {
      const id = normalizeId(idValue);
      if (!own(state.entries, id)) return { ok: true, persisted: health.persistent, removed: false, id };
      const next = clone(state);
      delete next.entries[id];
      const saved = persist(next, 'remove');
      const result = { ...saved, removed: true, id };
      emit({ action: 'remove', key: id, id, success: true, record: null, persisted: saved.persisted });
      return result;
    } catch (error) {
      return mutationFailure('invalid-id', error);
    }
  }

  function list(prefixOrOptions = '') {
    const options = typeof prefixOrOptions === 'string' ? { prefix: prefixOrOptions } : (prefixOrOptions || {});
    const scope = normalizeText(options.scope, 40);
    const prefix = normalizeText(options.prefix, 180) || (scope ? `${scope.replace(/:$/, '')}:` : '');
    const hasVisitedFilter = typeof options.visited === 'boolean';
    const records = Object.values(state.entries).filter(record => {
      if (prefix && !record.id.startsWith(prefix)) return false;
      if (hasVisitedFilter && record.visited !== options.visited) return false;
      return true;
    });
    records.sort((left, right) => {
      const dateOrder = String(right.visitedAt || '').localeCompare(String(left.visitedAt || ''));
      if (dateOrder) return dateOrder;
      const updateOrder = String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''));
      if (updateOrder) return updateOrder;
      return left.id.localeCompare(right.id);
    });
    return clone(records.map(record => ({ key: record.id, ...record })));
  }

  function summary(prefixOrOptions = '') {
    const records = list(prefixOrOptions);
    const visited = records.filter(record => record.visited);
    const rated = visited.filter(record => record.userRating !== null);
    const dated = visited.filter(record => record.visitedAt);
    const noted = visited.filter(record => record.note);
    return {
      total: records.length,
      visited: visited.length,
      unvisited: records.length - visited.length,
      rated: rated.length,
      dated: dated.length,
      noted: noted.length,
      averageRating: rated.length
        ? Number((rated.reduce((sum, record) => sum + record.userRating, 0) / rated.length).toFixed(1))
        : null
    };
  }




































































  function status() {
    return {
      ...clone(health),
      storageKey: STORAGE_KEY,
      schemaVersion: SCHEMA_VERSION,
      noteLimit: NOTE_LIMIT,
      eventName: EVENT_NAME
    };
  }

  function change(listener) {
    if (typeof listener !== 'function' || typeof root.addEventListener !== 'function') return () => {};
    const handler = event => listener(event.detail, event);
    root.addEventListener(EVENT_NAME, handler);
    return () => root.removeEventListener?.(EVENT_NAME, handler);
  }

  state = load();


  if (typeof root.addEventListener === 'function') {
    root.addEventListener('storage', event => {
      if (event.key !== STORAGE_KEY) return;
      if (event.newValue === null) {
        state = blankEnvelope();
      } else {
        const beforeCorrupt = health.corrupt;
        state = parseStored(event.newValue);
        if (!beforeCorrupt && health.corrupt) return;
      }
      emit({ action: 'sync', key: null, id: null, success: true, record: null, source: 'storage', persisted: true });
    });
  }

  root.JOURNEY_JOURNAL = Object.freeze({
    key: STORAGE_KEY,
    version: SCHEMA_VERSION,
    eventName: EVENT_NAME,
    noteLimit: NOTE_LIMIT,
    get,
    set,
    toggle,
    remove,
    list,
    summary,




    change,
    status
  });
})();
