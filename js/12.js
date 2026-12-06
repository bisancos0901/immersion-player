/* 新歌即時更新：新歌分類 + 歌單背景同步 */
(()=>{
const ago=d=>new Date(Date.now()-d*864e5).toISOString();
const SP={
 'NEW:zh':{q:'官方MV|Official MV|Official Music Video|MV',region:'TW',lang:'zh-Hant',days:21},
 'NEW:intl':{q:'official music video',region:'US',lang:'en',days:21},
 'NEW:kr':{q:'MV|M/V|Official MV',region:'KR',lang:'ko',days:21},
 'HOT:TW':{chart:'TW'},'HOT:US':{chart:'US'},'HOT:KR':{chart:'KR'}
};
PLS.unshift({k:'new',n:'新歌',lists:[
 {id:'NEW:zh',n:'華語最新發行',d:'近三週新上架的華語新歌 · 即時更新',b:'NEW',h:[150,190]},
 {id:'NEW:intl',n:'西洋最新發行',d:'近三週新上架的英文新歌 · 即時更新',b:'NEW',h:[190,240]},
 {id:'NEW:kr',n:'韓國最新發行',d:'近三週新上架的 K-POP · 即時更新',b:'NEW',h:[280,330]},
 {id:'HOT:TW',n:'台灣即時熱門音樂',d:'YouTube 台灣現在最熱的音樂 · 即時',b:'LIVE',h:[0,40]},
 {id:'HOT:US',n:'美國即時熱門音樂',d:'YouTube 美國現在最熱的音樂 · 即時',b:'LIVE',h:[210,260]},
 {id:'HOT:KR',n:'韓國即時熱門音樂',d:'YouTube 韓國現在最熱的音樂 · 即時',b:'LIVE',h:[300,350]}
]});
const BAD=/reaction|cover|翻唱|karaoke|伴奏|lyrics? video|teaser|trailer|預告|shorts|#shorts|\blive\b|直播|playlist|合集|串燒|1 hour|loop/i;
function cacheGet(k,ms){try{const c=JSON.parse(localStorage.getItem('nw:'+k)||'null');if(c&&Date.now()-c.t<ms)return c.v}catch(e){}return null}
function cacheSet(k,v){try{localStorage.setItem('nw:'+k,JSON.stringify({t:Date.now(),v}))}catch(e){}}
async function special(id,fresh){
  const s=SP[id];if(!s||!KEY())return [];
  const c=cacheGet(id,fresh?36e5:3*36e5);if(c)return c;
  const k=encodeURIComponent(KEY());let url;
  if(s.chart)url=`https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&videoCategoryId=10&maxResults=50&regionCode=${s.chart}&key=${k}`;
  else url=`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&order=viewCount&maxResults=50&regionCode=${s.region}&relevanceLanguage=${s.lang}&publishedAfter=${encodeURIComponent(ago(s.days))}&q=${encodeURIComponent(s.q)}&key=${k}`;
  try{
    const r=await fetch(url);if(!r.ok)return cacheGet(id,1e12)||[];
    const j=await r.json(),out=[],seen=new Set();
    for(const x of j.items||[]){const vid=typeof x.id==='string'?x.id:x.id?.videoId,sn=x.snippet||{};
      if(!vid||seen.has(vid)||BAD.test(sn.title||''))continue;seen.add(vid);
      out.push({id:vid,title:sn.title||'',author:(sn.channelTitle||'').replace(/\s*-\s*Topic$/,'')})}
    if(out.length)cacheSet(id,out);return out;
  }catch(e){return cacheGet(id,1e12)||[]}
}
const oList=listIds;
listIds=async function(list,fresh){return SP[list]?special(list,fresh):oList(list)};
/* 背景同步：目前播放的歌單有新歌時，自動排在下一首 */
let last=Date.now(),busy=false;
async function sync(){
  if(busy||!prefs.pl||!Q.length||!KEY())return;
  busy=true;last=Date.now();
  try{
    const list=prefs.pl,ids=await listIds(list,true);
    if(!ids.length||prefs.pl!==list)return;
    const have=new Set(Q.map(x=>x.id));
    const add=ids.filter(x=>!have.has(x.id)).map(x=>({id:x.id,title:x.title?decodeHTML(x.title):'',author:x.author||''}));
    if(!add.length)return;
    Q.splice(cur+1,0,...add);saveQ();renderQueue();fillTitles();
    toast(`歌單有 ${add.length} 首新歌，已排在下一首`);
  }catch(e){}finally{busy=false}
}
setTimeout(sync,8000);
setInterval(()=>{if(!document.hidden)sync()},20*6e4);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>10*6e4)sync()});
window.syncNewSongs=sync;
})();
