/* Immersive music：「即時熱門」分頁
   歌單面板最前面多一個「即時熱門」分頁：台灣／美國／韓國 YouTube 即時熱門音樂（每 10 分鐘更新），
   加上 YouTube 官方的熱門排行歌單。正在播放即時熱門時，每 10 分鐘自動把新上榜的歌排進下一首。 */
(() => {
'use strict';
if (typeof PLS === 'undefined' || !Array.isArray(PLS)) return;
const FRESH = 10 * 6e4;   // 10 分鐘
/* 把 12.js 放在「新歌」裡的即時熱門移出來，集中到新分頁 */
const hot = [];
PLS.forEach(c => { if (c.k !== 'live' && Array.isArray(c.lists)) c.lists = c.lists.filter(l => { if (/^HOT:/.test(l.id)) { hot.push(l); return false; } return true; }); });
const D = { 'HOT:TW': '台灣現在最熱的音樂 · 每 10 分鐘更新', 'HOT:US': '美國現在最熱的音樂 · 每 10 分鐘更新', 'HOT:KR': '韓國現在最熱的音樂 · 每 10 分鐘更新' };
hot.forEach(l => { if (D[l.id]) l.d = D[l.id]; });
if (!PLS.some(c => c.k === 'live')) PLS.unshift({ k: 'live', n: '即時熱門', lists: [
  ...hot,
  { id: 'PL4fGSI1pDJn6t3TXLGiiJdD-sZbrG3tG0', n: '今日熱播', d: 'YouTube 官方 · 今天大家最常聽的歌', b: '今日', h: [20, 60] },
  { id: 'PL4fGSI1pDJn4eKyK8APGwl0S0wgyHvQyU', n: '台灣百大熱門音樂影片', d: 'YouTube 官方排行 · 每週更新', b: 'TOP', h: [10, 40] },
  { id: 'PL4fGSI1pDJn5kI81J1fYWK5eZRl1zJ5kM', n: '全球百大熱門音樂影片', d: 'YouTube 官方排行 · 每週更新', b: 'TOP', h: [270, 300] }
] });
/* 其他程式之後也會往最前面加分頁，等它們都載入完再把「即時熱門」移回最前面 */
const front = () => { const i = PLS.findIndex(c => c.k === 'live'); if (i > 0) PLS.unshift(PLS.splice(i, 1)[0]); };
if (document.readyState === 'complete') front(); else addEventListener('load', front);
setTimeout(front, 0);
/* 分頁按鈕：「即時熱門」排在「我的歌單」後面、「廣播」前面 */
if (typeof renderPl === 'function') {
  const oR = renderPl;
  renderPl = function () {
    const r = oR.apply(this, arguments);
    try {
      const tabs = document.getElementById('plTabs'), lb = tabs && tabs.querySelector('[data-k="live"]');
      const anchor = tabs && (tabs.querySelector('[data-k="radio"]') || tabs.querySelector('[data-k="mine"]')?.nextSibling);
      if (lb && anchor && anchor !== lb) tabs.insertBefore(lb, anchor);
    } catch (e) { }
    return r;
  };
}
/* 即時熱門的暫存超過 10 分鐘就丟掉，下次打開就會抓最新的 */
function freshen() {
  try {
    for (const id of ['HOT:TW', 'HOT:US', 'HOT:KR']) {
      const k = 'nw4:' + id, c = JSON.parse(localStorage.getItem(k) || 'null');
      if (c && Date.now() - c.t > FRESH) localStorage.removeItem(k);
    }
  } catch (e) { }
}
freshen();
let last = Date.now();
function tick() {
  freshen(); last = Date.now();
  try { if (prefs.pl && /^HOT:/.test(prefs.pl) && typeof window.syncNewSongs === 'function') window.syncNewSongs(); } catch (e) { }
}
setInterval(() => { if (!document.hidden) tick(); }, FRESH);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > FRESH) tick(); });
/* 打開歌單面板時也先確認暫存是新的 */
const btn = document.getElementById('plBtn');
if (btn) btn.addEventListener('click', freshen, true);
})();
