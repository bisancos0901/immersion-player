/* 沉浸播放器：先抓網路最新版，離線時才用快取
   Immersive Shield：網頁自己要載入的追蹤器／廣告／黑名單資源，在這裡直接擋下（不會連到那些網站）。
   瀏覽器只讓 Service Worker 看到「本網站網頁」發出的請求，YouTube 播放器 iframe 裡面的請求看不到、也不處理。 */
/* v7：每個檔案只留最新一份（以前每個 ?v=、?t= 版本都各存一份，會一直累積）。換新名字時舊的 v6 快取會整個清掉 */
const C='immersion-v7',SC='immersion-shield-cfg';
try{importScripts('js/shield-rules.js?v=2')}catch(e){}
const R=self.IMM_SHIELD_RULES||null;
let cfg=null;
const cfgReady=caches.open(SC).then(c=>c.match('cfg')).then(r=>r?r.json():null).then(j=>{if(j&&!cfg&&R)cfg=R.fix(j)}).catch(()=>{});
self.addEventListener('message',e=>{const d=e.data;
  /* 控制台問「你在嗎、拿到的設定是第幾版」：照實回答，控制台才不會把還沒生效的防護說成已生效 */
  if(d&&d.type==='shield-ping'){try{e.source&&e.source.postMessage({type:'shield-pong',id:d.id,rules:R?R.VERSION:null,cache:C,hasCfg:!!cfg,rev:cfg?cfg.rev:null,on:cfg?cfg.on:null})}catch(x){}return}
  if(!R||!d||d.type!=='shield-cfg'||!d.cfg)return;cfg=R.fix(d.cfg);caches.open(SC).then(c=>c.put('cfg',new Response(JSON.stringify(cfg),{headers:{'content-type':'application/json'}}))).catch(()=>{})});
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(['./','./index.html','./manifest.json','./icon.svg'].map(u=>c.add(u).catch(()=>{})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!==SC).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
function blockedResponse(r){const d=r.destination;
  if(d==='script')return new Response('/* Immersive Shield */',{status:200,headers:{'content-type':'text/javascript'}});
  if(d==='style')return new Response('',{status:200,headers:{'content-type':'text/css'}});
  return new Response(null,{status:204});}
function tell(e,u,cat,rule){if(!e.clientId)return;self.clients.get(e.clientId).then(c=>{if(c)c.postMessage({type:'shield-blocked',host:u.hostname,path:u.pathname.slice(0,60),cat,rule:rule||'',dest:e.request.destination})}).catch(()=>{})}
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(u.origin!==location.origin){
    /* 只處理一般資源；整頁跳轉、非 http(s) 一律不碰 */
    if(!R||r.mode==='navigate'||!/^https?:$/.test(u.protocol))return;
    if(cfg){const v=R.classify(u.hostname,cfg);if(v.block){tell(e,u,v.cat,v.rule);e.respondWith(blockedResponse(r))}return}
    /* Service Worker 剛被喚醒、設定還沒讀到：只有預設會擋的網域才等設定讀完再決定，其他網域完全不碰 */
    if(!R.classify(u.hostname,null).block)return;
    e.respondWith(cfgReady.then(()=>{const v=R.classify(u.hostname,cfg||R.DEFAULTS);if(v.block){tell(e,u,v.cat,v.rule);return blockedResponse(r)}return fetch(r)}));
    return;
  }
  if(r.method!=='GET')return;
  const key=u.origin+u.pathname;
  e.respondWith(fetch(r).then(res=>{if(res.ok&&res.type==='basic'){const cp=res.clone();caches.open(C).then(c=>c.put(key,cp)).catch(()=>{})}return res})
    .catch(()=>caches.match(key).then(m=>m||caches.match(r,{ignoreSearch:true})).then(m=>m||caches.match(new URL('./index.html',location.href).href)).then(m=>m||caches.match(new URL('./',location.href).href))));
});
