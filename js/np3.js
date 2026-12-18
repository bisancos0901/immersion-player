/* 手機播放畫面：海報式歌詞風格
   ‧ 整頁背景＝目前歌曲的封面照片（變暗），下方漸層到深色
   ‧ 小字英文副標「歌手 / 頻道」＋ 明體大標題「[ 歌名 ]」＋ 目前時間
   ‧ 滾動歌詞：一句一句平滑往上捲，目前這句放大、黃色，字跟著歌聲由左到右填滿；點一下打開完整歌詞
   ‧ 只在手機寬度（< 900px）的「正在播放」畫面生效，電腦版不變
   ‧ YouTube 影片照樣完整露出（不蓋、不藏），這裡只加在影片下方 */
(() => {
  const app = document.getElementById('app');
  const meta = app && app.querySelector('.meta');
  if (!meta || document.getElementById('np3hd')) return;
  document.body.classList.add('np3');

  const bg = document.createElement('div');
  bg.id = 'np3bg'; bg.setAttribute('aria-hidden', 'true');
  const shade = document.querySelector('.shade');
  (shade ? shade.parentNode.insertBefore(bg, shade) : document.body.prepend(bg));

  const hd = document.createElement('div');
  hd.id = 'np3hd';
  hd.innerHTML = '<p id="np3sub"></p><h2 id="np3ttl"></h2><p id="np3time">0:00</p>' +
    '<button type="button" id="np3ly" aria-label="打開完整歌詞"><div class="trk"></div></button>';
  meta.prepend(hd);
  const $ = id => document.getElementById(id);
  const lyB = $('np3ly'), trk = lyB.firstElementChild;

  lyB.onclick = () => { try { if (typeof toggleLyr === 'function') toggleLyr(); } catch (e) {} };

  // 把 YouTube 標題整理成「歌名」「歌手」：拿掉『歌詞』【MV】(Official…) 之類
  const strip = s => String(s || '')
    .replace(/[『「【\[（(《][^』」】\]）)》]*[』」】\]）)》]/g, ' ')
    .replace(/\b(official|music|video|lyrics?|mv|audio|hd|4k)\b/gi, ' ')
    .replace(/[|｜].*$/, '').replace(/\s+/g, ' ').trim();
  function names(it) {
    if (it.st) return { t: it.st, a: it.sa || it.author || '' };
    let t = '', a = '';
    try { const q = (typeof queries === 'function' ? queries(it.title || '', it.author || '') : [])[0]; if (q) { t = q.track || ''; a = q.artist || ''; } } catch (e) {}
    if (!t) { const s = strip(it.title); const m = s.match(/^(.+?)\s+[-–—]\s+(.+)$/); if (m) { a = m[1]; t = m[2]; } else t = s || it.title || ''; }
    return { t: strip(t) || t, a: strip(a) || a };
  }

  let lastKey = '', lastBg = '', lastSig = '';
  const visible = () => document.body.dataset.u2 === 'np' && innerWidth < 900 && app.dataset.view !== 'lyrics';

  function song() {
    const it = (typeof Q !== 'undefined' && Q[cur]) || null;
    const key = it ? it.id + '|' + (it.st || it.title || '') + '|' + (it.sa || it.author || '') : '';
    if (key !== lastKey) {
      lastKey = key;
      if (!it) { $('np3ttl').textContent = '還沒有歌曲'; $('np3sub').textContent = ''; return; }
      const n = names(it), ch = String(it.author || '').replace(/\s*-\s*Topic$/i, '').trim();
      $('np3ttl').textContent = n.t;
      const parts = [n.a, ch].filter(Boolean).filter((x, i, A) => A.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i);
      $('np3sub').textContent = parts.join(' / ');
    }
    // 背景照片：用畫面上那張封面（YouTube 或本機歌曲都有）
    const im = meta.querySelector(':scope > img');
    let src = im && im.currentSrc || im && im.src || '';
    if (/ytimg\.com\/vi\/[\w-]{11}\/(default|mqdefault|sddefault)\.jpg/.test(src)) src = src.replace(/\/(default|mqdefault|sddefault)\.jpg/, '/hqdefault.jpg');
    if (!src && it && /^[\w-]{11}$/.test(it.id)) src = 'https://i.ytimg.com/vi/' + it.id + '/hqdefault.jpg';
    if (src !== lastBg) { lastBg = src; bg.style.backgroundImage = src ? 'url("' + src.replace(/"/g, '%22') + '")' : 'none'; }
  }

  // 歌詞：照原本的歌詞（#lyin）複製一份小的捲動版本；目前唱到哪個字也跟著原本的進度（--p）
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const words = el => { const ws = el ? el.querySelectorAll('.w') : []; return ws.length ? [...ws].map(w => w.textContent) : [((el && el.firstElementChild) || el || {}).textContent || '']; };
  let mine = [], srcWs = [], myWs = [], cur3 = -2, lastY = null, raf = 0;
  function build(L) {
    trk.innerHTML = [...L].map(el => '<div class="l"><span>' + words(el).map(w => '<span class="w">' + esc(w) + '</span>').join('') + '</span></div>').join('');
    mine = [...trk.children]; cur3 = -2; lastY = null;
  }
  function place(i) {
    const el = mine[Math.max(0, i)]; if (!el) return;
    const y = Math.round(lyB.clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2));
    if (lastY === null) { trk.style.transition = 'none'; trk.style.transform = 'translateY(' + y + 'px)'; void trk.offsetWidth; trk.style.transition = ''; }
    else if (Math.abs(y - lastY) > 1) trk.style.transform = 'translateY(' + y + 'px)';
    lastY = y;
  }
  function lyrics() {
    const L = document.querySelectorAll('#lyin .ln');
    if (!L.length) { if (lastSig !== 'none') { lastSig = 'none'; lyB.hidden = true; trk.innerHTML = ''; mine = []; } return; }
    lyB.hidden = false;
    const sig = L.length + ':' + (L[0].textContent || '') + ':' + (L[L.length - 1].textContent || '');
    if (sig !== lastSig) { lastSig = sig; build(L); }
    const on = document.querySelector('#lyin .ln.on');
    const i = on ? [...L].indexOf(on) : -1;
    if (i !== cur3) {
      if (mine[cur3]) { mine[cur3].classList.remove('on'); mine[cur3].classList.add('past'); }
      mine.forEach((m, k) => m.classList.toggle('past', i >= 0 && k < i));
      cur3 = i;
      if (mine[i]) mine[i].classList.add('on');
      srcWs = on ? [...on.querySelectorAll('.w')] : [];
      myWs = mine[i] ? [...mine[i].querySelectorAll('.w')] : [];
    }
    place(i);   // 每次都校正一下位置（字型載入、轉向後也會對準）
    if (!raf) raf = requestAnimationFrame(fill);
  }
  // 每一格畫面把「唱到哪」抄過來，字才會順順地被填滿
  function fill() {
    raf = 0;
    if (!visible() || document.hidden) return;
    for (let k = 0; k < myWs.length; k++) {
      const v = srcWs[k] ? srcWs[k].style.getPropertyValue('--p') : '';
      if (v && myWs[k]._p !== v) { myWs[k]._p = v; myWs[k].style.setProperty('--p', v); }
    }
    raf = requestAnimationFrame(fill);
  }

  function time() {
    const c = document.getElementById('cur');
    if (c) $('np3time').textContent = c.textContent;
  }

  function tick() {
    document.body.classList.toggle('np3on', visible());
    if (!visible()) return;
    song(); lyrics(); time();
  }
  tick();
  setInterval(tick, 200);
  addEventListener('resize', () => { lastY = null; tick(); });
})();
