/* Immersive video：頁面、觀看頁、路由（接在 video.js 後面載入） */
'use strict';
/* ---------- 頁面 ---------- */
const view = $('#view');
let curBase = null, renderId = 0;
const tagRow = on => `<div class="tagrow"><button class="tag${on ? '' : ' on'}" data-go="#/">全部</button>${CATS.map(c => `<button class="tag${on === c.k ? ' on' : ''}" data-go="#/cat/${c.k}">${esc(c.n)}</button>`).join('')}</div>`;
view.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
function setTab(t) { document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === t)); }
function section(k, title, subt, more) {
return `<section class="sec" data-sec="${k}"><h2>${esc(title)}${subt ? `<small>${esc(subt)}</small>` : ''}${more ? `<button class="more" data-go="${more}">全部</button>` : ''}</h2><div class="row" data-ctx="${k === 'cont' ? 'hist' : ''}">${skel(4)}</div></section>`;
}
const contItems = () => S.hist.filter(x => x.pos >= 20 && (!x.dur || x.pos < x.dur * .95));
async function forYou() {
return cached('fy.' + S.uid, 30, async () => {
const pools = [];
for (const k of (S.prefs || []).slice(0, 4)) { if (C[k]) { try { pools.push(await catVideos(C[k])); } catch (e) { if (e.code === 'quota' || e.code === 'nokey') throw e; } } }
// 依觀看紀錄、收藏、稍後觀看找出常看的頻道，補上它們的新影片
const seed = [...S.hist.slice(0, 15), ...[...S.fav.values()].slice(0, 10), ...[...S.later.values()].slice(0, 5)].map(x => x.id);
if (seed.length) {
try {
const ds = await cached('seed.' + S.uid + '.' + seed.slice(0, 6).join(''), 120, () => details(seed));
const cnt = {}; ds.forEach(d => { if (d.cid) cnt[d.cid] = (cnt[d.cid] || 0) + 1; });
const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
for (const cid of top) pools.push((await uploads(cid, 12)).filter(okRow));
} catch (e) { if (e.code === 'quota' || e.code === 'nokey') throw e; }
}
if (!pools.length) pools.push((await popular('', 40)).filter(okRow));
const seen = new Set(S.hist.filter(x => x.dur && x.pos >= x.dur * .9).map(x => x.id));
return mix(...pools.map(p => p.slice().sort(() => Math.random() - .5))).filter(x => !seen.has(x.id)).slice(0, 30);
});
}
const HOME = [
{ k: 'cont', n: '繼續觀看', local: () => contItems().slice(0, 15), more: '#/lib/hist' },
{ k: 'foryou', n: '為你推薦', fn: forYou },
{ k: 'trend', n: '熱門影片', s: '台灣', fn: () => cached('trend', 60, async () => (await popular('', 40)).filter(okRow)) },
{ k: 'new', n: '最新影片', s: '最近 3 天', fn: () => cached('new', 360, async () => (await searchVideos({ q: '台灣|中文', order: 'viewCount', publishedAfter: daysAgo(3) })).filter(okRow)) },
{ k: 'long', n: '長影片', s: '20 分鐘以上', fn: () => cached('long', 720, async () => (await searchVideos({ q: '台灣|中文', order: 'viewCount', videoDuration: 'long', publishedAfter: daysAgo(30) })).filter(okRow)) },
{ k: 'variety', n: '綜藝節目', fn: () => catVideos(C.variety), more: '#/cat/variety' },
{ k: 'ent', n: '娛樂', fn: () => catVideos(C.ent), more: '#/cat/ent' },
{ k: 'moviedoc', n: '電影與紀錄片', fn: async () => mix(await catVideos(C.movie), await catVideos(C.doc)), more: '#/cat/movie' },
{ k: 'talk', n: '訪談節目', fn: () => catVideos(C.talk), more: '#/cat/talk' },
{ k: 'pod', n: 'Podcast', s: '影音', fn: () => catVideos(C.pod), more: '#/cat/pod' },
{ k: 'fav', n: '我的收藏', local: () => [...S.fav.values()].slice(0, 15), more: '#/lib/fav' },
{ k: 'later', n: '稍後觀看', local: () => [...S.later.values()].slice(0, 15), more: '#/lib/later' }
];
let io = null;
function fillRow(sec, items, empty) {
const row = sec.querySelector('.row');
if (!items || !items.length) { if (empty) { row.outerHTML = `<p class="empty">${esc(empty)}</p>`; } else sec.hidden = true; return; }
sec.hidden = false; row.innerHTML = items.map(card).join('');
}
function renderHome(rid) {
setTab('home');
view.innerHTML = tagRow('') + HOME.map(h => section(h.k, h.n, h.s, h.more)).join('');
if (io) io.disconnect();
io = new IntersectionObserver(es => es.forEach(en => {
if (!en.isIntersecting) return; io.unobserve(en.target);
const h = HOME.find(x => x.k === en.target.dataset.sec); if (!h || !h.fn) return;
h.fn().then(a => { if (rid === renderId) fillRow(en.target, a || [], '這裡暫時沒有影片。'); })
.catch(e => { if (rid === renderId) { const r = en.target.querySelector('.row'); if (r) r.outerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; } });
}), { rootMargin: '400px 0px' });
HOME.forEach(h => {
const sec = view.querySelector(`[data-sec="${h.k}"]`);
if (h.local) fillRow(sec, h.local(), null); else io.observe(sec);
});
}
function refreshLocal() {
if (curBase === '/') HOME.filter(h => h.local).forEach(h => { const sec = view.querySelector(`[data-sec="${h.k}"]`); if (sec) { if (!sec.querySelector('.row')) sec.insertAdjacentHTML('beforeend', '<div class="row"></div>'); fillRow(sec, h.local(), null); } });
else if (/^\/lib/.test(curBase || '')) rerenderIf(/^\/lib/);
}
function rerenderIf(re) { if (curBase && re.test(curBase) && $('#watch').hidden) renderBase(curBase, true); }
async function renderCat(k, rid) {
setTab('home');
const c = C[k]; if (!c) return go('#/');
view.innerHTML = tagRow(k) + `<section class="sec"><h2>${esc(c.n)}</h2><div class="grid">${skel(8)}</div></section>`;
try { const a = await catVideos(c); if (rid !== renderId) return; view.querySelector('.grid').innerHTML = a.map(card).join('') || '<p class="empty">這裡暫時沒有影片。</p>'; }
catch (e) { if (rid === renderId) view.querySelector('.grid').outerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; }
}
async function renderSearch(q, rid) {
setTab('search');
view.innerHTML = `<form class="sbar" id="sForm"><input class="field" id="sIn" type="search" enterkeyhint="search" placeholder="搜尋 YouTube 影片或頻道" value="${esc(q)}" autocomplete="off"><button class="btn solid" type="submit">搜尋</button></form><div id="sOut"></div>`;
$('#sForm').onsubmit = e => { e.preventDefault(); const v = $('#sIn').value.trim(); if (v) go('#/search?q=' + encodeURIComponent(v)); };
const out = $('#sOut');
if (!q) { if (!matchMedia('(hover:none)').matches) $('#sIn').focus(); out.innerHTML = '<p class="empty">輸入關鍵字，搜尋 YouTube 上的影片和頻道。</p>'; return; }
out.innerHTML = `<div class="grid">${skel(6)}</div>`;
try {
const r = await cached('s.' + q, 60, async () => {
const j = await api('search', { part: 'snippet', type: 'video,channel', maxResults: 25, q, regionCode: REGION, relevanceLang: LANG });
const its = j.items || [];
const chans = its.filter(x => x.id && x.id.channelId).slice(0, 4).map(x => ({ id: x.id.channelId, t: dec(x.snippet.title), th: thumbOf(x.snippet) }));
const vids = await details(its.map(x => x.id && x.id.videoId));
return { chans, vids };
});
if (rid !== renderId) return;
out.innerHTML = (r.chans.length ? `<div class="chans">${r.chans.map(c => `<div class="chan" data-go="#/c/${esc(c.id)}"><img src="${esc(c.th)}" alt="" referrerpolicy="no-referrer"><b>${esc(c.t)}</b></div>`).join('')}</div>` : '')
+ (r.vids.length ? `<div class="grid">${r.vids.map(card).join('')}</div>` : '<p class="empty">找不到相關影片，換個關鍵字試試。</p>');
} catch (e) { if (rid === renderId) out.innerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; }
}
async function renderChannel(cid, rid) {
setTab('');
view.innerHTML = `<div class="chead"><img alt=""><div><h1>頻道</h1><span></span></div></div><section class="sec"><h2>最新影片</h2><div class="grid">${skel(6)}</div></section>`;
try {
const c = await channelInfo(cid); if (rid !== renderId) return;
if (!c) { view.innerHTML = '<p class="empty">找不到這個頻道。</p>'; return; }
const hd = view.querySelector('.chead');
hd.querySelector('img').src = c.th; hd.querySelector('img').referrerPolicy = 'no-referrer';
hd.querySelector('h1').textContent = c.t;
hd.querySelector('span').textContent = [fmtSubs(c.subs), c.n ? c.n + ' 部影片' : ''].filter(Boolean).join(' · ');
const a = await uploads(cid, 40); if (rid !== renderId) return;
view.querySelector('.grid').innerHTML = a.map(card).join('') || '<p class="empty">這個頻道還沒有影片。</p>';
} catch (e) { if (rid === renderId) view.querySelector('.grid').outerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; }
}
function renderLib() {
setTab('lib');
const sec = (k, t, items, more, empty) => `<section class="sec"><h2>${t}${items.length ? `<button class="more" data-go="${more}">全部</button>` : ''}</h2>${items.length ? `<div class="row" data-ctx="${k}">${items.slice(0, 15).map(card).join('')}</div>` : `<p class="empty">${empty}</p>`}</section>`;
view.innerHTML = sec('hist', '最近觀看', S.hist, '#/lib/hist', '看過的影片會出現在這裡，換裝置登入也能從上次的進度繼續看。')
+ sec('fav', '我的收藏', [...S.fav.values()], '#/lib/fav', '在影片下方按「收藏」，就會存到這裡。')
+ sec('later', '稍後觀看', [...S.later.values()], '#/lib/later', '想晚點看的影片，按「稍後觀看」存起來。')
+ `<section class="sec"><h2>我的影片清單</h2><div class="lists">${S.lists.map(l => `<div class="pl" data-go="#/l/${esc(l.id)}"><b>${esc(l.name)}</b><span>${l.n} 部影片</span></div>`).join('')}<button class="pl new" id="nlBtn"><svg><use href="#i-plus"/></svg>新增清單</button></div></section>`
+ `<section class="sec"><h2>設定</h2><div class="note" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="pfBtn"><svg><use href="#i-tune"/></svg>影片偏好</button><a class="btn" href="../"><svg><use href="#i-music"/></svg>切換到 Immersive Music</a></div></section>`;
$('#pfBtn').onclick = () => prefsSheet(false);
$('#nlBtn').onclick = () => {
if (!need()) return;
const sh = $('#mSheet');
sh.innerHTML = `<div class="sh"><h2>新增清單</h2><button class="ib" data-x aria-label="關閉"><svg><use href="#i-x"/></svg></button></div><h3>清單名稱</h3><input class="field" id="nlName" maxlength="60" placeholder="例如：週末要看" enterkeyhint="done"><div class="acrow"><button class="btn solid" id="nlGo">建立</button></div>`;
sh.querySelector('[data-x]').onclick = closeS;
const goNew = async () => { if (await createList(sh.querySelector('#nlName').value)) { closeS(); toast('清單已建立'); rerenderIf(/^\/lib$/); } };
sh.querySelector('#nlGo').onclick = goNew; sh.querySelector('#nlName').onkeydown = e => { if (e.key === 'Enter') goNew(); };
openS('mSheet');
};
}
function renderLibList(k) {
setTab('lib');
const map = { hist: ['最近觀看', S.hist], fav: ['我的收藏', [...S.fav.values()]], later: ['稍後觀看', [...S.later.values()]] };
const m = map[k]; if (!m) return go('#/lib');
view.innerHTML = `<section class="sec"><h2>${m[0]}<small>${m[1].length} 部</small></h2>${m[1].length ? `<div class="grid" data-ctx="${k}">${m[1].map(card).join('')}</div>` : '<p class="empty">目前沒有影片。</p>'}</section>`;
}
async function renderPlaylist(lid, rid) {
setTab('lib');
const l = S.lists.find(x => x.id === lid);
view.innerHTML = `<section class="sec"><h2>${esc(l ? l.name : '影片清單')}<button class="more" id="plDel">刪除清單</button></h2><div class="grid" data-ctx="list:${esc(lid)}">${skel(4)}</div></section>`;
$('#plDel').onclick = async () => {
if (!confirm('確定要刪除這個清單嗎？清單裡的影片紀錄也會一起刪除，無法復原。')) return;
const { error } = await db().from('video_playlists').delete().eq('id', lid);
if (error) return toast('刪除失敗，請再試一次');
S.lists = S.lists.filter(x => x.id !== lid); toast('清單已刪除'); go('#/lib');
};
if (!db()) return;
const { data, error } = await db().from('video_playlist_items').select('video_id,title,channel,thumbnail,added_at').eq('playlist_id', lid).order('added_at', { ascending: false });
if (rid !== renderId) return;
const g = view.querySelector('.grid');
if (error) { g.outerHTML = '<p class="empty">載入失敗，請再試一次。</p>'; return; }
g.innerHTML = (data || []).map(r => card(rowItem(r))).join('') || '<p class="empty">清單裡還沒有影片。在影片的「⋯」選單按「加入影片清單」就能加進來。</p>';
}
function renderBase(h, force) {
if (!force && h === curBase) return;
curBase = h; const rid = ++renderId;
if (!force) scrollTo(0, 0);
let m;
if (h === '/' || h === '') renderHome(rid);
else if ((m = h.match(/^\/cat\/(\w+)$/))) renderCat(m[1], rid);
else if ((m = h.match(/^\/search(?:\?q=(.*))?$/))) renderSearch(decodeURIComponent(m[1] || ''), rid);
else if ((m = h.match(/^\/c\/([\w-]+)$/))) renderChannel(m[1], rid);
else if (h === '/lib') renderLib();
else if ((m = h.match(/^\/lib\/(\w+)$/))) renderLibList(m[1]);
else if ((m = h.match(/^\/l\/([\w-]+)$/))) renderPlaylist(m[1], rid);
else { curBase = null; go('#/'); }
}

/* ---------- 觀看頁 ---------- */
let watchFromApp = false;
function paintActs() {
const w = $('#winfo'); if (!w || !curItem) return;
const f = w.querySelector('#aFav'), l = w.querySelector('#aLater');
if (f) { const on = S.fav.has(curItem.id); f.classList.toggle('on', on); f.innerHTML = `<svg><use href="#i-${on ? 'heartf' : 'heart'}"/></svg>${on ? '已收藏' : '收藏'}`; }
if (l) { const on = S.later.has(curItem.id); l.classList.toggle('on', on); l.innerHTML = `<svg><use href="#i-${on ? 'check' : 'clock'}"/></svg>稍後觀看`; }
}
async function openWatch(id) {
const w = $('#watch');
if (curItem && curItem.id === id && !w.hidden) return;
if (curItem && curItem.id !== id) await saveProgress();
const known = ITEMS.get(id) || { id, t: '', ch: '', th: mq(id) };
curItem = { ...known, id }; pState = -1;
w.hidden = false; w.scrollTop = 0; document.body.style.overflow = 'hidden';
$('#perr').hidden = true;
$('#winfo').innerHTML = `<h1>${esc(known.t || '載入中…')}</h1><div class="sub">${esc(known.ch || '')}</div>`;
$('#rel').innerHTML = `<h3>相關影片</h3><div class="list">${skel(4)}</div>`;
// 先查上次看到哪裡（換裝置也查得到），再開始播放
let start = 0;
if (S.uid && db()) {
try {
const { data } = await db().from('video_watch_history').select('position_seconds,duration_seconds').eq('video_id', id).maybeSingle();
if (data && data.position_seconds >= 20 && (!data.duration_seconds || data.position_seconds < data.duration_seconds - 20)) start = data.position_seconds;
} catch (e) { }
}
if (!curItem || curItem.id !== id) return;
curItem.start = start;
let info = null;
try {
info = await cached('v.' + id, 60, async () => {
const j = await api('videos', { part: 'snippet,contentDetails,statistics,status', id });
const v = (j.items || [])[0]; if (!v) return null;
return { ...fromVideo(v), desc: (v.snippet.description || '').slice(0, 3000) };
});
} catch (e) { }
if (!curItem || curItem.id !== id) return;
if (info) { curItem = { ...curItem, ...info, start }; ITEMS.set(id, { ...known, ...info }); }
drawInfo();
if (info && !info.emb) showErr(101);
else startPlayer(id, start).catch(() => toast('YouTube 播放器載入失敗，請檢查網路'));
if (info) drawRelated(info);
else $('#rel').innerHTML = '';
}
function drawInfo() {
const it = curItem, w = $('#winfo');
w.innerHTML = `<h1>${esc(it.t || '影片')}</h1><div class="sub">${esc([fmtV(it.v), it.pub ? ago(it.pub) : ''].filter(Boolean).join(' · '))}</div>
${it.start ? `<div class="resume"><svg width="20" height="20"><use href="#i-play"/></svg>從上次的 ${fmtT(it.start)} 繼續播放<button class="btn" id="aRe">從頭看</button></div>` : ''}
${it.cid ? `<div class="wch" data-go-c="${esc(it.cid)}"><img alt="" referrerpolicy="no-referrer"><b>${esc(it.ch)}</b></div>` : it.ch ? `<div class="sub">${esc(it.ch)}</div>` : ''}
<div class="acts"><button class="btn" id="aFav"></button><button class="btn" id="aLater"></button><button class="btn" id="aList"><svg><use href="#i-list"/></svg>加入清單</button><a class="btn" href="https://www.youtube.com/watch?v=${encodeURIComponent(it.id)}" target="_blank" rel="noopener"><svg><use href="#i-yt"/></svg>YouTube</a></div>
${it.desc ? `<div class="desc" id="aDesc">${esc(it.desc)}</div>` : ''}`;
paintActs();
w.querySelector('#aFav').onclick = () => toggleFav(curItem);
w.querySelector('#aLater').onclick = () => toggleLater(curItem);
w.querySelector('#aList').onclick = () => listPicker(curItem);
const re = w.querySelector('#aRe'); if (re) re.onclick = () => { try { player.seekTo(0, true); player.playVideo(); } catch (e) { } re.parentNode.remove(); };
const d = w.querySelector('#aDesc'); if (d) d.onclick = () => d.classList.add('open');
const ch = w.querySelector('[data-go-c]');
if (ch) { ch.onclick = () => go('#/c/' + ch.dataset.goC); channelInfo(it.cid).then(c => { if (c && c.th) ch.querySelector('img').src = c.th; }).catch(() => { }); }
}
async function drawRelated(info) {
const id = info.id;
try {
const [a, b] = await Promise.all([
info.cid ? uploads(info.cid, 20).catch(e => { if (e.code === 'quota') throw e; return []; }) : [],
info.cat ? cached('pop.' + info.cat, 120, async () => (await popular(info.cat, 30)).filter(okRow)).catch(e => { if (e.code === 'quota') throw e; return []; }) : []
]);
if (!curItem || curItem.id !== id) return;
const list = mix(a.filter(okRow), b).filter(x => x.id !== id).slice(0, 24);
$('#rel').innerHTML = list.length ? `<h3>相關影片</h3><div class="list">${list.map(card).join('')}</div>` : '';
} catch (e) { if (curItem && curItem.id === id) $('#rel').innerHTML = `<h3>相關影片</h3><p class="empty">${esc(errMsg(e))}</p>`; }
}
function closeWatch() {
if (curItem) saveProgress();
try { if (player && pReady) player.pauseVideo(); } catch (e) { }
curItem = null; pState = -1;
$('#watch').hidden = true; document.body.style.overflow = '';
}
$('#wBack').onclick = () => { if (watchFromApp && history.length > 1) history.back(); else location.replace('#' + (curBase || '/')); };

/* ---------- 路由 ---------- */
let started = false;
function route() {
if (!started) return;
const h = location.hash.slice(1) || '/';
const m = h.match(/^\/v\/([\w-]{6,20})$/);
if (m) { if (curBase === null) renderBase('/'); openWatch(m[1]); return; }
if (!$('#watch').hidden) { closeWatch(); if (curBase === h) { refreshLocal(); return; } }
renderBase(h);
}
addEventListener('hashchange', () => { if (started && /^#\/v\//.test(location.hash)) watchFromApp = true; route(); });

document.addEventListener('DOMContentLoaded', () => {
const A = window.IMM_AUTH;
const begin = () => { if (started) return; started = true; route(); };
if (!A) { begin(); return; }
A.onChange(async u => {
if (u) {
if (S.uid !== u.id) { S.uid = u.id; try { await loadUser(); } catch (e) { } if (started) { renderBase(curBase || '/', true); } }
begin(); maybeAskPrefs();
} else {
S.uid = null; S.fav = new Map(); S.later = new Map(); S.hist = []; S.prefs = null; S.lists = [];
if (!$('#watch').hidden) closeWatch();
}
});
});
