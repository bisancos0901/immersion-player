/* ---------- 子母畫面（實驗） ---------- */
(()=>{const on=store.get('pipOn',false);prefs.pip=on;
const b=document.createElement('button');b.className='ib';b.id='pipBtn';b.setAttribute('aria-label','子母畫面');
b.innerHTML='<svg viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="12" y="11.5" width="7.5" height="6" rx="1" fill="currentColor"/></svg>';
b.style.color=on?'#ffd77a':'';$('.row').appendChild(b);
if(on)setTimeout(()=>{const d=document.querySelector('.dots button:nth-child(2)');if(d)d.click()},300);
b.onclick=()=>{const v=!store.get('pipOn',false);store.set('pipOn',v);try{store.set('pos',nowT())}catch(e){}
  toast(v?'已開啟子母畫面：播放後點影片右下角的全螢幕，再往上滑回主畫面試試':'已關閉子母畫面');
  setTimeout(()=>location.reload(),v?3500:1200)};
})();
