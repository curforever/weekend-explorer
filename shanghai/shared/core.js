(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OutingCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DEFAULT_FILTERS = { weather: 'sun', scene: 'any', budget: null, people: 1, unseen: false };
  const BUDGET_OPTIONS = [null, ...Array.from({ length: 11 }, (_, i) => i * 50)];
  const emptyJournal = () => ({ version: 0, favorites: [], visits: [], checks: {}, filters: { ...DEFAULT_FILTERS } });
  function cleanFilters(value = {}) {
    return { weather: value.weather === 'rain' ? 'rain' : 'sun', scene: ['indoor', 'outdoor'].includes(value.scene) ? value.scene : 'any',
      budget: value.budget === null || value.budget === '' || value.budget === undefined ? null : BUDGET_OPTIONS.includes(Number(value.budget)) ? Number(value.budget) : null,
      people: Math.max(1, Math.min(5, Math.floor(Number(value.people) || 1))), unseen: value.unseen === true };
  }
  function basicFilters(value = {}) {
    const f = cleanFilters(value);
    return { ...DEFAULT_FILTERS, weather: f.weather, scene: f.scene };
  }
  function hasExtraFilters(value = {}) {
    const f = cleanFilters(value);
    return f.budget !== null || f.people !== 1 || f.unseen;
  }
  function normalizeJournal(raw, cards) {
    const ids = new Set(cards.map(c => c.id));
    const result = emptyJournal();
    if (!raw || typeof raw !== 'object') return result;
    result.version = Math.max(0, Math.floor(Number(raw.version) || 0));
    result.favorites = [...new Set((Array.isArray(raw.favorites) ? raw.favorites : []).filter(id => ids.has(id)))];
    const seen = new Set();
    result.visits = (Array.isArray(raw.visits) ? raw.visits : []).filter(v => v && ids.has(v.cardId) && typeof v.id === 'string' && !seen.has(v.id) && seen.add(v.id)).slice(-1000).map(v => ({
      id: v.id.slice(0, 100), cardId: v.cardId, date: validDate(v.date) ? v.date : '', note: String(v.note || '').slice(0, 120),
      photo: typeof v.photo === 'string' && (/^cloud:\/\//.test(v.photo) || /^data:image\/jpeg;base64,/.test(v.photo)) ? v.photo.slice(0, 300000) : '',
      createdAt: typeof v.createdAt === 'string' ? v.createdAt.slice(0, 35) : ''
    }));
    result.filters = cleanFilters(raw.filters);
    if (raw.checks && typeof raw.checks === 'object') for (const id of Object.keys(raw.checks)) {
      const c = cards.find(c => c.id === id);
      if (c) result.checks[id] = [...new Set((Array.isArray(raw.checks[id]) ? raw.checks[id] : []).filter(i => Number.isInteger(i) && i >= 0 && i < c.steps.length))];
    }
    return result;
  }
  function validDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(date + 'T00:00:00Z');
    return !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
  }
  function pool(cards, input, visits = []) {
    const f = cleanFilters(input);
    const visited = new Set(visits.map(v => v.cardId));
    return cards.filter(c => (f.budget === null || (Number.isFinite(c.budget) && c.budget <= f.budget))
      && f.people >= c.people[0] && f.people <= c.people[1] && (f.scene === 'any' || c.scene === f.scene)
      && (f.weather !== 'rain' || (c.scene === 'indoor' && c.rain)) && (!f.unseen || !visited.has(c.id)));
  }
  function draw(cards, previousId, random = Math.random) {
    if (!cards.length) return null;
    const options = cards.length > 1 ? cards.filter(c => c.id !== previousId) : cards;
    return options[Math.min(options.length - 1, Math.max(0, Math.floor(random() * options.length)))];
  }
  function drawBatch(cards, previousIds = [], currentId, random = Math.random) {
    const remaining = [...new Map(cards.map(c => [c.id, c])).values()], result = [];
    while (remaining.length && result.length < 3) {
      const eligible = result.length === 0 && remaining.length > 1 ? remaining.filter(c => c.id !== currentId) : remaining;
      const fresh = eligible.filter(c => !previousIds.includes(c.id));
      const card = draw(fresh.length ? fresh : eligible, null, random);
      result.push(card); remaining.splice(remaining.findIndex(c => c.id === card.id), 1);
    }
    return result;
  }
  function filterFeedback(cards, input, visits = []) {
    const f = cleanFilters(input), count = pool(cards, f, visits).length;
    if (count) return { count, text: `${count} 个地点可抽 · 选好后直接揭晓` };
    if (f.weather === 'rain' && f.scene === 'outdoor') return { count, text: '雨天 / 大风请选室内，或调整天气' };
    const canMatch = changes => pool(cards, { ...f, ...changes }, visits).length > 0;
    const text = f.unseen && canMatch({ unseen: false }) ? '候选都去过了，可关闭“只抽未去”'
      : f.scene !== 'any' && canMatch({ scene: 'any' }) ? '没有匹配地点，试着调整室内外场景'
      : f.budget !== null && canMatch({ budget: null }) ? '预算暂不匹配，试着提高消费预算'
      : '没有匹配地点，可调整预算或场景';
    return { count, text };
  }
  function stats(journal, cards) {
    const map = new Map(cards.map(c => [c.id, c]));
    const visitedIds = [...new Set(journal.visits.filter(v => map.has(v.cardId)).map(v => v.cardId))];
    const districts = [...new Set(visitedIds.map(id => map.get(id).district).filter(Boolean))];
    const dated = journal.visits.filter(v => validDate(v.date)).sort((a, b) => a.date.localeCompare(b.date));
    const chronological = [...dated, ...journal.visits.filter(v => !validDate(v.date))];
    const milestone = [];
    if (chronological.length) milestone.push({ title: '第一次，把想去变成去过', subtitle: map.get(chronological[0].cardId).name, date: chronological[0].date, kind: 'first' });
    if (visitedIds.length >= 5) milestone.push({ title: '收集了 5 个上海角落', subtitle: '一点点，把这座城市走熟', kind: 'five', date: '' });
    if (visitedIds.length >= 10) milestone.push({ title: '第 10 个地方，已盖章', subtitle: '你的上海，开始有自己的样子', kind: 'ten', date: '' });
    if (districts.length >= 2) milestone.push({ title: '走出了熟悉的生活圈', subtitle: `已探索 ${districts.length} 个区`, kind: 'district', date: '' });
    return { places: visitedIds.length, districts: districts.length, outings: journal.visits.length, visitedIds, districtNames: districts, milestones: milestone };
  }
  function today() {
    const d = new Date(Date.now() + 8 * 60 * 60 * 1000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }
  function addVisit(journal, cardId, date, note, photo = '', id) {
    if (date && (!validDate(date) || date > today())) throw new Error('请选择有效的到访日期，不能晚于今天');
    const visit = { id: id || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`, cardId, date: date || '', note: String(note || '').slice(0, 120), photo, createdAt: new Date().toISOString() };
    return { ...journal, visits: [...journal.visits, visit] };
  }
  return { DEFAULT_FILTERS, BUDGET_OPTIONS, emptyJournal, cleanFilters, basicFilters, hasExtraFilters, normalizeJournal, validDate, pool, filterFeedback, draw, drawBatch, stats, today, addVisit };
});
