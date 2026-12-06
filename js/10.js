/* 歌單裡加「廣播」和「Podcast」分頁 */
(()=>{
const RADIO=[{k:'zh',n:'華語',q:'華語 流行歌曲 24小時 直播'},{k:'lofi',n:'Lofi 讀書',q:'lofi hip hop radio live'},{k:'jazz',n:'爵士咖啡',q:'jazz cafe music live radio'},{k:'piano',n:'放鬆鋼琴',q:'relaxing piano music live'},{k:'kpop',n:'K-POP',q:'kpop radio live 24/7'},{k:'sleep',n:'助眠',q:'sleep music live stream'}];
const POD=[{k:'hot',n:'熱門',q:'podcast 中文 熱門'},{k:'tech',n:'科技',q:'科技 podcast 中文'},{k:'biz',n:'商業理財',q:'商業 理財 podcast 中文'},{k:'story',n:'故事',q:'說故事 podcast 中文'},{k:'eng',n:'學英文',q:'學英文 podcast'},{k:'news',n:'新聞時事',q:'新聞 時事 podcast 台灣'}];
const st=document.createElement('style');
st.textContent='.rp-seg{margin:0 0 4px}.rp-seg button{min-height:34px;font-size:14px;padding:0 12px}.rp-live{color:#ff5d5d;font-weight:700}#plList .rp-img{background-size:cover!important;background-position:center!important}';
document.head.appendChild(st);
let cache=store.get('rpCache',{});
const sub={radio:store.get('rSub','zh'),pod:store.get('pSub','hot')};
let shown=[];
async function find(kind,c){
  const key=kind+':'+c.k,hit=cache[key];
  if(hit&&Date.now()-hit.t<6*36e5&&hit.items.length)return hit.items;
  if(!KEY())throw new Error('nokey');
  const u=kind==='radio'?'type=video&eventType=live':'type=playlist';
  const r=await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&${u}&q=${encodeURIComponent(c.q)}&key=${encodeURIComponent(KEY())}`);
  const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);
  const items=(j.items||[]).map(x=>({id:kind==='radio'?x.id.videoId:x.id.playlistId,title:decodeHTML(x.snippet.title),author:decodeHTML(x.snippet.channelTitle),img:(x.snippet.thumbnails?.medium||x.snippet.thumbnails?.default||{}).url||''})).filter(x=>x.id);
  cache[key]={t:Date.now(),items};store.set('rpCache',cache);return items;
}
async function draw(k){
  const cats=k==='radio'?RADIO:POD,c=cats.find(x=>x.k===sub[k])||cats[0];
  const head=`<li style="display:block"><div class="seg rp-seg">${cats.map(x=>`<button data-rs="${x.k}" aria-pressed="${x.k===c.k}">${x.n}</button>`).join('')}</div><p class="note" style="margin:6px 0 0">${k==='radio'?'24 小時不間斷的音樂直播，點一下就開始聽':'點一下節目，會從第一集開始播，其他集數放進佇列'}</p></li>`;
  shown=[];$('#plList').innerHTML=head+'<li class="note" style="display:block">載入中…</li>';
  let items;
  try{items=await find(k,c)}catch(e){
    if(prefs.plTab!==k)return;
    $('#plList').innerHTML=head+`<li class="note" style="display:block">${e.message==='nokey'?'搜尋暫時無法使用':'讀取失敗（'+esc(e.message)+'），請稍後再試'}</li>`;return}
  if(prefs.plTab!==k||(sub[k]!==c.k&&cats.some(x=>x.k===sub[k])))return;
  shown=items;
  $('#plList').innerHTML=head+(items.length?items.map((x,i)=>`<li><button class="pl-main" data-rp="${i}"><i class="rp-img" style="background:#222 url('${esc(x.img)}')"></i><span><b>${esc(x.title)}</b><small>${k==='radio'?'<span class="rp-live">● 直播</span> ':''}${esc(x.author)}</small></span></button></li>`).join(''):'<li class="note" style="display:block">目前沒有找到，換個分類看看</li>');
}
const oR=renderPl;
renderPl=function(){oR();
  const tabs=$('#plTabs'),k=prefs.plTab,m=tabs.querySelector('[data-k=mine]');
  const html=`<button data-k="radio" aria-pressed="${k==='radio'}">廣播</button><button data-k="pod" aria-pressed="${k==='pod'}">Podcast</button>`;
  if(m)m.insertAdjacentHTML('afterend',html);else tabs.insertAdjacentHTML('afterbegin',html);
  if(k!=='radio'&&k!=='pod')return;
  tabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===k)));
  draw(k);
};
$('#plList').addEventListener('click',e=>{
  const k=prefs.plTab;if(k!=='radio'&&k!=='pod')return;
  const s=e.target.closest('[data-rs]');
  if(s){sub[k]=s.dataset.rs;store.set(k==='radio'?'rSub':'pSub',sub[k]);draw(k);return}
  const b=e.target.closest('[data-rp]');if(!b)return;const x=shown[+b.dataset.rp];if(!x)return;
  if(k==='radio'){Q.length=0;cur=0;Q.push({id:x.id,title:x.title,author:x.author,nl:1});prefs.pl='';savePrefs();saveQ();renderQueue();closeS();load(0,true);toast('開始收聽：'+x.title)}
  else playList({id:x.id,n:x.title},true);
});
})();
