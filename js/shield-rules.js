/* Immersive Shield：規則資料庫（網頁和 Service Worker 共用同一份）
   ‧ 必要服務：從現有程式碼實際查到的網域，永遠不會被擋（使用者黑名單也擋不掉）
   ‧ 已知追蹤器／廣告：只有列在這裡、或使用者自己加進黑名單的網域才會被擋
   ‧ 其他第三方網域：只記錄，不擋（不會因為「是第三方」就封鎖） */
self.IMM_SHIELD_RULES = (() => {
'use strict';
const VERSION = '2026.12.14-2';

/* 必要服務（依現有程式碼逐一確認過用途） */
const ESSENTIAL = [
  { d: 'youtube.com', why: 'YouTube 官方播放器、IFrame API、標題查詢（oEmbed）、YouTube Music 連結' },
  { d: 'youtube-nocookie.com', why: 'YouTube 官方播放器（隱私模式網域）' },
  { d: 'youtu.be', why: 'YouTube 短網址' },
  { d: 'ytimg.com', why: 'YouTube 縮圖與播放器資源' },
  { d: 'googlevideo.com', why: 'YouTube 影音串流' },
  { d: 'www.googleapis.com', why: 'YouTube Data API（搜尋、歌單、熱門）' },
  { d: 'lrclib.net', why: '歌詞服務 LRCLIB' },
  { d: 'itunes.apple.com', why: '專輯封面查詢' },
  { d: 'mzstatic.com', why: '專輯封面圖片' },
  { d: 'dsdzlncacihelbozedfg.supabase.co', why: '會員登入、帳號資料、裝置數量、啟動金鑰檢查' },
  { d: 'cdn.jsdelivr.net', why: '會員系統程式庫（Supabase）' },
  { d: 'accounts.google.com', why: 'Google 登入' },
  { d: 'fonts.googleapis.com', why: '字型' },
  { d: 'fonts.gstatic.com', why: '字型檔' }
];

/* 已知追蹤器與廣告（網站目前沒有使用任何一個；列出來是為了日後被加進來時能擋下） */
const TRACKERS = {
  analytics: ['google-analytics.com', 'analytics.google.com', 'googletagmanager.com', 'hotjar.com', 'hotjar.io', 'clarity.ms',
    'mixpanel.com', 'segment.com', 'segment.io', 'amplitude.com', 'heap.io', 'heapanalytics.com', 'fullstory.com', 'mouseflow.com',
    'quantserve.com', 'scorecardresearch.com', 'chartbeat.com', 'chartbeat.net', 'mc.yandex.ru', 'hm.baidu.com', 'cnzz.com',
    'nr-data.net', 'js-agent.newrelic.com', 'matomo.cloud', 'statcounter.com', 'crazyegg.com', 'luckyorange.com'],
  ads: ['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com', 'amazon-adsystem.com',
    'adnxs.com', 'criteo.com', 'criteo.net', 'taboola.com', 'outbrain.com', 'pubmatic.com', 'rubiconproject.com', 'openx.net',
    'adsrvr.org', 'moatads.com', 'advertising.com', 'adform.net', 'smartadserver.com', 'yieldmo.com', 'popads.net', 'propellerads.com'],
  social: ['connect.facebook.net', 'analytics.twitter.com', 'static.ads-twitter.com', 'ads.linkedin.com', 'snap.licdn.com',
    'analytics.tiktok.com', 'ct.pinterest.com', 'sc-static.net', 'tr.snapchat.com'],
  fingerprint: ['fpjs.io', 'fpcdn.io', 'fingerprintjs.com', 'openfpcdn.io']
};
const CAT_NAME = { analytics: '分析追蹤', ads: '廣告', social: '社群追蹤', fingerprint: '指紋追蹤', custom: '自訂黑名單',
  essential: '必要服務', white: '自訂白名單', self: '網站本身', other: '其他第三方' };

/* 網站自有廣告版位與干擾元素（只作用在本網站自己的網頁，不碰 YouTube 播放器裡面） */
const BUILTIN_CSS = [
  { id: 'own-ad', sel: '[data-imm-ad]', cat: 'ads', why: '本網站自有廣告版位（標記 data-imm-ad）' },
  { id: 'adsense', sel: 'ins.adsbygoogle', cat: 'ads', why: 'Google AdSense 廣告版位' },
  { id: 'gpt', sel: '[id^="div-gpt-ad"]', cat: 'ads', why: 'Google 廣告管理員版位' },
  { id: 'promo', sel: '[data-imm-promo]', cat: 'clean', why: '本網站自有宣傳橫幅（標記 data-imm-promo）' }
];
/* 這些是播放器和主要介面，任何清理規則都不能把它們藏起來 */
const PROTECTED = 'html,body,iframe,video,audio,#app,.np,#vid,#yt,#playBtn,#prevBtn,#nextBtn,#pos,#vol,#ttl,#who,.top,.trans,.seek,#ly,.sheet,.scrim,#toast,#plTabs,#plList,#qList,main';

const DEFAULTS = { v: 1, on: true, ads: true, trackers: true, clean: true, res: true, perf: true, white: [], black: [], css: [], off: [], rev: 0 };

const norm = d => String(d || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[\/:?#].*$/, '').replace(/^\*\./, '').replace(/^\.+|\.+$/g, '');
const validDomain = d => /^(?=.{3,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/.test(d);
const match = (h, d) => h === d || h.endsWith('.' + d);
const essentialOf = h => ESSENTIAL.find(e => match(h, e.d)) || null;
const trackerCat = h => { for (const c in TRACKERS) if (TRACKERS[c].some(d => match(h, d))) return c; return null; };
const trackerRule = h => { for (const c in TRACKERS) { const d = TRACKERS[c].find(x => match(h, x)); if (d) return d; } return ''; };

/* 把設定整理成安全的格式（壞掉的、重複的、不合格的項目都丟掉） */
function fix(c) {
  c = Object.assign({}, DEFAULTS, c && typeof c === 'object' ? c : {});
  for (const k of ['on', 'ads', 'trackers', 'clean', 'res', 'perf']) c[k] = c[k] !== false;
  const doms = a => [...new Set((Array.isArray(a) ? a : []).map(norm).filter(validDomain))].slice(0, 300);
  c.white = doms(c.white); c.black = doms(c.black);
  c.css = (Array.isArray(c.css) ? c.css : []).filter(r => r && typeof r.sel === 'string' && r.sel.trim() && r.sel.length <= 300)
    .map(r => ({ sel: r.sel.trim(), cat: r.cat === 'ads' ? 'ads' : 'clean', on: r.on !== false, t: +r.t || 0 })).slice(0, 100);
  c.off = (Array.isArray(c.off) ? c.off : []).filter(x => BUILTIN_CSS.some(b => b.id === x));
  c.rev = +c.rev || 0;
  return c;
}

/* 判斷一個網域：flag = 判定為不必要；block = 依目前開關真的要擋；rule = 符合的那一條規則（網域） */
function classify(host, cfg) {
  host = String(host || '').toLowerCase();
  cfg = cfg || DEFAULTS;
  if (!host) return { cat: 'other', flag: false, block: false, rule: '' };
  const e = essentialOf(host);
  if (e) return { cat: 'essential', flag: false, block: false, why: e.why, rule: e.d };
  const w = (cfg.white || []).find(d => match(host, d));
  if (w) return { cat: 'white', flag: false, block: false, rule: w };
  const b = (cfg.black || []).find(d => match(host, d));
  if (b) return { cat: 'custom', flag: true, block: !!cfg.on, rule: b };
  const t = trackerCat(host);
  if (t) return { cat: t, flag: true, block: !!cfg.on && (t === 'ads' ? !!cfg.ads : !!cfg.trackers), rule: trackerRule(host) };
  return { cat: 'other', flag: false, block: false, rule: '' };
}

return { VERSION, ESSENTIAL, trackerRule, TRACKERS, CAT_NAME, BUILTIN_CSS, PROTECTED, DEFAULTS, norm, validDomain, match, essentialOf, trackerCat, fix, classify };
})();
