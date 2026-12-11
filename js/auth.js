/* IMMERSIVE 共用會員：Supabase 登入（Google、Email＋密碼、忘記密碼、登出、記住登入）
Music 與 Video 都載入這個檔，所以兩邊共用同一個登入狀態。
其他模組用 window.IMM_AUTH：.client（Supabase）、.user、.profile、.onChange(cb) */
(() => {
const URL_ = (window.SB_URL || '').trim(), KEY_ = (window.SB_KEY || '').trim();
if (!URL_ || !KEY_) return;

const listeners = [];
const A = window.IMM_AUTH = { client: null, user: null, profile: null,
onChange(cb) { listeners.push(cb); if (A.client) cb(A.user); } };
const q = s => document.querySelector(s);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = m => (typeof toast === 'function' ? toast(m) : alert(m));
const back = () => location.origin + location.pathname;
const zh = e => {
const m = (e && (e.message || e.error_description)) || String(e || '');
if (/Invalid login credentials/i.test(m)) return 'Email 或密碼不正確';
if (/Email not confirmed/i.test(m)) return '這個 Email 還沒確認，請到信箱點確認連結';
if (/already registered|already been registered/i.test(m)) return '這個 Email 已經註冊過了，請直接登入';
if (/at least 6|Password should be/i.test(m)) return '密碼至少要 6 個字元';
if (/rate limit|too many|security purposes/i.test(m)) return '操作太頻繁，請稍等一下再試';
if (/valid email|invalid email|Unable to validate email/i.test(m)) return 'Email 格式不正確';
if (/provider is not enabled/i.test(m)) return 'Google 登入還沒開通';
return m || '發生錯誤，請稍後再試';
};

/* ---------- 樣式（.acx = 帳號面板與登入畫面共用） ---------- */
const st = document.createElement('style');
st.textContent = `
#acBtn .av{width:22px;height:22px;border-radius:50%;object-fit:cover;display:block}
#acBtn .ini{font-size:13px;font-weight:800;line-height:1;color:#fff}
.acx .acrow{display:flex;gap:10px;margin-top:10px}
.acx .acrow .btn{flex:1}
.acx .field+.field{margin-top:10px}
.acx .gbtn{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;margin-top:6px;background:#fff;color:#111;border-color:#fff}
.acx .gbtn svg{width:18px;height:18px}
.acx .or{display:flex;align-items:center;gap:12px;color:var(--mute);font-size:13px;margin:20px 0 6px}
.acx .or:before,.acx .or:after{content:"";flex:1;height:1px;background:var(--line)}
.acx .me{display:flex;align-items:center;gap:14px;margin:14px 0 6px}
.acx .me img,.acx .me .ph2{width:56px;height:56px;border-radius:50%;object-fit:cover;background:rgba(255,255,255,.12);display:grid;place-items:center;font-size:22px;font-weight:800}
.acx .me b{display:block;font-size:17px}
.acx .me span{color:var(--mute);font-size:13px;word-break:break-all}
.acx .tier{display:inline-block;margin-top:6px;padding:3px 10px;border-radius:999px;border:1px solid var(--line);font-size:12px;color:#ddd}
.acx .linkb{background:none;border:0;color:var(--mute);font-size:13px;text-decoration:underline;padding:10px 0;cursor:pointer}
.acx .msg{min-height:20px;font-size:13px;color:#ffd27a;margin-top:10px;line-height:1.5}
.acx .apps{display:flex;gap:10px;margin-top:8px}
.acx .apps a{flex:1;text-align:center;text-decoration:none}
#gate{position:fixed;inset:0;z-index:30;display:flex;padding:24px 16px;overflow-y:auto;background:rgba(8,8,12,.5);backdrop-filter:blur(40px) saturate(1.4);-webkit-backdrop-filter:blur(40px) saturate(1.4)}
#gate.off{display:none}
#gate .gcard{width:min(400px,100%);margin:auto;background:rgba(22,22,28,.7);border:1px solid var(--line);border-radius:22px;padding:26px 22px 22px}
#gate .gbrand{display:flex;align-items:center;gap:10px;font-size:22px;font-weight:800}
#gate .gbrand i{width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px rgba(255,255,255,.18)}
#gate h2{font-size:20px;margin:22px 0 0}
#gate h3{font-size:14px;font-weight:700;color:var(--mute);margin:22px 0 8px}
#gate .note{font-size:13px;color:var(--mute);margin:12px 0 0;line-height:1.6}`;
document.head.appendChild(st);

/* ---------- 帳號按鈕與面板 ---------- */
const userIcon = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="4" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M4.5 20.5c1.3-3.6 4.2-5.4 7.5-5.4s6.2 1.8 7.5 5.4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>';
const gIcon = '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

const btn = document.createElement('button');
btn.className = 'ib tst'; btn.id = 'acBtn'; btn.setAttribute('aria-label', '帳號');
btn.innerHTML = userIcon;
const top = q('.top');
if (top) top.appendChild(btn); else { btn.style.cssText = 'position:fixed;top:14px;right:14px;z-index:15'; document.body.appendChild(btn); }

const sh = document.createElement('aside');
sh.className = 'sheet acx'; sh.id = 'acSheet'; sh.setAttribute('aria-label', '帳號');
if (q('#toast')) q('#toast').before(sh); else document.body.appendChild(sh);

/* ---------- 登入畫面：沒登入前蓋住整個播放器 ---------- */
const gate = document.createElement('div');
gate.id = 'gate'; gate.setAttribute('role', 'dialog'); gate.setAttribute('aria-label', '登入');
gate.innerHTML = '<div class="gcard"><div class="gbrand"><i></i>' + h(window.IMM_BRAND || 'Immersive music') + '</div><div class="acx" id="gbox"><p class="note">載入中…</p></div></div>';
document.body.appendChild(gate);
const gbox = gate.querySelector('#gbox');
let gateOn = true, gateDrawn = false;
// 登入畫面開著時，空白鍵、方向鍵等快速鍵不要控制後面的播放器
addEventListener('keydown', e => { if (gateOn && !gate.contains(e.target)) e.stopImmediatePropagation(); }, true);
function setGate(on) {
if (on === gateOn && gateDrawn) return;
gateOn = on; gate.classList.toggle('off', !on);
if (!on) return;
gateDrawn = true;
try { if (typeof player !== 'undefined' && player && typeof player.pauseVideo === 'function') player.pauseVideo(); } catch (e) { }
try { if (typeof closeS === 'function') closeS(); } catch (e) { }
if (mode === 'reset') mode = 'in';
render();
}

let ownOpen = false;
const open = () => {
render();
if (typeof openS === 'function') openS('acSheet');
else { sh.classList.add('open'); ownOpen = true; }
};
const close = () => {
if (typeof closeS === 'function') closeS();
if (ownOpen) { sh.classList.remove('open'); ownOpen = false; }
};
btn.onclick = open;

let mode = 'in';  // in | up | forgot | reset
let box = sh;  // 目前畫在哪裡：右側帳號面板，或登入畫面
const head = t => gateOn ? `<h2>${t}</h2>` : `<div class="sh"><h2>${t}</h2><button class="ib" data-ac-close aria-label="關閉"><svg><use href="#i-x"/></svg></button></div>`;
const msg = (t) => { const m = box.querySelector('.msg'); if (m) m.textContent = t || ''; };
const busy = (on) => box.querySelectorAll('button,input').forEach(e => { if (!e.hasAttribute('data-ac-close')) e.disabled = on; });

function render() {
box = gateOn ? gbox : sh;
const u = A.user, p = A.profile;
const base = location.pathname.replace(/video\/?$/, '');
const apps = u ? `<h3>切換平台</h3><div class="apps"><a class="btn" href="${base}">Immersive Music</a><a class="btn" href="${base}video/">Immersive Video</a></div>` : ''; // Music／Video 切換入口（登入後才顯示）
if (u && mode !== 'reset') {
const name = (p && p.username) || u.user_metadata?.full_name || u.email;
const av = (p && p.avatar_url) || u.user_metadata?.avatar_url;
const tier = (p && p.membership_tier) === 'premium' ? 'Premium 會員' : '免費會員';
box.innerHTML = head('帳號') +
`<div class="me">${av ? `<img src="${h(av)}" alt="" referrerpolicy="no-referrer">` : `<div class="ph2">${h((name || '?').trim().charAt(0).toUpperCase())}</div>`}
<div><b>${h(name)}</b><span>${h(u.email || '')}</span><br><i class="tier">${tier}</i></div></div>
<p class="note">已登入。同一個帳號可以登入 Immersive Music 和 Immersive Video。</p>
<div class="acrow"><button class="btn" id="acOut">登出</button></div><div class="msg"></div>` + apps;
box.querySelector('#acOut').onclick = async () => {
busy(true); const { error } = await A.client.auth.signOut(); busy(false);
if (error) return msg(zh(error));
close(); say('已登出');
};
} else if (mode === 'reset') {
box.innerHTML = head('設定新密碼') +
`<p class="note">請輸入新的密碼（至少 6 個字元）。</p>
<h3>新密碼</h3><input class="field" id="acNew" type="password" autocomplete="new-password" placeholder="新密碼">
<div class="acrow"><button class="btn solid" id="acSave">更新密碼</button></div><div class="msg"></div>`;
box.querySelector('#acSave').onclick = async () => {
const pw = box.querySelector('#acNew').value;
if (pw.length < 6) return msg('密碼至少要 6 個字元');
busy(true); const { error } = await A.client.auth.updateUser({ password: pw }); busy(false);
if (error) return msg(zh(error));
mode = 'in'; render(); say('密碼已更新');
};
} else if (mode === 'forgot') {
box.innerHTML = head('忘記密碼') +
`<p class="note">輸入註冊時的 Email，我們會寄一封重設密碼的信給你。</p>
<h3>Email</h3><input class="field" id="acEm" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com">
<div class="acrow"><button class="btn solid" id="acSend">寄送重設信</button></div>
<button class="linkb" id="acBack">回到登入</button><div class="msg"></div>`;
box.querySelector('#acBack').onclick = () => { mode = 'in'; render(); };
box.querySelector('#acSend').onclick = async () => {
const em = box.querySelector('#acEm').value.trim();
if (!em) return msg('請輸入 Email');
busy(true); const { error } = await A.client.auth.resetPasswordForEmail(em, { redirectTo: back() }); busy(false);
msg(error ? zh(error) : '已寄出。請到信箱點信裡的連結，回到這裡設定新密碼。');
};
} else {
const up = mode === 'up';
box.innerHTML = head(up ? '註冊帳號' : '登入') +
`<p class="note">一個免費帳號，同時登入 Immersive Music 和 Immersive Video。</p>
<button class="btn gbtn" id="acG">${gIcon}使用 Google 繼續</button>
<div class="or">或使用 Email</div>
<input class="field" id="acEm" type="email" autocomplete="email" inputmode="email" placeholder="Email">
<input class="field" id="acPw" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="密碼${up ? '（至少 6 個字元）' : ''}" enterkeyhint="go">
<div class="acrow"><button class="btn solid" id="acGo">${up ? '註冊' : '登入'}</button></div>
<button class="linkb" id="acSw">${up ? '已經有帳號？登入' : '還沒有帳號？註冊'}</button>
${up ? '' : '<button class="linkb" id="acFg" style="float:right">忘記密碼</button>'}
<div class="msg"></div>` + apps;
box.querySelector('#acSw').onclick = () => { mode = up ? 'in' : 'up'; render(); };
const fg = box.querySelector('#acFg'); if (fg) fg.onclick = () => { mode = 'forgot'; render(); };
box.querySelector('#acG').onclick = async () => {
busy(true);
const { error } = await A.client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back() } });
if (error) { busy(false); msg(zh(error)); }
};
const go = async () => {
const em = box.querySelector('#acEm').value.trim(), pw = box.querySelector('#acPw').value;
if (!em || !pw) return msg('請輸入 Email 和密碼');
busy(true);
const r = up
? await A.client.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: back() } })
: await A.client.auth.signInWithPassword({ email: em, password: pw });
busy(false);
if (r.error) return msg(zh(r.error));
if (up && !r.data.session) {
if (r.data.user && Array.isArray(r.data.user.identities) && !r.data.user.identities.length) return msg('這個 Email 已經註冊過了，請直接登入');
return msg('註冊成功！請到信箱點確認連結，再回來登入。');
}
close(); say(up ? '註冊完成，已登入' : '已登入');
};
box.querySelector('#acGo').onclick = go;
box.querySelector('#acPw').onkeydown = e => { if (e.key === 'Enter') go(); };
}
const cx = box.querySelector('[data-ac-close]'); if (cx) cx.onclick = close;
}

function paintBtn() {
const u = A.user;
if (!u) { btn.innerHTML = userIcon; btn.setAttribute('aria-label', '登入'); return; }
const av = (A.profile && A.profile.avatar_url) || u.user_metadata?.avatar_url;
const name = (A.profile && A.profile.username) || u.user_metadata?.full_name || u.email || '?';
btn.innerHTML = av ? `<img class="av" src="${h(av)}" alt="" referrerpolicy="no-referrer">` : `<span class="ini">${h(name.trim().charAt(0).toUpperCase())}</span>`;
btn.setAttribute('aria-label', '帳號：' + name);
}

async function loadProfile() {
if (!A.user) { A.profile = null; return; }
const { data } = await A.client.from('profiles').select('username,avatar_url,membership_tier,subscription_status').eq('id', A.user.id).maybeSingle();
A.profile = data || null;
}

/* ---------- 載入 Supabase 並接上登入狀態 ---------- */
const s = document.createElement('script');
s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
s.onerror = () => {
btn.onclick = () => say('會員服務暫時連不上，請稍後再試');
gbox.innerHTML = '<p class="note">會員服務暫時連不上，請確認網路後再試一次。</p><div class="acrow"><button class="btn solid" onclick="location.reload()">重新載入</button></div>';
};
s.onload = () => {
A.client = window.supabase.createClient(URL_, KEY_, {
auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'imm-auth' }
});
A.client.auth.onAuthStateChange((ev, session) => {
A.user = session ? session.user : null;
setGate(!A.user);
if (ev === 'PASSWORD_RECOVERY') { mode = 'reset'; setTimeout(open, 300); }
setTimeout(async () => {
await loadProfile(); paintBtn();
if (!gateOn && sh.classList.contains('open')) render();
listeners.forEach(cb => { try { cb(A.user) } catch (e) { } });
}, 0);
// 登入回來後把網址上的 ?code= 清掉
if (/[?&](code|error|error_description)=/.test(location.search) || /access_token|error_description/.test(location.hash)) {
const u = new URL(location.href);
['code', 'error', 'error_code', 'error_description', 'state'].forEach(k => u.searchParams.delete(k));
history.replaceState(null, '', u.pathname + u.search);
}
});
const err = new URLSearchParams(location.search).get('error_description') || new URLSearchParams(location.hash.slice(1)).get('error_description');
if (err) setTimeout(() => say(/expired|invalid/i.test(err) ? '連結已失效，請重新操作一次' : '登入失敗：' + err), 800);
};
document.head.appendChild(s);
})();
