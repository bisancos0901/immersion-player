/* Immersive：每個帳號的裝置限制（1 支手機、1 台電腦、1 台平板或電視擇一；站長帳號不限）
   判斷由 Supabase 資料庫的 claim_device 函式負責（伺服器端），這裡只負責顯示畫面。
   同類型換新裝置時，舊裝置下次打開會被擋下，要它「改用這台」或登出。 */
(() => {
'use strict';
const A = window.IMM_AUTH;
if (!A) return;
const DK = 'imm.dev';
let dev = ''; try { dev = localStorage.getItem(DK) || ''; } catch (e) { }
if (!dev) { dev = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); try { localStorage.setItem(DK, dev); } catch (e) { } }

const ua = navigator.userAgent;
const iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
/* 電視和平板共用同一個名額（擇一），資料庫裡都記成 tablet */
const isTV = /SmartTV|SMART-TV|Smart TV|Tizen|Web0S|webOS|WebOS|NetCast|HbbTV|BRAVIA|AppleTV|GoogleTV|Google TV|Android TV|AndroidTV|\bAFT[A-Z]|CrKey|Roku|VIERA|AQUOS|PhilipsTV|; TV\b|\bTV;/.test(ua);
const kind = isTV || /iPad/.test(ua) || iPadOS || (/Android/.test(ua) && !/Mobile/.test(ua)) || /Tablet/.test(ua) ? 'tablet'
  : /iPhone|iPod|Android.*Mobile|Mobile/.test(ua) ? 'phone' : 'desktop';
const label = isTV ? '電視' : /iPhone/.test(ua) ? 'iPhone' : (/iPad/.test(ua) || iPadOS) ? 'iPad' : /Android/.test(ua) ? (kind === 'tablet' ? 'Android 平板' : 'Android 手機')
  : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows 電腦' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux 電腦' : '電腦';
const kindName = { phone: '手機', tablet: '平板或電視', desktop: '電腦' }[kind];
const thisName = isTV ? '電視' : { phone: '手機', tablet: '平板', desktop: '電腦' }[kind];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = t => { const d = (Date.now() - new Date(t).getTime()) / 864e5; return !t ? '' : d < 1 ? '今天' : d < 2 ? '昨天' : Math.floor(d) + ' 天前'; };

const css = document.createElement('style');
css.textContent = `
#devGate{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:24px 18px;background:rgba(8,8,12,.6);backdrop-filter:blur(40px) saturate(1.4);-webkit-backdrop-filter:blur(40px) saturate(1.4);font-family:'Noto Sans TC',-apple-system,sans-serif;color:#fff}
#devGate .dc{width:min(420px,100%);background:rgba(22,22,28,.82);border:1px solid rgba(255,255,255,.12);border-radius:22px;padding:24px 22px;display:flex;flex-direction:column;gap:14px}
#devGate h2{margin:0;font-size:20px;font-weight:900;text-shadow:0 0 12px rgba(255,255,255,.35)}
#devGate p{margin:0;font-size:14px;font-weight:700;line-height:1.65;color:rgba(255,255,255,.66)}
#devGate .old{padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);font-weight:900;font-size:15px}
#devGate .old small{display:block;font-weight:700;font-size:12px;color:rgba(255,255,255,.5);margin-top:2px}
#devGate button{padding:13px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#fff;font:900 15px 'Noto Sans TC',sans-serif;cursor:pointer}
#devGate button.pri{background:#d7f75b;color:#111;border-color:#d7f75b;box-shadow:0 0 16px rgba(215,247,91,.4)}
#devGate button[disabled]{opacity:.5}
#devGate .msg{min-height:18px;font-size:13px;font-weight:900;color:#ffd27a}`;
document.head.appendChild(css);

let gate = null, checking = false, lastCheck = 0, curUser = null;
function hide() { if (gate) { gate.remove(); gate = null; } }
function pause() { try { if (typeof player !== 'undefined' && player && player.pauseVideo) player.pauseVideo(); } catch (e) { } }
function show(r) {
  pause();
  if (!gate) { gate = document.createElement('div'); gate.id = 'devGate'; gate.setAttribute('role', 'dialog'); document.body.appendChild(gate); }
  gate.innerHTML = `<div class="dc"><h2>這個帳號已經有一台${kindName}</h2>
  <p>每個帳號最多只能用 1 支手機、1 台電腦，以及 1 台平板或電視（兩個擇一）。目前登記的是：</p>
  <div class="old">${h(r.label || kindName)}<small>${r.last_seen ? '最後使用：' + ago(r.last_seen) : ''}</small></div>
  <p>要改用現在這台${thisName}${label === thisName ? '' : '（' + h(label) + '）'}嗎？改用後，原本那台就不能再用這個帳號。</p>
  <button class="pri" id="devSwap">改用這台</button><button id="devOut">登出</button><div class="msg"></div></div>`;
  const m = gate.querySelector('.msg'), bs = gate.querySelectorAll('button');
  gate.querySelector('#devSwap').onclick = async () => {
    bs.forEach(b => b.disabled = true); m.textContent = '處理中…';
    const res = await claim(true);
    if (res && res.status === 'ok') { hide(); if (typeof toast === 'function') toast('已改用這台' + thisName); }
    else { bs.forEach(b => b.disabled = false); m.textContent = '沒有成功，請稍後再試'; }
  };
  gate.querySelector('#devOut').onclick = async () => { bs.forEach(b => b.disabled = true); try { await A.client.auth.signOut(); } catch (e) { } hide(); };
}
async function claim(replace) {
  try {
    const { data, error } = await A.client.rpc('claim_device', { p_device: dev, p_kind: kind, p_label: label, p_replace: !!replace });
    if (error) { console.warn('claim_device', error.message); return null; }
    return data;
  } catch (e) { return null; }
}
async function check() {
  if (!curUser || checking) return;
  checking = true; lastCheck = Date.now();
  const r = await claim(false);
  checking = false;
  if (!curUser) return hide();
  if (r && r.status === 'taken') show(r); else hide();   // 連不上資料庫時不擋人，下次再檢查
}
A.onChange(u => { curUser = u; if (u) check(); else hide(); });
/* 從背景回到 App 時再檢查一次（1 分鐘內不重複），被換掉的舊裝置會在這時被擋下 */
document.addEventListener('visibilitychange', () => { if (!document.hidden && curUser && Date.now() - lastCheck > 60000) check(); });
})();
