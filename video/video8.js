/* Immersive video：「即時熱門」
   首頁的熱門影片移到最上面（繼續觀看之後），改名「即時熱門」並顯示更新時間；
   另外多一排「熱門音樂」。兩排和熱門頁都是每 10 分鐘抓一次最新的 YouTube 台灣熱門，
   開著頁面時也會自動更新（只換那一排，不會跳回頂端）。 */
'use strict';
(() => {
if (typeof HOME === 'undefined' || typeof cached !== 'function' || typeof popular !== 'function') return;
const FRESH = 10 * 6e4, KEEP = 60;        // 暫存 60 分鐘，但超過 10 分鐘就換新
const STAMP = 'immv.hotT.';
const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
/* 暫存超過 10 分鐘就丟掉（cached() 存的是到期時間） */
function freshen(k) {
  try { const v = JSON.parse(localStorage.getItem(CK + k) || 'null'); if (v && v.e - Date.now() < (KEEP * 6e4 - FRESH)) localStorage.removeItem(CK + k); } catch (e) { }
}
async function live(k, cat, n) {
  freshen(k);
  const had = !!cget(k);
  const a = await cached(k, KEEP, async () => (await popular(cat, n)).filter(okRow));
  if (!had) try { localStorage.setItem(STAMP + k, String(Date.now())); } catch (e) { }
  /* 首頁那一排的小標題換成最新的更新時間 */
  const s = typeof view !== 'undefined' && view.querySelector(`[data-sec="${k}"] h2 small`);
  if (s) s.textContent = sub('台灣', k);
  return a;
}
const stamp = k => { try { return +localStorage.getItem(STAMP + k) || 0; } catch (e) { return 0; } };
const sub = (base, k) => { const t = stamp(k); return base + (t ? ` · ${hm(t)} 更新` : ' · 即時更新'); };
/* 熱門頁標題 */
const retitle = () => { const h2 = curBase === '/trend' && view.querySelector('.sec h2'); if (h2 && h2.firstChild && h2.firstChild.nodeType === 3) h2.firstChild.textContent = '即時熱門'; };

/* 首頁：熱門影片 → 即時熱門，放在繼續觀看後面；再加一排熱門音樂 */
const ti = HOME.findIndex(h => h.k === 'trend');
const trend = ti >= 0 ? HOME.splice(ti, 1)[0] : { k: 'trend' };
Object.assign(trend, { n: '即時熱門', more: '#/trend', fn: () => live('trend', '', 40) });
Object.defineProperty(trend, 's', { get: () => sub('台灣', 'trend'), configurable: true });
const music = { k: 'hotmusic', n: '熱門音樂', fn: () => live('hotmusic', '10', 30) };
Object.defineProperty(music, 's', { get: () => sub('台灣', 'hotmusic'), configurable: true });
const ci = HOME.findIndex(h => h.k === 'cont');
HOME.splice(ci + 1, 0, trend, music);

/* 熱門頁（#/trend）也用同一份、每 10 分鐘更新 */
const oBase = renderBase;
renderBase = function (h, force) {
  if (h === '/trend') freshen('trend');
  const r = oBase.call(this, h, force);
  if (h === '/trend') retitle();
  if (h === '/trend') live('trend', '', 40).then(() => { const s = curBase === '/trend' && view.querySelector('.sec h2 small'); if (s) s.textContent = sub('台灣', 'trend'); }).catch(() => { });
  return r;
};

/* 開著的時候自動更新：只重填那一排（或熱門頁的格子） */
let last = Date.now(), busy = false;
async function refresh() {
  if (busy || !$('#watch').hidden) return;
  busy = true; last = Date.now();
  try {
    if (curBase === '/' || curBase === '') {
      for (const h of [trend, music]) {
        const sec = view.querySelector(`[data-sec="${h.k}"]`); if (!sec) continue;
        const before = stamp(h.k), a = await h.fn();
        if (stamp(h.k) === before) continue;          // 還沒到換新的時間
        if (a && a.length && typeof fillRow === 'function') fillRow(sec, a);
        const s = sec.querySelector('h2 small'); if (s) s.textContent = h.s;
      }
    } else if (curBase === '/trend') {
      const before = stamp('trend'), a = await live('trend', '', 40);
      const g = view.querySelector('.grid');
      if (g && stamp('trend') !== before && a.length) g.innerHTML = a.map(card).join('');
      const s = view.querySelector('.sec h2 small'); if (s) s.textContent = sub('台灣', 'trend');
    }
  } catch (e) { } finally { busy = false; }
}
setInterval(() => { if (!document.hidden) refresh(); }, FRESH);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > FRESH) refresh(); });
})();
