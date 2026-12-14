/* Immersive music：Unified Player Engine V2（雙引擎播放器）
   ‧ YouTube 引擎：沿用 YouTube 官方 IFrame 播放器，不碰它的內容和廣告
   ‧ 本機引擎：HTML5 Audio 播放使用者自己匯入的音檔（存在這台裝置的 IndexedDB，不上傳）
   ‧ 統一介面：舊程式用的 player.xxx() 會自動交給「目前這首」的引擎，兩個引擎不會同時出聲
   ‧ 鎖定畫面（Media Session）：歌名、歌手、專輯、封面、播放進度、快轉倒退、拖曳進度
   ‧ 本機音檔網址（Object URL）統一登記、用完就釋放，正在播的絕不提早釋放 */
(() => {
'use strict';
if (typeof load !== 'function' || typeof makePlayer !== 'function') return;

const LOCAL = /^lc_[\w-]{6,}$/;
const isLocal = it => !!(it && LOCAL.test(it.id));
const DEF_ART = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2f3a"/><stop offset="1" stop-color="#101216"/></linearGradient></defs><rect width="480" height="360" fill="url(#g)"/><path d="M215 110v120a28 28 0 1 1-14-24V130l90-18v98a28 28 0 1 1-14-24v-94z" fill="#d7f75b"/></svg>');

/* ================= 本機音樂庫（IndexedDB，只存在這台裝置） ================= */
const DBN = 'immersive-local';
let dbP = null;
const db = () => dbP || (dbP = new Promise((res, rej) => {
  if (!('indexedDB' in window)) return rej(new Error('noidb'));
  const r = indexedDB.open(DBN, 1);
  r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('files')) d.createObjectStore('files'); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' }); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
const tx = async (stores, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(stores, mode); let out; t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error); out = fn(t); }); };
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

const META = new Map();          // id → { id, title, author, album, name, type, size, added, cover? }
const COVERS = new Map();        // id → 封面的 Object URL（音樂庫列表、背景用）
const URLS = new Map();          // id → 音檔的 Object URL（只留正在播的那首）
let playingId = null;            // 目前 audio.src 用的是哪一首；它的網址絕不釋放

function coverURL(id) {
  if (COVERS.has(id)) return COVERS.get(id);
  const m = META.get(id); if (!m || !m.cover) return '';
  const u = URL.createObjectURL(m.cover); COVERS.set(id, u); return u;
}
function releaseCover(id) { const u = COVERS.get(id); if (u) { COVERS.delete(id); URL.revokeObjectURL(u); } }
async function acquire(id) {
  if (URLS.has(id)) return URLS.get(id);
  let blob = null;
  try { const d = await db(); blob = await req(d.transaction('files').objectStore('files').get(id)); } catch (e) { }
  if (!blob) return '';
  if (URLS.has(id)) return URLS.get(id);              // 等待期間別人已經建好了
  const u = URL.createObjectURL(blob); URLS.set(id, u); return u;
}
function release(id) {                                 // 同一個網址只會釋放一次；正在播的不放
  if (id === playingId) return false;
  const u = URLS.get(id); if (!u) return false;
  URLS.delete(id); URL.revokeObjectURL(u); return true;
}
const releaseUnused = () => { for (const id of [...URLS.keys()]) release(id); };

const LIB = window.IMM_LOCAL = {
  ready: null, isLocal: id => LOCAL.test(String(id || '')),
  list: () => [...META.values()].sort((a, b) => a.added - b.added),
  meta: id => META.get(id) || null,
  cover: id => coverURL(id) || DEF_ART,
  newId: () => 'lc_' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''),
  async add(file, info) {
    const id = LIB.newId();
    const m = { id, title: info.title || file.name, author: info.author || '', album: info.album || '', name: file.name, type: file.type || '', size: file.size, added: Date.now() + Math.random(), cover: info.cover || null };
    await tx(['files', 'meta'], 'readwrite', t => { t.objectStore('files').put(file, id); t.objectStore('meta').put(m); });
    META.set(id, m); return m;
  },
  async remove(id) {
    await tx(['files', 'meta'], 'readwrite', t => { t.objectStore('files').delete(id); t.objectStore('meta').delete(id); });
    META.delete(id); releaseCover(id);
    if (playingId === id) stopLocal();
    release(id);
  },
  stats: () => ({ urls: URLS.size, covers: COVERS.size, playing: playingId })
};
LIB.ready = db().then(d => req(d.transaction('meta').objectStore('meta').getAll())).then(all => { for (const m of all || []) META.set(m.id, m); }).catch(() => { }).then(() => {
  try { renderQueue(); } catch (e) { }
  const it = Q[cur]; if (isLocal(it)) { try { setBg(null); setBg(it.id); } catch (e) { } }
});

/* ================= 本機引擎（HTML5 Audio） ================= */
const audio = document.createElement('audio');
audio.id = 'lcAudio'; audio.preload = 'auto'; audio.setAttribute('playsinline', ''); audio.hidden = true;
document.body.appendChild(audio);
let engine = 'yt', yt = null, tok = 0, endedTok = -1, pendingSeek = 0, ytTok = 0;
const emit = n => { try { onState({ data: n, __local: true }); } catch (e) { } };
const vid = $('#vid');

function stopLocal() {
  try { audio.pause(); } catch (e) { }
  if (audio.getAttribute('src')) { audio.removeAttribute('src'); try { audio.load(); } catch (e) { } }
  playingId = null; releaseUnused();
}
function showLocalUI(on) {
  if (vid) vid.classList.toggle('lc', on);
  const yo = $('#ytOpen'); if (yo) yo.hidden = on;
  if (on) $('#ph')?.remove();
}
function applyPrefs(target) {
  const v = Math.max(0, Math.min(100, +prefs.vol || 0)), r = +prefs.rate || 1;
  if (target === 'local') { audio.volume = v / 100; audio.muted = false; audio.playbackRate = r; try { audio.preservesPitch = true; } catch (e) { } }
  else if (yt) { try { yt.setVolume(v); if (v) yt.unMute(); yt.setPlaybackRate(r); } catch (e) { } }
}
function badTrack(it, msg) {
  if (!it) return; it.bad = true; saveQ(); renderQueue(); toast(msg);
  if (Q.some(x => !x.bad)) setTimeout(() => { if (Q[cur] === it) goNext(); }, 1400);   // 全部壞掉就停，不會無限重試
}
async function loadLocal(it, play, start) {
  const my = ++tok; engine = 'local'; endedTok = -1;
  if (yt) { try { yt.pauseVideo(); } catch (e) { } }
  if (!ready) ready = true;                      // 舊程式靠 ready 判斷「播放器能不能用」
  if (!makeP) makeP = Promise.resolve();         // 讓播放鍵直接切換播放/暫停，不會重新載入
  if (player && player !== FACADE) yt = player;   // YouTube 播放器正在建立中：先記下來
  player = FACADE; showLocalUI(true);
  try { audio.pause(); } catch (e) { }
  yts = -1; syncPlay();
  await LIB.ready;
  const url = await acquire(it.id);
  if (my !== tok) return;                        // 等待期間又換歌了
  if (!url) { badTrack(it, '這台裝置找不到這首本機音樂（可能已經刪除），跳到下一首'); return; }
  const prev = playingId; playingId = it.id;
  if (prev && prev !== it.id) release(prev);
  releaseUnused();
  pendingSeek = +start || 0;
  audio.src = url; applyPrefs('local');
  if (play) audio.play().catch(e => { if (my !== tok) return; if (e && e.name === 'NotAllowedError') { yts = 2; syncPlay(); toast('按一下播放鍵開始播放'); } });
  else { yts = 5; syncPlay(); }
  ms.refresh(true);
}
audio.addEventListener('loadedmetadata', () => {
  if (pendingSeek > 0 && isFinite(audio.duration)) { try { audio.currentTime = Math.min(pendingSeek, Math.max(0, audio.duration - 1)); } catch (e) { } }
  pendingSeek = 0; ms.refresh(true);
});
audio.addEventListener('playing', () => { if (engine === 'local') emit(1); });
audio.addEventListener('waiting', () => { if (engine === 'local' && !audio.paused) emit(3); });
audio.addEventListener('pause', () => { if (engine === 'local' && !audio.ended && audio.getAttribute('src')) emit(2); });
audio.addEventListener('ended', () => {
  if (engine !== 'local' || endedTok === tok) return;   // 同一首只處理一次 ended
  if (!audio.ended && !(audio.duration && audio.currentTime >= audio.duration - 0.5)) return;   // 不是真的播完就不算
  endedTok = tok; emit(0);
});
audio.addEventListener('error', () => {
  if (engine !== 'local' || !audio.getAttribute('src')) return;
  const it = Q[cur]; if (!isLocal(it) || it.id !== playingId) return;
  badTrack(it, '這個音檔格式這台裝置播不了，跳到下一首');
});

/* ================= YouTube 引擎（官方 IFrame 播放器） ================= */
const oMake = makePlayer;
function adopt() {                      // 把剛建立好的 YouTube 播放器交給統一引擎管理
  if (player && player !== FACADE) yt = player; player = FACADE;
  if (engine === 'local') { try { yt && yt.pauseVideo(); } catch (e) { } } else applyPrefs('yt');
}
makePlayer = function () { return oMake.apply(this, arguments).then(r => { adopt(); return r; }); };
/* 這個檔案載入前，頁面可能已經開始建立 YouTube 播放器：建立好後一樣接手 */
if (makeP) makeP.then(adopt, () => { });
function toYT(o, auto) {
  engine = 'yt'; tok++; stopLocal(); showLocalUI(false);
  if (yt) { applyPrefs('yt'); try { auto ? yt.loadVideoById(o) : yt.cueVideoById(o); } catch (e) { } return; }
  /* 還沒有 YouTube 播放器（一開始就聽本機音樂）：現在建立 */
  const my = ++ytTok; ready = false; yts = -1; syncPlay();
  const p = makePlayer(o.videoId, o.startSeconds || 0, false);
  makeP = p;
  p.then(() => { if (engine === 'yt' && my === ytTok && Q[cur] && Q[cur].id !== o.videoId) yt.cueVideoById({ videoId: Q[cur].id }); if (auto && engine === 'yt' && my === ytTok) { try { yt.playVideo(); } catch (e) { } } }).catch(() => { });
}
/* YouTube 的事件只在 YouTube 是目前引擎時才算數，避免暫停中的 YouTube 蓋掉本機的狀態 */
const oState = onState;
onState = function (e) { if (e && !e.__local && engine === 'local') return; return oState.apply(this, arguments); };
const oErr = onErr;
onErr = function () { if (engine === 'local') return; return oErr.apply(this, arguments); };
/* 防止 ended 重複觸發（同一首 2 秒內只算一次） */
let lastEnd = { i: -1, id: '', t: 0 };
const oEnded = ended;
ended = function () {
  const now = Date.now(), id = Q[cur] && Q[cur].id;
  if (lastEnd.i === cur && lastEnd.id === id && now - lastEnd.t < 2000) return;
  lastEnd = { i: cur, id, t: now }; return oEnded.apply(this, arguments);
};

/* ================= 統一介面（舊程式的 player.xxx 都經過這裡） ================= */
const L = () => engine === 'local';
const Y = (fn, dflt) => { if (!yt) return dflt; try { return fn(yt); } catch (e) { return dflt; } };
const FACADE = {
  playVideo() { if (L()) { if (!audio.getAttribute('src') && isLocal(Q[cur])) return loadLocal(Q[cur], true, 0); return audio.play().catch(() => { toast('按一下播放鍵開始播放'); }); } return Y(p => p.playVideo()); },
  pauseVideo() { if (L()) return audio.pause(); return Y(p => p.pauseVideo()); },
  stopVideo() { if (L()) { stopLocal(); yts = 5; syncPlay(); return; } return Y(p => p.stopVideo()); },
  seekTo(s, a) { if (L()) { s = Math.max(0, +s || 0); const d = audio.duration; try { audio.currentTime = isFinite(d) && d > 0 ? Math.min(s, d - .25) : s; } catch (e) { pendingSeek = s; } return; } return Y(p => p.seekTo(s, a)); },
  getCurrentTime() { return L() ? (audio.currentTime || 0) : Y(p => p.getCurrentTime(), 0); },
  getDuration() { if (L()) return isFinite(audio.duration) ? audio.duration : 0; return Y(p => p.getDuration(), 0); },
  setVolume(v) { if (L()) { audio.volume = Math.max(0, Math.min(1, (+v || 0) / 100)); return; } return Y(p => p.setVolume(v)); },
  getVolume() { return L() ? Math.round(audio.volume * 100) : Y(p => p.getVolume(), prefs.vol); },
  mute() { if (L()) { audio.muted = true; return; } return Y(p => p.mute()); },
  unMute() { if (L()) { audio.muted = false; return; } return Y(p => p.unMute()); },
  isMuted() { return L() ? audio.muted : Y(p => p.isMuted(), false); },
  setPlaybackRate(r) { if (L()) { audio.playbackRate = +r || 1; return; } return Y(p => p.setPlaybackRate(r)); },
  getPlaybackRate() { return L() ? audio.playbackRate : Y(p => p.getPlaybackRate(), 1); },
  getPlayerState() { return yts; },
  getVideoData() { if (L()) { const it = Q[cur]; return it ? { video_id: it.id, title: it.title || '', author: it.author || '' } : {}; } return Y(p => p.getVideoData(), {}); },
  loadVideoById(o) { o = typeof o === 'string' ? { videoId: o } : o; if (!o || LOCAL.test(o.videoId || '')) return; toYT(o, true); },
  cueVideoById(o) { o = typeof o === 'string' ? { videoId: o } : o; if (!o || LOCAL.test(o.videoId || '')) return; toYT(o, false); },
  /* 下面這些只有 YouTube 有（歌單讀取、子母畫面） */
  cuePlaylist(...a) { return Y(p => p.cuePlaylist(...a)); },
  loadPlaylist(...a) { return Y(p => p.loadPlaylist(...a)); },
  getPlaylist() { return Y(p => p.getPlaylist(), null); },
  getPlaylistIndex() { return L() ? -1 : Y(p => p.getPlaylistIndex(), -1); },
  setLoop(v) { return Y(p => p.setLoop(v)); },
  getIframe() { return Y(p => p.getIframe(), null); }
};

/* 換歌：本機歌曲走本機引擎，其餘交給原本的流程（YouTube） */
const oLoad = load;
load = function (i, play, start) {
  if (!Q.length) return;
  const j = ((i % Q.length) + Q.length) % Q.length, it = Q[j];
  if (!isLocal(it)) {
    if (engine === 'local') { engine = 'yt'; tok++; stopLocal(); showLocalUI(false); if (yt) applyPrefs('yt'); }
    return oLoad.apply(this, arguments);
  }
  cur = j; lyrFor = null; listened = 0; counted = false; saveQ(); showTrack(it); renderQueue();
  loadLocal(it, play, start);
};

/* 公開的統一 API（給之後的模組用） */
window.IMM_PLAYER = {
  engine: () => engine,
  play: () => { if (!Q.length) return; if (!makeP) return load(cur < 0 ? 0 : cur, true, store.get('pos', 0)); return player.playVideo(); },
  pause: () => { if (ready) player.pauseVideo(); },
  togglePlay: () => { if (playing()) IMM_PLAYER.pause(); else IMM_PLAYER.play(); },
  loadTrack(track, play = true) {
    if (!track) return; const id = track.id || track.videoId; if (!id) return;
    let i = Q.findIndex(x => x.id === id);
    if (i < 0) { i = Math.min(Q.length, cur + 1); Q.splice(i, 0, { id, title: track.title || '', author: track.author || '' }); saveQ(); }
    load(i, play);
  },
  seekTo: s => { if (ready) { player.seekTo(s, true); lastRaw = -1; } },
  getCurrentTime: () => nowT(),
  getDuration: () => { try { return ready ? player.getDuration() || 0 : 0; } catch (e) { return 0; } },
  setVolume: v => { prefs.vol = Math.max(0, Math.min(100, Math.round(v))); savePrefs(); if (ready) { player.setVolume(prefs.vol); if (prefs.vol) player.unMute(); } },
  setPlaybackRate: r => { prefs.rate = +r || 1; savePrefs(); if (ready) player.setPlaybackRate(prefs.rate); },
  isPlaying: () => playing(),
  getCurrentTrack: () => { const it = Q[cur]; if (!it) return null; const m = isLocal(it) ? LIB.meta(it.id) : null; return { id: it.id, source: isLocal(it) ? 'local' : 'youtube', title: it.st || it.title || '', artist: it.sa || it.author || '', album: (m && m.album) || '' }; },
  getPlaybackState: () => ({ engine, state: yts, playing: playing(), time: nowT(), duration: IMM_PLAYER.getDuration(), track: IMM_PLAYER.getCurrentTrack() })
};

/* ================= 鎖定畫面（Media Session） ================= */
const ms = (() => {
  const ok = 'mediaSession' in navigator, S = ok ? navigator.mediaSession : null;
  const h = (a, f) => { try { S.setActionHandler(a, f); } catch (e) { } };
  let lastKey = '';
  if (ok) {
    h('play', () => { if (!Q.length) return; if (!makeP) return IMM_PLAYER.play(); if (ready) player.playVideo(); });
    h('pause', () => { if (ready) player.pauseVideo(); });
    h('nexttrack', () => goNext());
    h('previoustrack', () => goPrev());
    h('seekto', d => { if (ready && d && isFinite(d.seekTime)) { player.seekTo(d.seekTime, true); lastRaw = -1; refresh(); } });
    h('seekforward', d => { if (ready) { player.seekTo(nowT() + ((d && d.seekOffset) || 10), true); lastRaw = -1; refresh(); } });
    h('seekbackward', d => { if (ready) { player.seekTo(Math.max(0, nowT() - ((d && d.seekOffset) || 10)), true); lastRaw = -1; refresh(); } });
    h('stop', () => { if (ready) player.pauseVideo(); });
  }
  function art(it) {
    const cur0 = S.metadata && S.metadata.artwork && S.metadata.artwork[0];
    if (isLocal(it)) { const c = coverURL(it.id); return c ? [{ src: c, sizes: '512x512' }] : (cur0 && lastKey.startsWith(it.id) ? [cur0] : [{ src: DEF_ART, sizes: '480x360', type: 'image/svg+xml' }]); }
    if (cur0 && !/i\.ytimg\.com/.test(cur0.src)) return [cur0];                // 5.js 找到的專輯封面
    return [{ src: `https://i.ytimg.com/vi/${it.id}/hqdefault.jpg`, sizes: '480x360', type: 'image/jpeg' }];
  }
  function refresh(force) {
    if (!ok) return;
    const it = Q[cur]; if (!it) return;
    try {
      const m = isLocal(it) ? LIB.meta(it.id) : null;
      const title = it.st || it.title || (m && m.title) || '', artist = it.sa || it.author || (m && m.author) || '', album = (m && m.album) || '';
      const cm = S.metadata, a0 = cm && cm.artwork && cm.artwork[0] && cm.artwork[0].src || '';
      const key = it.id + '|' + title + '|' + artist + '|' + album + '|' + a0;
      if (force || !cm || cm.title !== title || cm.artist !== artist || (cm.album || '') !== album || key !== lastKey) {
        if (typeof MediaMetadata === 'function' && title) { S.metadata = new MediaMetadata({ title, artist, album, artwork: art(it) }); lastKey = it.id + '|' + title + '|' + artist + '|' + album + '|' + ((S.metadata.artwork[0] || {}).src || ''); }
      }
      S.playbackState = playing() ? 'playing' : (Q.length ? 'paused' : 'none');
      const d = IMM_PLAYER.getDuration();
      if (S.setPositionState && ready && d > 0 && isFinite(d)) { const p = Math.max(0, Math.min(d, nowT())); S.setPositionState({ duration: d, playbackRate: Math.max(.1, +prefs.rate || 1), position: p }); }
    } catch (e) { }
  }
  if (ok) setInterval(() => { if (!document.hidden || playing()) refresh(); }, 1000);
  return { refresh };
})();

/* 本機歌曲時：封面滿版、YouTube 區塊收起來（YouTube 已暫停，不在背景播放） */
{ const st = document.createElement('style');
  st.textContent = `.vid.lc .cov{left:0!important;width:100%!important;border-radius:12px!important}.vid.lc iframe,.vid.lc #yt{visibility:hidden!important}.vid.lc .dots,.vid.lc .swz{display:none!important}#ytOpen[hidden]{display:none!important}`;
  document.head.appendChild(st); }

/* 播放鍵：本機引擎時直接切換播放／暫停 */
{ const b = $('#playBtn'); if (b) { const o = b.onclick; b.onclick = e => { if (engine === 'local' && Q.length) { if (playing()) player.pauseVideo(); else player.playVideo(); return; } return o && o.call(b, e); }; } }

/* 佇列有變動（刪除、清空）就把用不到的本機網址釋放 */
for (const s of ['#qList', '#clearQ']) $(s)?.addEventListener('click', () => setTimeout(() => { if (!isLocal(Q[cur]) && engine !== 'local') playingId = null; releaseUnused(); }, 0));
/* 頁面真的關掉時才全部釋放（被瀏覽器暫存、之後還會回來的不放） */
addEventListener('pagehide', e => { if (e.persisted) return; try { audio.pause(); } catch (x) { } playingId = null; releaseUnused(); for (const id of [...COVERS.keys()]) releaseCover(id); });

/* 一打開時目前這首是本機歌曲：先準備好（不自動播放） */
LIB.ready.then(() => { const it = Q[cur]; if (isLocal(it) && engine !== 'local') { showTrack(it); loadLocal(it, false, store.get('pos', 0)); } });
})();
