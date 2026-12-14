/* ---------- 歌單分類 ---------- */
const YTC='YouTube 官方週榜 · 每週更新';
const PLS=[
 {k:'zh',n:'華語歌區',lists:[
  {id:'PL3oW2tjiIxvTUfDOkivqSDxrxfQccwxsN',n:'中文歌曲排行榜 2026',d:'華語新歌與熱門排行精選 · 每週更新',b:'華語',h:[340,20]},
  {id:'PL6H6TfFpYvpejTsZIyw0vg66rBOuAgMSJ',n:'2026 流行華語歌曲',d:'今年最好聽的華語流行 · 每週更新',b:'流行',h:[300,350]},
  {id:'PL9jrrKa7-78hqhtcuAFP79fVBnu0s2pkv',n:'台灣經典華語好歌',d:'歷年傳唱的經典流行歌',b:'經典',h:[30,60]}]},
 {k:'intl',n:'外國歌曲',lists:[
  {id:'PLO7-VO1D0_6MXmcpkq6zDLZB9h57H01KL',n:'西洋熱門英文歌',d:'英文流行、嘻哈熱門單曲 · 持續更新',b:'西洋',h:[220,270]},
  {id:'PL4fGSI1pDJn6_f5P3MnzXg9l3GDfnSlXa',n:'英國百大勁歌金曲',d:YTC,b:'UK',h:[230,0]},
  {id:'PL4fGSI1pDJn6jXS_Tv_N9B8Z0HTRVJE0m',n:'南韓百大勁歌金曲',d:YTC,b:'KR',h:[260,330]},
  {id:'PL4fGSI1pDJn5FhDrWnRp2NLzJCoPliNgT',n:'日本百大熱門音樂影片',d:YTC,b:'JP',h:[350,10]},
  {id:'PL3oW2tjiIxvQPy6WvFdbrFqvgPI9iROIM',n:'韓國流行 K-POP 2026',d:'今年的韓國流行音樂 · 每週更新',b:'K-POP',h:[280,320]}]},
 {k:'hot',n:'熱門歌曲',lists:[
  {id:'PL4fGSI1pDJn4eKyK8APGwl0S0wgyHvQyU',n:'台灣百大熱門音樂影片',d:YTC,b:'MV',h:[10,40]},
  {id:'PL4fGSI1pDJn6t3TXLGiiJdD-sZbrG3tG0',n:'本日熱播音樂影片 · 全球',d:'YouTube 官方日榜 · 每天更新',b:'今日',h:[40,0]},
  {id:'PLgzTt0k8mXzEk586ze4BjvDXR7c-TUSnx',n:'Spotify 全球 Top 50',d:'全球最多人聽的 50 首 · 每週更新',b:'全球',h:[160,200]},
  {id:'PLUD2d-pqyvT6_ztf31hx-5SsUUvY5UsQn',n:'抖音熱門歌曲',d:'短影音爆紅的中文歌 · 歌詞版',b:'抖音',h:[320,190]}]},
 {k:'rank',n:'排行榜歌曲',lists:[
  {id:'PL4fGSI1pDJn68Qgd3kW_hKrqMhxAHz62W',n:'台灣百大勁歌金曲',d:YTC,b:'TOP 100',h:[0,30]},
  {id:'PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i',n:'全球百大勁歌金曲',d:YTC,b:'全球',h:[210,250]},
  {id:'PL4fGSI1pDJn6O1LS0XSdF3RyO0Rq_LDeI',n:'美國百大勁歌金曲',d:YTC,b:'US',h:[230,350]},
  {id:'PL4fGSI1pDJn5kI81J1fYWK5eZRl1zJ5kM',n:'全球百大熱門音樂影片',d:YTC,b:'MV',h:[270,300]}]}
];
let plBusy=false;
function plFind(id){for(const c of PLS)for(const p of c.lists)if(p.id===id)return p}
function renderPl(){
  const k=PLS.some(c=>c.k===prefs.plTab)?prefs.plTab:'zh',cat=PLS.find(c=>c.k===k);
  $('#plTabs').innerHTML=PLS.map(c=>`<button data-k="${c.k}" aria-pressed="${c.k===k}">${c.n}</button>`).join('');
  $('#plList').innerHTML=cat.lists.map(p=>{const on=Q.length&&prefs.pl===p.id;return `<li class="${on?'on':''}"><button class="pl-main" data-id="${p.id}" data-op="play"><i style="background:linear-gradient(135deg,hsl(${p.h[0]} 75% 58%),hsl(${p.h[1]} 70% 38%))">${esc(p.b)}</i><span><b>${esc(p.n)}</b><small>${on?'正在聽 · ':''}${esc(p.d)}</small></span></button><button class="ib pl-add" data-id="${p.id}" data-op="add" aria-label="把「${esc(p.n)}」加到佇列"><svg><use href="#i-add"/></svg></button></li>`}).join('');
}
async function playList(p,replace,auto=true){
  if(plBusy)return toast('歌單還在讀取，請稍等');
  plBusy=true;closeS();toast(`讀取「${p.n}」…`);
  try{
    const ids=await listIds(p.id);
    if(!ids.length){toast('讀不到這個歌單，請稍後再試');return}
    const items=ids.map(it=>({id:it.id,title:it.title?decodeHTML(it.title):'',author:it.author||''}));
    const was=Q.length;if(replace){Q.length=0;cur=0}
    const start=Q.length;Q.push(...items);
    if(replace||!was){prefs.pl=p.id;savePrefs()}
    saveQ();renderQueue();fillTitles();
    if(replace||!was)load(start,auto);
    toast(!auto?`已載入「${p.n}」${items.length} 首，按播放就能聽`:replace||!was?`開始播放「${p.n}」，共 ${items.length} 首`:`已把「${p.n}」${items.length} 首加到佇列`);
  }finally{plBusy=false}
}
$('#plTabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;prefs.plTab=b.dataset.k;savePrefs();renderPl()};
$('#plList').onclick=e=>{const b=e.target.closest('[data-op]');if(!b)return;const p=plFind(b.dataset.id);if(p)playList(p,b.dataset.op==='play')};
$('#plBtn').onclick=()=>{renderPl();openS('pSheet')};
$('#plBtn2').onclick=()=>{renderPl();openS('pSheet')};
{const re=resetEmpty;resetEmpty=function(){re();prefs.pl='';savePrefs();$('#who').textContent='點右上角「歌單」挑一個開始聽'}}
if(!Q.length){$('#who').textContent='正在幫你載入華語排行榜…';renderLyr(null,'正在載入歌曲…');setTimeout(async()=>{if(Q.length)return;const p=PLS[0].lists[0],pre=await preList(p.id);if(Q.length)return;if(pre.length){pre.forEach(x=>Q.push({...x}));prefs.pl=p.id;savePrefs();saveQ();renderQueue();load(0,false);toast(`已載入「${p.n}」${pre.length} 首，按播放就能聽`)}else playList(p,true,false)},300)}

/* ---------- 舒眠倒數 ---------- */
{const SL=[0,15,30,45,60,90,'end'];
const b=document.createElement('button');b.className='ib';b.id='slBtn';b.setAttribute('aria-label','舒眠倒數');
b.innerHTML='<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z"/></svg><span class="badge" id="slLeft" hidden></span>';
$('.row').appendChild(b);
b.onclick=()=>{const i=SL.indexOf(sleep?sleepPick:0);const v=SL[(i+1)%SL.length];sleepPick=v;setSleep(v);tick();toast(!v?'舒眠倒數已關閉':v==='end'?'舒眠倒數：這首歌結束後停止':`舒眠倒數：${v} 分鐘後慢慢停止`)};
let fadeBase=null;
function tick(){const L=$('#slLeft');b.style.color=sleep?'#ffd77a':'';
  if(!sleep){L.hidden=true;if(fadeBase!=null){try{player.setVolume(fadeBase)}catch(e){}fadeBase=null}return}
  L.hidden=false;if(sleep==='end'){L.textContent='本首';return}
  const left=(sleep-Date.now())/1000;L.textContent=left>=60?Math.ceil(left/60)+'分':Math.max(0,Math.ceil(left))+'秒';
  if(left<=30&&ready){try{if(fadeBase==null)fadeBase=player.getVolume();player.setVolume(Math.round(fadeBase*Math.max(0,left)/30))}catch(e){}}}
setInterval(tick,500);}

/* ---------- 封面（V3：YouTube 播放器永遠完整可見，封面縮小放在歌名旁邊） ----------
   YouTube 規定播放器不能被蓋住、不能藏起來播放，所以不再用「封面蓋住影片」的切換模式。
   本機歌曲時 YouTube 已暫停，大封面才會顯示在影片位置（見 17.js 的 .vid.lc）。 */
{if(prefs.pip){prefs.pip=false;savePrefs()}
const st=document.createElement('style');st.textContent=`
.cov{position:absolute;inset:0;display:none;align-items:center;justify-content:center;overflow:hidden;background:#000;z-index:2}
.vid.lc .cov{display:flex}
.cov::before{content:"";position:absolute;inset:-30px;background:var(--bg) center/cover no-repeat;filter:blur(26px) brightness(.5)}
.cov img{position:relative;height:86%;aspect-ratio:1;object-fit:cover;border-radius:10px;box-shadow:0 14px 40px rgba(0,0,0,.65)}
.meta .mcov{width:54px;height:54px;flex:none;border-radius:9px;object-fit:cover;background:#222;box-shadow:0 6px 18px rgba(0,0,0,.45)}
.meta .mcov[hidden]{display:none}
.app[data-view=lyrics] .meta .mcov{width:42px;height:42px;border-radius:7px}`;
document.head.appendChild(st);
const vid=$('#vid'),cv=document.createElement('div');cv.className='cov';cv.innerHTML='<img alt="專輯封面">';vid.appendChild(cv);
const img=cv.querySelector('img');
const mini=document.createElement('img');mini.className='mcov';mini.id='miniCov';mini.alt='專輯封面';mini.hidden=true;
mini.onerror=()=>{mini.hidden=true};$('.meta').prepend(mini);
const artC=store.get('art',{});let artFor='';
async function art(it){
  if(artC[it.id]!==undefined)return artC[it.id];let url='';
  try{const q=queries(it.title||'',it.author||'')[0]||{},n=nz(q.track);
    const r=await fetch('https://itunes.apple.com/search?'+new URLSearchParams({term:[q.track,q.artist].filter(Boolean).join(' ')||it.title,entity:'song',limit:'8',country:'TW'}));
    const j=await r.json();const hit=n&&(j.results||[]).find(x=>{const t=nz(x.trackName);return t&&(t.includes(n)||n.includes(t))});
    if(hit&&hit.artworkUrl100)url=hit.artworkUrl100.replace(/\/\d+x\d+bb\./,'/600x600bb.');
  }catch(e){return ''}
  artC[it.id]=url;const k=Object.keys(artC);if(k.length>400)delete artC[k[0]];store.set('art',artC);return url;
}
const show=u=>{img.src=u;cv.style.setProperty('--bg',`url("${u}")`);
  /* 小封面：YouTube 的 hqdefault 有上下黑邊，改用沒有黑邊的 mqdefault */
  if(u){mini.hidden=false;mini.src=u.replace(/\/hqdefault\.jpg$/,'/mqdefault.jpg')}else mini.hidden=true};
async function upd(){const it=Q[cur];if(!it)return;const key=it.id+'|'+(it.title||'');if(key===artFor)return;artFor=key;
  show(thumb(it.id,'hqdefault'));if(!it.title)return;const u=await art(it);if(u&&Q[cur]===it)show(u);meta(it,u)}
function meta(it,u){if(!('mediaSession' in navigator))return;try{navigator.mediaSession.metadata=new MediaMetadata({title:it.st||it.title||'',artist:it.sa||it.author||'',artwork:[{src:u||thumb(it.id,'hqdefault'),sizes:'600x600'}]})}catch(e){}}
if('mediaSession' in navigator){const ms=navigator.mediaSession,h=(a,f)=>{try{ms.setActionHandler(a,f)}catch(e){}};
  h('play',()=>{if(ready)player.playVideo()});h('pause',()=>{if(ready)player.pauseVideo()});h('nexttrack',goNext);h('previoustrack',goPrev);}
/* 切到背景：不再強制 YouTube 繼續播放。YouTube 規定不能在背景播放它的內容（那是 YouTube Premium 的功能）；
   iOS 在背景暫停 YouTube 是正常的。本機音樂（HTML5 Audio）不受影響，可以背景播放。 */
setInterval(upd,800);}
