/* Immersive：啟動金鑰
   沒有金鑰的人就算拿到網址也進不去。每台裝置輸入一次正確金鑰後就會記住。
   站長金鑰：這裡只放「加鹽後的 PBKDF2 驗證值」，不放金鑰本身，不限裝置。
   其他金鑰：存在 Supabase 資料庫（只存雜湊），由資料庫的 activate_key 判斷，
   每組金鑰限 1 支手機、1 台電腦、1 台平板或電視（擇一）；換裝置時舊的那台會被擋下。
   音樂和影片同一個網域，共用啟動狀態。 */
(() => {
'use strict';
const SALT = 'bea4caef2d392140ed37129f968e9d4f';
const HASH = 'f71cff3f7d62ad0122c4c608229b8eb323c796aee05268f35beb1714e8ebd5b1';
const ITER = 150000, KEY = 'imm.act', LKEY = 'imm.key';
const ls = { get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } }, del: k => { try { localStorage.removeItem(k); } catch (e) { } } };
if (ls.get(KEY) === HASH) return;            // 站長金鑰：直接放行
const savedKey = ls.get(LKEY);                // 有裝置限制的金鑰：要再跟資料庫確認一次

/* 這台裝置的代號與類型（和 devices.js 共用 imm.dev） */
let dev = ls.get('imm.dev');
if (!dev) { dev = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); ls.set('imm.dev', dev); }
const ua = navigator.userAgent;
const iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
const isTV = /SmartTV|SMART-TV|Smart TV|Tizen|Web0S|webOS|WebOS|NetCast|HbbTV|BRAVIA|AppleTV|GoogleTV|Google TV|Android TV|AndroidTV|\bAFT[A-Z]|CrKey|Roku|VIERA|AQUOS|PhilipsTV|; TV\b|\bTV;/.test(ua);
const kind = isTV || /iPad/.test(ua) || iPadOS || (/Android/.test(ua) && !/Mobile/.test(ua)) || /Tablet/.test(ua) ? 'tablet'
  : /iPhone|iPod|Android.*Mobile|Mobile/.test(ua) ? 'phone' : 'desktop';
const label = isTV ? '電視' : /iPhone/.test(ua) ? 'iPhone' : (/iPad/.test(ua) || iPadOS) ? 'iPad' : /Android/.test(ua) ? (kind === 'tablet' ? 'Android 平板' : 'Android 手機')
  : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows 電腦' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux 電腦' : '電腦';
const kindName = { phone: '手機', tablet: '平板或電視', desktop: '電腦' }[kind];
const thisName = isTV ? '電視' : { phone: '手機', tablet: '平板', desktop: '電腦' }[kind];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = t => { const d = (Date.now() - new Date(t).getTime()) / 864e5; return !t ? '' : d < 1 ? '今天' : d < 2 ? '昨天' : Math.floor(d) + ' 天前'; };

const root = document.documentElement;
root.classList.add('imm-lk');
const css = document.createElement('style');
css.textContent = `
html.imm-lk body{visibility:hidden!important;overflow:hidden!important}
#immLock{visibility:visible;position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 24px) 20px calc(env(safe-area-inset-bottom) + 24px);background:radial-gradient(120% 80% at 50% 0%,#1d2016 0%,#0c0d10 55%,#08080a 100%);color:#fff;font-family:'Noto Sans TC',-apple-system,BlinkMacSystemFont,sans-serif}
#immLock .card{width:min(400px,100%);display:flex;flex-direction:column;gap:16px}
#immLock .lb{font-weight:900;font-size:26px;text-shadow:0 0 10px rgba(255,255,255,.55),0 0 26px rgba(255,255,255,.28),0 0 48px rgba(215,247,91,.25)}
#immLock .lb i{display:inline-block;width:12px;height:12px;border-radius:50%;background:#d7f75b;margin-right:10px;vertical-align:middle;box-shadow:0 0 12px #d7f75b}
#immLock h2{margin:10px 0 0;font-size:20px;font-weight:900;text-shadow:0 0 12px rgba(255,255,255,.35)}
#immLock p{margin:0;font-size:14px;font-weight:700;line-height:1.6;color:rgba(255,255,255,.6)}
#immLock input{width:100%;box-sizing:border-box;padding:15px 16px;border-radius:14px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#fff;font:900 20px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.12em;text-align:center;text-transform:uppercase;outline:none}
#immLock input:focus{border-color:#d7f75b;box-shadow:0 0 0 3px rgba(215,247,91,.18),0 0 18px rgba(215,247,91,.25)}
#immLock input::placeholder{color:rgba(255,255,255,.28);letter-spacing:.08em}
#immLock button{padding:14px;border-radius:999px;border:none;background:#d7f75b;color:#111;font:900 16px 'Noto Sans TC',sans-serif;cursor:pointer;box-shadow:0 0 16px rgba(215,247,91,.45)}
#immLock button.sec{background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.16);box-shadow:none}
#immLock button[disabled]{opacity:.5}
#immLock .old{padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);font-weight:900;font-size:15px}
#immLock .old small{display:block;font-weight:700;font-size:12px;color:rgba(255,255,255,.5);margin-top:2px}
#immLock .msg{min-height:22px;font-size:14px;font-weight:900;color:#ff8a8a;text-align:center}
#immLock .card.shake{animation:immShake .38s}
@keyframes immShake{20%,60%{transform:translateX(-10px)}40%,80%{transform:translateX(10px)}}`;
(document.head || root).appendChild(css);

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = s => new Uint8Array(s.match(/../g).map(x => parseInt(x, 16)));
async function derive(raw) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(raw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(SALT), iterations: ITER }, k, 256));
}
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/* 問資料庫這組金鑰能不能在這台裝置用；連不上時回傳 null */
async function server(raw, replace) {
  const u = (window.SB_URL || '').trim(), k = (window.SB_KEY || '').trim();
  if (!u || !k) return null;
  try {
    const r = await fetch(u + '/rest/v1/rpc/activate_key', { method: 'POST', headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_key: raw, p_device: dev, p_kind: kind, p_label: label, p_replace: !!replace }) });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

let ov = null, fails = 0, waitUntil = 0;
const brand = /\/video\//.test(location.pathname) ? 'Immersive video' : 'Immersive music';
function unlock() {
  document.removeEventListener('keydown', guard, true);
  if (!ov) { root.classList.remove('imm-lk'); css.remove(); return; }
  ov.style.transition = 'opacity .25s'; ov.style.opacity = '0';
  setTimeout(() => { ov && ov.remove(); ov = null; root.classList.remove('imm-lk'); css.remove(); }, 250);
}
function shell() {
  if (!ov) { ov = document.createElement('div'); ov.id = 'immLock'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '輸入啟動金鑰'); document.body.appendChild(ov); }
  return ov;
}
/* 這組金鑰在同類裝置上已經有人用：問要不要改用這台 */
function showTaken(raw, r) {
  shell().innerHTML = `<div class="card"><div class="lb"><i></i>${brand}</div><h2>這組金鑰已經有一台${kindName}</h2>
  <p>每組金鑰最多只能用 1 支手機、1 台電腦，以及 1 台平板或電視（兩個擇一）。目前登記的是：</p>
  <div class="old">${h(r.label || kindName)}<small>${r.last_seen ? '最後使用：' + ago(r.last_seen) : ''}</small></div>
  <p>要改用現在這台${thisName}${label === thisName ? '' : '（' + h(label) + '）'}嗎？改用後，原本那台就不能再用這組金鑰。</p>
  <button type="button" id="immSwap">改用這台</button><button type="button" class="sec" id="immOther">輸入別的金鑰</button><div class="msg" aria-live="polite"></div></div>`;
  const m = ov.querySelector('.msg'), bs = ov.querySelectorAll('button');
  ov.querySelector('#immSwap').onclick = async () => {
    bs.forEach(b => b.disabled = true); m.textContent = '';
    const res = await server(raw, true);
    if (res && res.status === 'ok') { ls.set(LKEY, raw); unlock(); return; }
    bs.forEach(b => b.disabled = false); m.textContent = '沒有成功，請稍後再試';
  };
  ov.querySelector('#immOther').onclick = () => { ls.del(LKEY); showForm(); };
}
function showForm(note) {
  shell().innerHTML = `<form class="card" autocomplete="off"><div class="lb"><i></i>${brand}</div><h2>請輸入啟動金鑰</h2>
  <p>${note ? h(note) : '這台裝置第一次使用，需要輸入金鑰才能啟動。輸入一次之後，這台裝置就會記住。'}</p>
  <input id="immKey" inputmode="text" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="24" aria-label="啟動金鑰">
  <button type="submit">啟動</button><div class="msg" aria-live="polite"></div></form>`;
  const f = ov.querySelector('form'), inp = ov.querySelector('input'), b = ov.querySelector('button'), m = ov.querySelector('.msg');
  inp.addEventListener('input', () => { /* 自動加上 - 分隔 */
    const r = norm(inp.value).slice(0, 16); inp.value = r.match(/.{1,4}/g)?.join('-') || '';
  });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (Date.now() < waitUntil) return;
    const raw = norm(inp.value);
    if (raw.length !== 16) { m.textContent = '金鑰是 16 碼，請檢查一下'; return; }
    b.disabled = true; b.textContent = '確認中…'; m.textContent = '';
    let own = false; try { own = (await derive(raw)) === HASH; } catch (err) { }
    if (own) { ls.set(KEY, HASH); ls.del(LKEY); unlock(); return; }
    const r = await server(raw, false);
    b.disabled = false; b.textContent = '啟動';
    if (r && r.status === 'ok') { ls.set(LKEY, raw); unlock(); return; }
    if (r && r.status === 'taken') { showTaken(raw, r); return; }
    if (!r) { m.textContent = '連不上伺服器，請確認網路後再試'; return; }
    fails++;
    f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
    if (fails >= 5) { fails = 0; waitUntil = Date.now() + 60000; m.textContent = '錯太多次了，請 1 分鐘後再試'; }
    else m.textContent = '金鑰不正確';
  });
  setTimeout(() => inp.focus(), 50);
}
/* 已經用有限制的金鑰啟動過：打開時再跟資料庫確認一次（最多等 4 秒，連不上就先放行） */
async function recheck() {
  let done = false;
  const t = setTimeout(() => { if (!done) { done = true; unlock(); } }, 4000);
  const r = await server(savedKey, false);
  if (done) { if (r && r.status === 'taken') { root.classList.add('imm-lk'); document.head.appendChild(css); document.addEventListener('keydown', guard, true); showTaken(savedKey, r); } else if (r && r.status === 'bad') { ls.del(LKEY); root.classList.add('imm-lk'); document.head.appendChild(css); document.addEventListener('keydown', guard, true); showForm('這組金鑰已經停用，請輸入新的金鑰。'); } return; }
  done = true; clearTimeout(t);
  if (!r || r.status === 'ok') unlock();
  else if (r.status === 'taken') showTaken(savedKey, r);
  else { ls.del(LKEY); showForm('這組金鑰已經停用，請輸入新的金鑰。'); }
}
/* 鎖住時，鍵盤快捷鍵（例如空白鍵播放）不要傳到後面的播放器 */
function guard(e) { if (document.getElementById('immLock') && !e.target.closest('#immLock')) { e.stopPropagation(); } }
document.addEventListener('keydown', guard, true);
function start() { savedKey ? recheck() : showForm(); }
/* 要等 sb.js（資料庫網址）載入，所以在 DOM 準備好之後才開始 */
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
