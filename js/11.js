/* 歌詞比對加強：同時比對歌名和歌手，避免抓到同名不同歌手的歌詞 */
(()=>{
const V=3;
// 舊版自動抓的歌詞清掉重抓（手動貼上的保留）
{let n=0;for(const k of Object.keys(lyrCache)){const c=lyrCache[k];if(!c||c.v===V||c.manual||c.src==='手動貼上')continue;delete lyrCache[k];n++}
 if(n){saveLyr();for(const it of Q){if(!lyrCache[it.id]){delete it.st;delete it.sa;delete it.lyrics}}saveQ()}}
const oSet=setLyr;setLyr=function(rec){return oSet({...rec,manual:true,v:V})};
const CJ=/[㐀-鿿豈-﫿぀-ヿ가-힯]/;
const cjkPart=s=>(String(s).match(/[㐀-鿿豈-﫿぀-ヿ가-힯]+/g)||[]).join('');
const latPart=s=>String(s).replace(/[㐀-鿿豈-﫿぀-ヿ가-힯]+/g,' ').replace(/[^\p{L}\p{N}' ]+/gu,' ').replace(/\s+/g,' ').trim();
const overlap=(a,b)=>{if(!a||!b)return 0;const [s,l]=a.length<=b.length?[a,b]:[b,a];if(s.length<2)return s===l?1:0;let h=0;for(const ch of s)if(l.includes(ch))h++;return h/s.length};
function variants(s){
  const out=new Set();s=String(s||'').trim();if(!s)return[];
  for(const p of s.split(/\s*(?:[\/、,，&＆×]|\s+x\s+|\s+feat\.?\s+|\s+ft\.?\s+|\s+with\s+)\s*/i)){
    const c=cjkPart(p),l=latPart(p);
    if(nz(p))out.add(nz(p));if(c&&c.length>=1)out.add(nz(c));if(l&&l.length>=2)out.add(nz(l));
  }
  return [...out].filter(x=>x);
}
function artistOK(name,arts){
  const n=nz(name);if(!n)return 0;let best=0;
  for(const a of arts){if(!a)continue;
    if(n===a)return 3;
    if(a.length>=2&&(n.includes(a)||a.includes(n)))best=Math.max(best,2.5);
    if(CJ.test(a)&&CJ.test(n)&&overlap(a,n)>=.6)best=Math.max(best,2);
    for(const part of variants(name))if(part===a||(CJ.test(part)&&overlap(part,a)>=.66&&Math.min(part.length,a.length)>=2))best=Math.max(best,2)}
  return best;
}
function titleOK(name,tits){
  const n=nz(name);if(!n)return 0;let best=0;
  for(const t of tits){if(!t)continue;
    if(n===t)return 3;
    if(t.length>=2&&n.length>=2&&(n.includes(t)||t.includes(n)))best=Math.max(best,2);
    if(CJ.test(t)&&CJ.test(n)&&Math.abs(t.length-n.length)<=1&&overlap(t,n)>=.5)best=Math.max(best,1.5)}
  return best;
}
loadLyrics=async function(it){
  const id=it.id,c=lyrCache[id];
  if(c&&(c.lrc||c.inst||(c.none&&Date.now()-c.at<864e5))){lyrFor=id;applyLyr(it,c);return}
  if(lyrBusy===id)return;
  if(!it.title){renderLyr(null,'等待標題…');return}
  lyrBusy=id;renderLyr(null,'正在找歌詞…');
  let dur=0;const gd=()=>{try{if(ready&&player.getVideoData().video_id===id)dur=player.getDuration()||0}catch(e){}};gd();
  for(let k=0;k<15&&!dur&&makeP;k++){await new Promise(r=>setTimeout(r,200));gd()}
  const qs=queries(it.title,it.author);
  const baseT=qs[0]?.track||'',baseA=qs[0]?.artist||'';
  const author=String(it.author||'').replace(/\s*-\s*Topic$/i,'').replace(/\s*(VEVO|Official|官方頻道|官方)\s*$/i,'').trim();
  const arts=[...new Set([...variants(baseA),...variants(author)])].filter(a=>!/^(various|unknown|topic)/.test(a));
  const tits=[...new Set(variants(baseT))];
  const tC=cjkPart(baseT),tL=latPart(baseT),aC=cjkPart(baseA)||cjkPart(author),aL=latPart(baseA)||latPart(author);
  const plan=[];const add=p=>{const k=JSON.stringify(p);if(!plan.some(x=>JSON.stringify(x)===k)&&(p.track||p.q))plan.push(p)};
  add({track:baseT,artist:baseA});if(tC)add({track:tC,artist:aC||baseA});if(tL&&aL)add({track:tL,artist:aL});
  add({q:((tC||baseT)+' '+(aC||aL||baseA)).trim()});if(tL&&tL!==baseT)add({q:(tL+' '+(aL||baseA)).trim()});
  add({track:tC||baseT});
  let found=null,top=-1;
  const judge=x=>{
    if(!(x.syncedLyrics||x.plainLyrics||x.instrumental))return -1;
    const ts=titleOK(x.trackName,tits);if(!ts)return -1;
    const as=arts.length?artistOK(x.artistName,arts):0;
    let d=dur&&x.duration?Math.abs(x.duration-dur):null;
    if(d!=null&&d>15)return -1;
    if(!as&&!(d!=null&&d<=2&&ts===3&&!arts.length))return -1;
    return ts*2+as*3+(d==null?0:d<=3?3:d<=8?1.5:0)+(x.syncedLyrics?1.5:0)-(x.instrumental?2:0);
  };
  try{for(const p of plan.slice(0,6)){
    const arr=await lrclib(p);
    for(const x of arr){const s=judge(x);if(s>top){top=s;found=x}}
    if(found&&top>=12)break;
  }}catch(e){}
  if(lyrBusy===id)lyrBusy=null;if(Q[cur]?.id!==id)return;lyrFor=id;
  const rec=found?(found.instrumental&&!found.syncedLyrics&&!found.plainLyrics?{inst:true,v:V}:{lrc:found.syncedLyrics||found.plainLyrics,src:`LRCLIB · ${found.trackName} — ${found.artistName}`,tn:found.trackName,an:found.artistName,v:V}):{none:true,at:Date.now(),v:V};
  lyrCache[id]=rec;saveLyr();applyLyr(it,rec);
  if(rec.none)toast('找不到對得上的歌詞，可以在「⋯」裡搜尋換一份');
};
// 目前這首立刻用新規則重抓
if(Q[cur]&&!lyrCache[Q[cur].id]){lyrFor=null;setTimeout(()=>{if(Q[cur])loadLyrics(Q[cur])},800)}
})();
