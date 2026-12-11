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
#mpOv .bub{position:relative;flex:1;min-height:330px;margin:4px -22px 10px;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
#mpOv .bub button{position:absolute;left:0;top:0;border-radius:50%;border:0;padding:8px;color:#fff;font:inherit;font-weight:800;font-style:italic;line-height:1.15;display:grid;place-items:center;text-align:center;cursor:grab;will-change:transform;-webkit-tap-highlight-color:transparent;background:radial-gradient(circle at 32% 28%,#34343c,#1b1b20 62%,#141418);box-shadow:inset 0 1px 1px rgba(255,255,255,.08),0 8px 22px rgba(0,0,0,.45);transition:background .25s,box-shadow .25s,color .25s}
#mpOv .bub button[aria-pressed=true]{color:#f4ffd0;background:radial-gradient(circle at 32% 28%,#3b4224,#22261a 60%,#16180f);box-shadow:0 0 0 3px #d7f75b,0 0 26px rgba(215,247,91,.35),inset 0 1px 1px rgba(255,255,255,.1)}
#mpOv .bub button:focus-visible{outline:2px solid #fff;outline-offset:3px}
#mpOv .bub button.drag{cursor:grabbing}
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

/* ---------- 動態泡泡：會漂浮、互相推擠，點了會變大，可以拖動 ---------- */
function float(box, toggle) {
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const els = [...box.querySelectorAll('button')];
let W = 0, H = 0, f = 1, t = 0, raf = 0, drag = null;
const B = els.map((el, i) => {
const g = G.find(x => x.k === el.dataset.k);
return { el, d: g.z, x: 0, y: 0, vx: 0, vy: 0, s: still ? 1 : 0, sv: 0, ph: i * 1.7, w: .6 + (i % 4) * .15, delay: still ? 0 : i * 70 };
});
const size = () => {
W = box.clientWidth; H = box.clientHeight;
const area = B.reduce((a, b) => a + Math.PI * (b.d / 2) ** 2 * 1.25, 0);
f = Math.max(.6, Math.min(1.15, Math.sqrt(.46 * W * H / area)));
B.forEach(b => { const d = b.d * f; b.el.style.width = b.el.style.height = d + 'px'; b.el.style.fontSize = Math.round(d / 6.2) + 'px'; });
};
size();
B.forEach((b, i) => { const a = i / B.length * Math.PI * 2; b.x = W / 2 + Math.cos(a) * W * .32; b.y = H / 2 + Math.sin(a) * H * .32; });
const tgt = b => b.el.getAttribute('aria-pressed') === 'true' ? 1.22 : 1;
const step = dt => {
t += dt;
for (const b of B) {
if (b.delay > 0) { b.delay -= dt * 16.7; continue; }
b.sv += (tgt(b) - b.s) * .16 * dt; b.sv *= Math.pow(.72, dt); b.s += b.sv * dt;
if (b === drag) continue;
b.vx += (W / 2 - b.x) * .0016 * dt + (still ? 0 : Math.sin(t * .02 * b.w + b.ph) * .045 * dt);
b.vy += (H / 2 - b.y) * .0022 * dt + (still ? 0 : Math.cos(t * .017 * b.w + b.ph) * .045 * dt);
b.vx *= Math.pow(.9, dt); b.vy *= Math.pow(.9, dt);
b.x += b.vx * dt; b.y += b.vy * dt;
}
for (let k = 0; k < 3; k++) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
const p = B[i], q2 = B[j]; if (p.s < .05 || q2.s < .05) continue;
const dx = q2.x - p.x, dy = q2.y - p.y, dist = Math.hypot(dx, dy) || .01, min = (p.d * p.s + q2.d * q2.s) * f / 2 + 4;
if (dist < min) {
const o = (min - dist) / dist / 2, ox = dx * o, oy = dy * o;
const wp = p === drag ? 0 : q2 === drag ? 2 : 1, wq = q2 === drag ? 0 : p === drag ? 2 : 1;
p.x -= ox * wp; p.y -= oy * wp; q2.x += ox * wq; q2.y += oy * wq;
p.vx -= ox * .05 * wp; p.vy -= oy * .05 * wp; q2.vx += ox * .05 * wq; q2.vy += oy * .05 * wq;
}
}
for (const b of B) {
const r = b.d * b.s * f / 2;
if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * .5; } if (b.x > W - r) { b.x = W - r; b.vx = -Math.abs(b.vx) * .5; }
if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy) * .5; } if (b.y > H - r) { b.y = H - r; b.vy = -Math.abs(b.vy) * .5; }
}
};
const draw = () => { for (const b of B) { const d = b.d * f; b.el.style.transform = `translate(${(b.x - d / 2).toFixed(1)}px,${(b.y - d / 2).toFixed(1)}px) scale(${Math.max(0, b.s).toFixed(3)})`; } };
let last = 0;
const loop = now => {
if (!box.isConnected) return;
const dt = last ? Math.min(3, (now - last) / 16.7) : 1; last = now;
if (!document.hidden) { step(dt); draw(); }
raf = requestAnimationFrame(loop);
};
if (still) { for (let i = 0; i < 240; i++) step(1); draw(); } else raf = requestAnimationFrame(loop);
const kick = () => { if (still) { for (let i = 0; i < 120; i++) step(1); draw(); } };
addEventListener('resize', () => { if (box.isConnected) { size(); kick(); } });
/* 拖動和點選 */
let sx = 0, sy = 0, px = 0, py = 0, pt = 0, moved = false;
box.addEventListener('pointerdown', e => {
const el = e.target.closest('button'); if (!el) return;
drag = B.find(b => b.el === el); moved = false; sx = px = e.clientX; sy = py = e.clientY; pt = performance.now();
el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch (err) { }
});
box.addEventListener('pointermove', e => {
if (!drag) return;
if (Math.hypot(e.clientX - sx, e.clientY - sy) > 6) moved = true;
if (!moved) return;
const now = performance.now(), k = Math.max(1, (now - pt) / 16.7);
drag.x += e.clientX - px; drag.y += e.clientY - py;
drag.vx = (e.clientX - px) / k; drag.vy = (e.clientY - py) / k;
px = e.clientX; py = e.clientY; pt = now;
if (still) { step(1); draw(); }
});
const up = e => {
if (!drag) return;
const b = drag; drag = null; b.el.classList.remove('drag');
if (!moved && e.type === 'pointerup') { toggle(b.el); b.sv += .12; kick(); }
};
box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
els.forEach(el => el.addEventListener('click', e => { if (e.detail === 0) { toggle(el); kick(); } }));
}

/* ---------- 選類型的畫面（泡泡） ---------- */
function picker(first) {
const sel = new Set(MP || []);
const old = q('#mpOv'); if (old) old.remove();
const ov = document.createElement('div'); ov.id = 'mpOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '選擇喜歡的音樂類型');
ov.innerHTML = `<div class="mw"><div class="hi">${first ? '歡迎來到' : '你的音樂喜好'}<b>Immersive music</b></div>
${first ? '<div class="steps"><div class="st done"><i>✓</i>登入</div><div class="st on"><i>2</i>喜好</div><div class="st"><i>3</i>開始聽</div></div>' : ''}
<p class="sub">選幾個你喜歡的音樂類型（可以多選）</p>
<div class="bub">${G.map(g => `<button data-k="${g.k}" aria-pressed="${sel.has(g.k)}">${h(g.n)}</button>`).join('')}</div>
<div class="act"><button class="bk" id="mpLater">${first ? '之後再說' : '取消'}</button><button class="nx" id="mpSave">${first ? '下一步' : '儲存'}</button></div><div class="msg" id="mpMsg"></div></div>`;
document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
const nx = ov.querySelector('#mpSave');
const upd = () => { nx.disabled = !sel.size; };
upd();
const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 300); };
ov.querySelector('#mpLater').onclick = () => { if (first && uid) try { localStorage.setItem('immm.pskip.' + uid, '1'); } catch (e) { } close(); };
const toggle = b => { const k = b.dataset.k; if (sel.has(k)) sel.delete(k); else sel.add(k); b.setAttribute('aria-pressed', sel.has(k)); upd(); };
float(ov.querySelector('.bub'), toggle);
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
