/* Immersive Shield：網站防護引擎（第三、四階段）
   能做到的（都是真的在運作）：
   ‧ 觀察：記錄這個網頁自己載入的每個資源（PerformanceObserver）。看不到 YouTube 播放器 iframe 裡面的請求。
   ‧ 阻擋：這個網頁自己發出的 fetch／XHR／sendBeacon，如果是追蹤器、廣告或黑名單網域就不送出；
          圖片、程式等資源則由 Service Worker 擋下（Service Worker 接手這個網頁之後才生效）。
   ‧ 清理：用 CSS 隱藏本網站自己的廣告版位和干擾元素；主要介面與播放器受保護，規則蓋不到。
   ‧ 非必要資源：播放器以外的圖片延後到快捲到時才載入、降低下載優先順序。
   ‧ 效能：同時間重複的相同請求只送一次；網頁在背景時，清理工作延到回到前景再做。
   ‧ 統計分開記：觀察到、判定為不必要、真正擋下、放行（其中因白名單放行另計）、無法檢查的跨來源 iframe。
     好幾個分頁同時開著也會正確加總，不會互相蓋掉。YouTube 播放器裡面的請求看不到，絕不算進阻擋。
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
/* 網站根目錄（從這個檔案自己的位置推算），Service Worker 要註冊在這裡 */
const ME = (document.currentScript && document.currentScript.src) || '';
const BASE = (() => { try { return new URL('../', ME || location.href).href; } catch (e) { return ''; } })();

let cfg = R.fix(load(K.cfg, null));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/* white：因白名單放行（allowed 的一部分）；opaque：跨來源 iframe（例如 YouTube 播放器），裡面的請求網頁看不到、無法檢查 */
const NUMS = ['observed', 'flagged', 'blocked', 'allowed', 'white', 'opaque', 'merged', 'lazy'];
const DAYK = ['observed', 'flagged', 'blocked', 'allowed', 'white', 'opaque'];
const MAPS = ['byCat', 'blockedByCat', 'byLayer'];
const zeroDay = date => ({ date, observed: 0, flagged: 0, blocked: 0, allowed: 0, white: 0, opaque: 0 });
const fresh = () => ({ since: Date.now(), observed: 0, flagged: 0, blocked: 0, allowed: 0, white: 0, opaque: 0, merged: 0, lazy: 0, byCat: {}, blockedByCat: {}, byLayer: {}, hosts: {}, day: zeroDay(today()) });
const emptyDelta = () => ({ observed: 0, flagged: 0, blocked: 0, allowed: 0, white: 0, opaque: 0, merged: 0, lazy: 0, byCat: {}, blockedByCat: {}, byLayer: {}, hosts: {}, days: {} });
/* 這個分頁還沒寫進 localStorage 的增量。寫入時先讀出最新的總數再加上去，所以好幾個分頁不會互相蓋掉 */
let pend = emptyDelta(), pendLog = [];
let dirty = false;
const listeners = new Set();
const notify = () => { for (const f of listeners) { try { f(); } catch (e) { } } };
const changed = () => { dirty = true; notify(); };
function bump(k) { pend[k]++; const t = today(); const d = pend.days[t] || (pend.days[t] = zeroDay(t)); if (k in d) d[k]++; }
function merge(base, d) {
  const s = Object.assign(fresh(), base && typeof base === 'object' ? base : {});
  for (const k of NUMS) s[k] = (+s[k] || 0) + d[k];
  for (const m of MAPS) { s[m] = Object.assign({}, s[m]); for (const [k, v] of Object.entries(d[m])) s[m][k] = (s[m][k] || 0) + v; }
  s.hosts = Object.assign({}, s.hosts);
  for (const [h, v] of Object.entries(d.hosts)) { const o = s.hosts[h] || { n: 0, cat: v.cat }; s.hosts[h] = { n: o.n + v.n, cat: v.cat }; }
  const hs = Object.keys(s.hosts); if (hs.length > 80) hs.sort((a, b) => s.hosts[a].n - s.hosts[b].n).slice(0, hs.length - 80).forEach(h => delete s.hosts[h]);
  const t = today();
  s.day = s.day && s.day.date === t ? Object.assign(zeroDay(t), s.day) : zeroDay(t);
  for (const [date, v] of Object.entries(d.days)) if (date === t) for (const k of DAYK) s.day[k] += v[k] || 0;
  return s;
}
const hasPend = () => pendLog.length || NUMS.some(k => pend[k]) || Object.keys(pend.days).length;
function flush() {
  if (!dirty) return; dirty = false;
  if (!hasPend()) return;
  save(K.st, merge(load(K.st, null), pend));
  const cur = load(K.log, []); save(K.log, (Array.isArray(cur) ? cur : []).concat(pendLog).slice(-300));
  pend = emptyDelta(); pendLog = [];
}
setInterval(flush, 2000);
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else if (deferredCss) { deferredCss = false; try { applyCss(); } catch (e) { } } });

/* 只記網域和路徑，不記網址後面的參數（裡面可能有金鑰或個人資料） */
const parse = u => { try { const x = new URL(u, location.href); return { ok: /^https?:$/.test(x.protocol), self: x.origin === location.origin, host: x.hostname, path: x.pathname.slice(0, 60) }; } catch (e) { return { ok: false }; } };
function addLog(k, o) { pendLog.push(Object.assign({ t: Date.now(), k, p: PAGE }, o)); if (pendLog.length > 300) pendLog.splice(0, pendLog.length - 300); }

const SW = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
/* Service Worker 有沒有接手這個網頁（沒接手時，圖片和程式這類資源擋不到） */
const swOn = () => !!(SW && SW.controller);

/* 同一個請求可能被好幾層看到（頁面、Service Worker、資源紀錄），只算一次 */
const seen = new Map();
const seenHosts = new Set();
setInterval(() => { const n = Date.now(); for (const [k, v] of seen) if (n - v.t > 8000) seen.delete(k); }, 5000);
function rec(p) { const k = p.host + p.path; let r = seen.get(k); if (!r) { r = { t: Date.now() }; seen.set(k, r); } return r; }
function observed(p, c, how) {
  const r = rec(p); if (r.obs) return r; r.obs = true;
  bump('observed');
  const cat = p.self ? 'self' : c.cat;
  pend.byCat[cat] = (pend.byCat[cat] || 0) + 1;
  if (!p.self) { const h = pend.hosts[p.host] || (pend.hosts[p.host] = { n: 0, cat }); h.n++; h.cat = cat; }
  if (c.flag) {
    bump('flagged');
    /* 判定要擋，但這次沒擋到：開關關著，或資源已經被瀏覽器載入（Service Worker 還沒接手） */
    if (!c.block) addLog('flagged', { host: p.host, path: p.path, cat: c.cat, rule: c.rule || '', why: 'off' });
    else if (how === 'loaded' && !swOn()) addLog('flagged', { host: p.host, path: p.path, cat: c.cat, rule: c.rule || '', why: 'init' });
  } else {
    bump('allowed');
    if (c.cat === 'white') bump('white');
    /* 第三方網域：每個網域每次開網頁記一筆，讓紀錄看得到「觀察到、放行」 */
    if (!p.self && !seenHosts.has(p.host)) { seenHosts.add(p.host); addLog('seen', { host: p.host, path: p.path, cat: c.cat, rule: c.rule || '' }); }
  }
  changed(); return r;
}
function blocked(p, cat, layer, rule) {
  const r = observed(p, { cat, flag: true, block: true, rule }); if (r.blk) return; r.blk = true;
  bump('blocked'); pend.blockedByCat[cat] = (pend.blockedByCat[cat] || 0) + 1; pend.byLayer[layer] = (pend.byLayer[layer] || 0) + 1;
  addLog('blocked', { host: p.host, path: p.path, cat, layer, rule: rule || '' }); changed();
}
function decide(u) { const p = parse(u); if (!p.ok || p.self) return null; const c = R.classify(p.host, cfg); return Object.assign(c, { p }); }

/* ---------- 第 1 層：觀察網頁實際載入的資源 ---------- */
try {
  new PerformanceObserver(list => { for (const en of list.getEntries()) { try {
    const p = parse(en.name); if (!p.ok) continue;
    observed(p, p.self ? { cat: 'self', flag: false } : R.classify(p.host, cfg), 'loaded');
  } catch (e) { } } }).observe({ type: 'resource', buffered: true });
} catch (e) { }

/* 跨來源 iframe（例如 YouTube 播放器）：只能看到「有一個 iframe 被載入」，裡面的請求和廣告都看不到。
   每個 iframe 每個網址記一次「無法檢查」，不算進阻擋，也不假裝檢查過裡面。 */
let opaqueSeen = new WeakMap();
function opaqueFrame(el) {
  try {
    const src = el.getAttribute('src'); if (!src) return;
    const p = parse(src); if (!p.ok || p.self) return;
    const key = p.host + p.path; if (opaqueSeen.get(el) === key) return; opaqueSeen.set(el, key);
    const c = R.classify(p.host, cfg); if (c.block && cfg.on) return;
    bump('opaque'); addLog('opaque', { host: p.host, path: p.path, cat: c.cat, rule: c.rule || '' }); changed();
  } catch (e) { }
}
try {
  new MutationObserver(ms => { for (const m of ms) {
    if (m.type === 'attributes') { if (m.target.tagName === 'IFRAME') setTimeout(() => opaqueFrame(m.target), 0); continue; }
    for (const n of m.addedNodes) { if (n.nodeType !== 1) continue;
      const list = n.tagName === 'IFRAME' ? [n] : n.querySelectorAll ? n.querySelectorAll('iframe') : [];
      for (const f of list) setTimeout(() => opaqueFrame(f), 0); }
  } }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  const scan = () => document.querySelectorAll('iframe').forEach(opaqueFrame);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
} catch (e) { }

/* ---------- 第 2 層：網頁自己發出的請求（一開網頁就生效） ---------- */
const oFetch = window.fetch;
const inflight = new Map();
const plain = init => !init || (Object.keys(init).every(k => k === 'method' || k === 'credentials' || k === 'mode') && (!init.method || /^get$/i.test(init.method)));
if (typeof oFetch === 'function') {
  window.fetch = function (input, init) {
    let d = null, url = '';
    try { url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input && input.url) || ''; d = url && decide(url); } catch (e) { d = null; }
    if (d && d.block) { blocked(d.p, d.cat, 'page', d.rule); return Promise.reject(new TypeError('Immersive Shield 已阻止這個請求：' + d.p.host)); }
    /* 效能：同一個網址正在下載中，就共用那一次的結果，不重複送出 */
    if (cfg.on && cfg.perf && typeof input === 'string' && plain(init)) {
      try {
        const key = new URL(input, location.href).href;
        const was = inflight.get(key);
        /* 後來的人排隊，等第一個回來時各拿一份複本；沒有人排隊就不複製，不會多佔記憶體 */
        if (was) { pend.merged++; changed(); return new Promise((ok, no) => was.push([ok, no])); }
        const wait = []; inflight.set(key, wait);
        return oFetch.apply(window, arguments).then(r => {
          if (inflight.get(key) === wait) inflight.delete(key);
          for (const [ok] of wait) { try { ok(r.clone()); } catch (e) { } }
          return r;
        }, err => {
          if (inflight.get(key) === wait) inflight.delete(key);
          for (const [, no] of wait) no(err);
          throw err;
        });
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
    if (d) { blocked(d.p, d.cat, 'page', d.rule); setTimeout(() => { try { this.dispatchEvent(new ProgressEvent('error')); this.dispatchEvent(new ProgressEvent('loadend')); } catch (e) { } }, 0); return; }
    return xs.apply(this, arguments);
  };
} catch (e) { }
try {
  if (navigator.sendBeacon) {
    const ob = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (u, data) { try { const d = decide(String(u)); if (d && d.block) { blocked(d.p, d.cat, 'page', d.rule); return false; } } catch (e) { } return ob(u, data); };
  }
} catch (e) { }

/* ---------- 第 3 層：Service Worker（擋圖片、程式等資源） ---------- */
function pushSW() {
  if (!SW) return;
  const m = { type: 'shield-cfg', cfg };
  try { if (SW.controller) SW.controller.postMessage(m); } catch (e) { }
  try { SW.ready.then(r => { if (r.active && r.active !== SW.controller) r.active.postMessage(m); }).catch(() => { }); } catch (e) { }
}
const pongs = new Map();
if (SW) {
  SW.addEventListener('message', e => { try { const d = e.data;
    if (d && d.type === 'shield-blocked') blocked({ ok: true, self: false, host: String(d.host || ''), path: String(d.path || '') }, String(d.cat || 'custom'), 'sw', String(d.rule || ''));
    if (d && d.type === 'shield-pong' && pongs.has(d.id)) { pongs.get(d.id)(d); pongs.delete(d.id); }
  } catch (x) { } });
  /* 第一次開網站：Service Worker 裝好後會直接接手這個網頁（不用重新整理、不會打斷播放），接手時把設定交給它 */
  SW.addEventListener('controllerchange', () => { pushSW(); addLog('cfg', { msg: 'Service Worker 已接手這個網頁，資源阻擋開始生效' }); changed(); });
  /* 每個頁面都確保註冊同一個 Service Worker（影片頁、控制台直接打開時也一樣）。已經註冊過就什麼都不會變 */
  const reg = () => { try { if (BASE) SW.register(BASE + 'sw.js', { scope: BASE }).catch(() => { }); } catch (e) { } };
  if (document.readyState === 'complete') reg(); else addEventListener('load', reg);
}
pushSW();
let updAsked = 0;
function askUpdate() { if (Date.now() - updAsked < 60000) return; updAsked = Date.now();
  try { SW.getRegistration(BASE || undefined).then(r => r && r.update()).catch(() => { }); } catch (e) { } }
function ping(ms) {
  return new Promise(res => {
    if (!SW || !SW.controller) return res(null);
    const id = Math.random().toString(36).slice(2);
    pongs.set(id, res);
    try { SW.controller.postMessage({ type: 'shield-ping', id }); } catch (e) { pongs.delete(id); return res(null); }
    setTimeout(() => { if (pongs.has(id)) { pongs.delete(id); res(null); } }, ms || 1500);
  });
}
async function swInfo() {
  const o = { supported: !!SW, registered: false, state: 'none', controlled: swOn(), pong: null, synced: false };
  if (!SW) return o;
  try {
    const r = await SW.getRegistration(BASE || undefined);
    if (r) { o.registered = true; o.state = r.installing ? 'installing' : r.waiting ? 'waiting' : r.active ? r.active.state : 'none'; }
  } catch (e) { }
  o.controlled = swOn();
  if (o.controlled) {
    o.pong = await ping(1500);
    if (o.pong && o.pong.rev === cfg.rev && o.pong.on === cfg.on) o.synced = true;
    else if (o.pong) pushSW();
    /* Service Worker 用的規則版本和網頁不一樣（舊版還沒更新）：照實回報，並請瀏覽器去檢查新版 */
    if (o.pong) { o.rules = o.pong.rules; o.rulesMatch = o.pong.rules === R.VERSION; if (!o.rulesMatch) askUpdate(); }
  }
  return o;
}

/* ---------- iOS PWA 狀態 ---------- */
const UA = navigator.userAgent || '';
const isIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const standalone = () => { try { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } };
/* 從主畫面開啟時，請系統把這個網站的資料（本機音樂、設定）列為「持久保存」，空間不足時比較不會被清掉。不會跳出任何詢問視窗（Safari、Chrome） */
if (standalone()) { try { navigator.storage && navigator.storage.persisted && navigator.storage.persisted().then(p => { if (!p && navigator.storage.persist) navigator.storage.persist().catch(() => { }); }).catch(() => { }); } catch (e) { } }
async function pwaInfo() {
  const o = { ios: isIOS, standalone: standalone(), sw: !!SW, controlled: swOn(), persisted: null, persistSupported: !!(navigator.storage && navigator.storage.persisted) };
  try { if (o.persistSupported) o.persisted = await navigator.storage.persisted(); } catch (e) { }
  return o;
}

/* ---------- 第 4 層：網頁元素（只動本網站自己的 DOM） ---------- */
const PROT = R.PROTECTED;
/* 播放器與主要介面的「模型」：在控制台新增規則時，控制台頁面本身沒有播放器，
   所以也拿這個模型檢查，確定規則套到音樂頁、影片頁時不會蓋到播放器 */
let model = null;
function protModel() {
  if (model) return model;
  const d = document.implementation.createHTMLDocument('');
  const main = d.createElement('main'); main.id = 'app'; main.className = 'app'; d.body.appendChild(main);
  const tagFor = id => /Btn$/.test(id) ? 'button' : /^(pos|vol)$/.test(id) ? 'input' : id === 'ttl' ? 'h1' : id === 'who' ? 'p' : 'div';
  for (const t of PROT.split(',')) {
    const s = t.trim(); let el;
    if (s[0] === '#') { el = d.createElement(tagFor(s.slice(1))); el.id = s.slice(1); }
    else if (s[0] === '.') { el = d.createElement(s === '.sheet' ? 'aside' : s === '.top' ? 'header' : 'section'); el.className = s.slice(1); }
    else if (/^(iframe|video|audio)$/.test(s)) el = d.createElement(s);
    if (el) main.appendChild(el);
  }
  return (model = d);
}
/* 規則會不會蓋到播放器或主要介面 */
function unsafe(sel) {
  let els; try { els = document.querySelectorAll(sel); } catch (e) { return '這不是有效的 CSS 選擇器'; }
  for (const el of els) { if (el.matches(PROT) || el.querySelector(PROT)) return '這條規則會蓋到播放器或主要介面'; }
  try { for (const el of protModel().querySelectorAll(sel)) if (el.matches(PROT) || el.querySelector(PROT)) return '這條規則會蓋到播放器或主要介面'; } catch (e) { }
  return '';
}
const css = document.createElement('style'); css.id = 'immShieldCss';
function activeCss() {
  if (!cfg.on) return [];
  const out = [];
  for (const b of R.BUILTIN_CSS) if (!cfg.off.includes(b.id) && (b.cat === 'ads' ? cfg.ads : cfg.clean)) out.push({ sel: b.sel, cat: b.cat, id: b.id });
  for (const r of cfg.css) if (r.on && (r.cat === 'ads' ? cfg.ads : cfg.clean)) out.push({ sel: r.sel, cat: r.cat });
  return out;
}
let lastSig = '', deferredCss = false;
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
    lastSig = sig;
    const all = load(K.rules, {}); all[PAGE] = { t: Date.now(), res, total }; save(K.rules, all);
    for (const [sel, v] of Object.entries(res)) if (v.n || v.skip) addLog('rule', { sel: sel.slice(0, 80), n: v.n, skip: v.skip || '' });
    changed();
  }
}
/* 非必要資源：播放器以外的圖片延後載入（快捲到才下載）、降低優先順序。關掉時把這裡改過的恢復原狀 */
const PLAYER = '#vid,#pframe,#yt';
function lazyImg(el) {
  if (el.hasAttribute('loading') || el.closest(PLAYER)) return false;
  el.loading = 'lazy'; el.decoding = 'async'; try { el.fetchPriority = 'low'; } catch (e) { }
  el.setAttribute('data-imm-lazy', '1'); pend.lazy++; dirty = true; return true;
}
function applyRes() {
  if (cfg.on && cfg.res) { for (const el of document.querySelectorAll('img:not([loading])')) lazyImg(el); }
  else for (const el of document.querySelectorAll('img[data-imm-lazy]')) { el.removeAttribute('loading'); el.removeAttribute('fetchpriority'); el.removeAttribute('data-imm-lazy'); }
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
        if (d && d.block) { el.remove(); blocked(d.p, d.cat, 'dom', d.rule); }
      } else if (cfg.res) lazyImg(el);
    }
  }
  /* 效能：網頁在背景時（例如鎖螢幕聽歌），清理工作先不做，回到前景再一次處理 */
  if (cfg.perf && document.hidden) { deferredCss = true; return; }
  if (!cssTimer) cssTimer = setTimeout(() => { cssTimer = 0; try { applyCss(); } catch (e) { } }, 800);
} catch (e) { } });
mo.observe(document.documentElement, { childList: true, subtree: true });
const boot = () => { try { applyCss(); applyRes(); } catch (e) { } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

/* ---------- 設定變更（含版本紀錄與還原） ---------- */
function commit(next, what) {
  next = R.fix(next); next.rev = (cfg.rev || 0) + 1;
  const hist = load(K.hist, []); hist.push({ rev: cfg.rev || 0, t: Date.now(), what, cfg }); save(K.hist, hist.slice(-15));
  cfg = next; save(K.cfg, cfg);
  addLog('cfg', { msg: what }); applyCss(); applyRes(); pushSW(); changed(); flush();
  return true;
}
/* 另一個分頁（例如防護控制台）改了設定或統計：這裡跟著更新 */
addEventListener('storage', e => { try {
  if (e.key === K.cfg) { cfg = R.fix(load(K.cfg, null)); applyCss(); applyRes(); pushSW(); notify(); }
  if (e.key === K.st && !e.newValue) { pend = emptyDelta(); pendLog = []; seen.clear(); seenHosts.clear(); opaqueSeen = new WeakMap(); setTimeout(() => { document.querySelectorAll('iframe').forEach(opaqueFrame); flush(); }, 0); notify(); }
  else if (e.key === K.st || e.key === K.log) notify();
} catch (x) { } });

const ok = (v, msg) => ({ ok: v, msg });
const NAMES = { on: '防護總開關', ads: '網站廣告資源管理', trackers: '第三方追蹤器防護', clean: '網頁干擾元素清理', res: '非必要資源管理', perf: '效能最佳化' };
const ownHost = d => R.match(location.hostname, d) || R.match(d, location.hostname);
function checkBlack(d, except) {
  if (!R.validDomain(d)) return '網域格式不對，例如：tracker.example.com';
  if (ownHost(d)) return '這是本網站自己的網域，不能加入黑名單';
  const e = R.essentialOf(d); if (e) return '這是必要服務（' + e.why + '），不能加入黑名單';
  if (d !== except && cfg.black.includes(d)) return '已經在黑名單裡了';
  return '';
}
function checkWhite(d, except) {
  if (!R.validDomain(d)) return '網域格式不對，例如：cdn.example.com';
  if (R.essentialOf(d)) return '這已經是內建的必要服務，不用再加';
  if (d !== except && cfg.white.includes(d)) return '已經在白名單裡了';
  return '';
}
window.IMM_SHIELD = {
  version: R.VERSION, rules: R, page: PAGE, base: BASE, names: NAMES,
  get cfg() { return JSON.parse(JSON.stringify(cfg)); },
  stats: () => merge(load(K.st, null), pend),
  log: () => { const a = load(K.log, []); return (Array.isArray(a) ? a : []).concat(pendLog).slice(-300); },
  ruleResults: () => load(K.rules, {}),
  history: () => load(K.hist, []),
  classify: u => { const p = parse(u); if (!p.ok) return null; return p.self ? { cat: 'self', flag: false, block: false, rule: '' } : R.classify(p.host, cfg); },
  swState: () => !SW ? 'unsupported' : SW.controller ? 'active' : 'waiting',
  swInfo, ping, pwaInfo,
  onChange: f => { listeners.add(f); return () => listeners.delete(f); },
  set(patch) { const n = Object.assign({}, cfg);
    const said = []; for (const k of Object.keys(NAMES)) if (k in patch) { n[k] = !!patch[k]; said.push(NAMES[k] + (n[k] ? '開啟' : '關閉')); }
    return commit(n, said.join('、') || '更新設定') && ok(true, ''); },
  addBlack(d) { d = R.norm(d); const bad = checkBlack(d); if (bad) return ok(false, bad);
    commit(Object.assign({}, cfg, { black: cfg.black.concat(d), white: cfg.white.filter(x => x !== d) }), '黑名單加入 ' + d); return ok(true, ''); },
  removeBlack(d) { commit(Object.assign({}, cfg, { black: cfg.black.filter(x => x !== d) }), '黑名單移除 ' + d); return ok(true, ''); },
  editBlack(from, to) { to = R.norm(to); if (!cfg.black.includes(from)) return ok(false, '找不到這一條');
    if (to === from) return ok(true, ''); const bad = checkBlack(to, from); if (bad) return ok(false, bad);
    commit(Object.assign({}, cfg, { black: cfg.black.map(x => x === from ? to : x), white: cfg.white.filter(x => x !== to) }), '黑名單 ' + from + ' 改成 ' + to); return ok(true, ''); },
  addWhite(d) { d = R.norm(d); const bad = checkWhite(d); if (bad) return ok(false, bad);
    commit(Object.assign({}, cfg, { white: cfg.white.concat(d), black: cfg.black.filter(x => x !== d) }), '白名單加入 ' + d); return ok(true, ''); },
  removeWhite(d) { commit(Object.assign({}, cfg, { white: cfg.white.filter(x => x !== d) }), '白名單移除 ' + d); return ok(true, ''); },
  editWhite(from, to) { to = R.norm(to); if (!cfg.white.includes(from)) return ok(false, '找不到這一條');
    if (to === from) return ok(true, ''); const bad = checkWhite(to, from); if (bad) return ok(false, bad);
    commit(Object.assign({}, cfg, { white: cfg.white.map(x => x === from ? to : x), black: cfg.black.filter(x => x !== to) }), '白名單 ' + from + ' 改成 ' + to); return ok(true, ''); },
  addCss(sel, cat) { sel = String(sel || '').trim(); if (!sel) return ok(false, '請輸入 CSS 選擇器');
    const bad = unsafe(sel); if (bad) return ok(false, bad);
    if (cfg.css.some(r => r.sel === sel)) return ok(false, '已經有這條規則了');
    commit(Object.assign({}, cfg, { css: cfg.css.concat({ sel, cat: cat === 'ads' ? 'ads' : 'clean', on: true, t: Date.now() }) }), '新增規則 ' + sel); return ok(true, ''); },
  toggleCss(sel, on) { commit(Object.assign({}, cfg, { css: cfg.css.map(r => r.sel === sel ? Object.assign({}, r, { on: !!on }) : r) }), (on ? '啟用' : '停用') + '規則 ' + sel); return ok(true, ''); },
  removeCss(sel) { commit(Object.assign({}, cfg, { css: cfg.css.filter(r => r.sel !== sel) }), '刪除規則 ' + sel); return ok(true, ''); },
  toggleBuiltin(id, on) { const off = cfg.off.filter(x => x !== id); if (!on) off.push(id); commit(Object.assign({}, cfg, { off }), (on ? '啟用' : '停用') + '內建規則 ' + id); return ok(true, ''); },
  restore(rev) { const h = load(K.hist, []).find(x => x.rev === rev); if (!h) return ok(false, '找不到這個版本'); commit(h.cfg, '還原到第 ' + rev + ' 版'); return ok(true, ''); },
  reset() { commit(Object.assign({}, R.DEFAULTS), '恢復預設設定'); return ok(true, ''); },
  clearStats() { pend = emptyDelta(); pendLog = []; seen.clear(); seenHosts.clear(); opaqueSeen = new WeakMap(); setTimeout(() => document.querySelectorAll('iframe').forEach(opaqueFrame), 0); dirty = false; try { localStorage.removeItem(K.st); localStorage.removeItem(K.log); localStorage.removeItem(K.rules); } catch (e) { } lastSig = ''; applyCss(); notify(); return ok(true, ''); },
  flush: () => { dirty = true; flush(); },
  async cacheInfo() { const out = { caches: [], usage: null, quota: null };
    try { if (window.caches) for (const k of await caches.keys()) { const c = await caches.open(k); out.caches.push({ name: k, items: (await c.keys()).length }); } } catch (e) { }
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); out.usage = e.usage; out.quota = e.quota; } } catch (e) { }
    return out; },
  async clearOfflineCache() { let n = 0; try { for (const k of await caches.keys()) if (/^immersion-v/.test(k)) { await caches.delete(k); n++; } } catch (e) { } addLog('cfg', { msg: '清除離線快取' }); changed(); return ok(true, n ? '已清除，下次開啟會重新下載' : '目前沒有離線快取'); }
};
} catch (e) { try { localStorage.setItem('imm.shield.err', String(e && e.message || e).slice(0, 200)); } catch (x) { } }
})();
