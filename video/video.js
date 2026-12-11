/* Immersive video：影片平台
影片資料用 YouTube 官方 Data API v3，播放用 YouTube 官方 IFrame 播放器（保留 YouTube 品牌與控制項）。
收藏、稍後觀看、觀看紀錄（含看到第幾秒）、影片清單、影片偏好都存在 Supabase，換裝置登入也能接著看。
會員登入沿用 ../js/auth.js（跟 Immersive Music 同一個帳號）。 */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dec = s => { const t = document.createElement('textarea'); t.innerHTML = s || ''; return t.value; };
let player = null; // 全域：登出時 auth.js 會用它暫停影片

/* ---------- 提示訊息、面板 ---------- */
let toastT = 0;
function toast(m, ms) {
const t = $('#toast'); t.textContent = m; t.classList.add('on');
clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 2600);
}
let openId = null;
function openS(id) {
if (openId && openId !== id) closeS();
const e = document.getElementById(id); if (!e) return;
openId = id; e.classList.add('open'); $('#scrim').classList.add('on');
}
function closeS() {
if (openId) { const e = document.getElementById(openId); if (e) e.classList.remove('open'); }
openId = null; $('#scrim').classList.remove('on');
}
$('#scrim').onclick = closeS;
addEventListener('keydown', e => {
if (e.key !== 'Escape') return;
if (openId) closeS(); else if (!$('#watch').hidden) $('#wBack').click();
});

/* ---------- 時間、數字格式 ---------- */
const fmtT = s => {
s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
};
const fmtV = n => {
if (!n) return '';
const f = (x, u) => (x >= 100 ? Math.round(x) : String(+x.toFixed(1))) + u;
return (n >= 1e8 ? f(n / 1e8, '億') : n >= 1e4 ? f(n / 1e4, '萬') : n) + ' 次觀看';
};
const fmtSubs = n => !n ? '' : (n >= 1e8 ? +(n / 1e8).toFixed(1) + ' 億' : n >= 1e4 ? +(n / 1e4).toFixed(n >= 1e6 ? 0 : 1) + ' 萬' : n) + ' 位訂閱者';
const ago = iso => {
if (!iso) return '';
const s = (Date.now() - new Date(iso).getTime()) / 1000;
if (s < 3600) return Math.max(1, Math.floor(s / 60)) + ' 分鐘前';
if (s < 86400) return Math.floor(s / 3600) + ' 小時前';
if (s < 86400 * 7) return Math.floor(s / 86400) + ' 天前';
if (s < 86400 * 30) return Math.floor(s / 86400 / 7) + ' 週前';
if (s < 86400 * 365) return Math.floor(s / 86400 / 30) + ' 個月前';
return Math.floor(s / 86400 / 365) + ' 年前';
};
const daysAgo = d => new Date(Date.now() - d * 864e5).toISOString().replace(/\.\d+Z$/, 'Z');
const mq = id => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/* ---------- YouTube Data API（官方）＋本機快取，省免費額度 ---------- */
const KEY = () => {
try { const p = JSON.parse(localStorage.getItem('immyt.prefs') || '{}'); if (p.key) return p.key; } catch (e) { }
return /^AIza/.test(window.YTKEY || '') ? window.YTKEY : '';
};
const CK = 'immv.c.';
function cget(k) {
try { const v = JSON.parse(localStorage.getItem(CK + k)); if (v && v.e > Date.now()) return v.d; } catch (e) { }
return null;
}
function cset(k, d, min) {
const s = JSON.stringify({ e: Date.now() + min * 6e4, d });
try { localStorage.setItem(CK + k, s); } catch (e) {
const ks = []; for (let i = 0; i < localStorage.length; i++) { const x = localStorage.key(i); if (x && x.startsWith(CK)) ks.push(x); }
ks.forEach(x => localStorage.removeItem(x));
try { localStorage.setItem(CK + k, s); } catch (e2) { }
}
}
async function cached(k, min, fn) {
const c = cget(k); if (c) return c;
const d = await fn();
if (d && (!Array.isArray(d) || d.length)) cset(k, d, min);
return d;
}
const inflight = new Map();
function api(path, params) {
const ck = path + '?' + new URLSearchParams(params);
if (inflight.has(ck)) return inflight.get(ck);
const p = (async () => {
const k = KEY();
if (!k) throw Object.assign(new Error('nokey'), { code: 'nokey' });
const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + new URLSearchParams({ ...params, key: k }));
const j = await r.json().catch(() => ({}));
if (!r.ok) {
const why = (j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || ('http' + r.status);
throw Object.assign(new Error(why), { code: /quota|rateLimit/i.test(why) ? 'quota' : why });
}
return j;
})();
inflight.set(ck, p);
p.then(() => inflight.delete(ck), () => inflight.delete(ck));
return p;
}
const isoDur = s => {
const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s || '');
return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
};
const thumbOf = (sn, id) => {
const t = sn && sn.thumbnails; const u = t && (t.medium || t.high || t.default);
return (u && u.url) || (id ? mq(id) : '');
};
function fromVideo(v) {
const s = v.snippet || {}, st = v.statistics || {};
return {
id: v.id, t: s.title || '', ch: s.channelTitle || '', cid: s.channelId || '', th: thumbOf(s, v.id),
pub: s.publishedAt || '', d: isoDur(v.contentDetails && v.contentDetails.duration), v: +st.viewCount || 0,
live: s.liveBroadcastContent && s.liveBroadcastContent !== 'none' ? s.liveBroadcastContent : '',
cat: s.categoryId || '', emb: !(v.status && v.status.embeddable === false)
};
}
async function details(ids) {
ids = [...new Set(ids.filter(Boolean))];
const out = new Map();
for (let i = 0; i < ids.length; i += 50) {
const j = await api('videos', { part: 'snippet,contentDetails,statistics,status', id: ids.slice(i, i + 50).join(','), maxResults: 50 });
(j.items || []).forEach(v => out.set(v.id, fromVideo(v)));
}
return ids.map(id => out.get(id)).filter(Boolean);
}
const REGION = 'TW', LANG = 'zh-Hant';
async function searchVideos(p, n) {
const j = await api('search', { part: 'snippet', type: 'video', maxResults: n || 25, regionCode: REGION, relevanceLang: LANG, ...p });
return details((j.items || []).map(x => x.id && x.id.videoId));
}
async function popular(cat, n) {
const p = { part: 'snippet,contentDetails,statistics,status', chart: 'mostPopular', regionCode: REGION, maxResults: n || 30 };
if (cat) p.videoCategoryId = cat;
const j = await api('videos', p);
return (j.items || []).map(fromVideo);
}
const okRow = x => x.emb && x.live !== 'upcoming' && !(x.d > 0 && x.d <= 75);
const dedupe = a => { const s = new Set(); return a.filter(x => x && !s.has(x.id) && s.add(x.id)); };
const mix = (...ls) => { const o = [], n = Math.max(0, ...ls.map(l => l.length)); for (let i = 0; i < n; i++) ls.forEach(l => { if (l[i]) o.push(l[i]); }); return dedupe(o); };

/* 影片類別：能用 YouTube 熱門分類的就用（每次只花 1 點額度），其他用關鍵字搜尋，結果快取 6 小時 */
const CATS = [
{ k: 'variety', n: '綜藝節目', q: '綜藝' },
{ k: 'ent', n: '娛樂', cat: 24, q: '娛樂' },
{ k: 'funny', n: '搞笑', cat: 23, q: '搞笑' },
{ k: 'movie', n: '電影', cat: 1, q: '電影 解說' },
{ k: 'doc', n: '紀錄片', q: '紀錄片', long: 1 },
{ k: 'anime', n: '動漫', q: '動漫|動畫' },
{ k: 'game', n: '遊戲', cat: 20, q: '遊戲 實況' },
{ k: 'tech', n: '科技', cat: 28, q: '科技 開箱' },
{ k: 'life', n: '生活', cat: 22, q: '生活 vlog' },
{ k: 'travel', n: '旅遊', q: '旅遊|旅行' },
{ k: 'food', n: '美食', q: '美食' },
{ k: 'edu', n: '教育', cat: 27, q: '知識|科普' },
{ k: 'pod', n: 'Podcast 影音', q: 'podcast', long: 1 },
{ k: 'mdoc', n: '音樂紀錄片', q: '音樂紀錄片|music documentary' },
{ k: 'talk', n: '訪談節目', q: '訪談|專訪' }
];
const C = Object.fromEntries(CATS.map(c => [c.k, c]));
function catVideos(c) {
return cached('cat.' + c.k, 360, async () => {
let a = [];
if (c.cat) { try { a = await popular(c.cat, 40); } catch (e) { if (e.code === 'quota' || e.code === 'nokey') throw e; } }
a = a.filter(okRow);
if (a.length < 10) a = a.concat(await searchVideos({ q: c.q, order: 'viewCount', publishedAfter: daysAgo(c.long ? 180 : 60), ...(c.long ? { videoDuration: 'long' } : {}) }));
return dedupe(a).filter(okRow);
});
}
function channelInfo(cid) {
return cached('ch.' + cid, 1440, async () => {
const j = await api('channels', { part: 'snippet,contentDetails,statistics', id: cid });
const c = (j.items || [])[0]; if (!c) return null;
return { id: cid, t: c.snippet.title, th: thumbOf(c.snippet), subs: c.statistics.hiddenSubscriberCount ? 0 : +c.statistics.subscriberCount || 0, up: c.contentDetails.relatedPlaylists.uploads, n: +c.statistics.videoCount || 0 };
});
}
function uploads(cid, n) {
return cached('up.' + cid + '.' + (n || 30), 120, async () => {
const c = await channelInfo(cid); if (!c || !c.up) return [];
const j = await api('playlistItems', { part: 'contentDetails', playlistId: c.up, maxResults: n || 30 });
return details((j.items || []).map(x => x.contentDetails && x.contentDetails.videoId));
});
}

/* ---------- 會員資料（Supabase，RLS 保護：只能讀寫自己的） ---------- */
const S = { uid: null, fav: new Map(), later: new Map(), hist: [], prefs: null, lists: [] };
const db = () => window.IMM_AUTH && window.IMM_AUTH.client;
const rowItem = r => ({ id: r.video_id, t: r.title || '', ch: r.channel || '', th: r.thumbnail || mq(r.video_id), pos: r.position_seconds || 0, dur: r.duration_seconds || 0, at: r.updated_at || r.created_at || r.added_at });
async function loadUser() {
const c = db(); if (!c || !S.uid) return;
const [f, l, h, p, pl] = await Promise.all([
c.from('video_favorites').select('video_id,title,channel,thumbnail,created_at').order('created_at', { ascending: false }).limit(300),
c.from('video_watchlist').select('video_id,title,channel,thumbnail,added_at').order('added_at', { ascending: false }).limit(300),
c.from('video_watch_history').select('video_id,title,channel,thumbnail,position_seconds,duration_seconds,updated_at').order('updated_at', { ascending: false }).limit(200),
c.from('video_preferences').select('categories').maybeSingle(),
c.from('video_playlists').select('id,name,updated_at,video_playlist_items(count)').order('updated_at', { ascending: false })
]);
S.fav = new Map((f.data || []).map(r => [r.video_id, rowItem(r)]));
S.later = new Map((l.data || []).map(r => [r.video_id, rowItem(r)]));
S.hist = (h.data || []).map(rowItem);
S.prefs = p.error ? [] : p.data ? (p.data.categories || []) : null;
S.lists = (pl.data || []).map(x => ({ id: x.id, name: x.name, n: (x.video_playlist_items && x.video_playlist_items[0] && x.video_playlist_items[0].count) || 0 }));
}
const need = () => { if (S.uid && db()) return true; toast('請先登入'); return false; };
const base = it => ({ user_id: S.uid, video_id: it.id, title: it.t, channel: it.ch, thumbnail: it.th || mq(it.id) });
async function toggleFav(it) {
if (!need()) return;
const on = S.fav.has(it.id);
if (on) S.fav.delete(it.id); else S.fav.set(it.id, { ...it, at: new Date().toISOString() });
paintActs();
const q = on ? db().from('video_favorites').delete().eq('video_id', it.id)
: db().from('video_favorites').upsert(base(it), { onConflict: 'user_id,video_id', ignoreDuplicates: true });
const { error } = await q;
if (error) { if (on) S.fav.set(it.id, it); else S.fav.delete(it.id); paintActs(); return toast('沒有存成功，請再試一次'); }
toast(on ? '已從收藏移除' : '已加入收藏'); refreshLocal();
}
async function toggleLater(it) {
if (!need()) return;
const on = S.later.has(it.id);
if (on) S.later.delete(it.id); else S.later.set(it.id, { ...it, at: new Date().toISOString() });
paintActs();
const q = on ? db().from('video_watchlist').delete().eq('video_id', it.id)
: db().from('video_watchlist').upsert(base(it), { onConflict: 'user_id,video_id', ignoreDuplicates: true });
const { error } = await q;
if (error) { if (on) S.later.set(it.id, it); else S.later.delete(it.id); paintActs(); return toast('沒有存成功，請再試一次'); }
toast(on ? '已從稍後觀看移除' : '已加入稍後觀看'); refreshLocal();
}
async function removeHist(it) {
if (!need()) return;
const { error } = await db().from('video_watch_history').delete().eq('video_id', it.id);
if (error) return toast('沒有刪除成功，請再試一次');
S.hist = S.hist.filter(x => x.id !== it.id); toast('已從觀看紀錄移除'); refreshLocal(); rerenderIf(/^\/lib/);
}
async function createList(name) {
name = (name || '').trim().slice(0, 60);
if (!name) { toast('請輸入清單名稱'); return null; }
const { data, error } = await db().from('video_playlists').insert({ user_id: S.uid, name }).select('id,name').single();
if (error) { toast('建立失敗，請再試一次'); return null; }
const l = { id: data.id, name: data.name, n: 0 }; S.lists.unshift(l); return l;
}
async function addToList(l, it) {
const { error } = await db().from('video_playlist_items').upsert({ playlist_id: l.id, video_id: it.id, title: it.t, channel: it.ch, thumbnail: it.th || mq(it.id), position: Math.floor(Date.now() / 1000) }, { onConflict: 'playlist_id,video_id', ignoreDuplicates: true });
if (error) return toast('加入失敗，請再試一次');
db().from('video_playlists').update({ updated_at: new Date().toISOString() }).eq('id', l.id).then(() => { }, () => { });
l.n++; toast('已加入「' + l.name + '」');
}
async function savePrefs(cats) {
if (!need()) return false;
const { error } = await db().from('video_preferences').upsert({ user_id: S.uid, categories: cats, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
if (error) { toast('沒有存成功，請再試一次'); return false; }
S.prefs = cats; localStorage.removeItem(CK + 'fy.' + S.uid); return true;
}

/* ---------- 觀看紀錄與進度（每 15 秒、暫停、離開時存） ---------- */
let curItem = null, pState = -1, lastSaved = 0;
const curPos = () => { try { return Math.floor(player.getCurrentTime() || 0); } catch (e) { return 0; } };
const curDur = () => { try { return Math.floor(player.getDuration() || 0); } catch (e) { return 0; } };
async function saveProgress(force) {
const it = curItem; if (!it || !S.uid || !db() || !player || !pReady) return;
let pos = curPos(); const dur = curDur() || it.d || null;
if (pos < 3 && !force) return;
if (pState === 0 && dur) pos = dur;
lastSaved = Date.now();
const row = { ...base(it), position_seconds: pos, duration_seconds: dur, updated_at: new Date().toISOString() };
S.hist = [rowItem(row), ...S.hist.filter(x => x.id !== it.id)];
try { await db().from('video_watch_history').upsert(row, { onConflict: 'user_id,video_id' }); } catch (e) { }
}
setInterval(() => { if (curItem && pState === 1 && Date.now() - lastSaved > 15000) saveProgress(); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden && curItem) saveProgress(); });
addEventListener('pagehide', () => { if (curItem) saveProgress(); });

/* ---------- YouTube 官方播放器 ---------- */
let ytP = null, pReady = false;
function ytApi() {
if (ytP) return ytP;
ytP = new Promise((res, rej) => {
if (window.YT && window.YT.Player) return res();
const prev = window.onYouTubeIframeAPIReady;
window.onYouTubeIframeAPIReady = () => { if (typeof prev === 'function') prev(); res(); };
const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
s.onerror = () => { ytP = null; rej(new Error('ytapi')); };
document.head.appendChild(s);
});
return ytP;
}
async function startPlayer(id, start) {
await ytApi();
if (curItem && curItem.id !== id) return;
if (!player) {
await new Promise(res => {
player = new YT.Player('yt', {
videoId: id,
playerVars: { playsinline: 1, rel: 0, start: Math.floor(start || 0), autoplay: 1, origin: location.origin },
events: {
onReady: () => { pReady = true; res(); if (curItem && curItem.id !== id) player.loadVideoById({ videoId: curItem.id, startSeconds: Math.floor(curItem.start || 0) }); },
onStateChange: e => { pState = e.data; if (e.data === 2 || e.data === 0) saveProgress(true); },
onError: e => showErr(e.data)
}
});
});
} else if (pReady) {
player.loadVideoById({ videoId: id, startSeconds: Math.floor(start || 0) });
}
}
function showErr(code) {
const it = curItem; if (!it) return;
const why = code === 101 || code === 150 ? '這部影片的上傳者不允許在其他網站播放。'
: code === 100 ? '這部影片已被移除或設為私人。'
: '這部影片目前無法播放。';
const e = $('#perr');
e.style.backgroundImage = `url("${it.th || mq(it.id)}")`;
e.innerHTML = `<p>${why}<br>可以到 YouTube 觀看原始影片。</p><a class="btn solid" href="https://www.youtube.com/watch?v=${encodeURIComponent(it.id)}" target="_blank" rel="noopener"><svg><use href="#i-yt"/></svg>到 YouTube 觀看</a>`;
e.hidden = false;
try { player.stopVideo(); } catch (x) { }
}

/* ---------- 卡片 ---------- */
const ITEMS = new Map();
function sub(it) {
const a = [it.ch];
if (it.pos && it.dur) a.push(it.pos >= it.dur * .95 ? '已看完' : '看到 ' + fmtT(it.pos));
else { if (it.v) a.push(fmtV(it.v)); if (it.pub) a.push(ago(it.pub)); }
return a.filter(Boolean).join(' · ');
}
function card(it) {
if (!it || !it.id) return '';
ITEMS.set(it.id, { ...(ITEMS.get(it.id) || {}), ...it });
const pr = it.pos && it.dur ? Math.min(100, it.pos / it.dur * 100) : 0;
const badge = it.live === 'live' ? '<span class="dur live">直播中</span>' : it.d ? `<span class="dur">${fmtT(it.d)}</span>` : '';
return `<div class="card" data-id="${esc(it.id)}" role="link" tabindex="0"><div class="th"><img loading="lazy" src="${esc(it.th || mq(it.id))}" alt="" referrerpolicy="no-referrer">${badge}${pr ? `<span class="bar"><i style="width:${pr.toFixed(1)}%"></i></span>` : ''}</div><div class="meta"><div class="tx"><b>${esc(it.t)}</b><span>${esc(sub(it))}</span></div><button class="ib dots" data-menu aria-label="更多選項"><svg><use href="#i-more"/></svg></button></div></div>`;
}
const skel = n => Array.from({ length: n }, () => '<div class="card sk"><div class="th"></div><div class="meta"><div class="tx"><i style="width:90%"></i><i style="width:60%"></i></div></div></div>').join('');
function errMsg(e) {
if (e && e.code === 'nokey') return '還沒設定 YouTube API 金鑰，影片資料載入不了。可以在 Immersive Music 的設定裡填入金鑰。';
if (e && e.code === 'quota') return '今天的 YouTube 免費查詢額度用完了，台灣時間下午 4 點左右會恢復。已經存在收藏、稍後觀看的影片還是可以播放。';
return '載入失敗，請檢查網路後再試一次。';
}
document.addEventListener('click', e => {
const cd = e.target.closest('.card[data-id]'); if (!cd || cd.classList.contains('sk')) return;
const it = ITEMS.get(cd.dataset.id); if (!it) return;
if (e.target.closest('[data-menu]')) { e.preventDefault(); openMenu(it, (cd.closest('[data-ctx]') || {}).dataset?.ctx || ''); return; }
go('#/v/' + it.id);
});
document.addEventListener('keydown', e => {
if (e.key === 'Enter' && e.target.matches && e.target.matches('.card[data-id]')) e.target.click();
});
const go = h => { if (location.hash === h) route(); else location.hash = h; };

/* ---------- 選項面板 ---------- */
function openMenu(it, ctx) {
const sh = $('#mSheet'), fav = S.fav.has(it.id), lat = S.later.has(it.id);
sh.innerHTML = `<div class="sh"><h2>選項</h2><button class="ib" data-x aria-label="關閉"><svg><use href="#i-x"/></svg></button></div>
<div class="mhead"><img src="${esc(it.th || mq(it.id))}" alt="" referrerpolicy="no-referrer"><b>${esc(it.t)}</b></div>
<div class="menu">
<button data-a="fav"><svg><use href="#i-${fav ? 'heartf' : 'heart'}"/></svg>${fav ? '從收藏移除' : '加入收藏'}</button>
<button data-a="later"><svg><use href="#i-${lat ? 'check' : 'clock'}"/></svg>${lat ? '從稍後觀看移除' : '加入稍後觀看'}</button>
<button data-a="list"><svg><use href="#i-list"/></svg>加入影片清單</button>
${ctx === 'hist' ? '<button data-a="rmhist"><svg><use href="#i-trash"/></svg>從觀看紀錄移除</button>' : ''}
${ctx.startsWith('list:') ? '<button data-a="rmlist"><svg><use href="#i-trash"/></svg>從這個清單移除</button>' : ''}
<button data-a="yt"><svg><use href="#i-yt"/></svg>在 YouTube 開啟</button>
</div>`;
sh.querySelector('[data-x]').onclick = closeS;
sh.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
const a = b.dataset.a;
if (a === 'list') return listPicker(it);
closeS();
if (a === 'fav') toggleFav(it);
else if (a === 'later') toggleLater(it);
else if (a === 'rmhist') removeHist(it);
else if (a === 'rmlist') removeFromList(ctx.slice(5), it);
else if (a === 'yt') window.open('https://www.youtube.com/watch?v=' + encodeURIComponent(it.id), '_blank', 'noopener');
});
openS('mSheet');
}
function listPicker(it) {
if (!need()) return;
const sh = $('#mSheet');
const draw = () => {
sh.innerHTML = `<div class="sh"><h2>加入影片清單</h2><button class="ib" data-x aria-label="關閉"><svg><use href="#i-x"/></svg></button></div>
<div class="menu">${S.lists.map(l => `<button data-l="${esc(l.id)}"><svg><use href="#i-list"/></svg>${esc(l.name)}</button>`).join('') || '<p class="note">還沒有清單，先建立一個吧。</p>'}</div>
<h3>建立新清單</h3><input class="field" id="nlName" maxlength="60" placeholder="清單名稱，例如：週末要看" enterkeyhint="done">
<div class="acrow"><button class="btn solid" id="nlGo">建立並加入</button></div>`;
sh.querySelector('[data-x]').onclick = closeS;
sh.querySelectorAll('[data-l]').forEach(b => b.onclick = async () => { const l = S.lists.find(x => x.id === b.dataset.l); closeS(); if (l) await addToList(l, it); rerenderIf(/^\/lib$/); });
const goNew = async () => { const l = await createList(sh.querySelector('#nlName').value); if (!l) return; closeS(); await addToList(l, it); rerenderIf(/^\/lib$/); };
sh.querySelector('#nlGo').onclick = goNew;
sh.querySelector('#nlName').onkeydown = e => { if (e.key === 'Enter') goNew(); };
};
draw(); openS('mSheet');
}
async function removeFromList(lid, it) {
const { error } = await db().from('video_playlist_items').delete().eq('playlist_id', lid).eq('video_id', it.id);
if (error) return toast('沒有移除成功，請再試一次');
const l = S.lists.find(x => x.id === lid); if (l && l.n) l.n--;
toast('已從清單移除'); rerenderIf(/^\/l\//);
}
function prefsSheet(first) {
const sh = $('#mSheet'); const sel = new Set(S.prefs || []);
sh.innerHTML = `<div class="sh"><h2>${first ? '你喜歡看什麼？' : '影片偏好'}</h2><button class="ib" data-x aria-label="關閉"><svg><use href="#i-x"/></svg></button></div>
<p class="note">選幾個你喜歡的類別（可以多選），首頁的「為你推薦」會照這個加上你的觀看紀錄來挑影片。之後隨時可以在媒體庫修改。</p>
<h3>影片類別</h3><div class="cats">${CATS.map(c => `<button class="tag${sel.has(c.k) ? ' on' : ''}" data-k="${c.k}">${esc(c.n)}</button>`).join('')}</div>
<div class="acrow">${first ? '<button class="btn" id="pfLater">之後再說</button>' : ''}<button class="btn solid" id="pfSave">儲存</button></div>`;
const close = () => { if (first) try { localStorage.setItem('immv.pskip.' + S.uid, '1'); } catch (e) { } closeS(); };
sh.querySelector('[data-x]').onclick = close;
sh.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; if (sel.has(k)) sel.delete(k); else sel.add(k); b.classList.toggle('on', sel.has(k)); });
const lt = sh.querySelector('#pfLater'); if (lt) lt.onclick = close;
sh.querySelector('#pfSave').onclick = async () => {
const cats = CATS.map(c => c.k).filter(k => sel.has(k));
if (await savePrefs(cats)) { closeS(); toast('偏好已儲存'); rerenderIf(/^\/$|^\/lib$/); }
};
openS('mSheet');
}
function maybeAskPrefs() {
if (!S.uid || S.prefs !== null || openId) return;
try { if (localStorage.getItem('immv.pskip.' + S.uid)) return; } catch (e) { }
setTimeout(() => { if (!openId && $('#watch').hidden) prefsSheet(true); }, 900);
}

