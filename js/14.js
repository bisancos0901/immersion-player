/* Immersive music：大標題發光、小字特黑體（跟影片站同一種風格） */
'use strict';
(() => {
const f = document.createElement('link');
f.rel = 'stylesheet';
f.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@900&display=swap';
document.head.appendChild(f);
const s = document.createElement('style');
s.textContent = `
.brand,.meta h1,.sh h2,#mpOv .hi b{text-shadow:0 0 10px rgba(255,255,255,.55),0 0 26px rgba(255,255,255,.28),0 0 48px rgba(215,247,91,.18)}
.brand,.sh h2{font-weight:900}
.meta h1{font-weight:900;letter-spacing:.01em}
.meta p,.times,.pill,.sheet h3,.pltabs,.seg,.btn,.toast,.banner,.res,.q,.top5,.pl-main,.today,.big-n,.field label,.stepper{font-weight:900}
#mpOv .bub button:not([aria-pressed=true]){box-shadow:0 0 0 1.5px rgba(215,247,91,.26),0 0 14px rgba(215,247,91,.14),inset 0 1px 1px rgba(255,255,255,.08),0 8px 22px rgba(0,0,0,.45)}
#mpOv .bub button:not([aria-pressed=true]):hover{box-shadow:0 0 0 2px rgba(215,247,91,.6),0 0 22px rgba(215,247,91,.35),inset 0 1px 1px rgba(255,255,255,.1)}
.app[data-view=lyrics] .meta h1{text-shadow:0 0 8px rgba(255,255,255,.4),0 0 20px rgba(255,255,255,.18)}`;
document.head.appendChild(s);
})();
