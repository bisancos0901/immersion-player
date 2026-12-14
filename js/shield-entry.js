/* 在音樂頁「設定」裡加一個「Immersive Shield 防護控制台」入口（只加東西，不改原本的設定項目） */
(() => {
'use strict';
try {
  const sheet = document.getElementById('oSheet'); if (!sheet || document.getElementById('shieldEntry')) return;
  const box = document.createElement('div'); box.id = 'shieldEntry';
  box.innerHTML = '<h3>網站防護</h3><div class="btns"><a class="btn" href="shield.html">Immersive Shield 防護控制台</a></div><p class="note" id="shieldEntryNote"></p>';
  const keys = [...sheet.querySelectorAll('h3')].find(h => /快速鍵/.test(h.textContent));
  sheet.insertBefore(box, keys || null);
  const note = document.getElementById('shieldEntryNote');
  const upd = () => { const S = window.IMM_SHIELD;
    if (!S) { note.textContent = '防護目前沒有運作，播放不受影響。'; return; }
    note.textContent = !S.cfg.on ? '防護已關閉。' : S.swState() === 'active' ? '防護中：開關、黑白名單、活動紀錄都在控制台。' : '防護初始化中：網頁請求已有防護，Service Worker 接手後資源阻擋才會生效。';
  };
  upd(); document.getElementById('moreBtn') && document.getElementById('moreBtn').addEventListener('click', upd);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', upd);
  if (window.IMM_SHIELD) window.IMM_SHIELD.onChange(upd);
} catch (e) { }
})();
