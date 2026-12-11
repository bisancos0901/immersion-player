/* Immersive music：音樂喜好（第一次登入用泡泡選想聽的類型）＋上方「影片」切換按鈕
喜好存在 Supabase 的 user_music_preferences（RLS：只能讀寫自己的），換裝置登入也會記得。
歌單面板最前面多一個「為你推薦」分頁，照選的類型列出歌單。 */
(() => {
'use strict';
if (typeof renderPl !== 'function' || typeof plFind !== 'function') return;
const A = window.IMM_AUTH;
const q = s => document.querySelector(s);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- 上方「影片」按鈕：一鍵切到 Immersive Video ---------- */
const st = document.createElement('style');
st.textContent = `.top a.vlink{display:inline-flex;align-items:center;gap:5px;height:34px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.07);color:#fff;font-size:13px;font-weight:700;text-decoration:none;white-space:nowrap;flex:none;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}
.top a.vlink svg{width:15px;height:15px}
@media (max-width:430px){.top .brand{font-size:16px}.top a.vlink{width:34px;padding:0;justify-content:center;font-size:0;gap:0;border-color:rgba(215,247,91,.55);color:#d7f75b}.top a.vlink svg{width:17px;height:17px}}
#mpOv{position:fixed;inset:0;z-index:45;background:#0b0b0e;color:#fff;overflow-y:auto;display:flex;flex-direction:column;padding:calc(28px + env(safe-area-inset-top)) 22px calc(22px + env(safe-area-inset-bottom));opacity:0;transition:opacity .3s}
#mpOv.on{opacity:1}
#mpOv .mw{width:100%;max-width:520px;margin:0 auto;display:flex;flex-direction:column;flex:1}
#mpOv .hi{font-size:26px;font-weight:800;line-height:1.15}
#mpOv .hi b{display:block;font-size:40px;font-style:italic;color:#d7f75b;letter-spacing:-.5px}
#mpOv .steps{display:flex;align-items:flex-start;justify-content:space-between;margin:26px 6px 4px;position:relative}
#mpOv .steps:before{content:"";position:absolute;left:22px;right:22px;top:19px;border-top:2px dashed rgba(255,255,255,.18)}
#mpOv .st{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:13px;color:rgba(255,255,255,.45);width:64px}
#mpOv .st i{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:16px;background:#1c1c21;color:rgba(255,255,255,.5)}
#mpOv .st.done i{color:#d7f75b}
#mpOv .st.on{color:#fff}#mpOv .st.on i{background:#26262c;color:#d7f75b;box-shadow:0 0 0 2px #d7f75b}
#mpOv .sub{text-align:center;color:rgba(255,255,255,.6);font-size:15px;margin:22px 0 10px}
#mpOv .bub{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:2px;padding:6px 0 18px;flex:1;align-content:center}
#mpOv .bub button{border-radius:50%;border:0;background:#1d1d22;color:#fff;font-weight:800;font-style:italic;display:grid;place-items:center;text-align:center;padding:8px;line-height:1.15;cursor:pointer;transition:transform .2s,box-shadow .2s;margin:-3px;box-shadow:0 0 0 3px #0b0b0e}
#mpOv .bub button[aria-pressed=true]{box-shadow:0 0 0 3px #d7f75b;background:#202024;transform:scale(1.05)}
#mpOv .bub button:active{transform:scale(.95)}
#mpOv .act{display:flex;justify-content:space-between;gap:12px;margin-top:8px}
#mpOv .act button{height:46px;min-width:120px;border-radius:999px;border:0;font-size:16px;font-weight:800;cursor:pointer;padding:0 26px}
#mpOv .act .bk{background:#1d1d22;color:rgba(255,255,255,.75)}
#mpOv .act .nx{background:#d7f75b;color:#111}
#mpOv .act .nx:disabled{opacity:.4}
#mpOv .msg{text-align:center;color:#ffd27a;font-size:13px;min-height:18px;margin-top:8px}`;
document.head.appendChild(st);
const top = q('.top');
if (top && !q('#toVideo')) {
const a = document.createElement('a');
a.className = 'vlink'; a.id = 'toVideo'; a.href = 'video/'; a.setAttribute('aria-label', '切換到 Immersive Video');
a.innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M10 9.3v5.4c0 .5.5.8.9.5l4-2.7c.4-.3.4-.8 0-1l-4-2.7c-.4-.3-.9 0-.9.5z"/></svg>影片';
const ac = q('#acBtn');
if (ac && ac.parentNode === top) top.insertBefore(a, ac); else top.appendChild(a);
}

/* ---------- 音樂類型 ---------- */
const G = [
{ k: 'zhpop', n: '華語流行', z: 128, ids: ['PL3oW2tjiIxvTUfDOkivqSDxrxfQccwxsN', 'PL6H6TfFpYvpejTsZIyw0vg66rBOuAgMSJ'] },
{ k: 'kpop', n: 'K-POP', z: 104, ids: ['PL3oW2tjiIxvQPy6WvFdbrFqvgPI9iROIM', 'PL4fGSI1pDJn6jXS_Tv_N9B8Z0HTRVJE0m'] },
{ k: 'west', n: '西洋流行', z: 112, ids: ['PLO7-VO1D0_6MXmcpkq6zDLZB9h57H01KL'] },
{ k: 'zhclassic', n: '經典老歌', z: 92, ids: ['PL9jrrKa7-78hqhtcuAFP79fVBnu0s2pkv'] },
{ k: 'viral', n: '抖音熱門', z: 100, ids: ['PLUD2d-pqyvT6_ztf31hx-5SsUUvY5UsQn'] },
{ k: 'jpop', n: 'J-POP', z: 90, ids: ['PL4fGSI1pDJn5FhDrWnRp2NLzJCoPliNgT'] },
{ k: 'twchart', n: '台灣排行', z: 106, ids: ['PL4fGSI1pDJn68Qgd3kW_hKrqMhxAHz62W', 'PL4fGSI1pDJn4eKyK8APGwl0S0wgyHvQyU'] },
{ k: 'global', n: '全球熱門', z: 96, ids: ['PLgzTt0k8mXzEk586ze4BjvDXR7c-TUSnx', 'PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i', 'PL4fGSI1pDJn5kI81J1fYWK5eZRl1zJ5kM'] },
{ k: 'ukus', n: '英美金曲', z: 88, ids: ['PL4fGSI1pDJn6_f5P3MnzXg9l3GDfnSlXa', 'PL4fGSI1pDJn6O1LS0XSdF3RyO0Rq_LDeI'] },
{ k: 'today', n: '今日熱播', z: 94, ids: ['PL4fGSI1pDJn6t3TXLGiiJdD-sZbrG3tG0'] }
];
let MP = null, uid = null, loaded = false;

/* ---------- 選類型的畫面（泡泡） ---------- */
function picker(first) {
const sel = new Set(MP || []);
const old = q('#mpOv'); if (old) old.remove();
const ov = document.createElement('div'); ov.id = 'mpOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '選擇喜歡的音樂類型');
ov.innerHTML = `<div class="mw"><div class="hi">${first ? '歡迎來到' : '你的音樂喜好'}<b>Immersive music</b></div>
${first ? '<div class="steps"><div class="st done"><i>✓</i>登入</div><div class="st on"><i>2</i>喜好</div><div class="st"><i>3</i>開始聽</div></div>' : ''}
<p class="sub">選幾個你喜歡的音樂類型（可以多選）</p>
<div class="bub">${G.map(g => `<button data-k="${g.k}" aria-pressed="${sel.has(g.k)}" style="width:${g.z}px;height:${g.z}px;font-size:${Math.round(g.z / 6.2)}px">${h(g.n)}</button>`).join('')}</div>
<div class="act"><button class="bk" id="mpLater">${first ? '之後再說' : '取消'}</button><button class="nx" id="mpSave">${first ? '下一步' : '儲存'}</button></div><div class="msg" id="mpMsg"></div></div>`;
document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
const nx = ov.querySelector('#mpSave');
const upd = () => { nx.disabled = !sel.size; };
upd();
const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 300); };
ov.querySelector('#mpLater').onclick = () => { if (first && uid) try { localStorage.setItem('immm.pskip.' + uid, '1'); } catch (e) { } close(); };
ov.querySelectorAll('.bub button').forEach(b => b.onclick = () => { const k = b.dataset.k; if (sel.has(k)) sel.delete(k); else sel.add(k); b.setAttribute('aria-pressed', sel.has(k)); upd(); });
nx.onclick = async () => {
const genres = G.map(g => g.k).filter(k => sel.has(k));
if (!genres.length) return;
if (!A || !A.client || !uid) { ov.querySelector('#mpMsg').textContent = '請先登入'; return; }
nx.disabled = true;
const { error } = await A.client.from('user_music_preferences').upsert({ user_id: uid, genres, primary_genre: genres[0], updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
nx.disabled = false;
if (error) { ov.querySelector('#mpMsg').textContent = '沒有存成功，請再試一次'; return; }
MP = genres; prefs.plTab = 'foryou'; try { savePrefs(); } catch (e) { }
close(); toast(first ? '好了！幫你排好推薦歌單，挑一個開始聽' : '音樂喜好已更新');
setTimeout(() => { renderPl(); openS('pSheet'); }, 320);
};
}

/* ---------- 歌單面板：「為你推薦」分頁 ---------- */
const plItem = p => { const on = Q.length && prefs.pl === p.id; return `<li class="${on ? 'on' : ''}"><button class="pl-main" data-id="${p.id}" data-op="play"><i style="background:linear-gradient(135deg,hsl(${p.h[0]} 75% 58%),hsl(${p.h[1]} 70% 38%))">${h(p.b)}</i><span><b>${h(p.n)}</b><small>${on ? '正在聽 · ' : ''}${h(p.d)}</small></span></button><button class="ib pl-add" data-id="${p.id}" data-op="add" aria-label="把「${h(p.n)}」加到佇列"><svg><use href="#i-add"/></svg></button></li>`; };
const oR = renderPl;
renderPl = function () {
oR.apply(this, arguments);
const tabs = q('#plTabs'); if (!tabs) return;
const on = prefs.plTab === 'foryou';
tabs.insertAdjacentHTML('afterbegin', `<button data-k="foryou" aria-pressed="${on}">為你推薦</button>`);
if (!on) return;
tabs.querySelectorAll('button:not([data-k=foryou])').forEach(b => b.setAttribute('aria-pressed', 'false'));
const lists = []; const seen = new Set();
(MP || []).forEach(k => { const g = G.find(x => x.k === k); if (g) g.ids.forEach(id => { const p = plFind(id); if (p && !seen.has(id)) { seen.add(id); lists.push(p); } }); });
q('#plList').innerHTML = (lists.length ? lists.map(plItem).join('') : '<li class="note" style="display:block">還沒選喜歡的音樂類型，選好之後這裡會幫你排好歌單。</li>')
+ `<li class="note" style="display:block"><button class="btn" id="mpEdit">${lists.length ? '修改音樂喜好' : '選擇喜歡的類型'}</button></li>`;
const e = q('#mpEdit'); if (e) e.onclick = ev => { ev.stopPropagation(); picker(false); };
};

/* ---------- 登入後讀喜好；第一次登入就問 ---------- */
if (A) A.onChange(async u => {
if (!u) { uid = null; MP = null; loaded = false; return; }
if (loaded && uid === u.id) return;
uid = u.id; loaded = true;
try {
const { data, error } = await A.client.from('user_music_preferences').select('genres').maybeSingle();
MP = error ? [] : data ? (data.genres || []) : null;
} catch (e) { MP = []; }
if (MP === null) {
let skip = false; try { skip = !!localStorage.getItem('immm.pskip.' + uid); } catch (e) { }
if (!skip) setTimeout(() => { if (!document.querySelector('.sheet.open') && !q('#mpOv')) picker(true); }, 1200);
}
});
})();
