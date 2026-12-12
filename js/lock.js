/* Immersive：啟動金鑰
   沒有金鑰的人就算拿到網址也進不去。每台裝置輸入一次正確金鑰後就會記住。
   這裡只放「加鹽後的 PBKDF2 驗證值」，不放金鑰本身；金鑰是 16 碼隨機字元，無法用猜的。
   要換金鑰：換掉下面的 SALT 和 HASH，所有裝置就要重新輸入。
   音樂和影片同一個網域，共用啟動狀態。 */
(() => {
'use strict';
const SALT = 'bea4caef2d392140ed37129f968e9d4f';
const HASH = 'f71cff3f7d62ad0122c4c608229b8eb323c796aee05268f35beb1714e8ebd5b1';
const ITER = 150000, KEY = 'imm.act';
let saved = ''; try { saved = localStorage.getItem(KEY) || ''; } catch (e) { }
if (saved === HASH) return;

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
#immLock button[disabled]{opacity:.5}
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

let fails = 0, waitUntil = 0;
function build() {
  const ov = document.createElement('div'); ov.id = 'immLock'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '輸入啟動金鑰');
  const brand = /\/video\//.test(location.pathname) ? 'Immersive video' : 'Immersive music';
  ov.innerHTML = `<form class="card" autocomplete="off"><div class="lb"><i></i>${brand}</div><h2>請輸入啟動金鑰</h2>
  <p>這台裝置第一次使用，需要輸入金鑰才能啟動。輸入一次之後，這台裝置就會記住。</p>
  <input id="immKey" inputmode="text" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="24" aria-label="啟動金鑰">
  <button type="submit">啟動</button><div class="msg" aria-live="polite"></div></form>`;
  document.body.appendChild(ov);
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
    let ok = false; try { ok = (await derive(raw)) === HASH; } catch (err) { m.textContent = '這個瀏覽器不支援，請改用 Safari 或 Chrome'; }
    b.disabled = false; b.textContent = '啟動';
    if (ok) {
      try { localStorage.setItem(KEY, HASH); } catch (err) { }
      ov.style.transition = 'opacity .25s'; ov.style.opacity = '0';
      setTimeout(() => { ov.remove(); root.classList.remove('imm-lk'); css.remove(); }, 250);
      document.removeEventListener('keydown', guard, true);
      return;
    }
    fails++;
    f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
    if (fails >= 5) { fails = 0; waitUntil = Date.now() + 60000; m.textContent = '錯太多次了，請 1 分鐘後再試'; }
    else if (m.textContent === '') m.textContent = '金鑰不正確';
  });
  setTimeout(() => inp.focus(), 50);
}
/* 鎖住時，鍵盤快捷鍵（例如空白鍵播放）不要傳到後面的播放器 */
function guard(e) { if (document.getElementById('immLock') && !e.target.closest('#immLock')) { e.stopPropagation(); } }
document.addEventListener('keydown', guard, true);
if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
