/* Immersive music：「本機音樂」分頁
   從這台裝置選音檔匯入（MP3、M4A、AAC、WAV、FLAC），存在這台裝置上，不會上傳。
   歌名、歌手、專輯、封面：MP3 讀檔案裡的 ID3 標籤；其他格式用檔名（「歌手 - 歌名」）。 */
(() => {
'use strict';
const LIB = window.IMM_LOCAL;
if (!LIB || typeof renderPl !== 'function') return;
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EXT = /\.(mp3|m4a|aac|wav|flac|mp4|oga|ogg|opus|webm)$/i;

/* ---------- 讀 ID3 標籤（只讀檔案開頭的標籤區，不讀整首歌） ---------- */
async function id3(file) {
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    if (head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return {};       // "ID3"
    const ver = head[3], size = ((head[6] & 127) << 21) | ((head[7] & 127) << 14) | ((head[8] & 127) << 7) | (head[9] & 127);
    const buf = new Uint8Array(await file.slice(10, 10 + Math.min(size, 4 * 1024 * 1024)).arrayBuffer());
    const out = {}; let p = 0;
    if (ver < 2 || ver > 4) return {};
    if (head[5] & 0x40 && ver >= 3) { const ext = ver === 4 ? ((buf[0] & 127) << 21) | ((buf[1] & 127) << 14) | ((buf[2] & 127) << 7) | (buf[3] & 127) : ((buf[0] << 24) | (buf[1] << 16) | (buf[2] << 8) | buf[3]) + 4; p = ext; }
    const idl = ver === 2 ? 3 : 4, hl = ver === 2 ? 6 : 10;
    const txt = (b, enc) => {
      try {
        if (enc === 0) return new TextDecoder('latin1').decode(b);
        if (enc === 3) return new TextDecoder('utf-8').decode(b);
        if (enc === 1) return new TextDecoder(b[0] === 0xFE ? 'utf-16be' : 'utf-16le').decode(b[0] === 0xFF || b[0] === 0xFE ? b.subarray(2) : b);
        return new TextDecoder('utf-16be').decode(b);
      } catch (e) { return ''; }
    };
    const clean = s => String(s || '').replace(/\u0000+$/g, '').split('\u0000')[0].trim();
    while (p + hl <= buf.length) {
      const id = String.fromCharCode(...buf.subarray(p, p + idl));
      if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
      let len = ver === 2 ? (buf[p + 3] << 16) | (buf[p + 4] << 8) | buf[p + 5]
        : ver === 4 ? ((buf[p + 4] & 127) << 21) | ((buf[p + 5] & 127) << 14) | ((buf[p + 6] & 127) << 7) | (buf[p + 7] & 127)
        : (buf[p + 4] << 24) | (buf[p + 5] << 16) | (buf[p + 6] << 8) | buf[p + 7];
      const d = buf.subarray(p + hl, p + hl + len); p += hl + len;
      if (!len || p > buf.length + 1) break;
      const key = { TIT2: 'title', TT2: 'title', TPE1: 'author', TP1: 'author', TALB: 'album', TAL: 'album' }[id];
      if (key && !out[key]) { out[key] = clean(txt(d.subarray(1), d[0])); continue; }
      if ((id === 'APIC' || id === 'PIC') && !out.cover) {
        const enc = d[0]; let q = 1, mime;
        if (id === 'PIC') { mime = 'image/' + String.fromCharCode(...d.subarray(1, 4)).toLowerCase().replace('jpg', 'jpeg'); q = 4; }
        else { const e = d.indexOf(0, 1); mime = String.fromCharCode(...d.subarray(1, e)) || 'image/jpeg'; q = e + 1; }
        q += 1;                                                  // 圖片類型
        if (enc === 1 || enc === 2) { while (q + 1 < d.length && !(d[q] === 0 && d[q + 1] === 0)) q += 2; q += 2; }
        else { while (q < d.length && d[q] !== 0) q++; q += 1; }
        if (q < d.length) out.cover = new Blob([d.slice(q)], { type: mime.includes('/') ? mime : 'image/jpeg' });
      }
    }
    return out;
  } catch (e) { return {}; }
}
function fromName(name) {
  const base = name.replace(EXT, '').replace(/^\d{1,3}[\s._-]+/, '').trim();
  const m = base.split(/\s+-\s+|\s+–\s+/);
  return m.length >= 2 ? { author: m[0].trim(), title: m.slice(1).join(' - ').trim() } : { title: base };
}

/* ---------- 匯入 ---------- */
const input = document.createElement('input');
input.type = 'file'; input.multiple = true; input.hidden = true;
input.accept = 'audio/*,.mp3,.m4a,.aac,.wav,.flac';
document.body.appendChild(input);
const probe = document.createElement('audio');
let persisted = false;
async function importFiles(files) {
  files = [...files].filter(f => f && (/^audio\//.test(f.type) || EXT.test(f.name)));
  if (!files.length) { toast('沒有可以匯入的音檔'); return; }
  if (!persisted && navigator.storage && navigator.storage.persist) { persisted = true; navigator.storage.persist().catch(() => { }); }
  let ok = 0, full = false, odd = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    toast(`匯入中… ${i + 1} / ${files.length}`);
    const tag = /\.mp3$/i.test(f.name) || f.type === 'audio/mpeg' ? await id3(f) : {};
    const nm = fromName(f.name);
    const type = f.type || ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', flac: 'audio/flac' }[(f.name.split('.').pop() || '').toLowerCase()] || '');
    if (type && !probe.canPlayType(type)) odd++;
    try { await LIB.add(f, { title: tag.title || nm.title, author: tag.author || nm.author || '', album: tag.album || '', cover: tag.cover || null }); ok++; }
    catch (e) { if (e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''))) { full = true; break; } }
  }
  renderPl();
  toast(full ? `裝置空間不足，已匯入 ${ok} 首` : `已匯入 ${ok} 首本機音樂${odd ? `（${odd} 首這台裝置可能播不了）` : ''}`);
}
input.addEventListener('change', () => { const f = input.files; if (f && f.length) importFiles(f); input.value = ''; });

/* ---------- 播放 ---------- */
const asItem = m => ({ id: m.id, title: m.title || m.name, author: m.author || '' });
function playAll(startId) {
  const list = LIB.list(); if (!list.length) return;
  Q.length = 0; cur = 0; Q.push(...list.map(asItem));
  prefs.pl = ''; savePrefs();                                   // 不是線上歌單，不做背景同步
  saveQ(); renderQueue(); closeS();
  const i = Math.max(0, Q.findIndex(x => x.id === startId));
  load(i, true);
  toast(`開始播放本機音樂，共 ${Q.length} 首`);
}
function playNow(id) {
  const m = LIB.meta(id); if (!m) return;
  let i = Q.findIndex(x => x.id === id);
  if (i < 0) { i = Q.length ? cur + 1 : 0; Q.splice(i, 0, asItem(m)); saveQ(); }
  closeS(); load(i, true);
}
function addQ(id) {
  const m = LIB.meta(id); if (!m) return;
  if (Q.some(x => x.id === id)) { toast('佇列裡已經有這首了'); return; }
  const was = Q.length; Q.push(asItem(m)); saveQ(); renderQueue();
  if (!was) load(0, false);
  toast(`已加到佇列：${m.title || m.name}`);
}
let delArm = { id: '', t: 0 };
async function del(id, btn) {
  if (delArm.id !== id || Date.now() - delArm.t > 3000) { delArm = { id, t: Date.now() }; btn.textContent = '再按一次刪除'; return; }
  delArm = { id: '', t: 0 };
  const wasCur = Q[cur] && Q[cur].id === id;
  for (let i = Q.length - 1; i >= 0; i--) if (Q[i].id === id) { Q.splice(i, 1); if (i < cur) cur--; }
  if (cur >= Q.length) cur = Math.max(0, Q.length - 1);
  await LIB.remove(id).catch(() => { });
  saveQ(); renderQueue();
  if (wasCur) { if (Q.length) load(cur, false); else { try { resetEmpty(); } catch (e) { } } }
  renderPl(); toast('已從這台裝置刪除');
}

/* ---------- 歌單面板：「本機音樂」分頁 ---------- */
const st = document.createElement('style');
st.textContent = `.lc-tools{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 10px}
.lc-row{display:flex;align-items:center;gap:10px;padding:6px 0}
.lc-row .lc-main{flex:1;min-width:0;display:flex;align-items:center;gap:10px;background:none;border:0;color:inherit;font:inherit;text-align:left;padding:0;cursor:pointer}
.lc-row img{width:44px;height:44px;border-radius:8px;object-fit:cover;flex:none;background:#222}
.lc-row span{min-width:0;display:flex;flex-direction:column}
.lc-row b,.lc-row small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lc-row small{color:var(--mute)}
.lc-row.on b{color:var(--acc,#d7f75b)}
.lc-del{font-size:12px;padding:0 10px;height:30px;border-radius:99px;border:1px solid rgba(255,255,255,.15);background:none;color:var(--mute);cursor:pointer;white-space:nowrap}`;
document.head.appendChild(st);
const oR = renderPl;
renderPl = function () {
  const r = oR.apply(this, arguments);
  try {
    const tabs = document.getElementById('plTabs'); if (!tabs || tabs.querySelector('[data-k="local"]')) return r;
    const on = prefs.plTab === 'local';
    const b = document.createElement('button'); b.dataset.k = 'local'; b.setAttribute('aria-pressed', String(on)); b.textContent = '本機音樂';
    const mine = tabs.querySelector('[data-k="mine"]'); if (mine) mine.after(b); else tabs.appendChild(b);
    if (!on) return r;
    tabs.querySelectorAll('button:not([data-k="local"])').forEach(x => x.setAttribute('aria-pressed', 'false'));
    const list = LIB.list();
    document.getElementById('plList').innerHTML =
      `<li style="display:block"><div class="lc-tools"><button class="btn solid" data-lop="import">匯入音檔</button>${list.length ? '<button class="btn" data-lop="all">全部播放</button>' : ''}</div>
       <p class="note" style="margin:0 0 6px">支援 MP3、M4A、AAC、WAV、FLAC（看這台裝置能不能播）。音檔只存在這台裝置，不會上傳，換裝置不會同步。</p></li>` +
      (list.length ? list.map(m => { const playing = Q[cur] && Q[cur].id === m.id;
        return `<li class="lc-row${playing ? ' on' : ''}"><button class="lc-main" data-lop="play" data-lid="${m.id}"><img src="${h(LIB.cover(m.id))}" alt=""><span><b>${h(m.title || m.name)}</b><small>${h([m.author, m.album].filter(Boolean).join(' · ') || m.name)}</small></span></button><button class="ib pl-add" data-lop="add" data-lid="${m.id}" aria-label="加到佇列"><svg><use href="#i-add"/></svg></button><button class="lc-del" data-lop="del" data-lid="${m.id}">刪除</button></li>`; }).join('')
        : '<li class="note" style="display:block">還沒有本機音樂。按「匯入音檔」從這台裝置選歌。</li>');
  } catch (e) { }
  return r;
};
document.getElementById('plList')?.addEventListener('click', e => {
  const b = e.target.closest('[data-lop]'); if (!b) return;
  e.stopPropagation();
  const op = b.dataset.lop, id = b.dataset.lid;
  if (op === 'import') input.click();
  else if (op === 'all') playAll();
  else if (op === 'play') playNow(id);
  else if (op === 'add') addQ(id);
  else if (op === 'del') del(id, b);
});
LIB.ready.then(() => { if (document.getElementById('pSheet')?.classList.contains('open') && prefs.plTab === 'local') renderPl(); });

/* 「加到我的歌單」只支援 YouTube 歌曲；本機歌曲給清楚的說明 */
document.getElementById('mineBtn')?.addEventListener('click', e => {
  if (LIB.isLocal(Q[cur] && Q[cur].id)) { e.stopImmediatePropagation(); e.preventDefault(); toast('本機音樂請在「歌單 → 本機音樂」管理'); }
}, true);
})();
