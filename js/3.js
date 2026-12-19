/* ---------- 歌詞顯示 ---------- */
let act=-1,lineEls=[],gapEls=[],freeUntil=0,curL=null;
function renderLyr(L,msg,canFix){
  curL=L;act=-1;lineEls=[];gapEls=[];ly.classList.remove('plain','free');ly.scrollTop=0;
  if(!L){lyin.innerHTML=`<div class="none"><p>${esc(msg||'')}</p>${canFix?'<button class="btn solid" id="fixBtn">搜尋或貼上歌詞</button><small>標題太特別時常配不到，換個關鍵字試試</small>':''}</div>`;
    $('#fixBtn')&&($('#fixBtn').onclick=()=>{openS('oSheet');setTimeout(()=>$('#lq').focus(),350)});return}
  ly.classList.toggle('plain',!L.synced);
  lyin.innerHTML=L.lines.map((l,i)=>{
    const p=L.lines[i-1],gap=L.synced&&(i===0?l.t>8:(l.t-(p.words.at(-1)?.e??p.t))>8);
    return (gap?`<div class="gap" data-g="${i}"><i></i><i></i><i></i></div>`:'')+`<p class="ln" data-i="${i}"><span>${l.words.map(w=>`<span class="w">${esc(w.text)}</span>`).join('')}</span>${l.tr?`<span class="tr">${esc(l.tr)}</span>`:''}</p>`;
  }).join('')+(lyrSrc?`<p class="src">歌詞來源：${esc(lyrSrc)}</p>`:'');
  lineEls=[...lyin.querySelectorAll('.ln')];lineEls.forEach(el=>el.ws=[...el.querySelectorAll('.w')]);
  gapEls=[...lyin.querySelectorAll('.gap')];
}
function center(i){const el=lineEls[i];if(!el)return;ly.scrollTo({top:el.offsetTop-ly.clientHeight*.36,behavior:reduced?'auto':'smooth'})}
const goFree=()=>{freeUntil=performance.now()+3500;ly.classList.add('free')};
ly.addEventListener('wheel',goFree,{passive:true});ly.addEventListener('touchmove',goFree,{passive:true});
lyin.addEventListener('click',e=>{const p=e.target.closest('.ln');if(!p||!curL||!curL.synced||!ready)return;player.seekTo(Math.max(0,curL.lines[+p.dataset.i].t-offset()+.02),true);lastRaw=-1;ly.classList.remove('free');if(!playing())player.playVideo()});
const offs=store.get('off',{});const offset=()=>offs[Q[cur]?.id]||0;
function tickLyrics(now,t0){
  if(!curL||!curL.synced)return;const L=curL.lines,t=t0+offset();
  let lo=0,hi=L.length-1,i=-1;while(lo<=hi){const m=(lo+hi)>>1;if(L[m].t<=t){i=m;lo=m+1}else hi=m-1}
  if(i!==act){
    if(lineEls[act]){lineEls[act].classList.remove('on');lineEls[act].ws.forEach(w=>{w._p=1;w.style.setProperty('--p',1)})}
    act=i;if(lineEls[i])lineEls[i].classList.add('on');
    if(!ly.classList.contains('free'))center(Math.max(0,i));
  }
  if(i>=0){const l=L[i];lineEls[i].ws.forEach((el,k)=>{const w=l.words[k],v=w.e>w.t?Math.round(Math.max(0,Math.min(1,(t-w.t)/(w.e-w.t)))*1000)/1000:1;if(el._p!==v){el._p=v;el.style.setProperty('--p',v)}})}
  for(const g of gapEls){const n=+g.dataset.g,p=L[n-1],st=p?(p.words.at(-1)?.e??p.end):0;g.classList.toggle('on',t>st+.5&&t<L[n].t-.3)}
  if(ly.classList.contains('free')&&now>freeUntil){ly.classList.remove('free');center(Math.max(0,act))}
}

/* ---------- 背景：影片縮圖流動 ---------- */
const bg=$('#bg'),bx=bg.getContext('2d');let imgA=null,imgB=null,fade0=0,T=0,lastF=performance.now(),lastBg=0;
const sizeBg=()=>{bg.width=Math.max(40,Math.round(innerWidth/9));bg.height=Math.max(40,Math.round(innerHeight/9))};sizeBg();addEventListener('resize',sizeBg);
function setBg(id){if(imgA&&id&&imgA.dataset?.id===id)return;imgB=imgA;imgA=null;fade0=performance.now();if(!id)return;const im=new Image();im.dataset.id=id;im.src=thumb(id,'hqdefault');imgA=im}
function layer(im,a,w,h){
  if(!im||!im.complete||!im.naturalWidth||a<=0)return;const m=Math.max(w,h);
  for(let k=0;k<3;k++){bx.save();bx.globalAlpha=a*(k?.55:1);
    bx.translate(w*(.5+.32*Math.sin(T*.11+k*2.1)),h*(.5+.32*Math.cos(T*.09+k*1.7)));bx.rotate(T*.05*(k%2?-1:1)+k*1.3);
    const s=m*(1.5-k*.25);bx.drawImage(im,0,im.naturalHeight*.125,im.naturalWidth,im.naturalHeight*.75,-s/2,-s*.28,s,s*.5625);bx.restore()}
}
function drawBg(now){
  const dt=Math.min(.1,(now-lastF)/1000);lastF=now;if(!reduced)T+=playing()?dt:dt*.25;
  const w=bg.width,h=bg.height,a=Math.min(1,(now-fade0)/1400);
  bx.globalAlpha=1;bx.fillStyle='#1b1b22';bx.fillRect(0,0,w,h);
  layer(imgB,1-a,w,h);layer(imgA,a,w,h);
}

/* ---------- 主迴圈 ---------- */
let dragging=false,sleep=0,sleepPick=0,lastLoop=performance.now(),saveAt=0;
const pos=$('#pos'),vol=$('#vol');
const stats=Object.assign({days:{},tracks:{}},store.get('stats',{}));let listened=0,counted=false;
const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
/* 順暢度：只在數值真的變了才改畫面（iPhone 每改一次都要重排版）；背景流動圖慢慢動就好，被正在播放頁蓋住、或正在滑動／動畫時先停，讓手勢和 YouTube 有足夠的效能 */const curEl=$('#cur'),leftEl=$('#left');const bgCalm=()=>(window.immCalmUntil||0)>Date.now()||document.body.classList.contains('np3on');function loop(now){
  const dt=Math.min(1,(now-lastLoop)/1000);lastLoop=now;
  if(!bgCalm()&&(now-lastBg>(playing()?100:250)||(now-fade0<1500&&now-lastBg>50))){drawBg(now);lastBg=now}
  const t=nowT();let d=0;try{d=ready?player.getDuration():0}catch(e){}
  if(!dragging&&d>0){const p=Math.min(1,t/d),pv=Math.round(p*1000),pp=(p*100).toFixed(1)+'%',c=fmt(t),l='-'+fmt(d-t);if(+pos.value!==pv)pos.value=pv;if(pos.style.getPropertyValue('--p')!==pp)pos.style.setProperty('--p',pp);if(curEl.textContent!==c)curEl.textContent=c;if(leftEl.textContent!==l)leftEl.textContent=l}
  tickLyrics(now,t);
  if(playing()&&Q[cur]){
    const it=Q[cur],s=stats.tracks[it.id]||(stats.tracks[it.id]={title:it.title,author:it.author,sec:0,plays:0});
    s.title=it.st||it.title||s.title;s.author=it.sa||it.author||s.author;s.sec+=dt;listened+=dt;const dk=dayKey();stats.days[dk]=(stats.days[dk]||0)+dt;
    if(!counted&&(listened>30||(d&&listened>d*.5))){counted=true;s.plays++}
    if(now-saveAt>5000){saveAt=now;store.set('stats',stats);store.set('pos',t)}
  }
  if(typeof sleep==='number'&&sleep&&Date.now()>=sleep){if(ready)player.pauseVideo();setSleep(0);toast('睡眠定時器：已停止播放')}
  if(sleep&&openId==='oSheet')$('#sleepLeft').textContent=sleep==='end'?'· 這首結束後停止':'· 剩 '+fmt((sleep-Date.now())/1000);
  requestAnimationFrame(loop);
}
pos.addEventListener('input',()=>{dragging=true;let d=0;try{d=player.getDuration()}catch(e){}pos.style.setProperty('--p',pos.value/10+'%');$('#cur').textContent=fmt(pos.value/1000*d)});
pos.addEventListener('change',()=>{if(ready){player.seekTo(pos.value/1000*player.getDuration(),true);lastRaw=-1}dragging=false});
const setVol=v=>{v=Math.max(0,Math.min(100,Math.round(v)));prefs.vol=v;savePrefs();vol.value=v;vol.style.setProperty('--p',v+'%');if(ready){player.setVolume(v);if(v)player.unMute()}$('#muteBtn use').setAttribute('href',v?'#i-vol':'#i-mute')};
vol.addEventListener('input',()=>setVol(+vol.value));
$('#muteBtn').onclick=()=>{if(!ready)return;const m=!player.isMuted();m?player.mute():player.unMute();$('#muteBtn use').setAttribute('href',m?'#i-mute':'#i-vol')};

/* ---------- 統計 ---------- */
const mins=s=>s<60?Math.round(s)+' 秒':Math.round(s/60)+' 分鐘';
function renderStats(){
  store.set('stats',stats);
  const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push({lab:i?'週'+'日一二三四五六'[d.getDay()]:'今天',s:stats.days[dayKey(d)]||0})}
  const mx=Math.max(60,...days.map(d=>d.s)),wk=days.reduce((a,d)=>a+d.s,0),today=days[6].s;
  const top=Object.entries(stats.tracks).sort((a,b)=>b[1].sec-a[1].sec).slice(0,5);
  $('#statsBody').innerHTML=`<h3>今天</h3><div class="big-n">${today<60?Math.round(today):Math.round(today/60)}<small>${today<60?'秒':'分鐘'}</small></div>
  <h3>近 7 天 · 共 ${mins(wk)}</h3><div class="bars">${days.map((d,i)=>`<div class="${i===6?'today':''}" title="${esc(mins(d.s))}"><span style="height:${(d.s/mx*100).toFixed(1)}%"></span>${d.lab}</div>`).join('')}</div>
  <h3>最常聽</h3>${top.length?`<ol class="top5">${top.map(([id,t])=>`<li><div><b>${esc(t.title||id)}</b><small>${esc(t.author||'')}</small></div><em>${mins(t.sec)} · ${t.plays} 次</em></li>`).join('')}</ol>`:'<p class="note">播放一陣子之後，這裡會列出你最常聽的歌。</p>'}`;
}
let clearArm=0;$('#clearStats').onclick=e=>{if(Date.now()-clearArm<3000){stats.days={};stats.tracks={};store.set('stats',stats);renderStats();e.target.textContent='清除統計';toast('統計已清除')}else{clearArm=Date.now();e.target.textContent='再按一次確認清除';setTimeout(()=>e.target.textContent='清除統計',3000)}};

