/* Immersive Shield：網站防護引擎（第三階段）
   能做到的（都是真的在運作）：
   ‧ 觀察：記錄這個網頁自己載入的每個資源（PerformanceObserver）。看不到 YouTube 播放器 iframe 裡面的請求。
   ‧ 阻擋：這個網頁自己發出的 fetch／XHR／sendBeacon，如果是追蹤器、廣告或黑名單網域就不送出；
          圖片、程式等資源則由 Service Worker 擋下（第二次開啟網頁後才生效，第一次載入 Service Worker 還沒接手）。
   ‧ 清理：用 CSS 隱藏本網站自己的廣告版位和干擾元素；主要介面與播放器受保護，規則蓋不到。
   ‧ 效能：同時間重複的相同請求只送一次；之後加入的圖片延遲載入。
   ‧ 統計分三種：觀察到、判定為不必要、真正擋下。
   這個檔案任何地方出錯都只會讓防護停用，不會影響音樂播放。 */
(() => {
'use strict';
try {
const R = window.IMM_SHIELD_RULES;
if (!R || window.IMM_SHIELD) return;

const K = { cfg: 'imm.shield', log: 'imm.shield.log', st: 'imm.shield.stats', hist: 'imm.shield.hist', rules: 'imm.shield.rules', err: 'imm.shield.err' };
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const PAGE = /\/video\//.test(location.pathname) ? 'video' : /shield\.html$/.test(location.pathname) ? 'console' : 'music';

let cfg = R.fix(load(K.cfg, null));
const fresh = () => ({ since: Date.now(), observed: 0, flagged: 0, blocked: 0, allowed: 0, merged: 0, lazy: 0, byCat: {}, blockedByCat: {}, byLayer: {}, hosts: {} });
let st = Object.assign(fresh(), load(K.st, {}));
let log = load(K.log, []); if (!Array.isArray(log)) log = [];
let dirty = false;
const listeners = new Set();
const changed = () => { dirty = true; for (const f of listeners) { try { f(); } catch (e) { } } };
const flush = () => { if (!dirty) return; dirty = false; save(K.st, st); save(K.log, log.slice(-200)); };
setInterval(flush, 2000);
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

/* 只記網域和路徑，不記網址後面的參數（裡面可能有金鑰或個人資料） */
const parse = u => { try { const x = new URL(u, location.href); return { ok: /^https?:$/.test(x.protocol), self: x.origin === location.origin, host: x.hostname, path: x.pathname.slice(0, 60) }; } catch (e) { return { ok: false }; } };
function addLog(k, o) { log.push(Object.assign({ t: Date.now(), k, p: PAGE }, o)); if (log.length > 300) log.splice(0, log.length - 200); }

/* 同一個請求可能被好幾層看到（頁面、Service Worker、資源紀錄），只算一次 */
const seen = new Map();
setInterval(() => { const n = Date.now(); for (const [k, v] of seen) if (n - v.t > 8000) seen.delete(k); }, 5000);
function rec(p) { const k = p.host + p.path; let r = seen.get(k); if (!r) { r = { t: Date.now() }; seen.set(k, r); } return r; }
function observed(p, c) {
  const r = rec(p); if (r.obs) return r; r.obs = true;
  st.observed++;
  const cat = p.self ? 'self' : c.cat;
  st.byCat[cat] = (st.byCat[cat] || 0) + 1;
  if (!p.self) { const h = st.hosts[p.host] || (st.hosts[p.host] = { n: 0, cat }); h.n++; h.cat = cat;
    const hs = Object.keys(st.hosts); if (hs.length > 80) { hs.sort((a, b) => st.hosts[a].n - st.hosts[b].n); delete st.hosts[hs[0]]; } }
  if (c.flag) { st.flagged++; if (!c.block) addLog('flagged', { host: p.host, path: p.path, cat: c.cat }); }
  else st.allowed++;
  changed(); return r;
}
function blocked(p, cat, layer) {
  const r = observed(p, { cat, flag: true, block: true }); if (r.blk) return; r.blk = true;
  st.blocked++; st.blockedByCat[cat] = (st.blockedByCat[cat] || 0) + 1; st.byLayer[layer] = (st.byLayer[layer] || 0) + 1;
  addLog('blocked', { host: p.host, path: p.path, cat, layer }); changed();
}
function decide(u) { const p = parse(u); if (!p.ok || p.self) return null; const c = R.classify(p.host, cfg); return Object.assign(c, { p }); }

/* ---------- 第 1 層：觀察網頁實際載入的資源 ---------- */
try {
  new PerformanceObserver(list => { for (const en of list.getEntries()) { try {
    const p = parse(en.name); if (!p.ok) continue;
    observed(p, p.self ? { cat: 'self', flag: false } : R.classify(p.host, cfg));
  } catch (e) { } } }).observe({ type: 'resource', buffered: true });
} catch (e) { }

/* ---------- 第 2 層：網頁自己發出的請求 ---------- */
const oFetch = window.fetch;
const inflight = new Map();
const plain = init => !init || (Object.keys(init).every(k => k === 'method' || k === 'credentials' || k === 'mode') && (!init.method || /^get$/i.test(init.method)));
if (typeof oFetch === 'function') {
  window.fetch = function (input, init) {
    let d = null, url = '';
    try { url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input && input.url) || ''; d = url && decide(url); } catch (e) { d = null; }
    if (d && d.block) { blocked(d.p, d.cat, 'page'); return Promise.reject(new TypeError('Immersive Shield 已阻止這個請求：' + d.p.host)); }
    /* 效能：同一個網址正在下載中，就共用那一次的結果，不重複送出 */
    if (cfg.on && cfg.perf && typeof input === 'string' && plain(init)) {
      try {
        const key = new URL(input, location.href).href;
        const was = inflight.get(key);
        if (was) { st.merged++; changed(); return was.then(r => r.clone()); }
        const p = oFetch.apply(window, arguments);
        inflight.set(key, p);
        const done = () => { if (inflight.get(key) === p) inflight.delete(key); };
        p.then(done, done);
        return p.then(r => r.clone());
      } catch (e) { }
    }
    return oFetch.apply(window, arguments);
  };
}
try {
  const XP = XMLHttpRequest.prototype, xo = XP.open, xs = XP.send;
  XP.open = function (m, u) { try { const d = decide(String(u)); this.__immBlk = d && d.block ? d : null; } catch (e) { this.__immBlk = null; } return xo.apply(this, arguments); };
  XP.send = function () {
    const d = this.__immBlk;
    if (d) { blocked(d.p, d.cat, 'page'); setTimeout(() => { try { this.dispatchEvent(new ProgressEvent('error')); this.dispatchEvent(new ProgressEvent('loadend')); } catch (e) { } }, 0); return; }
    return xs.apply(this, arguments);
  };
} catch (e) { }
try {
  if (navigator.sendBeacon) {
    const ob = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (u, data) { try { const d = decide(String(u)); if (d && d.block) { blocked(d.p, d.cat, 'page'); return false; } } catch (e) { } return ob(u, data); };
  }
} catch (e) { }

/* ---------- 第 3 層：Service Worker（擋圖片、程式等資源） ---------- */
const SW = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
function pushSW() {
  if (!SW) return;
  const m = { type: 'shield-cfg', cfg };
  try { if (SW.controller) SW.controller.postMessage(m); } catch (e) { }
  try { SW.ready.then(r => { if (r.active && r.active !== SW.controller) r.active.postMessage(m); }).catch(() => { }); } catch (e) { }
}
if (SW) {
  SW.addEventListener('message', e => { try { const d = e.data;
    if (d && d.type === 'shield-blocked') blocked({ ok: true, self: false, host: String(d.host || ''), path: String(d.path || '') }, String(d.cat || 'custom'), 'sw');
  } catch (x) { } });
  SW.addEventListener('controllerchange', pushSW);
}
pushSW();

/* ---------- 第 4 層：網頁元素（只動本網站自己的 DOM） ---------- */
const PROT = R.PROTECTED;
/* 規則會不會蓋到播放器或主要介面 */
function unsafe(sel) {
  let els; try { els = document.querySelectorAll(sel); } catch (e) { return '這不是有效的 CSS 選擇器'; }
  for (const el of els) { if (el.matches(PROT) || el.querySelector(PROT)) return '這條規則會蓋到播放器或主要介面'; }
  return '';
}
const css = document.createElement('style'); css.id = 'immShieldCss';
const results = {};
function activeCss() {
  if (!cfg.on) return [];
  const out = [];
  for (const b of R.BUILTIN_CSS) if (!cfg.off.includes(b.id) && (b.cat === 'ads' ? cfg.ads : cfg.clean)) out.push({ sel: b.sel, cat: b.cat, id: b.id });
  for (const r of cfg.css) if (r.on && (r.cat === 'ads' ? cfg.ads : cfg.clean)) out.push({ sel: r.sel, cat: r.cat });
  return out;
}
let lastSig = '';
function applyCss() {
  const ok = [], res = {};
  for (const r of activeCss()) {
    const bad = unsafe(r.sel);
    if (bad) { res[r.sel] = { n: 0, skip: bad }; continue; }
    let n = 0; try { n = document.querySelectorAll(r.sel).length; } catch (e) { }
    res[r.sel] = { n }; ok.push(r.sel);
  }
  const text = ok.length ? ok.join(',\n') + '{display:none!important}' : '';
  if (css.textContent !== text) css.textContent = text;
  if (!css.isConnected) (document.head || document.documentElement).appendChild(css);
  const total = Object.values(res).reduce((a, b) => a + (b.n || 0), 0);
  const sig = JSON.stringify(res);
  if (sig !== lastSig) {
    lastSig = sig; Object.keys(results).forEach(k => delete results[k]); Object.assign(results, res);
    const all = load(K.rules, {}); all[PAGE] = { t: Date.now(), res, total }; save(K.rules, all);
    for (const [sel, v] of Object.entries(res)) if (v.n || v.skip) addLog('rule', { sel: sel.slice(0, 80), n: v.n, skip: v.skip || '' });
    changed();
  }
  st.hidden = total;
}
/* 新加入的元素：擋下黑名單網域的 iframe（YouTube 是必要服務，永遠不會被擋）、圖片延遲載入 */
let cssTimer = 0;
const mo = new MutationObserver(muts => { try {
  if (!cfg.on) return;
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    const list = n.matches('iframe,img') ? [n] : n.querySelectorAll ? n.querySelectorAll('iframe,img') : [];
    for (const el of list) {
      if (el.tagName === 'IFRAME') {
        const d = el.src && decide(el.src);
        if (d && d.block) { el.remove(); blocked(d.p, d.cat, 'dom'); }
      } else if (cfg.perf && !el.hasAttribute('loading') && !el.closest('#vid')) { el.loading = 'lazy'; el.decoding = 'async'; st.lazy++; dirty = true; }
    }
  }
  if (!cssTimer) cssTimer = setTimeout(() => { cssTimer = 0; try { applyCss(); } catch (e) { } }, 800);
} catch (e) { } });
mo.observe(document.documentElement, { childList: true, subtree: true });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyCss); else applyCss();

/* ---------- 設定變更（含版本紀錄與還原） ---------- */
function commit(next, what) {
  next = R.fix(next); next.rev = (cfg.rev || 0) + 1;
  const hist = load(K.hist, []); hist.push({ rev: cfg.rev || 0, t: Date.now(), what, cfg }); save(K.hist, hist.slice(-15));
  cfg = next; save(K.cfg, cfg);
  addLog('cfg', { msg: what }); applyCss(); pushSW(); changed(); flush();
  return true;
}
/* 另一個分頁（例如防護控制台）改了設定：這裡跟著更新 */
addEventListener('storage', e => { try {
  if (e.key === K.cfg) { cfg = R.fix(load(K.cfg, null)); applyCss(); pushSW(); changed(); }
  if (e.key === K.st && !e.newValue) { st = fresh(); seen.clear(); changed(); }
} catch (x) { } });

const ok = (v, msg) => ({ ok: v, msg });
window.IMM_SHIELD = {
  version: R.VERSION, rules: R, page: PAGE,
  get cfg() { return JSON.parse(JSON.stringify(cfg)); },
  stats: () => JSON.parse(JSON.stringify(Object.assign({}, st))),
  log: () => log.slice(),
  ruleResults: () => load(K.rules, {}),
  history: () => load(K.hist, []),
  classify: u => { const p = parse(u); if (!p.ok) return null; return p.self ? { cat: 'self', flag: false, block: false } : R.classify(p.host, cfg); },
  swState: () => !SW ? 'unsupported' : SW.controller ? 'active' : 'waiting',
  onChange: f => { listeners.add(f); return () => listeners.delete(f); },
  set(patch) { const n = Object.assign({}, cfg); const names = { on: '防護總開關', ads: '廣告管理', trackers: '追蹤器防護', clean: '網頁元素清理', perf: '效能最佳化' };
    const said = []; for (const k of Object.keys(names)) if (k in patch) { n[k] = !!patch[k]; said.push(names[k] + (n[k] ? '開啟' : '關閉')); }
    return commit(n, said.join('、') || '更新設定') && ok(true, ''); },
  addBlack(d) { d = R.norm(d); if (!R.validDomain(d)) return ok(false, '網域格式不對，例如：tracker.example.com');
    const e = R.essentialOf(d); if (e) return ok(false, '這是必要服務（' + e.why + '），不能加入黑名單');
    if (cfg.black.includes(d)) return ok(false, '已經在黑名單裡了');
    commit(Object.assign({}, cfg, { black: cfg.black.concat(d), white: cfg.white.filter(x => x !== d) }), '黑名單加入 ' + d); return ok(true, ''); },
  removeBlack(d) { commit(Object.assign({}, cfg, { black: cfg.black.filter(x => x !== d) }), '黑名單移除 ' + d); return ok(true, ''); },
  addWhite(d) { d = R.norm(d); if (!R.validDomain(d)) return ok(false, '網域格式不對，例如：cdn.example.com');
    if (R.essentialOf(d)) return ok(false, '這已經是內建的必要服務，不用再加');
    if (cfg.white.includes(d)) return ok(false, '已經在白名單裡了');
    commit(Object.assign({}, cfg, { white: cfg.white.concat(d), black: cfg.black.filter(x => x !== d) }), '白名單加入 ' + d); return ok(true, ''); },
  removeWhite(d) { commit(Object.assign({}, cfg, { white: cfg.white.filter(x => x !== d) }), '白名單移除 ' + d); return ok(true, ''); },
  addCss(sel, cat) { sel = String(sel || '').trim(); if (!sel) return ok(false, '請輸入 CSS 選擇器');
    const bad = unsafe(sel); if (bad) return ok(false, bad);
    if (cfg.css.some(r => r.sel === sel)) return ok(false, '已經有這條規則了');
    commit(Object.assign({}, cfg, { css: cfg.css.concat({ sel, cat: cat === 'ads' ? 'ads' : 'clean', on: true, t: Date.now() }) }), '新增規則 ' + sel); return ok(true, ''); },
  toggleCss(sel, on) { commit(Object.assign({}, cfg, { css: cfg.css.map(r => r.sel === sel ? Object.assign({}, r, { on: !!on }) : r) }), (on ? '啟用' : '停用') + '規則 ' + sel); return ok(true, ''); },
  removeCss(sel) { commit(Object.assign({}, cfg, { css: cfg.css.filter(r => r.sel !== sel) }), '刪除規則 ' + sel); return ok(true, ''); },
  toggleBuiltin(id, on) { const off = cfg.off.filter(x => x !== id); if (!on) off.push(id); commit(Object.assign({}, cfg, { off }), (on ? '啟用' : '停用') + '內建規則 ' + id); return ok(true, ''); },
  restore(rev) { const h = load(K.hist, []).find(x => x.rev === rev); if (!h) return ok(false, '找不到這個版本'); commit(h.cfg, '還原到第 ' + rev + ' 版'); return ok(true, ''); },
  reset() { commit(Object.assign({}, R.DEFAULTS), '恢復預設設定'); return ok(true, ''); },
  clearStats() { st = fresh(); log = []; seen.clear(); dirty = true; flush(); try { localStorage.removeItem(K.st); localStorage.removeItem(K.log); localStorage.removeItem(K.rules); } catch (e) { } changed(); return ok(true, ''); },
  async cacheInfo() { const out = { caches: [], usage: null, quota: null };
    try { if (window.caches) for (const k of await caches.keys()) { const c = await caches.open(k); out.caches.push({ name: k, items: (await c.keys()).length }); } } catch (e) { }
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); out.usage = e.usage; out.quota = e.quota; } } catch (e) { }
    return out; },
  async clearOfflineCache() { let n = 0; try { for (const k of await caches.keys()) if (/^immersion-v/.test(k)) { await caches.delete(k); n++; } } catch (e) { } addLog('cfg', { msg: '清除離線快取' }); changed(); return ok(true, n ? '已清除，下次開啟會重新下載' : '目前沒有離線快取'); }
};
} catch (e) { try { localStorage.setItem('imm.shield.err', String(e && e.message || e).slice(0, 200)); } catch (x) { } }
})();
