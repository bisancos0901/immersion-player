/* Immersive video：短片（Shorts）和一般影片分開
一般的影片列、分類、搜尋、推薦都不放短片；短片有自己的一排、自己的「短片」頁和直式播放器（上下切換）。
判斷方式：查影片資料時多要 player 欄位（同樣只花 1 點額度），直式而且 3 分鐘以內就算短片。 */
'use strict';
(() => {
const isShort = it => !!it && it.d > 0 && (it.d <= 180 && (it.vert === true || /#shorts?\b/i.test(it.t || '')) || (it.vert === undefined && it.d <= 60));

/* ---------- 判斷直式短片 ---------- */
const oApi = api;
api = function (path, params) {
if (path === 'videos' && params && /snippet/.test(params.part || '') && !/player/.test(params.part)) params = { ...params, part: params.part + ',player', maxHeight: 640 };
return oApi(path, params);
};
const oFrom = fromVideo;
fromVideo = function (v) {
const it = oFrom(v), p = v.player || {}, w = +p.embedWidth, h = +p.embedHeight;
if (w && h) it.vert = h > w;
it.short = isShort(it);
return it;
};

/* ---------- 一般影片列表不放短片 ---------- */
const oCard = card;
card = function (it) { return it && it.short ? '' : oCard(it); };
const oFill = fillRow;
fillRow = function (sec, items, empty) {
if (sec && sec.dataset.sec === 'shorts') return fillShorts(sec, items);
return oFill(sec, (items || []).filter(x => !(x && x.short)), empty);
};
const oFY = forYou;
forYou = async function () { return (await oFY()).filter(x => !x.short); };

/* ---------- 短片資料：最近一週熱門短片（快取 6 小時） ---------- */
const CJK = /[㐀-鿿]/;
const shortsFeed = () => cached('shorts.v2', 360, async () => { const a = (await searchVideos({ q: '台灣|中文|搞笑|日常 #shorts', order: 'viewCount', videoDuration: 'short', publishedAfter: daysAgo(7), relevanceLanguage: 'zh-Hant' }, 50)).filter(x => x.emb && x.short); const zh = a.filter(x => CJK.test((x.t || '') + (x.ch || ''))); return zh.length >= 8 ? zh : a; }).then(a => { const n = {}, seen = new Set(); return (a || []).filter(x => { const t = (x.t || '').replace(/#\S+/g, '').trim() || x.t; if (seen.has(t)) return false; seen.add(t); return (n[x.ch] = (n[x.ch] || 0) + 1) <= 2; }); });
const big = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const SI = new Map();
function sCard(it) {
SI.set(it.id, it); ITEMS.set(it.id, { ...(ITEMS.get(it.id) || {}), ...it });
return `<div class="shc" data-sid="${esc(it.id)}" role="link" tabindex="0" aria-label="${esc(it.t)}"><img loading="lazy" src="${esc(big(it.id))}" alt="" referrerpolicy="no-referrer"><span class="stx"><b>${esc(it.t.replace(/#shorts?\b/ig, '').trim() || it.t)}</b><small>${esc(it.v ? fmtV(it.v) : it.ch)}</small></span></div>`;
}
let feed = []; window.VSH = { sCard: it => sCard(it), all: () => shortsFeed(), setFeed: a => { feed = a || []; } };
function fillShorts(sec, items) {
const row = sec.querySelector('.row');
items = (items || []).filter(x => x && x.short);
if (!items.length) { sec.hidden = true; return; }
feed = items; sec.hidden = false; row.className = 'row srow'; row.innerHTML = items.map(sCard).join('');
}
/* 首頁：在「為你推薦」後面放一排短片 */
const at = HOME.findIndex(x => x.k === 'foryou');
HOME.splice(at + 1, 0, { k: 'shorts', n: '短片', s: 'Shorts', fn: shortsFeed, more: '#/shorts' });

/* ---------- 短片頁 ---------- */
const oBase = renderBase;
renderBase = function (h, force) {
if (h !== '/shorts') return oBase.call(this, h, force);
if (!force && h === curBase) return;
curBase = h; const rid = ++renderId;
if (!force) scrollTo(0, 0);
setTab('shorts');
view.innerHTML = `<section class="sec"><h2>短片<small>Shorts · 最近一週熱門</small></h2><div class="sgrid">${Array.from({ length: 8 }, () => '<div class="shc sk"></div>').join('')}</div></section>`;
shortsFeed().then(a => { if (rid !== renderId) return; feed = a || []; view.querySelector('.sgrid').innerHTML = feed.map(sCard).join('') || '<p class="empty">這裡暫時沒有短片。</p>'; })
.catch(e => { if (rid === renderId) view.querySelector('.sgrid').outerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; });
};
/* 搜尋結果：短片另外放一排，一般影片照舊 */
const oSearch = renderSearch;
renderSearch = async function (q, rid) {
await oSearch(q, rid);
if (!q || rid !== renderId) return;
const r = cget('s.' + q); const sh = r && (r.vids || []).filter(x => x.short);
const out = $('#sOut'); if (!out || !sh || !sh.length) return;
out.insertAdjacentHTML('afterbegin', `<section class="sec sres"><h2>短片<small>${sh.length} 部</small></h2><div class="row srow">${sh.map(sCard).join('')}</div></section>`);
if (!out.querySelector('.card')) { const g = out.querySelector('.grid'); if (g) g.remove(); }
};

/* ---------- 下方分頁、側邊選單加「短片」 ---------- */
const sIco = '<svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M10.5 9.2v5.6c0 .5.5.8.9.5l4-2.8c.4-.3.4-.8 0-1l-4-2.8c-.4-.3-.9 0-.9.5z"/></svg>';
const tabs = $('.tabs');
if (tabs && !tabs.querySelector('[data-tab=shorts]')) {
const a = document.createElement('a'); a.href = '#/shorts'; a.dataset.tab = 'shorts'; a.innerHTML = sIco + '短片';
const first = tabs.querySelector('[data-tab=home]'); if (first) first.after(a); else tabs.prepend(a);
}
const side = $('.side');
if (side && !side.querySelector('[data-r="/shorts"]')) {
const a = document.createElement('a'); a.className = 'sl'; a.href = '#/shorts'; a.dataset.r = '/shorts'; a.innerHTML = sIco + '短片';
const tr = side.querySelector('[data-r="/trend"]'); if (tr) tr.after(a); else side.prepend(a);
const mark = () => a.classList.toggle('on', (location.hash.slice(1) || '/') === '/shorts');
addEventListener('hashchange', mark); mark();
}

/* ---------- 直式短片播放器：YouTube 官方播放器，上下切換 ---------- */
const ov = document.createElement('div');
ov.id = 'shv'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '短片');
ov.innerHTML = `<button class="ib sx" aria-label="關閉短片"><svg><use href="#i-x"/></svg></button>
<div class="sbox"><div class="sfr"><div id="shyt"></div></div>
<div class="sinfo"><div class="stt"><b id="shT"></b><span id="shC"></span></div><button class="ib" id="shMenu" aria-label="更多選項"><svg><use href="#i-more"/></svg></button></div></div>
<div class="snav"><button class="ib" id="shUp" aria-label="上一部"><svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m6 15 6-6 6 6"/></svg></button><button class="ib" id="shDn" aria-label="下一部"><svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6"/></svg></button></div>`;
document.body.appendChild(ov);
let list = [], idx = 0, sp = null, spReady = false, pushed = false;
const cur = () => list[idx];
function paint() {
const it = cur(); if (!it) return;
$('#shT').textContent = (it.t || '').replace(/#shorts?\b/ig, '').trim() || it.t;
$('#shC').textContent = [it.ch, it.v ? fmtV(it.v) : ''].filter(Boolean).join(' · ');
$('#shUp').disabled = idx <= 0; $('#shDn').disabled = idx >= list.length - 1;
}
async function playCur() {
const it = cur(); if (!it) return; paint();
try { await ytApi(); } catch (e) { toast('YouTube 播放器載入失敗，請檢查網路'); return; }
if (!sp) {
sp = new YT.Player('shyt', {
videoId: it.id,
playerVars: { playsinline: 1, rel: 0, autoplay: 1, origin: location.origin },
events: {
onReady: () => { spReady = true; if (cur() && cur().id !== it.id) sp.loadVideoById(cur().id); },
onStateChange: e => { if (e.data === 0) move(1); },
onError: () => { toast('這部短片不能在這裡播放，跳下一部'); setTimeout(() => move(1), 600); }
}
});
} else if (spReady) sp.loadVideoById(it.id);
}
function move(d) {
const n = idx + d; if (n < 0 || n >= list.length) return;
idx = n; ov.querySelector('.sbox').classList.remove('up', 'dn'); void ov.offsetWidth; ov.querySelector('.sbox').classList.add(d > 0 ? 'up' : 'dn');
playCur();
}
function openShorts(id, items) {
list = items && items.length ? items : [SI.get(id)].filter(Boolean);
idx = Math.max(0, list.findIndex(x => x.id === id));
try { if (typeof player !== 'undefined' && player && player.pauseVideo) player.pauseVideo(); } catch (e) { }
ov.hidden = false; document.documentElement.classList.add('shv-on');
if (!pushed) { history.pushState({ shv: 1 }, ''); pushed = true; }
playCur();
}
function closeShorts(fromPop) {
if (ov.hidden) return;
try { if (sp && sp.pauseVideo) sp.pauseVideo(); } catch (e) { }
ov.hidden = true; document.documentElement.classList.remove('shv-on');
if (pushed) { pushed = false; if (!fromPop) history.back(); }
}
addEventListener('popstate', () => { if (!ov.hidden) { pushed = false; closeShorts(true); } });
ov.querySelector('.sx').onclick = () => closeShorts();
$('#shUp').onclick = () => move(-1);
$('#shDn').onclick = () => move(1);
$('#shMenu').onclick = () => { const it = cur(); if (it) openMenu(ITEMS.get(it.id) || it, ''); };
addEventListener('keydown', e => {
if (ov.hidden) return;
if (e.key === 'Escape') closeShorts();
else if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); move(1); }
else if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); move(-1); }
});
/* 在播放器以外的地方上下滑動、或滾輪，也能切換 */
let ty = 0, wt = 0;
ov.addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
ov.addEventListener('touchend', e => { const dy = e.changedTouches[0].clientY - ty; if (Math.abs(dy) > 50) move(dy < 0 ? 1 : -1); }, { passive: true });
ov.addEventListener('wheel', e => { const n = Date.now(); if (n - wt < 600 || Math.abs(e.deltaY) < 30) return; wt = n; move(e.deltaY > 0 ? 1 : -1); }, { passive: true });
/* 點短片卡片 */
document.addEventListener('click', e => {
const c = e.target.closest('.shc[data-sid]'); if (!c) return;
const box = c.closest('.srow,.sgrid');
const items = box ? [...box.querySelectorAll('.shc[data-sid]')].map(x => SI.get(x.dataset.sid)).filter(Boolean) : feed;
openShorts(c.dataset.sid, items);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('.shc[data-sid]')) e.target.click(); });
})();
