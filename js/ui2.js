/* Immersive music：新版面（Spotify 式架構＋霧面玻璃）
   ‧ 底部分頁列：首頁／搜尋／媒體庫／影片；原本的按鈕、面板、功能全部保留，只是多了入口
   ‧ 首頁、媒體庫在播放畫面底下；切過去時播放畫面隱形
   ‧ YouTube 規定：播放中的播放器要完整露出、至少 200×200、不能被蓋住
     → 在首頁／媒體庫、YouTube 正在播：播放器本身（同一個，不重新載入）移到底部小影片卡，16:9、高度 ≥ 200
     → 本機歌曲或 YouTube 已暫停：只顯示細長播放條
   ‧ 子畫面：在正在播放畫面往右滑（或按右上角子畫面鈕、或把底部小影片卡往右滑）
     → 縮成可拖動的浮動小視窗（影片 240×200，仍完整露出），可以繼續逛首頁／媒體庫，音樂不停
   ‧ 不碰 YouTube 播放器內容、不碰廣告、不在背景強迫播放 */
(() => {
'use strict';
if (typeof Q === 'undefined' || !window.IMM_PLAYER) return;
const P = window.IMM_PLAYER;
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  home: svg('<path fill="currentColor" d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>'),
  search: svg('<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  lib: svg('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5 4v16M10 4v16M15 5l4 15"/>'),
  video: svg('<rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M10 9v6l5-3z"/>'),
  play: svg('<path fill="currentColor" d="M7 4.6v14.8c0 .8.9 1.3 1.6.9l12-7.4c.6-.4.6-1.4 0-1.8l-12-7.4C7.9 3.3 7 3.8 7 4.6z"/>'),
  pause: svg('<rect fill="currentColor" x="6" y="4" width="4.2" height="16" rx="1.2"/><rect fill="currentColor" x="13.8" y="4" width="4.2" height="16" rx="1.2"/>'),
  next: svg('<path fill="currentColor" d="M18 5h-2.5v14H18zM4 5.8v12.4c0 .8.9 1.2 1.5.8L14 13a1.2 1.2 0 0 0 0-2L5.5 5c-.6-.4-1.5 0-1.5.8z"/>'),
  down: svg('<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6"/>'),
  up: svg('<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="m6 15 6-6 6 6"/>'),
  heart: svg('<path fill="currentColor" d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>'),
  plus: svg('<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M12 5v14M5 12h14"/>'),
  phone: svg('<rect x="7" y="3" width="10" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 18h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  queue: svg('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 6h11M4 11h11M4 16h7"/><path fill="currentColor" d="M15 14.2v5.6c0 .5.5.7.9.5l4.5-2.8c.4-.2.4-.8 0-1l-4.5-2.8c-.4-.2-.9 0-.9.5z"/>'),
  stats: svg('<path fill="currentColor" d="M4 13h3.5v7H4zm6.25-6h3.5v13h-3.5zM16.5 3H20v17h-3.5z"/>'),
  pip: svg('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m9 9 5.5 5.5M14.5 10v4.5H10"/><rect x="15.5" y="15.5" width="5" height="5" rx="1" fill="currentColor"/>'),
  close: svg('<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/>'),
  shield: svg('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z"/>')
};
const body = document.body;
body.classList.add('u2');

/* ---------- 霧面顆粒 ---------- */
body.insertAdjacentHTML('afterbegin', '<div id="u2grain" aria-hidden="true"></div>');

/* ---------- 頁面 ---------- */
body.insertAdjacentHTML('beforeend', `
<section class="u2view" id="u2home" aria-label="首頁"><div></div></section>
<section class="u2view" id="u2lib" aria-label="媒體庫"><div></div></section>
<div id="u2mini" role="region" aria-label="正在播放">
  <div id="u2slot"></div>
  <div id="u2bar">
    <img alt="" id="u2img">
    <span class="u2t"><b id="u2ttl"></b><small id="u2who"></small></span>
    <button class="ib" id="u2open" aria-label="展開正在播放">${I.up}</button>
    <button class="ib" id="u2play" aria-label="播放">${I.play}</button>
    <button class="ib" id="u2next" aria-label="下一首">${I.next}</button>
    <span id="u2prog"><i></i></span>
  </div>
</div>
<div id="u2pip" role="region" aria-label="子畫面播放">
  <div id="u2pslot"><img alt="" id="u2pimg"></div>
  <div id="u2pctl" title="按住這一條可以拖動，往右滑可以收起">
    <button class="ib" id="u2pclose" aria-label="關閉子畫面">${I.close}</button>
    <i class="u2grip" aria-hidden="true"></i>
    <button class="ib" id="u2pplay" aria-label="播放">${I.play}</button>
    <button class="ib" id="u2pnext" aria-label="下一首">${I.next}</button>
    <button class="ib" id="u2popen" aria-label="展開正在播放">${I.up}</button>
  </div>
</div>
<nav id="u2tabs" aria-label="主要分頁">
  <button data-v="home">${I.home}首頁</button>
  <button data-v="search">${I.search}搜尋</button>
  <button data-v="lib">${I.lib}媒體庫</button>
  <a href="video/">${I.video}影片</a>
</nav>`);
const $u = id => document.getElementById(id);
const top = document.querySelector('.top');
if (top) top.insertAdjacentHTML('afterbegin', `<button class="ib" id="u2down" aria-label="回到首頁">${I.down}</button><button class="ib" id="u2pipBtn" aria-label="縮小成浮動小視窗（也可以往右滑）">${I.pip}</button>`);

/* ---------- 切換頁面 ---------- */
let view = 'home';
try { view = sessionStorage.getItem('u2view') || 'home'; } catch (e) { }
if (!['home', 'lib', 'np'].includes(view)) view = 'home';
let pip = false, back = 'home';
try { pip = sessionStorage.getItem('u2pip') === '1'; back = sessionStorage.getItem('u2back') || 'home'; } catch (e) { }
if (!['home', 'lib'].includes(back)) back = 'home';
function setPip(on) { pip = !!on; try { sessionStorage.setItem('u2pip', pip ? '1' : '0'); } catch (e) { } }
function setView(v) {
  if (v !== 'np') { back = v; try { sessionStorage.setItem('u2back', v); } catch (e) { } }
  view = v; body.dataset.u2 = v;
  try { sessionStorage.setItem('u2view', v); } catch (e) { }
  document.querySelectorAll('#u2tabs button').forEach(b => { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (v === 'home') renderHome();
  if (v === 'lib') renderLib();
  tick();
}
window.IMM_UI = { setView, view: () => view, pip: () => pip, toPip };
$u('u2tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v === 'search') { const s = $u('srBtn'); if (s) s.click(); else openS('aSheet'); return; }
  setView(b.dataset.v);
});
$u('u2down').onclick = () => { setPip(false); setView(back); };
$u('u2pipBtn').onclick = () => toPip();
$u('u2bar').addEventListener('click', e => { if (e.target.closest('#u2play,#u2next')) return; setView('np'); });
/* 按下去馬上換圖示、馬上出現小影片卡，不用等 YouTube 回報（比較不會覺得延遲） */
let optOn = null, optUntil = 0;
function pressPlay() {
  const was = P.isPlaying(), b = $u('playBtn');
  if (b) b.click();
  optOn = !was; optUntil = Date.now() + 1800;
  if (optOn) lastPlayAt = Date.now();
  lastOn = null; tick();
}
function pressNext() { const b = $u('nextBtn'); if (b) b.click(); lastPlayAt = Date.now(); lastKey = ''; tick(); setTimeout(tick, 120); }
$u('u2play').onclick = e => { e.stopPropagation(); pressPlay(); }; // 不要同時觸發「點播放條＝展開」
$u('u2next').onclick = e => { e.stopPropagation(); pressNext(); };
$u('u2pplay').onclick = pressPlay;
$u('u2pnext').onclick = pressNext;
$u('u2popen').onclick = () => expandFromPip();
$u('u2pclose').onclick = () => hidePip();

/* ---------- 子畫面（浮動小視窗） ---------- */
const PW = 240, PV = 200; // 影片區 240×200：YouTube 規定至少 200×200
const pipEl = $u('u2pip');
const tabH = () => ($u('u2tabs').getBoundingClientRect().height || 68);
let px = null, py = null;
try { const p = JSON.parse(sessionStorage.getItem('u2pippos') || 'null'); if (p) { px = p[0]; py = p[1]; } } catch (e) { }
let satV = null; addEventListener('resize', () => { satV = null; }); function clampPip(snap) {
  const W = innerWidth, H = innerHeight, ph = pipEl.offsetHeight || PV + 48;
  const w = Math.min(PW, W - 16);
  if (px == null) px = W - w - 12;
  if (py == null) py = H - tabH() - ph - 12;
  if (snap) px = px + w / 2 < W / 2 ? 12 : W - w - 12;
  px = Math.max(8, Math.min(W - w - 8, px));
  if (satV === null) satV = parseFloat(getComputedStyle(body).getPropertyValue('--sat')) || 0; py = Math.max(8 + satV, Math.min(H - tabH() - ph - 8, py)); // 算一次就好（拖動時每次都算會卡）
  if (body.style.getPropertyValue('--u2px') !== px + 'px') body.style.setProperty('--u2px', px + 'px'); if (body.style.getPropertyValue('--u2py') !== py + 'px') body.style.setProperty('--u2py', py + 'px');
}
function savePip() { try { sessionStorage.setItem('u2pippos', JSON.stringify([px, py])); } catch (e) { } }
/* 絲滑動畫：影片從原本的位置「飛」過去（只動 transform，不重新載入、不藏影片） */
const EASE = 'cubic-bezier(.22,.9,.25,1)';
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const vidEl = () => document.querySelector('.vid');
let flyUntil = 0; // 動畫進行中：先不重新對位影片（避免量到動畫中的位置）
/* 動畫進行中：背景流動圖先停、毛玻璃先關（iPhone 同時做模糊＋移動最容易卡），結束後恢復 */ let calmT = 0; function busy(ms) { const until = Date.now() + ms + 80; window.immCalmUntil = Math.max(window.immCalmUntil || 0, until); body.classList.add('u2fly'); clearTimeout(calmT); const end = () => { const left = (window.immCalmUntil || 0) - Date.now(); if (left > 5) calmT = setTimeout(end, left); else body.classList.remove('u2fly'); }; calmT = setTimeout(end, window.immCalmUntil - Date.now()); } function anim(el, frames, ms, fill) { try { if (el && el.animate && !calm()) { busy(ms); return el.animate(frames, { duration: ms, easing: EASE, fill: fill || 'none' }); } } catch (e) { } return null; }
function flyTf(r0, r1) {
  return `translate(${r0.left - r1.left}px,${r0.top - r1.top}px) scale(${r0.width / r1.width},${r0.height / r1.height})`;
}
function toPip(r0) {
  if (!r0 || !r0.width) {
    const src = view === 'np' ? vidEl() : ($u('u2mini').classList.contains('dock') ? $u('u2slot') : $u('u2mini'));
    r0 = src && src.getBoundingClientRect();
  }
  setPip(true);
  setView(back);
  const r1 = $u('u2pslot').getBoundingClientRect();
  if (!r0 || !r0.width || !r1.width || calm()) { pipEl.classList.remove('pop'); void pipEl.offsetWidth; pipEl.classList.add('pop'); return; }
  const tf = flyTf(r0, r1);
  pipEl.style.transformOrigin = '0 0';
  flyUntil = Date.now() + 440;
  anim(pipEl, [{ transform: tf }, { transform: 'none' }], 420);
  anim($u('u2pctl'), [{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], 420);
  if (body.classList.contains('u2dock')) { const v = vidEl(); v.style.transformOrigin = '0 0'; anim(v, [{ transform: tf }, { transform: 'none' }], 420); }
  document.querySelectorAll('.u2view').forEach(w => { if (getComputedStyle(w).display !== 'none') anim(w, [{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], 360); });
}
/* 往右滑收起子畫面：音樂不停，影片從小視窗滑進下方小卡（全程都看得到，不會被藏起來） */
let hiding = false;
function hidePip() {
  if (hiding || !pip) return;
  hiding = true;
  const r0 = $u('u2pslot').getBoundingClientRect();
  pipEl.style.transform = ''; $u('u2pctl').style.opacity = '';
  setPip(false); tick();
  hiding = false;
  flyUntil = Date.now() + 400;
  anim($u('u2mini'), [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 320);
  if (!body.classList.contains('u2dock')) return;
  const v = vidEl(), r1 = $u('u2slot').getBoundingClientRect();
  if (!v || !r0.width || !r1.width) return;
  v.style.transformOrigin = '0 0';
  anim(v, [{ transform: flyTf(r0, r1) }, { transform: 'none' }], 380);
}
/* 從子畫面展開：影片從小視窗放大回原位 */
function expandFromPip() {
  const r0 = $u('u2pslot').getBoundingClientRect(), on = pipEl.classList.contains('on');
  setView('np');
  const v = vidEl(); if (!on || !v) return;
  const r1 = v.getBoundingClientRect(); if (!r0.width || !r1.width) return;
  v.style.transformOrigin = '0 0';
  anim(v, [{ transform: flyTf(r0, r1) }, { transform: 'none' }], 380);
  anim($u('app'), [{ opacity: .35 }, { opacity: 1 }], 320);
}
/* 拖動子畫面（按住下方控制條） */
(() => {
  const ctl = $u('u2pctl'); let sx = 0, sy = 0, ox = 0, oy = 0, id = null, over = 0, lx = 0, lt = 0, vx = 0, rightSide = false;
  const pw = () => Math.min(PW, innerWidth - 16);
  // 拉過右邊界：小視窗只輕輕頂一下（影片不會跑出螢幕），控制列變淡＝放開就收起
  const shift = x => { pipEl.style.transform = x ? `translateX(${Math.min(8, x * .12)}px)` : ''; $u('u2pctl').style.opacity = x ? String(Math.max(.35, 1 - x / 120)) : ''; };
  ctl.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || hiding) return;
    id = e.pointerId; sx = e.clientX; sy = e.clientY; ox = px; oy = py; over = 0; lx = e.clientX; lt = e.timeStamp; vx = 0;
    rightSide = ox + pw() / 2 > innerWidth / 2;
    pipEl.classList.add('drag'); try { ctl.setPointerCapture(id); } catch (err) { }
  });
  ctl.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; busy(250);
    const dt = e.timeStamp - lt; if (dt > 0) vx = vx * .4 + (e.clientX - lx) / dt * .6; lx = e.clientX; lt = e.timeStamp;
    const want = ox + e.clientX - sx, maxX = innerWidth - pw() - 8;
    px = want; py = oy + e.clientY - sy; clampPip(false);
    over = Math.max(0, want - maxX); shift(over);
    if (body.classList.contains('u2dock')) place($u('u2pslot')); // 影片跟著小視窗（含輕頂）
  });
  const up = e => {
    if (e.pointerId !== id) return; id = null; pipEl.classList.remove('drag');
    const fling = e.type === 'pointerup' && (over > 60 || (rightSide && vx > .6 && e.clientX - sx > 30));
    shift(0);
    if (fling) { clampPip(true); savePip(); if (body.classList.contains('u2dock')) place($u('u2pslot')); hidePip(); return; }
    over = 0; clampPip(true); savePip(); if (body.classList.contains('u2dock')) place($u('u2pslot'));
  };
  ctl.addEventListener('pointerup', up); ctl.addEventListener('pointercancel', up);
})();

/* 往右滑：正在播放畫面 → 子畫面；底部小影片卡 → 子畫面 */
function swipeRight(el, go, skip) {
  let x0 = 0, y0 = 0, t0 = 0, on = false, horiz = null;
  const moveEl = () => (view === 'np' ? $u('app') : $u('u2mini'));
  let lx = 0, lt = 0, vx = 0;
  const reset = smooth => {
    const m = moveEl(); if (!m) return;
    if (smooth && m.style.transform && !calm()) { const f = m.style.transform, o = m.style.opacity || '1'; m.style.transform = ''; m.style.opacity = ''; m.style.transition = ''; anim(m, [{ transform: f, opacity: o }, { transform: 'none', opacity: 1 }], 280); return; }
    m.style.transform = ''; m.style.opacity = ''; m.style.transition = ''; m.style.transformOrigin = '';
  };
  el.addEventListener('touchstart', e => {
    on = false; horiz = null;
    if (e.touches.length !== 1 || (skip && skip(e.target))) return;
    const t = e.touches[0]; if (t.clientX < 24) return; // 留給 Safari 的邊緣返回手勢
    x0 = lx = t.clientX; y0 = t.clientY; t0 = lt = Date.now(); vx = 0; on = true;
  }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!on) return;
    const t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (horiz === null && Math.abs(dx) + Math.abs(dy) > 10) horiz = Math.abs(dx) > Math.abs(dy) * 1.3;
    const now = Date.now(); if (now > lt) vx = vx * .4 + (t.clientX - lx) / (now - lt) * .6; lx = t.clientX; lt = now;
    if (!horiz) return; busy(250);
    const m = moveEl(); if (!m) return;
    const d = Math.max(0, dx);
    m.style.transition = 'none';
    if (view === 'np') { const x = 14 * (1 - Math.exp(-d / 90)); m.style.transform = d ? `translateX(${x.toFixed(1)}px)` : ''; } // 輕輕跟著手指（影片不縮小、不出螢幕），放開再飛進子畫面
    else { m.style.transform = d ? `translateX(${d * .6}px)` : ''; m.style.opacity = String(Math.max(.5, 1 - d / 600)); }
  }, { passive: true });
  const end = e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    const okDir = horiz && Math.abs(dy) < Math.max(dx, 1) * .7;
    const yes = e.type === 'touchend' && okDir && (dx > 70 || (dx > 35 && vx > .45)) && Date.now() - t0 < 900;
    if (!yes) { reset(true); return; }
    let r0 = null;
    if (view === 'np') { const v = vidEl(); r0 = v && v.getBoundingClientRect(); }
    else { const m = $u('u2mini'); r0 = (m.classList.contains('dock') ? $u('u2slot') : m).getBoundingClientRect(); }
    reset(false); go(r0);
  };
  el.addEventListener('touchend', end, { passive: true });
  el.addEventListener('touchcancel', end, { passive: true });
}
swipeRight($u('app'), r0 => { if (view === 'np' && Q[cur]) toPip(r0); }, t => !!t.closest('input,textarea,select,#ly,.sheet,[contenteditable]'));
swipeRight($u('u2bar'), r0 => { if (view !== 'np' && Q[cur]) toPip(r0); });

/* 開歌單面板的某個分頁（沿用原本的歌單面板） */
function openTab(k) { prefs.plTab = k; savePrefs(); const b = $u('plBtn'); if (b) b.click(); else openS('pSheet'); }
const allLists = () => (typeof PLS !== 'undefined' ? PLS.flatMap(c => c.lists) : []);
const listById = id => allLists().find(p => p.id === id);
const grad = p => `linear-gradient(135deg,hsl(${p.h[0]} 45% 46%),hsl(${p.h[1]} 40% 28%))`;
function startList(p) { if (typeof playList !== 'function') return; playList(p, true); setView('np'); }
function startTrack(t) { P.loadTrack(t, true); setView('np'); }

/* ---------- 首頁 ---------- */
function hello() {
  const hr = new Date().getHours();
  const g = hr < 5 ? '晚安' : hr < 11 ? '早安' : hr < 18 ? '午安' : '晚安';
  const n = (($u('acBtn') || {}).getAttribute?.('aria-label') || '').replace(/^帳號：?/, '').trim();
  return n && n !== '帳號' && !/登入/.test(n) ? `${g}，${n}` : g;
}
function topTracks() {
  try { return Object.entries((typeof stats !== 'undefined' && stats.tracks) || {}).filter(([id]) => /^[\w-]{11}$/.test(id)).sort((a, b) => (b[1].plays || 0) * 120 + (b[1].sec || 0) - ((a[1].plays || 0) * 120 + (a[1].sec || 0))).slice(0, 12).map(([id, s]) => ({ id, title: s.title || '', author: s.author || '' })); } catch (e) { return []; }
}
const QUICK = ['PL3oW2tjiIxvTUfDOkivqSDxrxfQccwxsN', 'PL4fGSI1pDJn4eKyK8APGwl0S0wgyHvQyU', 'PLgzTt0k8mXzEk586ze4BjvDXR7c-TUSnx', 'PLO7-VO1D0_6MXmcpkq6zDLZB9h57H01KL', 'PLUD2d-pqyvT6_ztf31hx-5SsUUvY5UsQn'];
let homeSig = '', libSig = '';
function renderHome() {
  const box = $u('u2home').firstElementChild;
  const mine = store.get('mine', []).filter(m => m && m.songs && m.songs.length);
  const tops0 = topTracks(), sig = JSON.stringify([hello(), mine.length, tops0.map(t => t.id + t.title), typeof PLS !== 'undefined' ? PLS.length : 0]);
  if (sig === homeSig && box.firstElementChild) return; // 內容沒變就不重畫（切回首頁比較快）
  homeSig = sig;
  const quick = [];
  quick.push({ k: 'tab:mine', n: mine.length ? '我的歌單' : '我的歌單（還沒建立）', b: I.heart, bg: 'linear-gradient(135deg,#7c6cf0,#4a3fa0)' });
  for (const id of QUICK) { const p = listById(id); if (p) quick.push({ k: 'pl:' + id, n: p.n, b: h(p.b), bg: grad(p) }); }
  const tops = tops0;
  const sec = (title, items, more) => `<section><h2 class="u2h2">${title}${more ? `<button data-tab="${more}">全部</button>` : ''}</h2><div class="u2shelf">${items}</div></section>`;
  const card = p => `<button class="u2card" data-k="pl:${p.id}"><span class="u2art" style="background:${grad(p)}">${h(p.b)}</span><b>${h(p.n)}</b><small>${h(p.d)}</small></button>`;
  const cat = k => (typeof PLS !== 'undefined' ? (PLS.find(c => c.k === k) || { lists: [] }).lists : []);
  box.innerHTML = `
    <div class="u2chips" role="group" aria-label="歌單分類">
      <button aria-pressed="true">全部</button>
      <button data-tab="foryou">為你推薦</button>
      <button data-tab="zh">華語</button>
      <button data-tab="intl">外國</button>
      <button data-tab="live">即時熱門</button>
      <button data-tab="radio">廣播</button>
    </div>
    <h1 class="u2h1">${h(hello())}</h1>
    <div class="u2quick">${quick.map(q => `<button data-k="${q.k}"><span class="u2sq" style="background:${q.bg}">${q.b}</span><span>${h(q.n)}</span></button>`).join('')}</div>
    ${tops.length ? sec('最常聽', tops.map(t => `<button class="u2card" data-k="tr:${t.id}"><span class="u2art" style="background-image:url('https://i.ytimg.com/vi/${t.id}/mqdefault.jpg')"></span><b>${h(t.title)}</b><small>${h(t.author)}</small></button>`).join('')) : ''}
    ${sec('排行榜', cat('rank').map(card).join(''), 'rank')}
    ${sec('熱門歌曲', cat('hot').map(card).join(''), 'hot')}
    ${sec('外國歌曲', cat('intl').map(card).join(''), 'intl')}`;
  box._tops = tops;
}
function onPick(e) {
  const t = e.target.closest('[data-tab]'); if (t) return openTab(t.dataset.tab);
  const b = e.target.closest('[data-k]'); if (!b) return;
  const [kind, val] = [b.dataset.k.slice(0, b.dataset.k.indexOf(':')), b.dataset.k.slice(b.dataset.k.indexOf(':') + 1)];
  if (kind === 'pl') { const p = listById(val); if (p) startList(p); }
  else if (kind === 'tab') openTab(val);
  else if (kind === 'tr') { const x = ($u('u2home').firstElementChild._tops || []).find(t => t.id === val); if (x) startTrack(x); }
  else if (kind === 'sheet') openS(val);
  else if (kind === 'go') location.href = val;
}
$u('u2home').addEventListener('click', onPick);
$u('u2lib').addEventListener('click', onPick);

/* ---------- 媒體庫 ---------- */
function renderLib() {
  const box = $u('u2lib').firstElementChild;
  const mine = store.get('mine', []);
  const sig = JSON.stringify([mine.map(m => m.n + ':' + (m.songs || []).length), Q.length]);
  if (sig === libSig && box.firstElementChild) return;
  libSig = sig;
  const row = (k, th, bg, n, s) => `<button class="u2row" data-k="${k}"><span class="u2th" style="background:${bg}">${th}</span><span><b>${h(n)}</b><small>${h(s)}</small></span></button>`;
  box.innerHTML = `
    <div class="u2libhead"><h1 class="u2h1">媒體庫</h1>
      <button class="ib" data-tab="mine" aria-label="新增或管理我的歌單">${I.plus}</button></div>
    <div class="u2chips" role="group" aria-label="媒體庫分類">
      <button data-tab="mine">我的歌單</button>
      <button data-tab="local">本機音樂</button>
      <button data-k="sheet:qSheet">播放佇列</button>
      <button data-k="sheet:sSheet">聽歌統計</button>
    </div>
    <div class="u2rows">
      ${mine.length ? mine.map(m => row('tab:mine', I.heart, 'linear-gradient(135deg,#7c6cf0,#4a3fa0)', m.n, `我的歌單・${(m.songs || []).length} 首`)).join('') : row('tab:mine', I.heart, 'linear-gradient(135deg,#7c6cf0,#4a3fa0)', '我的歌單', '還沒有歌單，點這裡建立')}
      ${row('tab:local', I.phone, 'linear-gradient(135deg,#7a6a44,#4a4028)', '本機音樂', '從這台裝置加入的音樂檔・可背景播放')}
      ${row('sheet:qSheet', I.queue, 'linear-gradient(135deg,#3f708f,#2a4a60)', '播放佇列', `${Q.length} 首`)}
      ${row('tab:foryou', '推薦', 'linear-gradient(135deg,#8c4b60,#5a2f40)', '為你推薦', '依你常聽的歌自動整理')}
      ${row('tab:live', 'LIVE', 'linear-gradient(135deg,#99653f,#5f3d24)', '即時熱門', '台灣・美國・韓國熱門音樂')}
      ${row('tab:radio', '廣播', 'linear-gradient(135deg,#3f7b73,#25504a)', '廣播', '24 小時音樂直播')}
      ${row('tab:pod', 'Pod', 'linear-gradient(135deg,#4b63a8,#2f3f70)', 'Podcast', '影音 Podcast')}
      ${row('sheet:sSheet', I.stats, 'linear-gradient(135deg,#6c5cb4,#3f3570)', '聽歌統計', '這台裝置的收聽紀錄')}
      ${row('go:shield.html', I.shield, 'linear-gradient(135deg,#5a6470,#343a42)', 'Immersive Shield', '防護控制台')}
    </div>`;
}

/* ---------- 迷你播放條／小影片卡 ---------- */
let lastPlayAt = 0, lastKey = '', lastOn = null;
function shouldDock() {
  if (view === 'np') return false;
  if (optOn === true && Date.now() < optUntil) return true; // 剛按播放：先把小影片卡叫出來
  let eng = 'youtube'; try { eng = P.engine(); } catch (e) { }
  if (eng === 'local' || !Q.length) return false;
  if (typeof ready === 'undefined' || !ready || typeof yts === 'undefined') return false;
  if (yts === 1 || yts === 3) { lastPlayAt = Date.now(); return true; }
  if (yts === 2 || yts === 5) return false;
  return Date.now() - lastPlayAt < 4000 || yts === -1 && lastPlayAt > 0;
}
let placed = ''; function place(slot) {
  const r = (slot || $u('u2slot')).getBoundingClientRect(), s = body.style;
  const k = r.left + ',' + r.top + ',' + r.width + ',' + r.height; if (k === placed && s.getPropertyValue('--u2x')) return; placed = k; /* 位置沒變就不要重設（改 body 上的變數會讓整頁重新計算樣式，iPhone 上會卡） */ s.setProperty('--u2x', r.left + 'px'); s.setProperty('--u2y', r.top + 'px');
  s.setProperty('--u2w', r.width + 'px'); s.setProperty('--u2h', Math.max(200, r.height) + 'px');
}
function ytOk() {
  let eng = 'youtube'; try { eng = P.engine(); } catch (e) { }
  return eng !== 'local' && typeof ready !== 'undefined' && !!ready;
}
let wasPip = false, nTick = 0;
function tick() {
  const mini = $u('u2mini'), it = Q[cur];
  const usePip = pip && view !== 'np' && !!it;
  mini.classList.toggle('has', !!it && !usePip);
  pipEl.classList.toggle('on', usePip);
  if (usePip && !wasPip) clampPip(false);
  wasPip = usePip;
  const pv = usePip && ytOk(); // 子畫面裡 YouTube 影片一直露出（暫停也看得到）
  pipEl.classList.toggle('v', pv);
  const dock = !usePip && !!it && shouldDock();
  mini.classList.toggle('dock', dock);
  body.classList.toggle('u2dock', dock || pv);
  if (Date.now() >= flyUntil) { if (dock) place(); else if (pv) place($u('u2pslot')); }
  if (!it) return;
  let t = null; try { t = P.getCurrentTrack(); } catch (e) { }
  const title = (t && t.title) || it.st || it.title || '', who = (t && t.artist) || it.sa || it.author || '';
  const key = it.id + '|' + title + '|' + who;
  if (key !== lastKey) {
    lastKey = key; $u('u2ttl').textContent = title || '正在載入…'; $u('u2who').textContent = who;
    const src = thumb(it.id, 'mqdefault');
    for (const im of [$u('u2img'), $u('u2pimg')]) { if (src) im.src = src; else im.removeAttribute('src'); }
  }
  let on = P.isPlaying();
  if (optOn !== null) { if (on === optOn || Date.now() > optUntil) optOn = null; else on = optOn; }
  if (on !== lastOn) {
    lastOn = on;
    for (const pb of [$u('u2play'), $u('u2pplay')]) { pb.innerHTML = on ? I.pause : I.play; pb.setAttribute('aria-label', on ? '暫停' : '播放'); }
  }
  if (++nTick % 3 && optOn === null) return; // 進度條不用那麼常更新
  let d = 0, c = 0; try { d = P.getDuration(); c = P.getCurrentTime(); } catch (e) { }
  $u('u2prog').firstElementChild.style.width = d > 0 ? Math.min(100, c / d * 100) + '%' : '0';
}
setInterval(tick, 150);
addEventListener('resize', () => { if (pip) clampPip(true); if (!body.classList.contains('u2dock')) return; if (pipEl.classList.contains('v')) place($u('u2pslot')); else place(); });

document.addEventListener('touchstart', () => { }, { passive: true }); /* iPhone 要有 touchstart 監聽，按鈕「按下去」的樣式才會馬上出現 */ /* 啟動：回到上次看的頁面（同一個分頁工作階段內） */
setView(view);
})();
