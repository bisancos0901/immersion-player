const KEY=()=>prefs.key||(/^AIza/.test(window.YTKEY||'')?window.YTKEY:'');
/* ---------- 加入歌曲 ---------- */
let LISTS=null;
async function preList(list){
  if(!LISTS){try{const r=await fetch('data/lists.json?t='+Math.floor(Date.now()/36e5));LISTS=r.ok?await r.json():{}}catch(e){LISTS={}}}
  return LISTS[list]||[];
}
async function listIds(list){
  if(KEY()){
    const ids=[];let tok='';
    for(let p=0;p<4;p++){
      const r=await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${encodeURIComponent(list)}&key=${encodeURIComponent(KEY())}${tok?'&pageToken='+tok:''}`);
      if(!r.ok)break;const j=await r.json();
      for(const x of j.items||[]){const id=x.snippet?.resourceId?.videoId;if(id)ids.push({id,title:x.snippet.title,author:(x.snippet.videoOwnerChannelTitle||'').replace(/\s*-\s*Topic$/,'')})}
      tok=j.nextPageToken;if(!tok)break;
    }
    if(ids.length)return ids;
  }
  await ensure(Q[cur]?.id,store.get('pos',0),false).catch(()=>{});
  if(!ready)return (await preList(list)).map(x=>({...x}));
  const keep=Q[cur]&&yts!==-1?{id:Q[cur].id,t:nowT(),was:playing()}:null;
  let ids=[];listUntil=Infinity;
  for(const index of [0,1,2,4]){
    player.cuePlaylist({list,listType:'playlist',index});
    ids=await new Promise(res=>{let n=0;const iv=setInterval(()=>{const a=player.getPlaylist&&player.getPlaylist();if(a&&a.length||++n>(index?15:30)){clearInterval(iv);res(a||[])}},200)});
    if(ids.length)break;
  }
  if(keep){if(keep.was)player.loadVideoById({videoId:keep.id,startSeconds:keep.t});else player.cueVideoById({videoId:keep.id,startSeconds:keep.t})}
  listUntil=Date.now()+1500;
  if(!ids.length)return (await preList(list)).map(x=>({...x}));
  return ids.map(id=>({id}));
}
let listUntil=0;{const oe=onErr;onErr=function(e){if(Date.now()<listUntil){let v='';try{v=player.getVideoData().video_id}catch(_){}if(!v||v!==Q[cur]?.id)return}return oe.call(this,e)}}
async function addItems(items,now){
  if(!items.length){toast('看不懂這些連結，請貼 YouTube 或 YouTube Music 的網址');return}
  const before=Q.length;let first=null;
  for(const x of items){
    if(x.l){toast('讀取歌單中…');const ids=await listIds(x.l);if(!ids.length){toast('讀不到這個歌單，可能是私人歌單');continue}
      let start=Q.length;for(const it of ids){Q.push({id:it.id,title:it.title?decodeHTML(it.title):'',author:it.author||''})}
      if(first==null)first=x.v?Math.max(start,Q.findIndex((q,i)=>i>=start&&q.id===x.v)):start;}
    else{Q.push({id:x.v,title:'',author:''});if(first==null)first=Q.length-1}
  }
  const n=Q.length-before;saveQ();renderQueue();fillTitles();
  if(!n)return;
  if(now||before===0)load(first??before,true);
  toast(now?`開始播放，共加入 ${n} 首`:`已加入佇列 ${n} 首`);
}
$('#playNow').onclick=()=>{const v=$('#links').value;$('#links').value='';closeS();addItems(parseLinks(v),true)};
$('#addQ').onclick=()=>{const v=$('#links').value;$('#links').value='';closeS();addItems(parseLinks(v),false)};
[$('#addBtn'),$('#addBtn2')].forEach(b=>b.onclick=()=>openS('aSheet'));
$('#sq').addEventListener('input',()=>{$('#ytmLink').href='https://music.youtube.com/search?q='+encodeURIComponent($('#sq').value.trim())});
async function ytSearch(){
  const q=$('#sq').value.trim();if(!q)return toast('先輸入歌名或歌手');
  if(!KEY())return toast('搜尋暫時無法使用，請改用「到 YouTube Music 搜尋」')
  $('#sRes').innerHTML='<li class="note">搜尋中…</li>';
  try{const r=await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=15&q=${encodeURIComponent(q)}&key=${encodeURIComponent(KEY())}`);
    const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);
    const items=(j.items||[]).map(x=>({id:x.id.videoId,title:decodeHTML(x.snippet.title),author:decodeHTML(x.snippet.channelTitle).replace(/\s*-\s*Topic$/,'')}));
    $('#sRes').innerHTML=items.length?items.map((x,i)=>`<li><button class="yt" data-i="${i}"><img src="${thumb(x.id)}" alt="" loading="lazy"><b>${esc(x.title)}</b><small>${esc(x.author)} · 點一下加入佇列</small></button></li>`).join(''):'<li class="note">找不到結果</li>';
    $('#sRes').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=items[+b.dataset.i];const was=Q.length;Q.push({...x});saveQ();renderQueue();if(!was)load(0,true);toast('已加入：'+x.title)};
  }catch(err){$('#sRes').innerHTML=`<li class="note">搜尋失敗：${esc(err.message)}。可以稍後再試，或改用「到 YouTube Music 搜尋」。</li>`}
}
$('#sBtn').onclick=ytSearch;$('#sq').addEventListener('keydown',e=>{if(e.key==='Enter')ytSearch()});
if($('#keySave'))$('#keySave').onclick=()=>{prefs.key=$('#keyIn').value.trim();savePrefs();$('#keyIn').value='';toast(prefs.key?'已儲存金鑰':'已移除金鑰')};

/* ---------- 歌詞解析 ---------- */
const CJK='\\u3040-\\u30ff\\u3400-\\u9fff\\uf900-\\ufaff\\uac00-\\ud7af';
const tokRe=new RegExp(`[${CJK}]|[^\\s${CJK}]+\\s*|\\s+`,'g'),hasCJK=new RegExp(`[${CJK}]`);
const tokens=s=>s.match(tokRe)||[];
function parseLRC(src){
  const rows=[];let off=0;
  for(const raw of String(src).split(/\r?\n/)){
    const o=raw.match(/^\[offset:\s*([+-]?\d+)\s*\]/i);if(o){off=+o[1]/1000;continue}
    const m=raw.match(/^((?:\[\d+:\d+(?:[.:]\d+)?\])+)(.*)$/);if(!m)continue;
    for(const x of m[1].matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g))rows.push({t:+x[1]*60+parseFloat(x[2].replace(':','.')),raw:m[2].trim()});
  }
  if(!rows.length){const lines=String(src).split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(text=>({text,words:[{text}]}));return lines.length?{synced:false,lines}:null}
  rows.sort((a,b)=>a.t-b.t);
  const L=[];
  for(const r of rows){const last=L[L.length-1];
    if(last&&r.raw&&last.raw&&Math.abs(last.t-r.t)<.02){const t=r.raw.replace(/<[^>]*>/g,'');last.tr=last.tr?last.tr+' '+t:t;continue}
    L.push({t:r.t-off,raw:r.raw});
  }
  const out=[];
  L.forEach((l,i)=>{if(!l.raw)return;const nx=L[i+1];l.end=nx?nx.t:l.t+6;out.push(l)});
  for(const l of out){
    const parts=l.raw.split(/<(\d+:\d+(?:\.\d+)?)>/);
    if(parts.length>2){
      const ws=[];let t=l.t;
      for(let i=0;i<parts.length;i++){if(i%2){const [mm,ss]=parts[i].split(':');t=+mm*60+parseFloat(ss)-off;continue}if(parts[i])ws.push({text:parts[i],t})}
      ws.forEach((w,i)=>{const n=ws[i+1];w.e=n?n.t:Math.min(l.end,w.t+.8)});
      l.words=ws;l.text=ws.map(w=>w.text).join('');
    }else{
      l.text=l.raw;const tk=tokens(l.raw),n=tk.filter(s=>s.trim()).length||1;
      const d=Math.min(l.end-l.t,Math.max(1.2,n*.34))*.9,step=d/n;let k=0;
      l.words=tk.map(s=>{if(!s.trim())return{text:s,t:l.t,e:l.t};const w={text:s,t:l.t+k*step,e:l.t+(k+1)*step};k++;return w});
    }
  }
  return out.length?{synced:true,lines:out}:null;
}

/* ---------- 自動找歌詞（LRCLIB） ---------- */
const NOISE=/\b(official|music\s*video|video|mv|m\/v|lyrics?|lyric\s*video|audio|hd|4k|hq|live|visualizer|performance|ver\.?|version|full|remaster(ed)?)\b|官方|完整版|高畫質|動態歌詞|歌詞版|字幕|中字|首播|預告|[|｜♪♫]/gi;
function queries(title,author){
  const a=String(author||'').replace(/\s*-\s*Topic$/i,'').replace(/\s*(VEVO|Official|官方頻道|官方)\s*$/i,'').trim();
  const clean=s=>s.replace(NOISE,' ').replace(/\s+(feat\.?|ft\.?)\s.*$/i,'').replace(/\s+/g,' ').replace(/^[\s\-–—:：]+|[\s\-–—:：]+$/g,'').trim();
  const strip=s=>s.replace(/[(（][^)）]*(?:[)）]|$)/g,' ');
  const reEsc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const BR=/[【\[(（《「『〈][^】\])）》」』〉]*[】\])）》」』〉]/g;
  const bm=[...title.matchAll(/[【《「『〈]([^】》」』〉]+)[】》」』〉]|(?:^|\s)['‘"“]([^'’"”]+)['’"”]/g)].find(m=>clean(strip(m[1]||m[2])));
  const inner=bm&&clean(strip(bm[1]||bm[2])),di=title.search(/\s[-–—－]\s/);
  let base=clean(title.replace(BR,' ')),artist=a;
  if(inner&&(di<0||bm.index<di)){artist=clean(strip(title.slice(0,bm.index)).replace(BR,' '))||a;base=inner}
  else{const sp=base.split(/\s+[-–—－]\s+/);if(sp.length>1){artist=sp[0].trim();base=sp.slice(1).join(' ')}}
  if(a&&base.toLowerCase().includes(a.toLowerCase()))base=clean(base.replace(new RegExp(reEsc(a),'i'),' '));
  if(base&&a&&a.toLowerCase().includes(base.toLowerCase()))base='';
  if(!base&&inner)base=inner;
  const cjk=s=>s.split(/\s+/).filter(t=>hasCJK.test(t)).join(' ');
  const tC=cjk(base)||base,aC=cjk(artist)||artist;
  const out=[{track:base,artist:aC},{q:(tC+' '+aC).trim()},{track:base},{track:tC}];
  const seen=new Set();return out.filter(x=>{const k=JSON.stringify(x);if(seen.has(k)||!(x.track||x.q))return false;seen.add(k);return true}).slice(0,4);
}
const nz=s=>String(s||'').toLowerCase().replace(/[(（][^)）]*[)）]/g,'').replace(/[\s\p{P}\p{S}]/gu,'');
function best(arr,dur){
  const c=arr.filter(x=>x.syncedLyrics||x.plainLyrics||x.instrumental);if(!c.length)return null;
  const sc=x=>(x.syncedLyrics?0:60)+(x.instrumental?30:0)+(dur&&x.duration?Math.abs(x.duration-dur):10);
  return c.sort((a,b)=>sc(a)-sc(b))[0];
}
async function lrclib(params){
  const u='https://lrclib.net/api/search?'+new URLSearchParams(params.q?{q:params.q}:Object.fromEntries(Object.entries({track_name:params.track,artist_name:params.artist}).filter(([,v])=>v)));
  const r=await fetch(u);if(!r.ok)return[];return r.json();
}
let lyrFor=null,lyrBusy=null,lyrSrc='';
const lyrCache=store.get('lyr2',{});
const saveLyr=()=>{const k=Object.keys(lyrCache);if(k.length>300)k.slice(0,k.length-300).forEach(x=>delete lyrCache[x]);store.set('lyr2',lyrCache)};
const sameSong=(it,tn)=>{const n=nz(tn),T=nz(it.title);return !!n&&(!T||T.includes(n))};
{let fix=false;for(const it of Q)if(it.st&&!sameSong(it,it.st)){delete it.st;delete it.sa;delete it.lyrics;fix=true}if(fix)saveQ()}
async function loadLyrics(it){
  const id=it.id;
  const c=lyrCache[id];
  if(c&&(c.lrc||c.inst||(c.none&&Date.now()-c.at<3*864e5))){lyrFor=id;applyLyr(it,c);return}
  if(lyrBusy===id)return;
  if(!it.title){renderLyr(null,'等待標題…');return}
  lyrBusy=id;renderLyr(null,'正在找歌詞…');
  let dur=0;const gd=()=>{try{if(ready&&player.getVideoData().video_id===id)dur=player.getDuration()||0}catch(e){}};gd();
  for(let k=0;k<15&&!dur&&makeP;k++){await new Promise(r=>setTimeout(r,200));gd()}
  let found=null,fq=null;const qs=queries(it.title,it.author),T=nz(it.title),ref=nz(qs[0]?.track);
  const rel=x=>{const n=nz(x.trackName);return n&&(n===ref||n.length>1&&(T.includes(n)||ref&&(n.includes(ref)||ref.includes(n))))};
  try{for(const q of qs){const arr=await lrclib(q);const f=best(arr.filter(rel),dur);if(f&&!(dur&&f.duration&&Math.abs(f.duration-dur)>20)){found=f;fq=q;break}}}catch(e){}
  if(lyrBusy===id)lyrBusy=null;if(Q[cur]?.id!==id)return;lyrFor=id;
  const rec=found?(found.instrumental&&!found.syncedLyrics&&!found.plainLyrics?{inst:true}:{lrc:found.syncedLyrics||found.plainLyrics,src:`LRCLIB · ${found.trackName} — ${found.artistName}`,...(dur&&Math.abs(found.duration-dur)<=4&&(fq.artist||fq.q)?{tn:found.trackName,an:found.artistName}:{})}):{none:true,at:Date.now()};
  lyrCache[id]=rec;saveLyr();applyLyr(it,rec);
}
function applyLyr(it,rec){
  lyrSrc=rec.src||'';
  if(rec.tn&&sameSong(it,rec.tn)&&(it.st!==rec.tn||it.sa!==rec.an)){it.st=rec.tn;it.sa=rec.an;saveQ();renderQueue();if(it===Q[cur]){$('#ttl').textContent=it.st;$('#who').textContent=it.sa}}
  if(rec.inst)return renderLyr(null,'純音樂，沒有歌詞');
  if(rec.none)return renderLyr(null,'找不到這首的歌詞',true);
  it.lyrics=parseLRC(rec.lrc);renderLyr(it.lyrics);
}
