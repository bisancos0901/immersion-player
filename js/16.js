/* Immersive music：「為你精選」個人化歌單（規則式推薦，不用付費服務）
   放在「為你推薦」分頁最上面。每 30 分鐘重新混一次，內容來自：
   1. 常聽的歌手：從聽歌統計和「我的歌單」找出最常聽的歌手，抓他們頻道的新歌
   2. 音樂喜好：第一次選的音樂類型
   3. 熱門音樂：台灣即時熱門
   4. 最新發行：已經抓過的華語新歌
   另外穿插幾首你自己收藏、常聽的歌。全部只用 YouTube 免費額度（每次約 10 點）。 */
(() => {
'use strict';
if (typeof renderPl !== 'function' || typeof plFind !== 'function' || typeof listIds !== 'function') return;
const ID = 'FY:me', TTL = 30 * 6e4, CK = 'nw4:' + ID;
const FY = { id: ID, n: '為你精選', d: '依你常聽的歌手、收藏和喜好，混合熱門與新歌 · 每 30 分鐘更新', b: '精選', h: [60, 110] };
/* 音樂類型 → 代表歌單（跟 13.js 的類型一樣） */
const GL = { zhpop: 'PL3oW2tjiIxvTUfDOkivqSDxrxfQccwxsN', kpop: 'PL3oW2tjiIxvQPy6WvFdbrFqvgPI9iROIM', west: 'PLO7-VO1D0_6MXmcpkq6zDLZB9h57H01KL',
  zhclassic: 'PL9jrrKa7-78hqhtcuAFP79fVBnu0s2pkv', viral: 'PLUD2d-pqyvT6_ztf31hx-5SsUUvY5UsQn', jpop: 'PL4fGSI1pDJn5FhDrWnRp2NLzJCoPliNgT',
  twchart: 'PL4fGSI1pDJn68Qgd3kW_hKrqMhxAHz62W', global: 'PLgzTt0k8mXzEk586ze4BjvDXR7c-TUSnx', ukus: 'PL4fGSI1pDJn6_f5P3MnzXg9l3GDfnSlXa',
  today: 'PL4fGSI1pDJn6t3TXLGiiJdD-sZbrG3tG0' };
const BAD = /片段|預告|teaser|trailer|reaction|#shorts|\bshorts\b|直播|\blive stream\b|behind|making|幕後|花絮|訪問|interview|vlog/i;
const cget = ms => { try { const c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && Date.now() - c.t < ms) return c.v; } catch (e) { } return null; };
const cset = v => { try { localStorage.setItem(CK, JSON.stringify({ t: Date.now(), v })); } catch (e) { } };
const any = k => { try { const c = JSON.parse(localStorage.getItem('nw4:' + k) || 'null'); return (c && c.v) || []; } catch (e) { return []; } };
const yt = async (path, p) => {
  const u = new URL('https://www.googleapis.com/youtube/v3/' + path);
  Object.entries({ ...p, key: KEY() }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u); if (!r.ok) throw new Error('yt ' + r.status); return r.json();
};
const dur = d => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || ''); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const clean = a => String(a || '').replace(/\s*-\s*Topic$/, '');

/* 你常聽、收藏的歌：聽的秒數＋播放次數＋收藏加分 */
function seeds() {
  const sc = {};
  try { for (const [id, s] of Object.entries((typeof stats !== 'undefined' && stats.tracks) || {})) sc[id] = { id, title: s.title, author: s.author, w: (s.sec || 0) / 60 + (s.plays || 0) * 2 }; } catch (e) { }
  try { for (const m of store.get('mine', [])) for (const s of m.songs || []) { const o = sc[s.id] || (sc[s.id] = { id: s.id, title: s.title, author: s.author, w: 0 }); o.w += 5; o.fav = 1; } } catch (e) { }
  return Object.values(sc).filter(x => /^[\w-]{11}$/.test(x.id)).sort((a, b) => b.w - a.w);
}
let genres = null;
async function myGenres() {
  if (genres) return genres;
  const A = window.IMM_AUTH;
  try { if (A && A.client && A.user) { const { data } = await A.client.from('user_music_preferences').select('genres').maybeSingle(); genres = (data && data.genres) || []; } } catch (e) { }
  return genres || [];
}
/* 常聽歌手的新歌：先查歌是哪個頻道，再抓頻道的上傳清單（都很便宜） */
async function artistPool(sd) {
  const top = sd.slice(0, 40); if (!top.length) return [];
  const j = await yt('videos', { part: 'snippet', id: top.map(x => x.id).join(','), maxResults: 50 });
  const w = Object.fromEntries(top.map(x => [x.id, x.w])), ch = {};
  for (const v of j.items || []) { const c = v.snippet && v.snippet.channelId; if (c) ch[c] = (ch[c] || 0) + (w[v.id] || 0) + 1; }
  const chans = Object.entries(ch).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  const out = [];
  for (const c of chans) {
    try {
      const p = await yt('playlistItems', { part: 'snippet', playlistId: 'UU' + c.slice(2), maxResults: 20 });
      out.push((p.items || []).map(x => ({ id: x.snippet && x.snippet.resourceId && x.snippet.resourceId.videoId, title: x.snippet.title, author: clean(x.snippet.videoOwnerChannelTitle || x.snippet.channelTitle) })).filter(x => x.id && !BAD.test(x.title)));
    } catch (e) { }
  }
  /* 只留一般歌曲長度（1 分 40 秒～10 分鐘） */
  const all = mix(out); if (!all.length) return [];
  const ok = new Set();
  for (let i = 0; i < all.length; i += 50) {
    try { const d = await yt('videos', { part: 'contentDetails', id: all.slice(i, i + 50).map(x => x.id).join(','), maxResults: 50 }); for (const v of d.items || []) { const n = dur(v.contentDetails && v.contentDetails.duration); if (n >= 100 && n <= 600) ok.add(v.id); } }
    catch (e) { all.slice(i, i + 50).forEach(x => ok.add(x.id)); }
  }
  return all.filter(x => ok.has(x.id));
}
function mix(lists) { const o = [], s = new Set(), n = Math.max(0, ...lists.map(l => l.length)); for (let i = 0; i < n; i++) for (const l of lists) { const x = l[i]; if (x && x.id && !s.has(x.id)) { s.add(x.id); o.push(x); } } return o; }
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let inflight = null;
async function build() {
  const c = cget(TTL); if (c) return c;
  if (inflight) return inflight;
  return (inflight = (async () => {
    const sd = seeds(), safe = f => f().catch(() => []);
    const [art, gen, hot] = await Promise.all([
      safe(() => artistPool(sd)),
      safe(async () => { const g = (await myGenres()).map(k => GL[k]).filter(Boolean); const r = []; for (const id of shuffle(g).slice(0, 2)) r.push(shuffle(await listIds(id)).slice(0, 25)); return mix(r); }),
      safe(async () => (await listIds('HOT:TW')).slice(0, 30))
    ]);
    const fresh_ = shuffle(any('NEW:zh')).slice(0, 15);
    const mine = shuffle(sd.slice(0, 15)).slice(0, 6).map(x => ({ id: x.id, title: x.title || '', author: x.author || '' }));
    /* 常聽歌手占最多，再來是喜好、熱門、新歌；每 6 首穿插 1 首你收藏或常聽的歌 */
    const body = mix([shuffle(art), shuffle(art.slice().reverse()), shuffle(gen), shuffle(hot), fresh_]);
    const out = []; let m = 0;
    for (let i = 0; i < body.length && out.length < 60; i++) { out.push(body[i]); if (out.length % 6 === 5 && mine[m]) out.push(mine[m++]); }
    const s = new Set(); const res = out.filter(x => x && x.id && !s.has(x.id) && s.add(x.id));
    if (res.length) cset(res);
    return res.length ? res : (cget(1e12) || []);
  })().finally(() => { inflight = null; }));
}

/* 接到現有的歌單系統 */
const oFind = plFind;
plFind = function (id) { return id === ID ? FY : oFind(id); };
const oList = listIds;
/* 背景同步（fresh）不重混，免得一直把新的一批塞進佇列 */
listIds = async function (list, fresh) { return list === ID ? (fresh && cget(1e12)) || build() : oList.apply(this, arguments); };
const esc_ = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oR = renderPl;
renderPl = function () {
  const r = oR.apply(this, arguments);
  try {
    if (prefs.plTab !== 'foryou') return r;
    const ul = document.getElementById('plList'); if (!ul || ul.querySelector('[data-id="' + ID + '"]')) return r;
    const on = Q.length && prefs.pl === ID;
    ul.insertAdjacentHTML('afterbegin', `<li class="${on ? 'on' : ''}"><button class="pl-main" data-id="${ID}" data-op="play"><i style="background:linear-gradient(135deg,hsl(${FY.h[0]} 75% 58%),hsl(${FY.h[1]} 70% 38%))">${esc_(FY.b)}</i><span><b>${esc_(FY.n)}</b><small>${on ? '正在聽 · ' : ''}${esc_(FY.d)}</small></span></button><button class="ib pl-add" data-id="${ID}" data-op="add" aria-label="把「${esc_(FY.n)}」加到佇列"><svg><use href="#i-add"/></svg></button></li>`);
    const note = ul.querySelector('li.note'); if (note && /還沒選喜歡/.test(note.textContent)) note.textContent = '選好喜歡的音樂類型，「為你精選」會更準。';
  } catch (e) { }
  return r;
};
/* 喜好改了就重新混 */
if (window.IMM_AUTH) window.IMM_AUTH.onChange(() => { genres = null; });
document.addEventListener('click', e => { if (e.target.closest('#mpOv .act .nx')) { genres = null; try { localStorage.removeItem(CK); } catch (x) { } } }, true);
})();
