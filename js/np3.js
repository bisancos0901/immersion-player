/* 手機播放畫面：海報式歌詞風格
   ‧ 整頁背景＝目前歌曲的封面照片（變暗），下方漸層到深色
   ‧ 小字英文副標「歌手 / 頻道」＋ 明體大標題「[ 歌名 ]」＋ 目前時間
   ‧ 三行歌詞：上一句（淡）、目前這句（大、黃色）、下一句（淡）；點一下打開完整歌詞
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
    '<button type="button" id="np3ly" aria-label="打開完整歌詞"><span class="p"></span><span class="c"></span><span class="n"></span></button>';
  meta.prepend(hd);
  const $ = id => document.getElementById(id);
  const lyB = $('np3ly'), [lp, lc, ln] = lyB.children;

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

  let lastKey = '', lastBg = '', lastLine = null, lastSig = '';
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

  const txt = el => el ? (el.firstElementChild || el).textContent.trim() : '';
  function lyrics() {
    const L = document.querySelectorAll('#lyin .ln');
    if (!L.length) { if (lastSig !== 'none') { lastSig = 'none'; lyB.hidden = true; } return; }
    lyB.hidden = false;
    const on = document.querySelector('#lyin .ln.on');
    const i = on ? [...L].indexOf(on) : -1;
    const sig = L.length + ':' + i + ':' + txt(L[0]);
    if (sig === lastSig) return;
    lastSig = sig;
    lp.textContent = i > 0 ? txt(L[i - 1]) : '';
    lc.textContent = i >= 0 ? txt(on) : '♪';
    ln.textContent = txt(L[i + 1]);
    if (lastLine !== null && i !== lastLine) { lyB.classList.remove('go'); void lyB.offsetWidth; lyB.classList.add('go'); }
    lastLine = i;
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
  addEventListener('resize', tick);
})();
