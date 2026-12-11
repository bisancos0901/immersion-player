/* Immersive video：新版版面（參考串流平台設計）
首頁最上面兩張大推薦影片、探索分類圓角按鈕、電腦版左側選單、上方搜尋框、分類總覽頁、熱門頁。
接在 video.js、video2.js 後面載入，只換畫面，資料和播放沿用原本的程式。 */
'use strict';
(() => {
const ico = (d, extra) => `<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>${extra || ''}</svg>`;
const I = {
home: ico('M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z'),
fire: ico('M12 21c-4 0-7-2.7-7-6.6 0-3.6 2.6-5.6 4.2-8.4.3 1.9 1.1 3.2 2.4 3.9C12 7 13 4.6 12.6 3c3.6 2.2 6.4 6.2 6.4 11.4 0 3.9-3 6.6-7 6.6z'),
grid: ico('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
heart: ico('M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z'),
clock: ico('M12 7.5V12l3 2', '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/>'),
hist: ico('M3.5 12a8.5 8.5 0 1 0 2.5-6M3.5 4v4.5H8M12 8v4l2.5 2'),
list: ico('M4 6h12M4 11h12M4 16h7M18 14v6M15 17h6'),
music: ico('M9 18V6l10-2v12', '<circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="16" r="2.5" fill="currentColor"/>')
};

/* ---------- 電腦版左側選單 ---------- */
const side = document.createElement('nav');
side.className = 'side'; side.setAttribute('aria-label', '側邊選單');
side.innerHTML = `<a class="sl" href="#/" data-r="/">${I.home}首頁</a>
<a class="sl" href="#/trend" data-r="/trend">${I.fire}熱門</a>
<a class="sl" href="#/cats" data-r="/cats">${I.grid}分類</a>
<div class="slh">我的</div>
<a class="sl" href="#/lib/fav" data-r="/lib/fav">${I.heart}收藏</a>
<a class="sl" href="#/lib/later" data-r="/lib/later">${I.clock}稍後觀看</a>
<a class="sl" href="#/lib/hist" data-r="/lib/hist">${I.hist}觀看紀錄</a>
<a class="sl" href="#/lib" data-r="/lib">${I.list}影片清單</a>
<div class="scard"><b>Immersive Music</b><span>同一個帳號，切過去聽音樂、看歌詞</span><a class="btn" href="../">${I.music}切換到音樂</a></div>`;
document.body.appendChild(side);
document.body.classList.add('has-side');
const markSide = () => {
const h = location.hash.slice(1) || '/';
side.querySelectorAll('.sl').forEach(a => a.classList.toggle('on', a.dataset.r === h || (a.dataset.r === '/cats' && /^\/cat\//.test(h))));
};
addEventListener('hashchange', markSide); markSide();

/* ---------- 上方搜尋框（電腦版） ---------- */
const top = document.querySelector('.top');
if (top) {
const f = document.createElement('form');
f.className = 'tsearch'; f.setAttribute('role', 'search');
f.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><input type="search" placeholder="搜尋影片或頻道" enterkeyhint="search" aria-label="搜尋影片或頻道">';
f.onsubmit = e => { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (v) go('#/search?q=' + encodeURIComponent(v)); };
const brand = top.querySelector('.brand');
if (brand) brand.after(f); else top.prepend(f);
}

/* ---------- 首頁：大推薦影片＋探索分類 ---------- */
const big = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
function heroCard(it, tag) {
ITEMS.set(it.id, { ...(ITEMS.get(it.id) || {}), ...it });
const ini = esc(((it.ch || '?').trim().charAt(0) || '?').toUpperCase());
return `<div class="card hcard" data-id="${esc(it.id)}" role="link" tabindex="0"><div class="th"><img src="${esc(big(it.id))}" alt="" referrerpolicy="no-referrer"><span class="tags"><em>${esc(tag)}</em></span>${it.d ? `<span class="dur">${fmtT(it.d)}</span>` : ''}</div><div class="meta"><i class="av">${ini}</i><div class="tx"><b>${esc(it.t)}</b><span>${esc(it.ch || '')}</span></div><button class="ib dots" data-menu aria-label="更多選項"><svg><use href="#i-more"/></svg></button></div></div>`;
}
const fy = HOME.find(x => x.k === 'foryou');
if (fy) { fy.n = '更多推薦'; fy.fn = async () => (await forYou()).slice(2); }
renderHome = function (rid) {
setTab('home');
view.innerHTML = `<section class="hero" id="hero"><div class="card hcard sk"><div class="th"></div></div><div class="card hcard sk"><div class="th"></div></div></section>
<section class="sec"><h2>探索分類</h2><div class="pills">${CATS.map(c => `<button class="pill2" data-go="#/cat/${c.k}">${esc(c.n)}</button>`).join('')}</div></section>`
+ HOME.map(h => section(h.k, h.n, h.s, h.more)).join('');
forYou().then(a => { if (rid !== renderId) return; const hero = $('#hero'); if (!hero) return; const two = (a || []).slice(0, 2); if (!two.length) { hero.remove(); return; } hero.innerHTML = two.map((x, i) => heroCard(x, i ? '熱門推薦' : '為你推薦')).join(''); })
.catch(e => { if (rid !== renderId) return; const hero = $('#hero'); if (hero) hero.outerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; });
if (io) io.disconnect();
io = new IntersectionObserver(es => es.forEach(en => {
if (!en.isIntersecting) return; io.unobserve(en.target);
const h = HOME.find(x => x.k === en.target.dataset.sec); if (!h || !h.fn) return;
h.fn().then(a => { if (rid === renderId) fillRow(en.target, a || [], '這裡暫時沒有影片。'); })
.catch(e => { if (rid === renderId) { const r = en.target.querySelector('.row'); if (r) r.outerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; } });
}), { rootMargin: '400px 0px' });
HOME.forEach(h => { const sec = view.querySelector(`[data-sec="${h.k}"]`); if (h.local) fillRow(sec, h.local(), null); else io.observe(sec); });
};

/* ---------- 新頁面：熱門、分類總覽 ---------- */
const HUE = [340, 20, 45, 200, 260, 300, 120, 180, 10, 160, 30, 220, 280, 0, 90];
const oBase = renderBase;
renderBase = function (h, force) {
if (h === '/trend' || h === '/cats') {
if (!force && h === curBase) return;
curBase = h; const rid = ++renderId;
if (!force) scrollTo(0, 0);
setTab('home'); markSide();
if (h === '/cats') {
view.innerHTML = `<section class="sec"><h2>所有分類</h2><div class="ctiles">${CATS.map((c, i) => `<button class="ctile" data-go="#/cat/${c.k}" style="--h:${HUE[i % HUE.length]}">${esc(c.n)}</button>`).join('')}</div></section>`;
return;
}
view.innerHTML = `<section class="sec"><h2>熱門影片<small>台灣</small></h2><div class="grid">${skel(8)}</div></section>`;
cached('trend', 60, async () => (await popular('', 40)).filter(okRow))
.then(a => { if (rid === renderId) view.querySelector('.grid').innerHTML = a.map(card).join('') || '<p class="empty">這裡暫時沒有影片。</p>'; })
.catch(e => { if (rid === renderId) view.querySelector('.grid').outerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; });
return;
}
oBase.call(this, h, force); markSide();
};
/* ---------- 影片偏好：泡泡選擇畫面（跟音樂同一種風格） ---------- */
const SZ = [118, 92, 100, 104, 96, 88, 98, 90, 86, 94, 84, 92, 102, 90, 96];
prefsSheet = function (first) {
if ($('#vpOv')) return;
const sel = new Set(S.prefs || []);
const ov = document.createElement('div'); ov.id = 'vpOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '選擇喜歡的影片類別');
ov.innerHTML = `<div class="mw"><div class="hi">${first ? '歡迎來到' : '你的影片偏好'}<b>Immersive video</b></div>
${first ? '<div class="steps"><div class="st done"><i>✓</i>登入</div><div class="st on"><i>2</i>喜好</div><div class="st"><i>3</i>開始看</div></div>' : ''}
<p class="sub">選幾個你喜歡看的影片類別（可以多選）</p>
<div class="bub">${CATS.map((c, i) => `<button data-k="${c.k}" aria-pressed="${sel.has(c.k)}" style="width:${SZ[i % SZ.length]}px;height:${SZ[i % SZ.length]}px;font-size:${Math.round(SZ[i % SZ.length] / 6.4)}px">${esc(c.n)}</button>`).join('')}</div>
<div class="act"><button class="bk" id="vpLater">${first ? '之後再說' : '取消'}</button><button class="nx" id="vpSave">${first ? '下一步' : '儲存'}</button></div></div>`;
document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
const nx = ov.querySelector('#vpSave');
const upd = () => { nx.disabled = !sel.size; }; upd();
const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 300); };
ov.querySelector('#vpLater').onclick = () => { if (first) try { localStorage.setItem('immv.pskip.' + S.uid, '1'); } catch (e) { } close(); };
ov.querySelectorAll('.bub button').forEach(b => b.onclick = () => { const k = b.dataset.k; if (sel.has(k)) sel.delete(k); else sel.add(k); b.setAttribute('aria-pressed', sel.has(k)); upd(); });
nx.onclick = async () => {
const cats = CATS.map(c => c.k).filter(k => sel.has(k)); if (!cats.length) return;
nx.disabled = true;
const ok = await savePrefs(cats);
nx.disabled = false;
if (ok) { close(); toast(first ? '好了！首頁已經照你的喜好推薦' : '偏好已儲存'); rerenderIf(/^\/$|^\/lib$/); }
};
};
})();
