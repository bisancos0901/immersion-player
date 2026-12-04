/* ---------- 面板與設定 ---------- */
let openId=null;
function openS(id){if(openId)closeS();openId=id;$('#'+id).classList.add('open');$('#scrim').classList.add('on');if(id==='sSheet')renderStats();if(id==='qSheet')renderQueue();if(id==='oSheet'){renderOpts();const it=Q[cur];if(it&&!$('#lq').value)$('#lq').value=(queries(it.title||'',it.author||'').find(x=>x.q)?.q)||''}if(id==='aSheet')setTimeout(()=>$('#links').focus({preventScroll:true}),350)}
function closeS(){if(!openId)return;$('#'+openId).classList.remove('open');$('#scrim').classList.remove('on');openId=null}
$('#scrim').onclick=closeS;document.querySelectorAll('[data-close]').forEach(b=>b.onclick=closeS);
$('#queueBtn').onclick=()=>openS('qSheet');$('#statsBtn').onclick=()=>openS('sSheet');$('#moreBtn').onclick=()=>openS('oSheet');
const segs=(el,opts,val,fn)=>{el.innerHTML=opts.map(([v,l])=>`<button data-v="${v}" aria-pressed="${String(v)===String(val)}">${l}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(b)fn(b.dataset.v)}};
function setSleep(v){sleep=v==='end'?'end':+v?Date.now()+v*60000:0;$('#sleepLeft').textContent='';if(!sleep)sleepPick=0;renderOpts()}
function renderOpts(){
  segs($('#speedSeg'),[[.75,'0.75×'],[1,'1×'],[1.25,'1.25×'],[1.5,'1.5×']],prefs.rate,v=>{prefs.rate=+v;if(ready)player.setPlaybackRate(+v);savePrefs();renderOpts()});
  segs($('#sleepSeg'),[[0,'關閉'],[15,'15 分'],[30,'30 分'],[60,'60 分'],['end','這首結束']],sleep?sleepPick:0,v=>{sleepPick=v;setSleep(v);if(sleep)toast(v==='end'?'這首歌結束後停止':`${v} 分鐘後停止播放`)});
  $('#trBtn').setAttribute('aria-pressed',prefs.tr);$('#fsOut').textContent=['小','標準','大','特大'][prefs.fs+1];
}
function updOffset(){const o=offset();$('#offOut').textContent=Math.abs(o)<.05?'不調整':(o>0?'提前 ':'延後 ')+Math.abs(o).toFixed(1)+' 秒'}
const shiftOff=d=>{const id=Q[cur]?.id;if(!id)return;offs[id]=Math.round(((offs[id]||0)+d)*10)/10;if(!offs[id])delete offs[id];store.set('off',offs);updOffset();act=-2};
$('#offMinus').onclick=()=>shiftOff(.2);$('#offPlus').onclick=()=>shiftOff(-.2);
const applyFs=()=>{document.documentElement.style.setProperty('--fs',(mobile()?['22px','27px','32px','38px']:['26px','34px','42px','50px'])[prefs.fs+1]);renderOpts();setTimeout(()=>center(Math.max(0,act)),60)};
$('#fsMinus').onclick=()=>{prefs.fs=Math.max(-1,prefs.fs-1);savePrefs();applyFs()};$('#fsPlus').onclick=()=>{prefs.fs=Math.min(2,prefs.fs+1);savePrefs();applyFs()};
$('#trBtn').onclick=()=>{prefs.tr=!prefs.tr;savePrefs();ly.classList.toggle('notr',!prefs.tr);renderOpts()};
function setLyr(rec){const it=Q[cur];if(!it)return;lyrCache[it.id]=rec;saveLyr();lyrFor=it.id;applyLyr(it,rec);closeS()}
$('#lrcApply').onclick=()=>{const v=$('#lrcIn').value.trim();if(!v||!Q[cur])return toast('先貼上歌詞');if(!parseLRC(v))return toast('讀不到歌詞內容');setLyr({lrc:v,src:'手動貼上'});$('#lrcIn').value='';toast('已套用歌詞')};
async function lyrSearch(){
  const q=$('#lq').value.trim();if(!q)return;$('#lRes').innerHTML='<li class="note">搜尋中…</li>';
  try{const arr=(await lrclib({q})).filter(x=>x.syncedLyrics||x.plainLyrics).slice(0,12);
    $('#lRes').innerHTML=arr.length?arr.map((x,i)=>`<li><button data-i="${i}"><b>${esc(x.trackName)}</b><small>${esc(x.artistName)}${x.albumName?' · '+esc(x.albumName):''}</small><em>${fmt(x.duration)} · ${x.syncedLyrics?'同步':'純文字'}</em></button></li>`).join(''):'<li class="note">找不到，換個關鍵字試試（只打歌名常常比較準）</li>';
    $('#lRes').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=arr[+b.dataset.i];setLyr({lrc:x.syncedLyrics||x.plainLyrics,src:`LRCLIB · ${x.trackName} — ${x.artistName}`,tn:x.trackName,an:x.artistName});toast('已換成這份歌詞')};
  }catch(e){$('#lRes').innerHTML='<li class="note">連不上歌詞庫，稍後再試</li>'}
}
$('#lqBtn').onclick=lyrSearch;$('#lq').addEventListener('keydown',e=>{if(e.key==='Enter')lyrSearch()});

/* ---------- 按鈕與快速鍵 ---------- */
$('#playBtn').onclick=playPause;$('#nextBtn').onclick=goNext;$('#prevBtn').onclick=goPrev;
const RL={off:'不重複',all:'全部重複',one:'單曲重複'};
const syncModes=()=>{$('#shufBtn').classList.toggle('dim',!prefs.shuffle);const r=$('#repBtn');r.classList.toggle('dim',prefs.repeat==='off');r.querySelector('.badge')?.remove();if(prefs.repeat==='one')r.insertAdjacentHTML('beforeend','<span class="badge">1</span>');r.setAttribute('aria-label',RL[prefs.repeat])};
$('#shufBtn').onclick=()=>{prefs.shuffle=!prefs.shuffle;savePrefs();syncModes();toast(prefs.shuffle?'隨機播放：開':'隨機播放：關')};
$('#repBtn').onclick=()=>{prefs.repeat={off:'all',all:'one',one:'off'}[prefs.repeat];savePrefs();syncModes();toast(RL[prefs.repeat])};
function toggleLyr(){if(mobile()){app.dataset.view=app.dataset.view==='lyrics'?'cover':'lyrics';$('#lyrBtn').classList.toggle('dim',app.dataset.view!=='lyrics');if(app.dataset.view==='lyrics')setTimeout(()=>center(Math.max(0,act)),50)}else{prefs.lyr=!prefs.lyr;savePrefs();app.dataset.lyr=prefs.lyr?'on':'off';$('#lyrBtn').classList.toggle('dim',!prefs.lyr);if(prefs.lyr)setTimeout(()=>center(Math.max(0,act)),50)}}
$('#lyrBtn').onclick=toggleLyr;
const full=()=>{const d=document;const p=d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen?.();p?.catch?.(()=>toast('這個畫面不支援全螢幕'))};
$('#fullBtn').onclick=full;
addEventListener('keydown',e=>{
  if(e.target.closest('textarea,input:not([type=range])')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='Escape'&&openId){closeS();return}
  if(e.target.closest('input[type=range]')&&e.key.startsWith('Arrow'))return;
  const k=e.key.toLowerCase();
  if(k===' '&&!e.target.closest('button,a')){e.preventDefault();playPause()}
  else if(k==='arrowright'&&ready){player.seekTo(nowT()+5,true);lastRaw=-1}
  else if(k==='arrowleft'&&ready){player.seekTo(Math.max(0,nowT()-5),true);lastRaw=-1}
  else if(k==='arrowup'){e.preventDefault();setVol(prefs.vol+5)}
  else if(k==='arrowdown'){e.preventDefault();setVol(prefs.vol-5)}
  else if(k==='n')goNext();else if(k==='p')goPrev();else if(k==='l')toggleLyr();else if(k==='f')full();
});

/* ---------- 啟動 ---------- */
if(location.protocol==='file:')banner('直接打開檔案時 YouTube 會拒絕播放。請把這個檔案放到網址上開啟，例如 GitHub Pages。');
setVol(prefs.vol);syncModes();applyFs();ly.classList.toggle('notr',!prefs.tr);
app.dataset.lyr=prefs.lyr?'on':'off';$('#lyrBtn').classList.toggle('dim',mobile()?true:!prefs.lyr);
const qs=new URLSearchParams(location.search),shared=parseLinks([qs.get('v'),qs.get('list')&&'https://www.youtube.com/playlist?list='+qs.get('list'),qs.get('add')].filter(Boolean).join(' '));
if(Q.length){showTrack(Q[cur]);ensure(Q[cur].id,store.get('pos',0),false).catch(()=>{});fillTitles()}
else renderLyr(null,'貼上 YouTube Music 的連結，歌詞會自動跟上');
renderQueue();
if(shared.length)api().then(()=>addItems(shared,true)).catch(()=>{});
requestAnimationFrame(loop);
