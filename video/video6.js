/* Immersive video：短片分類（搞笑、遊戲、美食……），每一類只在點開時搜尋一次，快取 6 小時 */
'use strict';
(() => {
const SC = [
{ k: '', n: '全部' },
{ k: 'fun', n: '搞笑', q: '搞笑 爆笑 #shorts' },
{ k: 'pet', n: '寵物', q: '貓 狗 寵物 #shorts' },
{ k: 'food', n: '美食', q: '美食 料理 #shorts' },
{ k: 'game', n: '遊戲', q: '遊戲 #shorts' },
{ k: 'music', n: '音樂', q: '翻唱 唱歌 音樂 #shorts' },
{ k: 'dance', n: '舞蹈', q: '跳舞 舞蹈 #shorts' },
{ k: 'anime', n: '動漫', q: '動漫 cosplay #shorts' },
{ k: 'movie', n: '影視', q: '電影 劇集 解說 #shorts' },
{ k: 'life', n: '生活', q: '生活 日常 vlog #shorts' },
{ k: 'know', n: '知識', q: '冷知識 科普 #shorts' },
{ k: 'sport', n: '運動', q: '運動 籃球 健身 #shorts' },
{ k: 'beauty', n: '美妝穿搭', q: '美妝 穿搭 #shorts' },
{ k: 'tech', n: '科技', q: '科技 3C 開箱 #shorts' }
];
const clean = a => { const n = {}, seen = new Set(); return (a || []).filter(x => { const t = (x.t || '').replace(/#\S+/g, '').trim() || x.t; if (seen.has(t)) return false; seen.add(t); return (n[x.ch] = (n[x.ch] || 0) + 1) <= 2; }); };
const isZh = x => { const s = (x.t || '') + ' ' + (x.ch || ''); return /[一-鿿]/.test(s) && !/[぀-ヿ가-힯]/.test(s); };
const feedOf = c => !c.q ? VSH.all() : cached('shorts.c2.' + c.k, 360, async () => {
const a = (await searchVideos({ q: c.q, order: 'relevance', videoDuration: 'short', publishedAfter: daysAgo(30), relevanceLanguage: 'zh-Hant' }, 50)).filter(x => x.emb && x.short);
const zh = a.filter(isZh);
return zh.length >= 12 ? zh : zh.concat(a.filter(x => !isZh(x)));
}).then(clean);

const css = document.createElement('style');
css.textContent = `.scats{position:sticky;top:calc(58px + env(safe-area-inset-top));z-index:4;margin:0 0 14px;padding-top:10px;padding-bottom:10px;background:rgba(14,14,18,.86);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.scats .pill2{height:34px;background:rgba(255,255,255,.08);border-color:transparent}
.scats .pill2.on{background:var(--acc);border-color:var(--acc);color:#0b1a10;box-shadow:0 0 16px rgba(61,220,132,.45)}`;
document.head.appendChild(css);

const oBase = renderBase;
renderBase = function (h, force) {
const m = /^\/shorts(?:\/([a-z]+))?$/.exec(h || '');
if (!m || !window.VSH) return oBase.call(this, h, force);
if (!force && h === curBase) return;
const c = SC.find(x => x.k === (m[1] || '')) || SC[0];
curBase = h; const rid = ++renderId;
if (!force) scrollTo(0, 0);
setTab('shorts');
view.innerHTML = `<section class="sec"><h2>短片<small>Shorts · ${c.k ? esc(c.n) : '最近一週熱門'}</small></h2>
<div class="pills scats">${SC.map(x => `<button class="pill2${x === c ? ' on' : ''}" data-go="#/shorts${x.k ? '/' + x.k : ''}">${esc(x.n)}</button>`).join('')}</div>
<div class="sgrid">${Array.from({ length: 8 }, () => '<div class="shc sk"></div>').join('')}</div></section>`;
const on = view.querySelector('.scats .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
feedOf(c).then(a => {
if (rid !== renderId) return;
a = a || []; VSH.setFeed(a);
view.querySelector('.sgrid').innerHTML = a.map(VSH.sCard).join('') || '<p class="empty">這一類暫時沒有短片，換一類看看。</p>';
}).catch(e => { if (rid === renderId) view.querySelector('.sgrid').outerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; });
};
/* 分類按鈕：直接換網址 */
document.addEventListener('click', e => { const b = e.target.closest('.scats [data-go]'); if (b) { e.preventDefault(); e.stopPropagation(); location.hash = b.dataset.go; } }, true);
/* 側邊選單的「短片」在每個分類頁都亮著 */
const mark = () => { const a = document.querySelector('.side [data-r="/shorts"]'); if (a) a.classList.toggle('on', /^\/shorts/.test(location.hash.slice(1) || '/')); };
addEventListener('hashchange', () => setTimeout(mark, 0)); setTimeout(mark, 0);
})();
