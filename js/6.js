/* ---------- 封面滿版、MV 只露細邊 ---------- */
{const st=document.createElement('style');st.textContent=`
.vid .cov{left:-100%;width:97%}
.vid .cov img{height:90%}
.vid.covermode .cov{left:0;border-radius:0 8px 8px 0;box-shadow:6px 0 18px rgba(0,0,0,.55)}
.vid.covermode iframe,.vid.covermode #yt{left:97.6%!important;width:96%!important;inset:0 auto 0 97.6%!important;border-radius:8px 0 0 8px}`;
document.head.appendChild(st);}

/* ---------- 我的歌單 ---------- */
{const st=document.createElement('style');st.textContent=`
.mine-new{display:flex;gap:8px;margin:4px 0 12px}.mine-new[hidden]{display:none}.mine-new .field{flex:1}
.mine-songs{list-style:none;margin:0 0 8px 68px;padding:0;display:flex;flex-direction:column;gap:2px}
.mine-songs li{display:flex;align-items:center;gap:6px;font-size:14px;padding:4px 0}
.mine-songs li span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mine-songs li small{color:var(--mute)}
#mSheet .pl-main i,#pSheet .mine i{background:linear-gradient(135deg,#ff8a5c,#c0396b)}`;
document.head.appendChild(st);
const M=store.get('mine',[]);const saveM=()=>store.set('mine',M);
let target=store.get('mineTgt','q');if(target!=='q'&&!M.some(m=>m.id===target))target='q';
const byId=id=>M.find(m=>m.id===id);
function newList(name){name=(name||'').trim();if(!name){toast('請先輸入歌單名稱');return null}
  const m={id:'m'+Date.now().toString(36),n:name.slice(0,40),songs:[]};M.push(m);saveM();toast('已建立歌單「'+m.n+'」');return m}
function addTo(m,songs){let n=0;for(const x of songs){if(!x||!/^[\w-]{11}$/.test(x.id)||m.songs.some(s=>s.id===x.id))continue;m.songs.push({id:x.id,title:x.title||'',author:x.author||''});n++}
  saveM();toast(n?`已加到「${m.n}」${n} 首`:`「${m.n}」裡已經有這首了`);if($('#pSheet').classList.contains('open'))renderPl()}
async function linksToSongs(text){const out=[];for(const x of parseLinks(text)){if(x.l){toast('讀取歌單中…');for(const it of await listIds(x.l))out.push({id:it.id,title:it.title?decodeHTML(it.title):'',author:it.author||''})}else out.push({id:x.v})}return out}
async function fillMineTitles(m){let ch=false;for(const s of m.songs.filter(s=>!s.title).slice(0,40)){try{const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+s.id));if(r.ok){const j=await r.json();s.title=j.title;s.author=j.author_name;ch=true}}catch(e){break}}if(ch){saveM();if($('#pSheet').classList.contains('open'))renderPl()}}

/* 加入歌曲：選擇要加到哪裡 */
const box=document.createElement('div');
box.innerHTML='<h3 style="margin-top:4px">加到哪裡</h3><div class="seg" id="tgtSeg"></div><div class="mine-new" id="tgtNew" hidden><input class="field" id="tgtName" placeholder="新歌單名稱，例如：開車聽" maxlength="40" enterkeyhint="done"><button class="btn solid" id="tgtMake">建立</button></div>';
const aS=$('#aSheet');aS.insertBefore(box,aS.querySelector('.sh').nextSibling);
function renderTgt(){
  $('#tgtSeg').innerHTML=`<button data-t="q" aria-pressed="${target==='q'}">播放佇列</button>`+M.map(m=>`<button data-t="${m.id}" aria-pressed="${target===m.id}">${esc(m.n)}</button>`).join('')+'<button data-t="new">＋ 新歌單</button>';
  const m=byId(target);$('#addQ').textContent=m?`加到「${m.n}」`:'加到佇列';
}
$('#tgtSeg').onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.t==='new'){$('#tgtNew').hidden=false;$('#tgtName').focus();return}
  target=b.dataset.t;store.set('mineTgt',target);renderTgt()};
const make=()=>{const m=newList($('#tgtName').value);if(!m)return;$('#tgtName').value='';$('#tgtNew').hidden=true;target=m.id;store.set('mineTgt',target);renderTgt()};
$('#tgtMake').onclick=make;$('#tgtName').addEventListener('keydown',e=>{if(e.key==='Enter')make()});
document.addEventListener('click',async e=>{const m=byId(target);if(!m)return;
  const r=e.target.closest('#sRes button.yt');
  if(r){e.stopPropagation();e.preventDefault();const id=(r.querySelector('img')?.src.match(/\/vi\/([\w-]{11})\//)||[])[1];
    addTo(m,[{id,title:r.querySelector('b')?.textContent||'',author:(r.querySelector('small')?.textContent||'').replace(/\s*·.*$/,'')}]);return}
  if(e.target.closest('#addQ')){e.stopPropagation();e.preventDefault();const v=$('#links').value;$('#links').value='';
    const songs=await linksToSongs(v);if(!songs.length)return toast('看不懂這些連結，請貼 YouTube 或 YouTube Music 的網址');addTo(m,songs);fillMineTitles(m)}
},true);
const obs=new MutationObserver(()=>{if(byId(target))$('#sRes').querySelectorAll('small').forEach(s=>{s.textContent=s.textContent.replace('點一下加入佇列','點一下加到「'+byId(target).n+'」')})});
obs.observe($('#sRes'),{childList:true});
const oOpen=openS;openS=function(id){if(id==='aSheet'||id==='srSheet')renderTgt();return oOpen.apply(this,arguments)};

/* 歌單：我的歌單分頁 */
let openList=null;
const oRender=renderPl;
renderPl=function(){oRender();
  const tabs=$('#plTabs'),mine=prefs.plTab==='mine';
  tabs.insertAdjacentHTML('afterbegin',`<button data-k="mine" aria-pressed="${mine}">我的歌單</button>`);
  if(!mine)return;tabs.querySelectorAll('button:not([data-k=mine])').forEach(b=>b.setAttribute('aria-pressed','false'));
  $('#plList').innerHTML=`<li style="display:block"><div class="mine-new"><input class="field" id="plName" placeholder="新歌單名稱" maxlength="40" enterkeyhint="done"><button class="btn solid" id="plMake">建立歌單</button></div></li>`+
   (M.length?M.map(m=>{const on=Q.length&&prefs.pl===m.id;return `<li class="mine ${on?'on':''}" style="flex-wrap:wrap"><button class="pl-main" data-m="${m.id}" data-mop="play"><i>${esc(m.n.slice(0,2))}</i><span><b>${esc(m.n)}</b><small>${on?'正在聽 · ':''}${m.songs.length} 首 · 點一下播放</small></span></button>
     <button class="ib" data-m="${m.id}" data-mop="edit" aria-label="管理「${esc(m.n)}」"><svg><use href="#i-more"/></svg></button>
     <button class="ib pl-add" data-m="${m.id}" data-mop="add" aria-label="把「${esc(m.n)}」加到佇列"><svg><use href="#i-add"/></svg></button>
     ${openList===m.id?`<ul class="mine-songs" style="flex-basis:100%">${m.songs.map((s,i)=>`<li><span>${esc(s.title||'載入中…')} <small>${esc(s.author||'')}</small></span><button class="ib" data-m="${m.id}" data-mop="up" data-i="${i}" aria-label="上移"><svg><use href="#i-up"/></svg></button><button class="ib" data-m="${m.id}" data-mop="rm" data-i="${i}" aria-label="移除"><svg><use href="#i-x"/></svg></button></li>`).join('')||'<li class="note">還沒有歌。到「加入歌曲」選這個歌單再加歌。</li>'}
       <li><button class="btn" data-m="${m.id}" data-mop="ren">改名</button> <button class="btn" data-m="${m.id}" data-mop="del">刪除歌單</button></li></ul>`:''}</li>`}).join(''):'<li class="note" style="display:block;padding:8px">還沒有自己的歌單。輸入名稱按「建立歌單」，再到「加入歌曲」把歌加進去。</li>');
  const mk=()=>{if(newList($('#plName').value))renderPl()};$('#plMake').onclick=mk;$('#plName').onkeydown=e=>{if(e.key==='Enter')mk()};
};
let delArm=0;
$('#plList').addEventListener('click',e=>{const b=e.target.closest('[data-mop]');if(!b)return;e.stopPropagation();
  const m=byId(b.dataset.m);if(!m)return;const op=b.dataset.mop,i=+b.dataset.i;
  if(op==='play'||op==='add'){if(!m.songs.length)return toast('這個歌單還沒有歌');
    const items=m.songs.map(s=>({...s}));
    if(op==='play'){Q.length=0;cur=0;Q.push(...items);prefs.pl=m.id;savePrefs();saveQ();renderQueue();closeS();load(0,true);toast(`開始播放「${m.n}」，共 ${items.length} 首`)}
    else{const was=Q.length;Q.push(...items);saveQ();renderQueue();if(!was)load(0,true);toast(`已把「${m.n}」${items.length} 首加到佇列`)}
    fillTitles();return}
  if(op==='edit'){openList=openList===m.id?null:m.id;renderPl();fillMineTitles(m);return}
  if(op==='rm'){m.songs.splice(i,1);saveM();renderPl();return}
  if(op==='up'){if(i>0){[m.songs[i-1],m.songs[i]]=[m.songs[i],m.songs[i-1]];saveM();renderPl()}return}
  if(op==='ren'){const n=prompt('新的歌單名稱',m.n);if(n&&n.trim()){m.n=n.trim().slice(0,40);saveM();renderPl()}return}
  if(op==='del'){if(Date.now()-delArm<3000){M.splice(M.indexOf(m),1);saveM();if(target===m.id){target='q';store.set('mineTgt','q')}openList=null;renderPl();toast('已刪除歌單')}else{delArm=Date.now();b.textContent='再按一次確認';setTimeout(()=>{if(b.isConnected)b.textContent='刪除歌單'},3000)}}
},true);

/* 播放畫面：把目前這首加到我的歌單 */
const hb=document.createElement('button');hb.className='ib';hb.id='mineBtn';hb.setAttribute('aria-label','加到我的歌單');
hb.innerHTML='<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>';
$('.row').insertBefore(hb,$('.row').firstChild);
const ms=document.createElement('aside');ms.className='sheet';ms.id='mSheet';ms.setAttribute('aria-label','加到我的歌單');
ms.innerHTML='<div class="sh"><h2>加到我的歌單</h2><button class="ib" data-close aria-label="關閉"><svg><use href="#i-x"/></svg></button></div><p class="note" id="mSong"></p><ul class="pl" id="mList"></ul><h3>建立新歌單</h3><div class="mine-new"><input class="field" id="mName" placeholder="新歌單名稱" maxlength="40" enterkeyhint="done"><button class="btn solid" id="mMake">建立並加入</button></div>';
$('#toast').before(ms);ms.querySelector('[data-close]').onclick=()=>closeS();
const curSong=()=>{const it=Q[cur];return it?{id:it.id,title:it.st||it.title||'',author:it.sa||it.author||''}:null};
hb.onclick=()=>{const s=curSong();if(!s)return toast('還沒有正在播放的歌');
  $('#mSong').textContent='這首：'+(s.title||'目前的歌');
  $('#mList').innerHTML=M.length?M.map(m=>`<li><button class="pl-main" data-m="${m.id}"><i>${esc(m.n.slice(0,2))}</i><span><b>${esc(m.n)}</b><small>${m.songs.length} 首${m.songs.some(x=>x.id===s.id)?' · 已經有這首':''}</small></span></button></li>`).join(''):'<li class="note">還沒有歌單，在下面建立一個。</li>';
  openS('mSheet')};
$('#mList').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;const m=byId(b.dataset.m),s=curSong();if(m&&s){addTo(m,[s]);closeS()}};
const mm=()=>{const s=curSong();const m=newList($('#mName').value);if(!m)return;$('#mName').value='';if(s)addTo(m,[s]);closeS()};
$('#mMake').onclick=mm;$('#mName').addEventListener('keydown',e=>{if(e.key==='Enter')mm()});
}
