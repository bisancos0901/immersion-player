/* ---------- 主畫面圖示：黑底白音符＋炫彩邊框 ---------- */
(()=>{try{const S=180,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),k=S/512;
x.fillStyle='#000';x.fillRect(0,0,S,S);x.scale(k,k);
const rr=(p,r)=>{x.beginPath();x.roundRect?x.roundRect(p,p,512-2*p,512-2*p,r):x.rect(p,p,512-2*p,512-2*p)};
const bg=x.createRadialGradient(230,205,20,256,256,380);bg.addColorStop(0,'#1c1c22');bg.addColorStop(1,'#020203');rr(40,104);x.fillStyle=bg;x.fill();
const g=x.createLinearGradient(0,0,512,512);[[0,'#4fd8ff'],[.22,'#fff'],[.45,'rgba(59,108,255,.2)'],[.62,'#ffd36b'],[.8,'rgba(255,122,60,.3)'],[1,'#5ee6ff']].forEach(s=>g.addColorStop(...s));
x.strokeStyle=g;x.lineWidth=14;x.shadowColor='rgba(120,200,255,.8)';x.shadowBlur=24;rr(46,100);x.stroke();x.shadowBlur=0;x.lineWidth=4;rr(46,100);x.stroke();
x.fillStyle='#fff';x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=18;x.shadowOffsetY=6;
x.beginPath();x.moveTo(206,160);x.lineTo(356,124);x.lineTo(356,168);x.lineTo(228,198);x.lineTo(228,354);x.lineTo(206,354);x.closePath();x.fill();
x.fillRect(334,128,22,196);
[[184,356],[312,326]].forEach(([cx,cy])=>{x.beginPath();x.ellipse(cx,cy,44,33,-22*Math.PI/180,0,Math.PI*2);x.fill()});
const u=c.toDataURL('image/png');
document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(l=>l.remove());
const l=document.createElement('link');l.rel='apple-touch-icon';l.href=u;document.head.appendChild(l);
const f=document.querySelector('link[rel="icon"]');if(f)f.href='icon.svg?v=8';
}catch(e){}})();
