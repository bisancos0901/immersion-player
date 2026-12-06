/* 歌詞自動比對 v5：歌名＋歌手都要對；繁簡通用；翻唱自動找原唱歌詞；影片說明欄裡的歌詞也會抓；找不到就不放；沒時間軸的自動對時；廣播和 Podcast 不抓 */
(()=>{
const V=5;
{let n=0;for(const k of Object.keys(lyrCache)){const c=lyrCache[k];if(!c||c.v===V||c.manual||c.src==='手動貼上')continue;delete lyrCache[k];n++}
 if(n){saveLyr();for(const it of Q){if(!lyrCache[it.id]){delete it.st;delete it.sa;delete it.lyrics}}saveQ()}}
const oSet=setLyr;setLyr=function(rec){return oSet({...rec,manual:true,v:V})};
const hasTs=s=>/\[\d+:\d+(?:\.\d+)?\]/.test(s||'');
const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60),x=t-m*60;return '['+String(m).padStart(2,'0')+':'+x.toFixed(2).padStart(5,'0')+']'};
// 沒有時間軸的歌詞：依歌曲長度自動排時間，讓它一樣一句一句跑
function timeLines(txt,dur){
  const raw=String(txt||'').split(/\r?\n/).map(x=>x.trim());const items=[];let gap=0;
  for(const l of raw){if(!l){gap=1;continue}items.push({l,w:Math.max(5,[...l].length)+3,g:gap&&items.length?6:0});gap=0}
  if(items.length<2||!dur||dur<30)return '';
  const start=Math.min(18,dur*.08),end=dur*.94,tot=items.reduce((a,x)=>a+x.w+x.g,0),k=(end-start)/tot;let t=start;
  return items.map(x=>{t+=x.g*k;const o=fmt(t)+x.l;t+=x.w*k;return o}).join('\n');
}
const scaleLrc=(lrc,f)=>String(lrc).replace(/\[(\d+):(\d+(?:\.\d+)?)\]/g,(m,a,b)=>fmt((+a*60+ +b)*f));
const durOf=it=>{try{if(ready&&player.getVideoData().video_id===it.id)return player.getDuration()||0}catch(e){}return 0};
const oApply=applyLyr;applyLyr=function(it,rec,n=0){
  if(rec&&rec.none){lyrSrc='';return renderLyr(null,'這首沒有找到對得上的歌詞')}
  if(rec&&rec.lrc&&!hasTs(rec.lrc)&&rec.src!=='影片說明欄'){const D=durOf(it),T=timeLines(rec.lrc,D);
    if(T)return oApply(it,{...rec,lrc:T,src:(rec.src||'')+' · 自動對時'});
    if(n<20)setTimeout(()=>{if(Q[cur]===it&&lyrFor===it.id)applyLyr(it,rec,n+1)},600)}
  return oApply(it,rec)};
const TT='倫氣愛說們來時個這會為對後裡還與開見長無東車門聽夢歲號話讓認識謝請語誰該調談論記許詞詩讀變風飛馬魚鳥黃點齊龍鄧陳張劉楊趙吳鄭蕭葉蘇盧羅韓馮鍾譚範莊嚴閻顧賴錢孫樂華國學聲間頭實發經過種從現動輕歡戀憶憂傷淚離雲雙獨親邊戰紅綠藍銀鐵錯鏡鐘陽陰際隊難雜雞電靈響頁順願類顏題餘館驚體髮鬥鳳麗麥萬處蘭藥蟲術衛補裝覺觀讚貝負貴買賣費質趕跡躍輪轉農運進遠遲遺選鄉醫釋針鈴錄鋼閃閉問闊陸隨隱雖霧靜韻須頻顆飄飯養騎驗鬧鮮鴻齡傳傘備僅優兒兩冊凍劍勁勞勝勢區協卻厲參單嗎嘆團圓圖場塵壞壓壯夠夾奮媽寧寫寬寶將專尋層屬島嶺帥師帶幫幾廣強彈彎徑復憐應懷戲擁擇擊擔據擺擾攜敗數斷晝曉條極樹標橋機櫻權歸殘決沒涼淺減溫滅滿漢潛灣灑燈燒燦爛爭爺牆狀獎獻環產畫當療盡監盤眾睜瞭礙確祕禮禱稱穩窮競筆簡籃糧紀約紙級細終組結給絕統絲綿緊線緣練縱總繞繼續罷義習聖聞聯職肅腦腳膽臉舊艱萊蓋蘋虛蠟衝襪規視計訊訴證試誤課講謊謎護豐貓財貨貼資賀賞贏蹤軌軟較載輝辦辭郵醜釣鍋鎖閒關陣隻頂項預領顫顯飾餓駕騙驕鬆鴿鹽麼龜籤臺颱亂囉唄喚喬嗚嘗夥奪嬌寵導屆嶼巔幣庫廳徵憑懶捨掃揚換損搖撐撥擋擠擴敵曬曆歷朧楓榮槍樣檸歐殼毀況淵漸澀濃濕濤瀟灘煙煩熱營燭爐猶獅獸瑪疊瘋癡皺碼禍稅窩箏築簽籠紛純紗紋絡網綻綺緒緩編縮織繩繪纏罰翹聰聶脫腸膚臥舉蒼蓮薔薩藝蘆虧螢製複覽觸設訪註詠詳誕誘諾謙譜譯議豔賓賭贈踐軍軒輔輩轟迴遊違適遷邁鄰釀銳鋒錦鍵鎮鏈鑰鑽閣闖雋靚鞦韆頌頓顛颯饒餅餵馳駛騷驅驟髒魯鯨鳴鴉鵝鶴鷹麵黨鍊煉剛創劃偉側傑價億儀償凱則噴嚇園圍塊墜墳壺壽奧妝婦審寢幟幹廟廢徹恆惡惱態慘慣慮憤懸懼戶拋揮摟撲攤啟斬晉暈暢暫構橫檢歎殺淒淨湯準溝滄滾漲潔澤濱烏煥爾牽獄獲瑤畢異癒盞矇碩禪節簾粵罵羨興蔣蕩蘊蘿蝦誌諷謠譽豈貞貧貫責賦賺購贊軸輸遜醬銅銘錶閱隸韌頸馴驢鬱鯉鴨齋龐籬嘩嚨鑼臟屜',SS='伦气爱说们来时个这会为对后里还与开见长无东车门听梦岁号话让认识谢请语谁该调谈论记许词诗读变风飞马鱼鸟黄点齐龙邓陈张刘杨赵吴郑萧叶苏卢罗韩冯钟谭范庄严阎顾赖钱孙乐华国学声间头实发经过种从现动轻欢恋忆忧伤泪离云双独亲边战红绿蓝银铁错镜钟阳阴际队难杂鸡电灵响页顺愿类颜题余馆惊体发斗凤丽麦万处兰药虫术卫补装觉观赞贝负贵买卖费质赶迹跃轮转农运进远迟遗选乡医释针铃录钢闪闭问阔陆随隐虽雾静韵须频颗飘饭养骑验闹鲜鸿龄传伞备仅优儿两册冻剑劲劳胜势区协却厉参单吗叹团圆图场尘坏压壮够夹奋妈宁写宽宝将专寻层属岛岭帅师带帮几广强弹弯径复怜应怀戏拥择击担据摆扰携败数断昼晓条极树标桥机樱权归残决没凉浅减温灭满汉潜湾洒灯烧灿烂争爷墙状奖献环产画当疗尽监盘众睁了碍确秘礼祷称稳穷竞笔简篮粮纪约纸级细终组结给绝统丝绵紧线缘练纵总绕继续罢义习圣闻联职肃脑脚胆脸旧艰莱盖苹虚蜡冲袜规视计讯诉证试误课讲谎谜护丰猫财货贴资贺赏赢踪轨软较载辉办辞邮丑钓锅锁闲关阵只顶项预领颤显饰饿驾骗骄松鸽盐么龟签台台乱啰呗唤乔呜尝伙夺娇宠导届屿巅币库厅征凭懒舍扫扬换损摇撑拨挡挤扩敌晒历历胧枫荣枪样柠欧壳毁况渊渐涩浓湿涛潇滩烟烦热营烛炉犹狮兽玛叠疯痴皱码祸税窝筝筑签笼纷纯纱纹络网绽绮绪缓编缩织绳绘缠罚翘聪聂脱肠肤卧举苍莲蔷萨艺芦亏萤制复览触设访注咏详诞诱诺谦谱译议艳宾赌赠践军轩辅辈轰回游违适迁迈邻酿锐锋锦键镇链钥钻阁闯隽靓秋千颂顿颠飒饶饼喂驰驶骚驱骤脏鲁鲸鸣鸦鹅鹤鹰面党炼炼刚创划伟侧杰价亿仪偿凯则喷吓园围块坠坟壶寿奥妆妇审寝帜干庙废彻恒恶恼态惨惯虑愤悬惧户抛挥搂扑摊启斩晋晕畅暂构横检叹杀凄净汤准沟沧滚涨洁泽滨乌焕尔牵狱获瑶毕异愈盏蒙硕禅节帘粤骂羡兴蒋荡蕴萝虾志讽谣誉岂贞贫贯责赋赚购赞轴输逊酱铜铭表阅隶韧颈驯驴郁鲤鸭斋庞篱哗咙锣脏屉',TS={};for(let i=0;i<TT.length;i++)TS[TT[i]]=SS[i];
const toS=s=>String(s||'').replace(/./g,c=>TS[c]||c);
const N=s=>toS(nz(s));
const CJ=/[㐀-鿿豈-﫿぀-ヿ가-힯]/;
const cjkPart=s=>(String(s).match(/[㐀-鿿豈-﫿぀-ヿ가-힯]+/g)||[]).join('');
const latPart=s=>String(s).replace(/[㐀-鿿豈-﫿぀-ヿ가-힯]+/g,' ').replace(/[^\p{L}\p{N}' ]+/gu,' ').replace(/\s+/g,' ').trim();
const overlap=(a,b)=>{if(!a||!b)return 0;const [s,l]=a.length<=b.length?[a,b]:[b,a];if(s.length<2)return s===l?1:0;let h=0;for(const ch of s)if(l.includes(ch))h++;return h/s.length};
function variants(s){
  const out=new Set();s=String(s||'').trim();if(!s)return[];
  for(const p of s.split(/\s*(?:[\/、,，&＆×]|\s+x\s+|\s+feat\.?\s+|\s+ft\.?\s+|\s+with\s+)\s*/i)){
    const c=cjkPart(p),l=latPart(p);
    if(N(p))out.add(N(p));if(c)out.add(N(c));if(l&&l.length>=2)out.add(N(l));
  }
  return [...out].filter(x=>x);
}
function artistOK(name,arts){
  const n=N(name);if(!n)return 0;let best=0;
  for(const a of arts){if(!a)continue;
    if(n===a)return 3;
    if(a.length>=2&&(n.includes(a)||a.includes(n)))best=Math.max(best,2.5);
    if(CJ.test(a)&&CJ.test(n)&&overlap(a,n)>=.6)best=Math.max(best,2);
    for(const part of variants(name))if(part===a||(CJ.test(part)&&overlap(part,a)>=.66&&Math.min(part.length,a.length)>=2))best=Math.max(best,2)}
  return best;
}
function titleOK(name,tits){
  const n=N(name);if(!n)return 0;let best=0;
  for(const t of tits){if(!t)continue;
    if(n===t)return 3;
    if(t.length>=2&&n.length>=2&&(n.includes(t)||t.includes(n)))best=Math.max(best,2);
    if(CJ.test(t)&&CJ.test(n)&&Math.abs(t.length-n.length)<=1&&overlap(t,n)>=.5)best=Math.max(best,1.5)}
  return best;
}
const COVER=/翻唱|翻自|原唱|原曲|cover|女聲版|男聲版|女声版|男声版|抖音|remake/i;
function origArtist(txt){
  const m=String(txt||'').match(/(?:原唱|原曲|翻自|cover\s*(?:of|from)?)\s*[:：\-\s]\s*([^\n,，、|｜()（）\[\]【】《》「」/]{1,30})/i);
  return m?m[1].replace(/\s*(的|版|演唱).*$/,'').trim():'';
}
async function desc(id){
  try{const k=typeof KEY==='function'?KEY():'';if(!k)return'';
    const r=await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${k}`);if(!r.ok)return'';
    const j=await r.json();return j.items?.[0]?.snippet?.description||''}catch(e){return''}
}
const BAD=/https?:|www\.|@|#|作詞|作曲|編曲|编曲|作词|製作|制作|監製|监制|混音|母帶|母带|吉他|貝斯|贝斯|鼓|和聲|和声|錄音|录音|發行|发行|出品|版權|版权|訂閱|订阅|subscribe|follow|instagram|facebook|spotify|apple music|℗|©|演唱[:：]|歌手[:：]|原唱|翻唱|官方|official|mv|^(?:lyrics?|歌詞|歌词)\s*[:：]?$/i;
const EMPTY=/^[\s\p{P}\p{S}]*$/u;
function lyricsFromDesc(d){
  const ls=String(d||'').split(/\r?\n/).map(s=>s.trim());let best=[],run=[];
  const flush=()=>{if(run.length>best.length)best=run;run=[]};
  for(const l of ls){
    if(!l){if(run.length&&run.length<4)run=[];continue}
    if(BAD.test(l)||EMPTY.test(l)||l.length>45){flush();continue}
    run.push(l)}
  flush();
  const cj=best.filter(l=>CJ.test(l)||/[a-z]{2}/i.test(l));
  return cj.length>=8?best.join('\n'):'';
}
const stripTs=s=>String(s||'').replace(/\[\d+:\d+(?:\.\d+)?\]\s*/g,'').trim();
async function lrcGet(t,a,d){
  try{const r=await fetch('https://lrclib.net/api/get?'+new URLSearchParams({track_name:t,artist_name:a,duration:Math.round(d)}));if(!r.ok)return[];const x=await r.json();return x&&x.trackName?[x]:[]}catch(e){return[]}
}
// 廣播、Podcast 不抓歌詞
const podSet=new Set(store.get('podIds',[]));
const oPL=playList;playList=function(p,...r){if(prefs.plTab==='pod'&&p&&p.id){podSet.add(p.id);store.set('podIds',[...podSet].slice(-200))}return oPL(p,...r)};
const noLyr=it=>it.nl||(prefs.pl&&podSet.has(prefs.pl))||/24\s*\/\s*7|live\s*radio|radio\s*live|直播|電台|电台|podcast/i.test(it.title||'');
loadLyrics=async function(it){
  const id=it.id,c=lyrCache[id];
  if(noLyr(it)){lyrFor=id;lyrSrc='';if(lyrBusy===id)lyrBusy=null;renderLyr(null,'廣播和 Podcast 不顯示歌詞');return}
  if(c&&(c.lrc||c.inst||(c.none&&Date.now()-c.at<864e5))){lyrFor=id;applyLyr(it,c);return}
  if(lyrBusy===id)return;
  if(!it.title){renderLyr(null,'等待標題…');return}
  lyrBusy=id;renderLyr(null,'正在找歌詞…');
  let dur=0;const gd=()=>{try{if(ready&&player.getVideoData().video_id===id)dur=player.getDuration()||0}catch(e){}};gd();
  for(let k=0;k<15&&!dur&&makeP;k++){await new Promise(r=>setTimeout(r,200));gd()}
  const qs=queries(it.title,it.author);
  const baseT=qs[0]?.track||'',baseA=qs[0]?.artist||'';
  const author=String(it.author||'').replace(/\s*-\s*Topic$/i,'').replace(/\s*(VEVO|Official|官方頻道|官方)\s*$/i,'').trim();
  let arts=[...new Set([...variants(baseA),...variants(author)])].filter(a=>!/^(various|unknown|topic)/.test(a));
  const tits=[...new Set(variants(baseT))];
  const tC=cjkPart(baseT),tL=latPart(baseT),aC=cjkPart(baseA)||cjkPart(author),aL=latPart(baseA)||latPart(author);
  let found=null,top=-1,cover=false;
  const seen=new Set(),pool=[];
  const judge=(x,mode)=>{
    if(!(x.syncedLyrics||x.plainLyrics||x.instrumental))return -1;
    const ts=titleOK(x.trackName,tits);if(!ts)return -1;
    const d=dur&&x.duration?Math.abs(x.duration-dur):null;
    if(mode==='cover'){ // 翻唱：歌名要完全一樣，用原唱（或最多人用的）版本
      if(ts<3||x.instrumental)return -1;
      const as=origA.length?artistOK(x.artistName,origA):0;
      return 5+as*3+(x.syncedLyrics?1:0)+(d!=null&&d<=3?2:0)-(COVER.test(x.artistName+' '+x.trackName)?3:0);
    }
    if(d!=null&&d>15)return -1;
    const as=arts.length?artistOK(x.artistName,arts):0;
    if(!as&&!(d!=null&&d<=2&&ts===3&&!arts.length))return -1;
    return ts*2+as*3+(d==null?0:d<=3?3:d<=8?1.5:0)+(x.syncedLyrics?1.5:0)-(x.instrumental?2:0);
  };
  let origA=[];
  const run=async(plan,mode,stopAt)=>{
    for(let i=0;i<plan.length;i+=3){
      const res=await Promise.all(plan.slice(i,i+3).map(p=>(p.get?lrcGet(p.get[0],p.get[1],dur):lrclib(p)).catch(()=>[])));
      for(const arr of res)for(const x of arr||[]){pool.push(x);const s=judge(x,mode);if(s>top){top=s;found=x;found._m=mode}}
      if(found&&top>=stopAt)return;
    }
  };
  const plan=[];const add=p=>{if(!(p.track||p.q||p.get))return;const k=JSON.stringify(p);if(!seen.has(k)){seen.add(k);plan.push(p)}};
  try{
    if(dur&&baseT&&baseA)add({get:[baseT,baseA]});
    add({track:baseT,artist:baseA});
    if(tC){add({track:tC,artist:aC||baseA});add({track:toS(tC),artist:toS(aC||baseA)})}
    if(tL&&aL)add({track:tL,artist:aL});
    add({q:((tC||baseT)+' '+(aC||aL||baseA)).trim()});add({q:toS((tC||baseT)+' '+(aC||aL||baseA)).trim()});
    if(tL&&tL!==baseT)add({q:(tL+' '+(aL||baseA)).trim()});
    add({track:tC||baseT});if(tC&&toS(tC)!==tC)add({track:toS(tC)});
    if(aC||aL)add({q:aC||aL});
    await run(plan,'',12);
    // 還沒找到：看影片說明欄，判斷是不是翻唱、原唱是誰
    if(!found||top<8){
      const d=await desc(id);const all=it.title+'\n'+d;
      cover=COVER.test(all);
      const oa=origArtist(all);
      if(oa){origA=variants(oa);arts=[...new Set([...arts,...origA])];
        const p2=[];const add2=p=>{const k=JSON.stringify(p);if(!seen.has(k)){seen.add(k);p2.push(p)}};
        add2({track:tC||baseT,artist:oa});add2({track:toS(tC||baseT),artist:toS(oa)});add2({q:toS((tC||baseT)+' '+oa)});
        await run(p2,'',12)}
      if(!found&&cover){ // 翻唱：歌詞跟原唱一樣，抓同名原曲
        const p3=[];const add3=p=>{const k=JSON.stringify(p);if(!seen.has(k)){seen.add(k);p3.push(p)}};
        add3({track:tC||baseT});add3({track:toS(tC||baseT)});if(tL)add3({track:tL});
        for(const x of pool){const sc=judge(x,'cover');if(sc>top){top=sc;found=x;found._m='cover'}}
        await run(p3,'cover',99);
      }
      if(!found){const txt=lyricsFromDesc(d);if(txt)found={plainLyrics:txt,trackName:'',artistName:'',_desc:true}}
    }
  }catch(e){}
  if(lyrBusy===id)lyrBusy=null;if(Q[cur]?.id!==id)return;lyrFor=id;
  let rec;
  if(!found)rec={none:true,at:Date.now(),v:V};
  else if(found._desc)rec={lrc:found.plainLyrics,src:'影片說明欄',v:V};
  else if(found.instrumental&&!found.syncedLyrics&&!found.plainLyrics)rec={inst:true,v:V};
  else{
    const d=dur&&found.duration?Math.abs(found.duration-dur):99;
    const isCov=found._m==='cover'||(cover&&!artistOK(found.artistName,[...variants(baseA),...variants(author)]));
    // 翻唱長度不同：把原唱時間軸按比例縮放
    const lrc=isCov&&d>3?(found.syncedLyrics&&dur&&found.duration?scaleLrc(found.syncedLyrics,dur/found.duration):(found.plainLyrics||stripTs(found.syncedLyrics))):(found.syncedLyrics||found.plainLyrics);
    rec={lrc,src:`LRCLIB · ${found.trackName} — ${found.artistName}${isCov?'（原唱歌詞）':''}`,v:V};
    if(!isCov){rec.tn=found.trackName;rec.an=found.artistName}
  }
  lyrCache[id]=rec;saveLyr();applyLyr(it,rec);
};
if(Q[cur]&&!lyrCache[Q[cur].id]){lyrFor=null;setTimeout(()=>{if(Q[cur])loadLyrics(Q[cur])},800)}
})();
