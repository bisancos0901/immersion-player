/* 新歌即時更新：新歌分類 + 歌單背景同步 */
(()=>{
const ago=d=>new Date(Date.now()-d*864e5).toISOString();
const HAN=/[一-鿿]/,KANA=/[぀-ヿ]/,HANGUL=/[가-힯]/,
 SA=/punjabi|haryanvi|bhojpuri|hindi|tamil|telugu|t-series|tips official|zee music|naina|brown town|desi/i,
 KRL=/\b(?:hybe|jyp|smtown|yg ent|starship|theblacklabel|1thek|stone music|kq ent|mnet|m2|cube|pledis|rbw|wakeone|bigbang|bts|blackpink|twice|stray kids|aespa|ive|newjeans|seventeen|txt|enhypen|le sserafim|itzy|nmixx|kiss of life|babymonster)\b/i;
const SP={
 'NEW:zh':{q:['官方MV','MV 新歌 華語','完整版MV'],region:'TW',lang:'zh-Hant',days:21,ok:(t,a)=>HAN.test(t+a)&&!KANA.test(t)&&!HANGUL.test(t+a)},
 'MIX:zh':{q:['KKBOX 華語 排行 合輯','24小時 華語 歌單','經典 華語 金曲 合輯'],region:'TW',lang:'zh-Hant',days:90,mix:1,ok:(t,a)=>HAN.test(t+a)&&!KANA.test(t)&&!HANGUL.test(t+a)},
 'MIX:intl':{q:['top english pop hits playlist','best pop songs 2026 playlist','top hits 2026 english songs'],region:'US',lang:'en',days:90,mix:1,ok:(t,a)=>!HAN.test(t+a)&&!KANA.test(t+a)&&!HANGUL.test(t+a)&&!SA.test(t+a)&&!/[؀-ۿऀ-ॿ]/.test(t)&&!/christmas|xmas|carol|halloween|holiday|thanksgiving|\bopm\b|tagalog|filipino|pinoy|uganda|amapiano|afro|naija|bongo|nh[aạ]c|vietnam|phonk|drill|latino|reggaeton|bachata|cumbia|sertanejo|lofi|lo-fi|sleep|relax|meditation|study|piano|instrumental|gospel|worship/i.test(t+' '+a)&&!/[ăâđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(t)},
 'NEW:intl':{q:['official music video'],region:'US',lang:'en',days:21,ok:(t,a)=>!HAN.test(t+a)&&!KANA.test(t+a)&&!HANGUL.test(t+a)&&!SA.test(t+a)&&!/[؀-ۿऀ-ॿ]/.test(t)},
 'NEW:kr':{q:['MV','M/V'],region:'KR',lang:'ko',days:21,ok:(t,a)=>(HANGUL.test(t+a)||KRL.test(t+a))&&!SA.test(t+a)},
 'HOT:TW':{chart:'TW'},'HOT:US':{chart:'US'},'HOT:KR':{chart:'KR'}
};
PLS.splice(PLS.findIndex(c=>c.k==='zh')+1,0,{k:'new',n:'新歌',lists:[
 {id:'NEW:zh',n:'華語最新發行',d:'近三週新上架的華語新歌 · 即時更新',b:'NEW',h:[150,190]},
 {id:'MIX:zh',n:'華語連續播放合輯',d:'一小時以上 · 24 小時歌單、KKBOX 排行、經典金曲',b:'合輯',h:[40,80]},
 {id:'MIX:intl',n:'西洋連續播放合輯',d:'一小時以上 · 熱門英文歌連播',b:'合輯',h:[200,240]},
 {id:'NEW:intl',n:'西洋最新發行',d:'近三週新上架的英文新歌 · 即時更新',b:'NEW',h:[190,240]},
 {id:'NEW:kr',n:'韓國最新發行',d:'近三週新上架的 K-POP · 即時更新',b:'NEW',h:[280,330]},
 {id:'HOT:TW',n:'台灣即時熱門音樂',d:'YouTube 台灣現在最熱的音樂 · 即時',b:'LIVE',h:[0,40]},
 {id:'HOT:US',n:'美國即時熱門音樂',d:'YouTube 美國現在最熱的音樂 · 即時',b:'LIVE',h:[210,260]},
 {id:'HOT:KR',n:'韓國即時熱門音樂',d:'YouTube 韓國現在最熱的音樂 · 即時',b:'LIVE',h:[300,350]}
]});
const AI=/\bai\b|\bai_|ai[創创]作|ai[歌音]|ai music|\bsuno\b|\budio\b|人工智[慧能]|ai生成|虛擬歌手|虚拟歌手/i,
 tags=t=>(t.match(/#/g)||[]).length,
 dur=d=>{const m=/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d||'');return m?(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0):0};
const BAD=/片段|完整版可至|請上yt|请上yt|點擊下方|点击下方|預告|reaction|cover|翻唱|karaoke|伴奏|lyrics? video|teaser|trailer|shorts|#shorts|\blive\b|直播|playlist|合集|串燒|1 hour|loop/i;
function cacheGet(k,ms){try{const c=JSON.parse(localStorage.getItem('nw4:'+k)||'null');if(c&&Date.now()-c.t<ms)return c.v}catch(e){}return null}
function cacheSet(k,v){try{localStorage.setItem('nw4:'+k,JSON.stringify({t:Date.now(),v}))}catch(e){}}
const inflight={};
function special(id,fresh){return inflight[id]||(inflight[id]=special0(id,fresh).finally(()=>{delete inflight[id]}))}
async function special0(id,fresh){
  const s=SP[id];if(!s||!KEY())return [];
  const c=cacheGet(id,fresh?(s.chart?36e5:2*36e5):3*36e5);if(c)return c;
  const k=encodeURIComponent(KEY());
  const urls=s.chart?[`https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&videoCategoryId=10&maxResults=50&regionCode=${s.chart}&key=${k}`]
   :s.q.map(q=>`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&order=viewCount&maxResults=50&regionCode=${s.region}&relevanceLanguage=${s.lang}&publishedAfter=${encodeURIComponent(ago(s.days))}&q=${encodeURIComponent(q)}&key=${k}`);
  try{
    const js=await Promise.all(urls.map(u=>fetch(u).then(r=>r.ok?r.json():null).catch(()=>null)));
    if(!js.some(Boolean))return cacheGet(id,1e12)||[];
    const out=[],seen=new Set();
    for(const j of js)for(const x of (j&&j.items)||[]){const vid=typeof x.id==='string'?x.id:x.id?.videoId,sn=x.snippet||{};
      const t=sn.title||'',a=sn.channelTitle||'';
      if(!vid||seen.has(vid)||AI.test(t+' '+a)||(s.ok&&!s.ok(t,a))||(!s.mix&&(BAD.test(t)||tags(t)>=3)))continue;seen.add(vid);
      out.push({id:vid,title:t,author:a.replace(/\s*-\s*Topic$/,'')})}
    const ok=new Set();
    for(let i=0;i<out.length;i+=50){
      const ids=out.slice(i,i+50).map(x=>x.id).join(',');
      const d=await fetch(`https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${ids}&key=${k}`).then(r=>r.ok?r.json():null).catch(()=>null);
      if(!d){out.slice(i,i+50).forEach(x=>ok.add(x.id));continue}
      for(const v of d.items||[]){const n=dur(v.contentDetails&&v.contentDetails.duration);if(s.mix?(n===0||n>=3600):(n>=100&&n<=600))ok.add(v.id)}
    }
    const res=out.filter(x=>ok.has(x.id));
    if(res.length)cacheSet(id,res);return res;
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
