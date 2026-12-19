const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('immyt.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('immyt.'+k,JSON.stringify(v))}catch(e){}}};
const prefs=Object.assign({vol:80,fs:0,tr:true,shuffle:false,repeat:'all',lyr:true,rate:1,key:''},store.get('prefs',{}));
const savePrefs=()=>store.set('prefs',prefs);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile=()=>matchMedia('(max-width:899px)').matches;
const fmt=s=>{if(!isFinite(s)||s<0)s=0;s=Math.floor(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const app=$('#app'),ly=$('#ly'),lyin=$('#lyin');
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2800)};
const banner=m=>{const b=$('#banner');b.textContent=m;b.classList.add('on')};
const thumb=(id,q='mqdefault')=>/^lc_/.test(id)?(window.IMM_LOCAL?IMM_LOCAL.cover(id):''):`https://i.ytimg.com/vi/${id}/${q}.jpg`;
const decodeHTML=s=>new DOMParser().parseFromString(String(s),'text/html').documentElement.textContent;

/* ---------- 連結解析 ---------- */
function parseLinks(text){
  const out=[];
  for(const raw of text.split(/[\s,，]+/)){
    if(!raw)continue;let v=null,l=null;
    try{const u=new URL(/^https?:/i.test(raw)?raw:'https://'+raw);const h=u.hostname.replace(/^(www|m)\./,'');
      if(h==='youtu.be')v=u.pathname.slice(1,12);
      else if(h==='youtube.com'||h.endsWith('.youtube.com')||h==='youtube-nocookie.com'){
        v=u.searchParams.get('v');l=u.searchParams.get('list');
        const m=u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/);if(m)v=m[1];
        const b=u.pathname.match(/^\/browse\/VL([\w-]+)/);if(b)l=b[1];
      }}catch(e){}
    if(!v&&!l&&/^[\w-]{11}$/.test(raw))v=raw;
    if(!v&&!l&&/^(PL|OLAK5uy_|UU|FL|LL)[\w-]{10,}$/.test(raw))l=raw;
    if(v&&!/^[\w-]{11}$/.test(v))v=null;
    if(l&&/^RD/.test(l))l=null;
    if(v||l)out.push({v,l});
  }
  return out;
}

/* ---------- YouTube 播放器 ---------- */
let player=null,ready=false,yts=-1,lastRaw=0,lastAt=0,apiP=null;
function api(){
  if(apiP)return apiP;
  apiP=new Promise((res,rej)=>{
    if(window.YT&&YT.Player)return res();
    window.onYouTubeIframeAPIReady=()=>res();
    const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>rej();document.head.appendChild(s);
    setTimeout(()=>rej(),15000);
  });
  apiP.catch(()=>banner('連不上 YouTube。請確認網路，或改用網址開啟這個頁面（例如 GitHub Pages）。'));
  return apiP;
}
function makePlayer(id,start,autoplay){
  return api().then(()=>new Promise(res=>{
    $('#ph')?.remove();const d=document.createElement('div');d.id='yt';$('#vid').appendChild(d);
    player=new YT.Player('yt',{videoId:id,playerVars:{playsinline:1,controls:prefs.pip?1:0,rel:0,iv_load_policy:3,disablekb:1,fs:prefs.pip?1:0,start:Math.floor(start||0),autoplay:autoplay?1:0,origin:location.origin},
      events:{onReady:()=>{ready=true;player.setVolume(prefs.vol);if(prefs.rate!==1)player.setPlaybackRate(prefs.rate);if(autoplay)player.playVideo();res()},onStateChange:onState,onError:onErr}});
  }));
}
const playing=()=>yts===1;
function nowT(){
  if(!ready)return 0;const t=player.getCurrentTime()||0,n=performance.now();
  if(t!==lastRaw){lastRaw=t;lastAt=n}
  return playing()?t+Math.min(.8,(n-lastAt)/1000*prefs.rate):t;
}
function onState(e){
  yts=e.data;syncPlay();
  if(yts===1||yts===5||yts===3)fillFromPlayer();
  if(yts===0)ended();
}
function onErr(e){
  const it=Q[cur];if(!it)return;
  if([100,101,150,2,5].includes(e.data)){
    it.bad=true;saveQ();renderQueue();
    toast(e.data===100?'這部影片不存在或已移除，跳到下一首':'這首的上傳者不允許在其他網站播放，跳到下一首');
    if(Q.some(x=>!x.bad))setTimeout(goNext,1400);
  }
}
function syncPlay(){
  const p=!playing();$('#playBtn use').setAttribute('href',p?'#i-play':'#i-pause');$('#playBtn').setAttribute('aria-label',p?'播放':'暫停');
}

/* ---------- 佇列 ---------- */
const Q=store.get('q',[]).filter(x=>x&&(/^[\w-]{11}$/.test(x.id)||/^lc_[\w-]{6,}$/.test(x.id)));let cur=Math.min(store.get('cur',0),Q.length-1);
const saveQ=()=>{store.set('q',Q.map(({id,title,author,bad,st,sa})=>({id,title,author,bad,st,sa})));store.set('cur',cur)};
let makeP=null;
const ensure=(id,start,autoplay)=>makeP||(makeP=makePlayer(/^lc_/.test(id||'')?'':id,start,autoplay));
function load(i,play,start){
  if(!Q.length)return;cur=(i+Q.length)%Q.length;const it=Q[cur];lyrFor=null;listened=0;counted=false;/* 先叫 YouTube 開始載入，再更新畫面（歌名、歌詞、佇列），出聲比較快 */if(ready){if(play)player.loadVideoById({videoId:it.id,startSeconds:start||0});else player.cueVideoById({videoId:it.id,startSeconds:start||0});saveQ();showTrack(it);renderQueue();return}saveQ();showTrack(it);renderQueue();
  if(!ready){const first=!makeP;ensure(it.id,start,play).then(()=>{if(!first||Q[cur]!==it){if(play)player.loadVideoById({videoId:Q[cur].id,startSeconds:start||0});else player.cueVideoById({videoId:Q[cur].id,startSeconds:start||0})}if(play)setTimeout(()=>{if(yts!==1&&yts!==3)toast('手機上如果沒有聲音，點一下影片開始播放')},1800)}).catch(()=>{});return}
  if(play)player.loadVideoById({videoId:it.id,startSeconds:start||0});else player.cueVideoById({videoId:it.id,startSeconds:start||0});
}
function showTrack(it){
  $('#ttl').textContent=it.st||it.title||'載入中…';$('#who').textContent=it.sa||it.author||'YouTube';
  document.title=(it.st||it.title||'Immersive music')+' · Immersive music';$('#ytOpen').href='https://music.youtube.com/watch?v='+it.id;
  setBg(it.id);updOffset();loadLyrics(it);
}
function fillFromPlayer(){
  const it=Q[cur];if(!it||!ready)return;let d;try{d=player.getVideoData()}catch(e){}
  if(!d||d.video_id!==it.id||!d.title)return;
  if(it.title!==d.title||it.author!==d.author){it.title=d.title;it.author=d.author;saveQ();$('#ttl').textContent=it.st||it.title;$('#who').textContent=it.sa||it.author;renderQueue()}
  if(lyrFor!==it.id&&lyrBusy!==it.id)loadLyrics(it);
}
function nextIdx(dir){
  const ok=Q.map((x,i)=>i).filter(i=>!Q[i].bad);if(!ok.length)return -1;
  if(prefs.shuffle&&ok.length>1){let j;do j=ok[Math.floor(Math.random()*ok.length)];while(j===cur);return j}
  let j=cur;for(let n=0;n<Q.length;n++){j+=dir;if(j>=Q.length||j<0){if(prefs.repeat!=='all')return -1;j=(j+Q.length)%Q.length}if(!Q[j].bad)return j}return -1;
}
const playPause=()=>{if(!Q.length){openS('aSheet');return}if(!makeP){load(cur<0?0:cur,true,store.get('pos',0));return}if(!ready){makeP.then(()=>player.playVideo());return}if(playing())player.pauseVideo();else player.playVideo()};
const goNext=()=>{const j=nextIdx(1);if(j<0){if(ready){player.pauseVideo();player.seekTo(0,true)}}else load(j,true)};
const goPrev=()=>{if(ready&&nowT()>3){player.seekTo(0,true);return}const j=nextIdx(-1);load(j<0?cur:j,true)};
function ended(){if(sleep==='end'){setSleep(0);toast('睡眠定時器：已停止播放');return}if(prefs.repeat==='one'){player.seekTo(0,true);player.playVideo();return}goNext()}

function renderQueue(){
  $('#qCount').textContent=Q.length?Q.length+' 首':'';
  $('#qList').innerHTML=Q.length?Q.map((t,i)=>`<li class="${i===cur?'cur':''} ${t.bad?'bad':''}" data-i="${i}"><img src="${thumb(t.id,'default')}" alt="" loading="lazy"><div><b>${esc(t.st||t.title||(t.nt?'YouTube 影片':'載入中…'))}</b><small>${esc(t.bad?'無法在這裡播放':(t.sa||t.author||'YouTube'))}</small></div><div class="ops"><button class="ib" data-op="up" aria-label="上移"><svg><use href="#i-up"/></svg></button><button class="ib" data-op="down" aria-label="下移"><svg><use href="#i-down"/></svg></button><button class="ib" data-op="rm" aria-label="移除"><svg><use href="#i-x"/></svg></button></div></li>`).join(''):'<p class="note">佇列是空的。</p>';
}
$('#qList').addEventListener('click',e=>{
  const li=e.target.closest('li');if(!li)return;const i=+li.dataset.i,op=e.target.closest('[data-op]')?.dataset.op;
  if(!op){Q[i].bad=false;load(i,true);return}
  if(op==='rm'){Q.splice(i,1);if(!Q.length){cur=0;if(ready)player.stopVideo();resetEmpty()}else if(i===cur)load(Math.min(i,Q.length-1),playing());else if(i<cur)cur--}
  else{const j=op==='up'?i-1:i+1;if(j<0||j>=Q.length)return;[Q[i],Q[j]]=[Q[j],Q[i]];if(cur===i)cur=j;else if(cur===j)cur=i}
  saveQ();renderQueue();
});
let clearArmQ=0;$('#clearQ').onclick=e=>{if(Date.now()-clearArmQ<3000){Q.length=0;cur=0;saveQ();if(ready)player.stopVideo();resetEmpty();renderQueue();e.target.textContent='清空佇列'}else{clearArmQ=Date.now();e.target.textContent='再按一次確認';setTimeout(()=>e.target.textContent='清空佇列',3000)}};
function resetEmpty(){$('#ttl').textContent='還沒有歌曲';$('#who').textContent='按右上角「加入歌曲」';lyin.innerHTML='';setBg(null)}

/* ---------- 補標題（oEmbed） ---------- */
let titling=false;
async function fillTitles(){
  if(titling)return;titling=true;
  for(const it of Q.filter(x=>!x.title&&!x.nt).slice(0,60)){
    try{const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+it.id));
      if(r.ok){const j=await r.json();it.title=j.title;it.author=j.author_name;if(it===Q[cur])showTrack(it)}else if(r.status===401||r.status===404){it.nt=true}}catch(e){break}
  }
  titling=false;saveQ();renderQueue();
}
