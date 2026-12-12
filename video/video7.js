/* Immersive video：「最新影片」改成依照你的喜好，不再全是新聞和政論 */
'use strict';
(() => {
const h = HOME.find(x => x.k === 'new');
if (!h) return;
const notNews = x => String(x.cat) !== '25';
const zh = x => !/[぀-ヿ가-힯]/.test((x.t || '') + (x.ch || ''));
h.s = '最近 3 天 · 依你的喜好';
h.fn = () => {
const prefs = (S.prefs || []).map(k => CATS.find(c => c.k === k)).filter(Boolean);
const pick = prefs.length ? prefs : CATS.filter(c => ['ent', 'funny', 'game', 'life', 'food'].includes(c.k));
const q = pick.slice(0, 6).map(c => c.q.split(/[|\s]/)[0]).join('|');
return cached('new5.' + pick.map(c => c.k).join(','), 360, async () => {
const n = {}, cap = l => l.filter(okRow).filter(notNews).filter(zh).filter(x => !x.short).filter(x => (n[x.ch] = (n[x.ch] || 0) + 1) <= 2);
let a = cap(await searchVideos({ q, order: 'viewCount', videoDuration: 'medium', publishedAfter: daysAgo(3) }, 40));
if (a.length < 8) {
const more = cap((await searchVideos({ q: '台灣|中文', order: 'viewCount', videoDuration: 'medium', publishedAfter: daysAgo(3) }, 50)).filter(x => !a.some(y => y.id === x.id)));
a = a.concat(more);
}
return a;
});
};
})();
