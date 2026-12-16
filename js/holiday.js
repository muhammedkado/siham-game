/* سهام — ثيم رأس السنة (مؤقت): ثلج، أضواء زينة، خلفيات العيد، سهم الهدية، وإشعار إنو الثيم مؤقت.
 * كل شي هون بيشتغل بس بين START و END (بتوقيت الجهاز)، وبعدها بيختفي لحاله بلا تحديث.
 * ?holiday=1 بيشغّله للتجربة بأي وقت، و ?holiday=0 بيطفيه. اللاعب بيقدر يطفي المؤثرات من الإعدادات. */
(function (root) {
  'use strict';
  const START = new Date(2026, 11, 1), END = new Date(2027, 0, 11);   // آخر يوم: 10 كانون الثاني 2027
  const KEY = 'siham.holiday';
  let st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { st = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
  let q = null;
  try { q = new URLSearchParams(location.search).get('holiday'); } catch (e) { q = null; }
  if (q === '1' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) q = null;   // ?holiday=1 للتجربة على جهاز المطوّر بس، مش عالموقع الحقيقي
  const season = () => { if (q === '1') return true; if (q === '0') return false; const n = new Date(); return n >= START && n < END; };
  const on = () => season() && !st.off;
  const daysLeft = () => Math.max(1, Math.ceil((END - new Date()) / 864e5));
  const reduced = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

  // النصوص: Search Content Planner، review/copy.md. d = الأيام لحد نهاية آخر يوم (1 = اليوم هو الأخير)
  const TXT = {
    ar: {
      title: 'أجواء رأس السنة 🎄',
      body: 'ثلج وأضواء ملوّنة وسهم هدية يمنحك عملات! وستايل «أضواء الزينة» هدية لك في المتجر. هذه الأجواء مؤقتة وتنتهي في 10 يناير 2027.',
      ok: 'هيا نحتفل',
      badge: d => { const n = d - 1; return '🎄 ' + (n <= 0 ? 'ينتهي اليوم' : n === 1 ? 'ينتهي غداً' : n === 2 ? 'ينتهي بعد يومين' : n <= 10 ? `ينتهي بعد ${n} أيام` : `ينتهي بعد ${n} يوماً`); },
      setting: 'أجواء رأس السنة',
      settingSub: 'ثلج وأضواء وخلفيات احتفالية حتى 10 يناير',
      gift: 'سهم الهدية',
      giftTip: 'حرّر سهم الهدية 🎁 لتحصل على عملات!',
      giftDesc: 'السهم الذي يحمل علبة هدية 🎁: حرّره لتربح 5 عملات! هدية واحدة في كل مرحلة، حتى 10 يناير.',
      present: '🎄 هدية رأس السنة',
      off: 'إيقاف الزينة',
    },
    en: {
      title: 'New Year Vibes 🎄',
      body: 'Snow, colored lights and a gift arrow that gives coins! And the Festive Lights style is waiting in the shop as a present. This theme is temporary and ends on 10 Jan 2027.',
      ok: 'Let’s go!',
      badge: d => { const n = d - 1; return '🎄 ' + (n <= 0 ? 'Ends today' : n === 1 ? 'Ends tomorrow' : `Ends in ${n} days`); },
      setting: 'New Year theme',
      settingSub: 'Snow, lights and festive backgrounds until 10 Jan',
      gift: 'Gift Arrow',
      giftTip: 'Clear the gift arrow 🎁 to win coins!',
      giftDesc: 'The arrow with a gift box 🎁: clear it to win 5 coins! One gift per level, until 10 Jan.',
      present: '🎄 New Year gift',
      off: 'Turn off decorations',
    },
  };
  // عربي وإنجليزي هون؛ باقي اللغات بـ langs.js (I18N.<code>._ny، و badge نصوص بدل دالة). الناقص = إنجليزي
  const lang = () => document.documentElement.lang || 'en';
  const T = k => {
    const L = lang(), d = TXT[L] || ((root.I18N || {})[L] || {})._ny || TXT.en;
    if (k === 'badge' && !d.badge && d.badgeDays) return n0 => { const n = n0 - 1; return '🎄 ' + (n <= 0 ? d.badgeToday : n === 1 ? d.badgeTomorrow : d.badgeDays.replace('{n}', n)); };
    return d[k] != null ? d[k] : TXT.en[k];
  };

  /** المرشّحين لسهم الهدية بترتيب ثابت لنفس المرحلة (المحرّك بياخد أول واحد وراه 3–15 سهم) */
  function giftIds(arrows, W, H) {
    if (!season()) return [];   // الهدايا بتضل حتى لو اللاعب طفى الزينة (هي عملات، مش مؤثرات)
    const plain = arrows.filter(a => !a.kind);
    if (plain.length < 12) return [];
    let h = (W * 131 + H * 7 + arrows.length) | 0;
    const score = a => { h = (Math.imul(h ^ (a.cells[0] + 1), 2654435761) + a.id) | 0; return h >>> 0; };
    return plain.map(a => [score(a), a.id]).sort((x, y) => x[0] - y[0]).map(x => x[1]);   // ترتيب ثابت؛ المحرّك بيختار منهم سهم واحد
  }

  // ——— المؤثرات ———
  let snowCv = null, lights = null, badge = null, row = null, raf = 0, flakes = [], lastT = 0, screen = '', arrowsN = 0, paused = false, blank = false;
  const lowEnd = (() => { try { return (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2; } catch (e) { return false; } })();
  const anyModal = () => { const m = document.getElementById('modal'); return !!document.querySelector('.ny-modal') || !!(m && !m.classList.contains('hidden')); };
  function setScreen(sc) { if (sc === screen) return; screen = sc; if (snowCv) snowCv.dataset.screen = sc; if (lights) lights.dataset.screen = sc; }
  function activeScreen() { const s = document.querySelector('.screen.active'); return s ? s.id : 'home'; }
  function makeFlakes(n) {
    flakes = [];
    for (let i = 0; i < n; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 1.2 + Math.random() * 2.6, v: 18 + Math.random() * 34, w: Math.random() * 6.28, a: 0.45 + Math.random() * 0.5 });
  }
  function sizeSnow() {
    if (!snowCv) return;
    const r = snowCv.getBoundingClientRect();
    snowCv.width = Math.max(1, Math.round(r.width)); snowCv.height = Math.max(1, Math.round(r.height));   // دقة 1: الثلج ناعم أصلاً، وأرخص على الموبايلات الضعيفة
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (document.hidden || !snowCv) return;
    setScreen(activeScreen());
    if (now - lastT < (lowEnd ? 41 : 33)) return;   // ~30 إطار بالثانية بيكفي للثلج (24 عالموبايلات الضعيفة)
    paint(now);
  }
  function paint(now) {
    const dt = Math.min(0.1, (now - lastT) / 1000 || 0.033); lastT = now;
    const sc = screen, g = snowCv.getContext('2d'), W = snowCv.width, H = snowCv.height;
    // نافذة مفتوحة: الثلج بيوقف (ما في داعي نرسم ورا النافذة)
    if (anyModal()) { if (!paused) { g.clearRect(0, 0, W, H); paused = true; } return; }
    paused = false;
    // باللعب: ثلج خفيف وبطيء، وما في ثلج أبداً عالرقع الكبيرة (40 سهم وفوق) حتى ما يلهي ولا يتقّل
    const playing = sc === 'game', n = playing ? (arrowsN >= 40 ? 0 : Math.min(lowEnd ? 9 : 18, flakes.length)) : flakes.length;
    // 3.19.1: ما في ثلج → منمسح مرة وحدة وبس (قبل: مسح الشاشة كلها 30 مرة بالثانية، والموبايل يعيد تركيب الطبقة كل مرة)
    if (!n) { if (!blank) { g.clearRect(0, 0, W, H); blank = true; } return; }
    blank = false;
    g.clearRect(0, 0, W, H);
    const dark = document.body.dataset.theme === 'dark';
    g.fillStyle = '#ffffff'; g.lineWidth = 1; g.strokeStyle = 'rgba(90,110,170,.35)';
    for (let i = 0; i < n; i++) {
      const f = flakes[i];
      f.y += (f.v * (playing ? 0.6 : 1) * dt) / H; f.w += dt * 1.2;
      if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
      const x = f.x * W + Math.sin(f.w) * 10, y = f.y * H;
      g.globalAlpha = f.a * (playing ? 0.55 : 1) * (dark ? 0.9 : 0.85);
      g.beginPath(); g.arc(x, y, f.r, 0, 6.283); g.fill();
      if (!dark) g.stroke();   // حافة خفيفة: الأبيض لحاله ما بيبيّن عالخلفية الفاتحة
    }
    g.globalAlpha = 1;
  }
  function staticSnow() {
    if (!snowCv) return;
    const g = snowCv.getContext('2d');
    if (screen !== 'home' || anyModal()) { g.clearRect(0, 0, snowCv.width, snowCv.height); paused = anyModal(); return; }
    lastT = 0; paint(performance.now());
  }
  function buildLights() {
    const el = document.createElement('div');
    el.className = 'ny-lights'; el.setAttribute('aria-hidden', 'true');
    const cols = ['red', 'gold', 'green', 'blue', 'pink'];
    // 4 تموّجات: السلك على y=2 عند نقاط التعليق و y=12 بالنص، ورأس أوطى لمبة ≤ 22px (فوق عنوان اللعبة)
    let svg = '<svg viewBox="0 0 400 24" preserveAspectRatio="none"><path d="M0 2 Q50 22 100 2 T200 2 T300 2 T400 2" fill="none" stroke="var(--ny-wire)" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg><div class="ny-bulbs">';
    for (let i = 0; i < 15; i++) {
      const x = (i + 0.5) / 15, u = (x * 4) % 1, y = 2 + 40 * u * (1 - u);   // نفس منحنى السلك
      svg += `<i style="left:${(x * 100).toFixed(2)}%;top:${y.toFixed(1)}px;--c:var(--ny-${cols[i % cols.length]});animation-delay:${(-i * 0.37).toFixed(2)}s"></i>`;
    }
    el.innerHTML = svg + '</div>';
    return el;
  }
  function start() {
    const app = document.getElementById('app');
    if (!app || snowCv) return;
    document.body.classList.add('ny');
    snowCv = document.createElement('canvas'); snowCv.className = 'ny-snow'; snowCv.setAttribute('aria-hidden', 'true');
    app.insertBefore(snowCv, app.firstChild);
    lights = buildLights(); app.insertBefore(lights, snowCv.nextSibling);
    makeFlakes(reduced ? 12 : lowEnd ? 18 : 36); sizeSnow(); setScreen(activeScreen());
    root.addEventListener('resize', sizeSnow);
    // حركة مخففة: ثلج ثابت بالرئيسية بس، بيتمسح بباقي الشاشات وورا النوافذ
    if (!reduced) raf = requestAnimationFrame(loop);
    else { const still = () => { const sc = activeScreen(), m = anyModal(); if (sc === screen && m === paused) return; setScreen(sc); paused = false; staticSnow(); }; screen = ''; still(); raf = setInterval(still, 400); }
  }
  function stop() {
    document.body.classList.remove('ny');
    cancelAnimationFrame(raf); clearInterval(raf); raf = 0;
    if (snowCv) snowCv.remove(); if (lights) lights.remove(); snowCv = lights = null;
    root.removeEventListener('resize', sizeSnow);
  }

  // ——— الشارة بالرئيسية، والإشعار لمرة وحدة، وزر الإعدادات ———
  function renderBadge() {
    const logo = document.querySelector('#home .logo');
    if (!logo) return;
    if (!on()) { if (badge) badge.remove(); badge = null; return; }   // الزينة طافية: ما في شارة
    if (!badge) {
      badge = document.createElement('button'); badge.className = 'ny-badge'; badge.type = 'button';
      badge.addEventListener('click', () => notice(true));
      logo.appendChild(badge);
    }
    badge.textContent = T('badge')(daysLeft());
    badge.setAttribute('aria-label', T('setting') + (lang() === 'ar' ? '، ' : ', ') + badge.textContent.replace('🎄 ', ''));
  }
  function notice(force) {
    if (!season() || (!force && st.seen)) return;
    const m = document.getElementById('modal');
    // نافذة تانية مفتوحة (هدية الدخول…) أو اللاعب مش بالرئيسية أو لسا ما خلّص المرحلة 1: نستنّى
    const ready = !root.Holiday.canNotice || root.Holiday.canNotice();
    if (!force && ((m && !m.classList.contains('hidden')) || !ready)) { setTimeout(() => notice(false), 2500); return; }
    if (document.querySelector('.ny-modal')) return;
    st.seen = 1; save();
    const w = document.createElement('div');
    w.className = 'ny-modal'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'ny-title');
    w.innerHTML = `<div class="ny-card"><div class="ny-art" aria-hidden="true"><span>🎄</span><span>❄️</span><span>🎁</span></div><h3 id="ny-title"></h3><p></p><small></small><button class="btn primary" type="button"></button><button class="ny-off" type="button"></button></div>`;
    w.querySelector('h3').textContent = T('title');
    w.querySelector('p').textContent = T('body');
    w.querySelector('small').textContent = T('badge')(daysLeft());
    const b = w.querySelector('button'); b.textContent = T('ok');
    const esc = e => { if (e.key === 'Escape') close(); };
    const close = () => { document.removeEventListener('keydown', esc); w.classList.add('out'); setTimeout(() => w.remove(), 220); };
    document.addEventListener('keydown', esc);
    b.addEventListener('click', close);
    const offB = w.querySelector('.ny-off');
    if (on()) { offB.textContent = T('off'); offB.addEventListener('click', () => { setOff(true); refresh(); close(); }); } else offB.remove(); w.addEventListener('click', e => { if (e.target === w) close(); });
    document.getElementById('app').appendChild(w);
    setTimeout(() => b.focus && b.focus(), 50);
  }
  function renderSetting() {
    const ref = document.getElementById('set-update');
    if (!ref) return;
    if (!season()) { if (row) row.remove(); row = null; return; }
    if (!row) {
      row = document.createElement('label'); row.className = 'set-row ny-row';
      row.innerHTML = '<span><span></span><small></small></span><input type="checkbox" class="switch">';
      row.querySelector('input').addEventListener('change', e => { setOff(!e.target.checked); });
      ref.parentNode.insertBefore(row, ref);
    }
    row.querySelector('span > span').textContent = T('setting') + ' 🎄';
    row.querySelector('small').textContent = T('settingSub');
    row.querySelector('input').checked = !st.off;
  }
  function setOff(off) {
    st.off = !!off; save();
    if (on()) start(); else stop();
    refresh();   // الشارة بتظهر/بتختفي فوراً
    if (root.Holiday.onChange) try { root.Holiday.onChange(); } catch (e) { /* ignore */ }
  }
  function refresh() { renderBadge(); renderSetting(); }

  function init() {
    if (!season()) return;
    if (on()) start();
    refresh();
    // اللغة بتتغيّر من الإعدادات: نحدّث النصوص كل ما انفتحت شاشة
    new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    setTimeout(() => notice(false), 1400);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  const board = n => { arrowsN = n | 0; };
  root.Holiday = { season, on, daysLeft, giftIds, T, setOff, refresh, notice, board, onChange: null, canNotice: null };
})(window);
