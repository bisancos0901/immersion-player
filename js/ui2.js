/* Immersive music：新版面（Spotify 式架構＋霧面玻璃）
   ‧ 底部分頁列：首頁／搜尋／媒體庫／影片；原本的按鈕、面板、功能全部保留，只是多了入口
   ‧ 首頁、媒體庫在播放畫面底下；切過去時播放畫面隱形
   ‧ YouTube 規定：播放中的播放器要完整露出、至少 200×200、不能被蓋住
     → 在首頁／媒體庫、YouTube 正在播：播放器本身（同一個，不重新載入）移到底部小影片卡，16:9、高度 ≥ 200
     → 本機歌曲或 YouTube 已暫停：只顯示細長播放條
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
  shield: svg('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z"/>')
};
const body = document.body;
body.classList.add('u2');

/* ---------- 霧面顆粒 ---------- */
body.insertAdjacentHTML('afterbegin', '<svg id="u2grain" aria-hidden="true" width="100%" height="100%"><filter id="u2n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#u2n)"/></svg>');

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
<nav id="u2tabs" aria-label="主要分頁">
  <button data-v="home">${I.home}首頁</button>
  <button data-v="search">${I.search}搜尋</button>
  <button data-v="lib">${I.lib}媒體庫</button>
  <a href="video/">${I.video}影片</a>
</nav>`);
const $u = id => document.getElementById(id);
const top = document.querySelector('.top');
if (top) top.insertAdjacentHTML('afterbegin', `<button class="ib" id="u2down" aria-label="回到首頁">${I.down}</button>`);

/* ---------- 切換頁面 ---------- */
let view = 'home';
try { view = sessionStorage.getItem('u2view') || 'home'; } catch (e) { }
if (!['home', 'lib', 'np'].includes(view)) view = 'home';
function setView(v) {
  view = v; body.dataset.u2 = v;
  try { sessionStorage.setItem('u2view', v); } catch (e) { }
  document.querySelectorAll('#u2tabs button').forEach(b => { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (v === 'home') renderHome();
  if (v === 'lib') renderLib();
  tick();
}
window.IMM_UI = { setView, view: () => view };
$u('u2tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v === 'search') { const s = $u('srBtn'); if (s) s.click(); else openS('aSheet'); return; }
  setView(b.dataset.v);
});
$u('u2down').onclick = () => setView('home');
$u('u2bar').addEventListener('click', e => { if (e.target.closest('#u2play,#u2next')) return; setView('np'); });
$u('u2play').onclick = () => { const b = $u('playBtn'); if (b) b.click(); setTimeout(tick, 60); };
$u('u2next').onclick = () => { const b = $u('nextBtn'); if (b) b.click(); setTimeout(tick, 60); };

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
function renderHome() {
  const box = $u('u2home').firstElementChild;
  const mine = store.get('mine', []).filter(m => m && m.songs && m.songs.length);
  const quick = [];
  quick.push({ k: 'tab:mine', n: mine.length ? '我的歌單' : '我的歌單（還沒建立）', b: I.heart, bg: 'linear-gradient(135deg,#7c6cf0,#4a3fa0)' });
  for (const id of QUICK) { const p = listById(id); if (p) quick.push({ k: 'pl:' + id, n: p.n, b: h(p.b), bg: grad(p) }); }
  const tops = topTracks();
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
  let eng = 'youtube'; try { eng = P.engine(); } catch (e) { }
  if (eng === 'local' || !Q.length) return false;
  if (typeof ready === 'undefined' || !ready || typeof yts === 'undefined') return false;
  if (yts === 1 || yts === 3) { lastPlayAt = Date.now(); return true; }
  if (yts === 2 || yts === 5) return false;
  return Date.now() - lastPlayAt < 4000 || yts === -1 && lastPlayAt > 0;
}
function place() {
  const r = $u('u2slot').getBoundingClientRect(), s = body.style;
  s.setProperty('--u2x', r.left + 'px'); s.setProperty('--u2y', r.top + 'px');
  s.setProperty('--u2w', r.width + 'px'); s.setProperty('--u2h', Math.max(200, r.height) + 'px');
}
function tick() {
  const mini = $u('u2mini'), it = Q[cur];
  mini.classList.toggle('has', !!it);
  const dock = !!it && shouldDock();
  mini.classList.toggle('dock', dock);
  body.classList.toggle('u2dock', dock);
  if (dock) place();
  if (!it) return;
  let t = null; try { t = P.getCurrentTrack(); } catch (e) { }
  const title = (t && t.title) || it.st || it.title || '', who = (t && t.artist) || it.sa || it.author || '';
  const key = it.id + '|' + title + '|' + who;
  if (key !== lastKey) {
    lastKey = key; $u('u2ttl').textContent = title || '正在載入…'; $u('u2who').textContent = who;
    const im = $u('u2img'), src = thumb(it.id, 'mqdefault'); if (src) im.src = src; else im.removeAttribute('src');
  }
  const on = P.isPlaying();
  if (on !== lastOn) { lastOn = on; const pb = $u('u2play'); pb.innerHTML = on ? I.pause : I.play; pb.setAttribute('aria-label', on ? '暫停' : '播放'); }
  let d = 0, c = 0; try { d = P.getDuration(); c = P.getCurrentTime(); } catch (e) { }
  $u('u2prog').firstElementChild.style.width = d > 0 ? Math.min(100, c / d * 100) + '%' : '0';
}
setInterval(tick, 400);
addEventListener('resize', () => { if (body.classList.contains('u2dock')) place(); });

/* 啟動：回到上次看的頁面（同一個分頁工作階段內） */
setView(view);
})();
