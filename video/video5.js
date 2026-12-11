/* Immersive video：影片類型泡泡會發光、會飄，滑鼠（或手指）靠近時泡泡會被推開、放大 */
'use strict';
(() => {
const css = document.createElement('style');
css.textContent = `
#vpOv .bub{position:relative;display:block;flex:1;min-height:340px;height:min(56vh,520px);margin:4px -22px 10px;padding:0;overflow:hidden;touch-action:pan-y}
#vpOv .bub button{position:absolute;left:0;top:0;margin:0;will-change:transform;-webkit-tap-highlight-color:transparent;
background:radial-gradient(circle at 32% 28%,#2c2f33,#1a1b1f 62%,#131417);
box-shadow:0 0 0 1.5px rgba(61,220,132,.28),0 0 14px rgba(61,220,132,.16),inset 0 1px 1px rgba(255,255,255,.07);
transition:box-shadow .25s,background .25s,color .25s}
#vpOv .bub button.hv{box-shadow:0 0 0 2px rgba(61,220,132,.6),0 0 22px rgba(61,220,132,.38),inset 0 1px 1px rgba(255,255,255,.1)}
#vpOv .bub button[aria-pressed=true]{color:#eafff2;background:radial-gradient(circle at 32% 28%,#21402e,#16261c 60%,#101812);
box-shadow:0 0 0 2.5px #3ddc84,0 0 20px rgba(61,220,132,.65),0 0 46px rgba(61,220,132,.3),inset 0 0 18px rgba(61,220,132,.18);animation:vpGlow 2.4s ease-in-out infinite}
@keyframes vpGlow{50%{box-shadow:0 0 0 2.5px #5cf09c,0 0 30px rgba(61,220,132,.85),0 0 64px rgba(61,220,132,.4),inset 0 0 22px rgba(61,220,132,.24)}}
#vpOv .bub button:focus-visible{outline:2px solid #fff;outline-offset:3px}
@media (prefers-reduced-motion:reduce){#vpOv .bub button[aria-pressed=true]{animation:none}}`;
document.head.appendChild(css);

/* 字太長就縮小；有空格的（例如 Podcast 影音）在空格處換行 */
const wOf = w => [...w].reduce((a, c) => a + (/[　-鿿＀-￯]/.test(c) ? 1 : .58), 0);
function cwOf(el) {
const words = el.textContent.trim().split(/\s+/);
if (words.length > 1) { el.textContent = ''; words.forEach((w, i) => { if (i) el.appendChild(document.createElement('br')); el.appendChild(document.createTextNode(w)); }); }
return Math.max(2.4, ...words.map(wOf));
}
function float(box) {
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const els = [...box.querySelectorAll('button')];
let W = 0, H = 0, f = 1, t = 0, mx = -1e4, my = -1e4, on = false;
const B = els.map((el, i) => ({ el, d: parseFloat(el.style.width) || 96, x: 0, y: 0, vx: 0, vy: 0, s: still ? 1 : 0, sv: 0, ph: i * 1.7, w: .6 + (i % 4) * .15, delay: still ? 0 : i * 55, hv: false, cw: cwOf(el) }));
const size = () => {
W = box.clientWidth; H = box.clientHeight;
const area = B.reduce((a, b) => a + Math.PI * (b.d / 2) ** 2 * 1.3, 0);
f = Math.max(.55, Math.min(1.25, Math.sqrt(.5 * W * H / area)));
B.forEach(b => { const d = b.d * f; b.el.style.width = b.el.style.height = d + 'px'; b.el.style.fontSize = Math.round(Math.min(d / 6.2, d * .74 / b.cw)) + 'px'; });
};
size();
B.forEach((b, i) => { const a = i / B.length * Math.PI * 2; b.x = W / 2 + Math.cos(a) * W * .3; b.y = H / 2 + Math.sin(a) * H * .3; });
const tgt = b => (b.el.getAttribute('aria-pressed') === 'true' ? 1.12 : 1) * (b.hv ? 1.1 : 1);
const step = dt => {
t += dt;
for (const b of B) {
if (b.delay > 0) { b.delay -= dt * 16.7; continue; }
const r = b.d * f / 2, dx = b.x - mx, dy = b.y - my, dist = Math.hypot(dx, dy) || .01;
const hv = on && dist < r * b.s; if (hv !== b.hv) { b.hv = hv; b.el.classList.toggle('hv', hv); }
b.sv += (tgt(b) - b.s) * .16 * dt; b.sv *= Math.pow(.72, dt); b.s += b.sv * dt;
b.vx += (W / 2 - b.x) * .0015 * dt + (still ? 0 : Math.sin(t * .02 * b.w + b.ph) * .05 * dt);
b.vy += (H / 2 - b.y) * .002 * dt + (still ? 0 : Math.cos(t * .017 * b.w + b.ph) * .05 * dt);
/* 游標附近的泡泡被輕輕推開（游標正在上面的那顆不推，方便點） */
const R = r + 90 * f;
if (on && !hv && dist < R && !still) { const k = (R - dist) / R * .9 * dt; b.vx += dx / dist * k; b.vy += dy / dist * k; }
b.vx *= Math.pow(.9, dt); b.vy *= Math.pow(.9, dt);
b.x += b.vx * dt; b.y += b.vy * dt;
}
for (let k = 0; k < 3; k++) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
const p = B[i], q = B[j]; if (p.s < .05 || q.s < .05) continue;
const dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy) || .01, min = (p.d * p.s + q.d * q.s) * f / 2 + 8;
if (dist < min) {
const o = (min - dist) / dist / 2, ox = dx * o, oy = dy * o;
const wp = p.hv ? .3 : 1, wq = q.hv ? .3 : 1;
p.x -= ox * wp; p.y -= oy * wp; q.x += ox * wq; q.y += oy * wq;
p.vx -= ox * .05; p.vy -= oy * .05; q.vx += ox * .05; q.vy += oy * .05;
}
}
for (const b of B) {
const r = b.d * b.s * f / 2 + 6;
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
requestAnimationFrame(loop);
};
if (still) { for (let i = 0; i < 240; i++) step(1); draw(); } else requestAnimationFrame(loop);
const pos = e => { const r = box.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; on = true; };
box.addEventListener('pointermove', pos);
box.addEventListener('pointerdown', pos);
box.addEventListener('pointerleave', () => { on = false; mx = my = -1e4; });
box.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') setTimeout(() => { on = false; mx = my = -1e4; }, 250); });
const rs = () => { if (!box.isConnected) return removeEventListener('resize', rs); size(); if (still) { for (let i = 0; i < 120; i++) step(1); draw(); } };
addEventListener('resize', rs);
}

const oPrefs = prefsSheet;
prefsSheet = function (first) {
const had = !!document.getElementById('vpOv');
const r = oPrefs.apply(this, arguments);
const box = !had && document.querySelector('#vpOv .bub');
if (box) requestAnimationFrame(() => float(box));
return r;
};
})();
