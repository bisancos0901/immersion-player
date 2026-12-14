/* Immersive Shield 控制台：畫面上的每個開關、名單、數字都直接連到 window.IMM_SHIELD（js/shield.js）。
   這裡不自己保存任何狀態、不產生任何數字；看到的都是防護引擎實際記下來的。 */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = window.IMM_SHIELD;
let toastT = 0;
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); };

/* 分頁 */
const tabs = [...document.querySelectorAll('.tabs button')];
function go(name) {
  for (const b of tabs) b.setAttribute('aria-selected', String(b.dataset.tab === name));
  for (const s of document.querySelectorAll('main>section')) s.hidden = s.id !== 't-' + name;
  try { history.replaceState(null, '', '#' + name); } catch (e) { }
  render(); scrollTo(0, 0);
}
tabs.forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); });

if (!S) {
  $('stTitle').textContent = '防護引擎沒有載入';
  let err = ''; try { err = localStorage.getItem('imm.shield.err') || ''; } catch (e) { }
  $('stDetail').textContent = '防護目前沒有運作，音樂和影片播放不受影響。' + (err ? '（錯誤：' + err + '）' : '');
  $('swOn').disabled = true;
  return;
}
const R = S.rules, CAT = R.CAT_NAME;
const PAGE_NAME = { music: '音樂頁', video: '影片頁', console: '控制台' };
const LAYER = { page: '頁面請求', sw: 'Service Worker', dom: '網頁元素' };

const pad = n => String(n).padStart(2, '0');
function when(t) {
  const d = new Date(t), n = new Date();
  const hm = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  return d.toDateString() === n.toDateString() ? hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm.slice(0, 5);
}
function ruleName(cat, rule) {
  if (!rule) return cat === 'other' ? '沒有符合的規則' : '—';
  if (cat === 'essential') return '內建保護：' + rule;
  if (cat === 'white') return '自訂白名單：' + rule;
  if (cat === 'custom') return '自訂黑名單：' + rule;
  if (R.TRACKERS[cat]) return '內建清單（' + CAT[cat] + '）：' + rule;
  return rule;
}
/* 一筆紀錄 → 標籤、標題、說明 */
function fmt(e) {
  const pg = PAGE_NAME[e.p] || '';
  if (e.k === 'blocked') return { tag: 'blocked', label: '已阻擋', h: e.host, m: [ruleName(e.cat, e.rule), CAT[e.cat] || e.cat, '由「' + (LAYER[e.layer] || e.layer) + '」擋下'] };
  if (e.k === 'flagged') return { tag: 'flagged', label: '判定未擋', h: e.host, m: [ruleName(e.cat, e.rule), CAT[e.cat] || e.cat, e.why === 'init' ? '防護初始化中，這次已經被載入，沒擋到' : '對應的開關關著，所以沒有阻擋'] };
  if (e.k === 'seen') return { tag: 'seen', label: '觀察', h: e.host, m: [ruleName(e.cat, e.rule), CAT[e.cat] || e.cat, e.cat === 'essential' ? '必要服務，放行' : e.cat === 'white' ? '白名單，放行' : '只記錄，放行'] };
  if (e.k === 'opaque') return { tag: 'opaque', label: '無法檢查', h: e.host, m: [CAT[e.cat] || e.cat, '跨來源 iframe：只看得到它被載入，裡面的請求和廣告看不到，不算進阻擋'] };
  if (e.k === 'rule') return { tag: 'rule', label: '清理', h: e.sel, m: [e.skip ? '已略過：' + e.skip : '隱藏了 ' + e.n + ' 個元素'] };
  if (e.k === 'cfg') return { tag: 'cfg', label: '設定', h: e.msg, m: [] };
  return { tag: '', label: e.k, h: e.host || '', m: [] };
}
function logItems(list) {
  if (!list.length) return '<li class="empty" style="display:block">還沒有紀錄</li>';
  return list.map(e => { const f = fmt(e); const pg = PAGE_NAME[e.p] || '';
    return '<li><span class="tag ' + f.tag + '">' + esc(f.label) + '</span><span class="h">' + esc(f.h) + '</span>' +
      '<span class="m">' + f.m.filter(Boolean).map(esc).join('・') + '</span><span class="t">' + esc(when(e.t)) + (pg ? '・' + pg : '') + '</span></li>'; }).join('');
}

/* ---------- 總覽 ---------- */
let sw = null;
async function refreshSW() { try { sw = await S.swInfo(); } catch (e) { sw = null; } renderStatus(); renderPwa(); }
/* iOS PWA 相容性：照實顯示這台裝置目前的狀況 */
async function renderPwa() {
  let p = null; try { p = S.pwaInfo ? await S.pwaInfo() : null; } catch (e) { }
  if (!p) return;
  const L = [];
  L.push(p.standalone ? layer('ok', '從主畫面開啟', '目前是加入主畫面的 App 模式。') :
    layer('off', '目前在瀏覽器裡開啟', p.ios ? '在 Safari 按「分享」→「加入主畫面」，就能用 App 模式開啟。主畫面 App 的資料和 Safari 分開，啟動金鑰和防護設定要在 App 裡再設一次。' : '不是主畫面 App 模式。'));
  L.push(!p.sw ? layer('off', 'Service Worker', '這個瀏覽器不支援（例如無痕模式）。') :
    p.controlled ? layer('ok', 'Service Worker', '已接手這個網頁。') : layer('warn', 'Service Worker', '還沒接手這個網頁（第一次開啟或強制重新整理時會這樣）。'));
  L.push(!p.persistSupported ? layer('off', '資料保存', '這個瀏覽器不能查詢。') :
    p.persisted ? layer('ok', '資料保存：已受保護', '本機音樂和設定在空間不足時不會優先被清掉。') :
    layer('warn', '資料保存：一般', p.standalone ? '已向系統申請保護，由系統決定是否核准。' : '從主畫面開啟時會自動向系統申請保護。'));
  L.push(layer('off', 'YouTube 背景播放', '鎖螢幕或切到別的 App 時，YouTube 歌曲會暫停：這是 YouTube 的規定（背景播放是 YouTube Premium 的功能）。本機音樂可以在背景繼續播。'));
  $('pwa').innerHTML = L.join('');
}
function layer(cls, title, txt) { return '<div class="layer"><span class="dot ' + cls + '"></span><div><b>' + esc(title) + '</b><span>' + esc(txt) + '</span></div></div>'; }
const SWSTATE = { installing: '安裝中', installed: '安裝完成', waiting: '等待啟動', activating: '啟動中', activated: '已啟動', redundant: '已被新版取代', none: '尚未註冊' };
function renderStatus() {
  const c = S.cfg;
  $('swOn').setAttribute('aria-checked', String(c.on));
  let dot = 'off', title = '防護已關閉', detail = '所有防護暫停：只記錄觀察，不阻擋、不清理。音樂和影片照常播放。', btns = '';
  const L = [];
  if (c.on) {
    L.push(layer('ok', '頁面請求防護', '已生效：網頁自己發出的請求（fetch、XHR、Beacon）會先檢查，追蹤器和黑名單不會送出。'));
    if (!sw) L.push(layer('warn', 'Service Worker', '檢查中…'));
    else if (!sw.supported) L.push(layer('off', 'Service Worker', '這個瀏覽器不支援（例如無痕模式），圖片和程式這類資源擋不到。'));
    else if (!sw.controlled) {
      const st = sw.registered ? (SWSTATE[sw.state] || sw.state) : '註冊中';
      L.push(layer('warn', 'Service Worker：' + st, sw.state === 'activated'
        ? '已經啟動，但這個網頁開啟時它還沒接手（例如強制重新整理）。重新開啟網頁就會接手。'
        : '第一次開啟網站時會先安裝；裝好會直接接手，不用重新整理，也不會打斷播放。接手前，圖片和程式這類資源還擋不到。'));
    } else if (!sw.pong) L.push(layer('warn', 'Service Worker：已接手', '正在確認它有沒有收到防護設定…'));
    else if (!sw.synced) L.push(layer('warn', 'Service Worker：同步設定中', '已接手，正在把最新的設定（第 ' + c.rev + ' 版）交給它。'));
    else if (sw.rulesMatch === false) L.push(layer('warn', 'Service Worker：規則是舊版', '它用的是規則 ' + (sw.rules || '未知') + '，網頁是 ' + S.version + '。已經請瀏覽器下載新版，關掉網站再打開就會更新。'));
    else L.push(layer('ok', 'Service Worker：已接手', '已生效：圖片、程式等資源會在連線前檢查。設定第 ' + c.rev + ' 版已同步，規則版本 ' + (sw.pong.rules || '—') + '。'));
    L.push(layer(c.clean || c.ads ? 'ok' : 'off', '網頁元素清理', c.clean || c.ads ? '已生效：只隱藏本網站自己的廣告版位和干擾元素，播放器受保護。' : '廣告管理和元素清理都關著。'));
    const full = sw && sw.supported && sw.controlled && sw.synced && sw.rulesMatch !== false;
    if (full) { dot = 'ok'; title = '防護中'; detail = '三層防護都在運作。YouTube 官方播放器和它的廣告不受影響。'; }
    else if (sw && !sw.supported) { dot = 'warn'; title = '部分防護中'; detail = '這個瀏覽器不能用 Service Worker，只有頁面請求防護和元素清理在運作。'; }
    else {
      dot = 'warn'; title = '防護初始化中';
      detail = '頁面請求防護已經生效；Service Worker 還沒完成接手，圖片和程式這類資源的阻擋尚未生效。';
      if (sw && sw.registered && sw.state === 'activated' && !sw.controlled) btns = '<button class="btn sm" id="reloadBtn">重新開啟這個頁面，完成初始化</button>';
    }
  } else if (sw && sw.controlled && sw.pong && !sw.synced) { L.push(layer('warn', 'Service Worker', '正在把「總開關關閉」交給它…')); }
  $('stDot').className = 'dot ' + dot; $('stTitle').textContent = title; $('stDetail').textContent = detail;
  document.documentElement.style.setProperty('--dot', dot === 'ok' ? 'var(--ok)' : dot === 'warn' ? 'var(--warn)' : 'rgba(255,255,255,.4)');
  $('layers').innerHTML = L.join(''); $('stBtns').innerHTML = btns;
  const rb = $('reloadBtn'); if (rb) rb.onclick = () => location.reload();
}
$('swOn').addEventListener('click', () => { const on = !S.cfg.on; S.set({ on }); toast(on ? '防護已開啟' : '防護已關閉'); render(); refreshSW(); });

function renderHome() {
  const st = S.stats(), d = st.day;
  $('today').textContent = d.date.slice(5).replace('-', '/');
  $('nObs').textContent = d.observed; $('nFlag').textContent = d.flagged; $('nBlk').textContent = d.blocked; $('nAllow').textContent = d.allowed;
  $('nWhite').textContent = d.white || 0; $('nOpaque').textContent = d.opaque || 0;
  $('nBlkBox').classList.toggle('zero', !d.blocked);
  const since = new Date(st.since); 
  $('sumNote').textContent = '從 ' + (since.getMonth() + 1) + '/' + since.getDate() + ' 開始累計：觀察 ' + st.observed + '、判定不必要 ' + st.flagged + '、實際阻擋 ' + st.blocked + '、放行 ' + st.allowed + '（其中白名單 ' + (st.white || 0) + '）、無法檢查的 iframe ' + (st.opaque || 0) + '。' +
    (st.blocked ? '' : '網站本身沒有放追蹤器和廣告，阻擋數是 0 是正常的。') +
    '「無法檢查」主要是 YouTube 播放器：它裡面的廣告和請求網頁看不到、也不會擋，所以從不算進阻擋。';
  $('recent').innerHTML = logItems(S.log().filter(e => e.k !== 'rule').slice(-6).reverse());
}

/* ---------- 防護開關 ---------- */
const OPTS = [
  { k: 'ads', d: '擋下廣告聯播網的請求（DoubleClick、AdSense 等 ' + R.TRACKERS.ads.length + ' 個網域），並隱藏本網站自己的廣告版位。不會碰 YouTube 播放器裡的廣告。',
    n: (st, hid) => '已擋下 ' + (st.blockedByCat.ads || 0) + ' 個廣告請求・目前隱藏 ' + hid.ads + ' 個廣告版位' },
  { k: 'trackers', d: '擋下分析、社群、指紋追蹤器（Google Analytics、Facebook Pixel 等 ' + (R.TRACKERS.analytics.length + R.TRACKERS.social.length + R.TRACKERS.fingerprint.length) + ' 個網域）。',
    n: st => '已擋下 ' + ((st.blockedByCat.analytics || 0) + (st.blockedByCat.social || 0) + (st.blockedByCat.fingerprint || 0)) + ' 個追蹤請求' },
  { k: 'clean', d: '用 CSS 隱藏本網站自己的宣傳橫幅、干擾元素，以及你在「進階」加的清理規則。播放器、按鈕、歌詞受保護。',
    n: (st, hid) => '目前隱藏 ' + hid.clean + ' 個元素' },
  { k: 'res', d: '播放器以外的圖片（歌單縮圖等）延後到快捲到時才下載，並降低下載優先順序，讓播放需要的東西先載入。關掉會恢復原本的載入方式。',
    n: st => '已延後 ' + st.lazy + ' 張圖片' },
  { k: 'perf', d: '同一時間重複的相同請求只送出一次、大家共用結果；網頁在背景（例如鎖螢幕聽歌）時，清理工作延到回到前景再做。',
    n: st => '已合併 ' + st.merged + ' 個重複請求' }
];
function hiddenCounts() {
  const out = { ads: 0, clean: 0 }, rr = S.ruleResults(), c = S.cfg;
  const catOf = sel => { const b = R.BUILTIN_CSS.find(x => x.sel === sel); if (b) return b.cat; const r = c.css.find(x => x.sel === sel); return r ? r.cat : 'clean'; };
  for (const pg of Object.values(rr)) for (const [sel, v] of Object.entries(pg.res || {})) out[catOf(sel)] += v.n || 0;
  return out;
}
function renderOpts() {
  const c = S.cfg, st = S.stats(), hid = hiddenCounts();
  $('opts').innerHTML = OPTS.map(o => '<div class="opt' + (c.on ? '' : ' paused') + '"><div><b>' + esc(S.names[o.k]) + '</b><p>' + esc(o.d) + '</p><small>' + esc(o.n(st, hid)) + (c.on ? '' : '・總開關關著，暫停中') + '</small></div>' +
    '<button class="sw" role="switch" data-k="' + o.k + '" aria-checked="' + c[o.k] + '" aria-label="' + esc(S.names[o.k]) + '"></button></div>').join('');
}
$('opts').addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; const k = b.dataset.k, on = !S.cfg[k];
  S.set({ [k]: on }); toast(S.names[k] + (on ? '已開啟' : '已關閉')); render(); refreshSW(); });

/* ---------- 黑白名單 ---------- */
let editing = null;   // { list, from }
const armed = new Map();
function listHtml(kind, arr) {
  if (!arr.length) return '<li><span class="d muted">還沒有任何網域</span></li>';
  return arr.map(d => editing && editing.list === kind && editing.from === d
    ? '<li><input class="field" data-edit value="' + esc(d) + '" autocapitalize="off" spellcheck="false" aria-label="修改網域"><button class="btn sm solid" data-act="save" data-l="' + kind + '" data-d="' + esc(d) + '">儲存</button><button class="btn sm" data-act="cancel">取消</button></li>'
    : '<li><span class="d">' + esc(d) + '</span><button class="btn sm" data-act="edit" data-l="' + kind + '" data-d="' + esc(d) + '">修改</button><button class="btn sm danger" data-act="del" data-l="' + kind + '" data-d="' + esc(d) + '">刪除</button></li>').join('');
}
function renderLists() {
  const c = S.cfg;
  $('lBlack').innerHTML = listHtml('black', c.black);
  $('lWhite').innerHTML = listHtml('white', c.white);
  const ed = document.querySelector('[data-edit]'); if (ed && document.activeElement !== ed) { ed.focus(); ed.select(); }
  if (!$('lProt').dataset.done) {
    $('lProt').dataset.done = '1';
    $('lProt').innerHTML = '<li><span class="lock">保護</span><span class="d">' + esc(location.hostname) + '（本網站）<small>網頁、歌單資料、manifest、sw.js、圖示、離線快取等 PWA 資源。Shield 從不攔截本網站自己的檔案。</small></span></li>' +
      R.ESSENTIAL.map(e => '<li><span class="lock">保護</span><span class="d">' + esc(e.d) + '<small>' + esc(e.why) + '</small></span></li>').join('');
    $('trk').innerHTML = Object.entries(R.TRACKERS).map(([k, a]) => '<p class="note" style="margin-top:12px"><b>' + esc(CAT[k]) + '</b>（' + a.length + ' 個，由「' + esc(k === 'ads' ? S.names.ads : S.names.trackers) + '」控制）</p><div class="chips">' + a.map(d => '<span>' + esc(d) + '</span>').join('') + '</div>').join('');
  }
}
function setMsg(id, r, okText) { const m = $(id); m.className = 'msg ' + (r.ok ? 'ok' : 'err'); m.textContent = r.ok ? okText : r.msg; }
$('fBlack').addEventListener('submit', e => { e.preventDefault(); const v = $('inBlack').value; const r = S.addBlack(v); setMsg('mBlack', r, '已加入黑名單，立刻生效'); if (r.ok) $('inBlack').value = ''; render(); refreshSW(); });
$('fWhite').addEventListener('submit', e => { e.preventDefault(); const v = $('inWhite').value; const r = S.addWhite(v); setMsg('mWhite', r, '已加入白名單，立刻生效'); if (r.ok) $('inWhite').value = ''; render(); refreshSW(); });
function onListClick(e) {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const act = b.dataset.act, l = b.dataset.l, d = b.dataset.d, msg = l === 'black' ? 'mBlack' : 'mWhite';
  if (act === 'edit') { editing = { list: l, from: d }; renderLists(); return; }
  if (act === 'cancel') { editing = null; renderLists(); return; }
  if (act === 'save') {
    const v = b.parentNode.querySelector('[data-edit]').value;
    const r = l === 'black' ? S.editBlack(d, v) : S.editWhite(d, v);
    setMsg(msg, r, '已修改，立刻生效'); if (r.ok) editing = null; render(); refreshSW(); return;
  }
  if (act === 'del') {
    const key = l + ':' + d;
    if (!armed.has(key)) { armed.set(key, setTimeout(() => { armed.delete(key); renderLists(); }, 3000)); b.textContent = '確定刪除？'; b.classList.add('confirm'); return; }
    clearTimeout(armed.get(key)); armed.delete(key);
    l === 'black' ? S.removeBlack(d) : S.removeWhite(d); setMsg(msg, { ok: true }, '已刪除 ' + d); render(); refreshSW();
  }
}
$('lBlack').addEventListener('click', onListClick); $('lWhite').addEventListener('click', onListClick);
for (const id of ['lBlack', 'lWhite']) $(id).addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-edit]')) { e.preventDefault(); e.target.parentNode.querySelector('[data-act=save]').click(); } if (e.key === 'Escape') { editing = null; renderLists(); } });
$('fTest').addEventListener('submit', e => {
  e.preventDefault(); let v = $('inTest').value.trim(); if (!v) return;
  if (!/^[a-z]+:\/\//i.test(v)) v = 'https://' + v;
  const c = S.classify(v); let h = ''; try { h = new URL(v).hostname; } catch (x) { }
  if (!c || !h) { $('verdict').innerHTML = '<div class="verdict"><b>看不懂這個網址</b></div>'; return; }
  const res = c.cat === 'self' ? '放行：這是本網站自己的檔案' : c.block ? '會被擋下' : c.flag ? '判定不必要，但目前的開關設定不會擋' : '放行';
  $('verdict').innerHTML = '<div class="verdict"><b>' + esc(res) + '</b><span class="muted">' + esc(h) + '・' + esc(CAT[c.cat] || c.cat) + '・' + esc(c.cat === 'self' ? '本網站' : ruleName(c.cat, c.rule)) + '</span></div>';
});

/* ---------- 活動紀錄 ---------- */
let filt = 'all';
$('logSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filt = b.dataset.f;
  for (const x of $('logSeg').children) x.setAttribute('aria-pressed', String(x === b)); renderLog(); });
function renderLog() {
  const all = S.log().slice().reverse();
  const list = filt === 'all' ? all : filt === 'cfg' ? all.filter(e => e.k === 'cfg' || e.k === 'rule') : all.filter(e => e.k === filt);
  $('logAll').innerHTML = logItems(list.slice(0, 150));
  const hs = Object.entries(S.stats().hosts).sort((a, b) => b[1].n - a[1].n);
  $('hosts').innerHTML = hs.length ? hs.map(([h, v]) => '<li><span class="d">' + esc(h) + '<small>' + esc(CAT[v.cat] || v.cat) + '</small></span><span class="n">' + v.n + ' 次</span></li>').join('') : '<li><span class="d muted">還沒有觀察到第三方網域</span></li>';
}
let clrArm = 0;
$('clearStats').addEventListener('click', e => { const b = e.currentTarget;
  if (!clrArm) { b.textContent = '確定清除？（不能復原）'; b.classList.add('confirm'); clrArm = setTimeout(() => { clrArm = 0; b.textContent = '清除紀錄與統計'; b.classList.remove('confirm'); }, 3000); return; }
  clearTimeout(clrArm); clrArm = 0; b.textContent = '清除紀錄與統計'; b.classList.remove('confirm'); S.clearStats(); toast('已清除紀錄與統計'); render(); });

/* ---------- 進階 ---------- */
let cssCat = 'clean';
$('cssCat').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cssCat = b.dataset.c; for (const x of $('cssCat').children) x.setAttribute('aria-pressed', String(x === b)); });
$('fCss').addEventListener('submit', e => { e.preventDefault(); const r = S.addCss($('inCss').value, cssCat); setMsg('mCss', r, '已加入，立刻套用到開著的頁面'); if (r.ok) $('inCss').value = ''; render(); });
function renderAdv() {
  const c = S.cfg;
  $('lCss').innerHTML = c.css.length ? c.css.map(r => '<li><span class="d"><code>' + esc(r.sel) + '</code><small>' + (r.cat === 'ads' ? '廣告版位（由「網站廣告資源管理」控制）' : '干擾元素（由「網頁干擾元素清理」控制）') + '</small></span>' +
    '<button class="sw" role="switch" data-css="' + esc(r.sel) + '" aria-checked="' + r.on + '" aria-label="啟用這條規則"></button><button class="btn sm danger" data-rm="' + esc(r.sel) + '">刪除</button></li>').join('') : '<li><span class="d muted">還沒有自訂規則</span></li>';
  $('builtin').innerHTML = R.BUILTIN_CSS.map(b => '<div class="opt"><div><b><code>' + esc(b.sel) + '</code></b><p>' + esc(b.why) + '</p><small>由「' + esc(b.cat === 'ads' ? S.names.ads : S.names.clean) + '」控制</small></div><button class="sw" role="switch" data-bi="' + b.id + '" aria-checked="' + !c.off.includes(b.id) + '" aria-label="啟用這條內建規則"></button></div>').join('');
  const rr = S.ruleResults(); const pages = Object.entries(rr);
  $('ruleRes').innerHTML = pages.length ? pages.map(([pg, v]) => '<p style="margin:0 0 8px"><b>' + esc(PAGE_NAME[pg] || pg) + '</b>・' + esc(when(v.t)) + '・共隱藏 ' + (v.total || 0) + ' 個元素</p>' +
    Object.entries(v.res || {}).map(([sel, x]) => '<div class="m muted" style="font-size:13.5px;margin:0 0 6px"><code>' + esc(sel) + '</code> ' + esc(x.skip ? '略過：' + x.skip : '隱藏 ' + x.n + ' 個') + '</div>').join('')).join('<hr style="border:0;border-top:1px solid var(--line);margin:12px 0">')
    : '<span class="muted">還沒有頁面套用過清理規則</span>';
  const h = S.history().slice().reverse();
  $('hist').innerHTML = h.length ? h.map(x => '<li><span class="d">第 ' + x.rev + ' 版<small>' + esc(when(x.t)) + '・「' + esc(x.what) + '」之前的設定</small></span><button class="btn sm" data-rev="' + x.rev + '">還原</button></li>').join('') : '<li><span class="d muted">還沒有變更紀錄</span></li>';
  $('ver').textContent = '規則版本 ' + S.version + '・目前設定第 ' + c.rev + ' 版';
}
$('lCss').addEventListener('click', e => { const s = e.target.closest('[data-css]'), d = e.target.closest('[data-rm]');
  if (s) { S.toggleCss(s.dataset.css, s.getAttribute('aria-checked') !== 'true'); render(); }
  if (d) { S.removeCss(d.dataset.rm); toast('已刪除規則'); render(); } });
$('builtin').addEventListener('click', e => { const s = e.target.closest('[data-bi]'); if (!s) return; S.toggleBuiltin(s.dataset.bi, s.getAttribute('aria-checked') !== 'true'); render(); });
$('hist').addEventListener('click', e => { const b = e.target.closest('[data-rev]'); if (!b) return; const r = S.restore(+b.dataset.rev); toast(r.ok ? '已還原到第 ' + b.dataset.rev + ' 版' : r.msg); render(); refreshSW(); });
let rsArm = 0;
$('resetBtn').addEventListener('click', e => { const b = e.currentTarget;
  if (!rsArm) { b.textContent = '確定恢復預設？名單和規則會清空'; b.classList.add('confirm'); rsArm = setTimeout(() => { rsArm = 0; b.textContent = '恢復預設設定'; b.classList.remove('confirm'); }, 3000); return; }
  clearTimeout(rsArm); rsArm = 0; b.textContent = '恢復預設設定'; b.classList.remove('confirm'); S.reset(); toast('已恢復預設，可以在版本紀錄還原'); render(); refreshSW(); });
const mb = n => n == null ? '—' : (n / 1048576).toFixed(1) + ' MB';
async function renderCache() {
  const i = await S.cacheInfo();
  $('cache').innerHTML = (i.caches.length ? i.caches.map(c => '<div>' + esc(c.name === 'immersion-shield-cfg' ? 'Shield 設定（給 Service Worker 用）' : c.name.startsWith('immersion-v') ? '離線快取 ' + c.name : c.name) + '：' + c.items + ' 個項目</div>').join('') : '<div>目前沒有快取</div>') +
    '<div class="note" style="margin:8px 0 0">這個網站在這台裝置用了 ' + mb(i.usage) + (i.quota ? '（上限約 ' + mb(i.quota) + '）' : '') + '，包含你匯入的本機音樂。</div>';
}
$('clearCache').addEventListener('click', async () => { const r = await S.clearOfflineCache(); toast(r.msg); renderCache(); });

/* ---------- 更新畫面 ---------- */
let raf = 0, lastRev = -1;
function render() {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0;
    renderStatus(); renderHome();
    const tab = (tabs.find(b => b.getAttribute('aria-selected') === 'true') || {}).dataset;
    const t = tab && tab.tab;
    if (t === 'opts') renderOpts();
    if (t === 'lists' && !(editing && S.cfg.rev === lastRev)) renderLists();
    if (t === 'log') renderLog();
    if (t === 'adv') { renderAdv(); renderCache(); }
    lastRev = S.cfg.rev;
  });
}
S.onChange(render);
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => setTimeout(refreshSW, 300));
/* 還沒完成初始化時每 2 秒看一次 Service Worker；完成後放慢到 15 秒 */
(function poll() { refreshSW().then(() => setTimeout(poll, sw && sw.synced ? 15000 : 2000)); })();
const start = (location.hash || '').slice(1);
go(tabs.some(b => b.dataset.tab === start) ? start : 'home');
})();
