/* 子母畫面模式：把整個佇列交給 YouTube 播放器當播放清單，小視窗/全螢幕也能上一首、下一首、自動接下一首 */
(()=>{if(!prefs.pip)return;
let map=[];
const ids=()=>{map=Q.map((x,i)=>i).filter(i=>!Q[i].bad);return map.map(i=>Q[i].id)};
const pl=(i,play,start)=>{const a=ids();let k=map.indexOf(i);if(k<0)k=0;
  try{if(play)player.loadPlaylist(a,k,start||0);else player.cuePlaylist(a,k,start||0);player.setLoop(prefs.repeat==='all')}catch(e){}};
const L=load;
load=function(i,play,start){
  if(!Q.length)return;
  if(!ready){L(i,play,start);if(play&&makeP)makeP.then(()=>setTimeout(()=>pl(cur,true,nowT()),400)).catch(()=>{});return}
  cur=(i+Q.length)%Q.length;const it=Q[cur];lyrFor=null;listened=0;counted=false;saveQ();showTrack(it);renderQueue();
  pl(cur,play,start);
};
const S=onState;
onState=function(e){
  if(e.data===1||e.data===3||e.data===-1){try{const k=player.getPlaylistIndex();
    if(k>=0&&map[k]!=null&&map[k]!==cur){cur=map[k];const it=Q[cur];lyrFor=null;listened=0;counted=false;saveQ();showTrack(it);renderQueue()}}catch(x){}}
  S(e);
};
const E=ended;
ended=function(){
  if(sleep==='end'||prefs.repeat==='one'||prefs.shuffle)return E();
  let k=-1;try{k=player.getPlaylistIndex()}catch(x){}
  if(k>=0&&k<map.length-1)return;
  return E();
};
})();
