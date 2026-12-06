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
  const season = () => { if (q === '1') return true; if (q === '0') return false; const n = new Date(); return n >= START && n < END; };
  const on = () => season() && !st.off;
  const daysLeft = () => Math.max(1, Math.ceil((END - new Date()) / 864e5));
  const reduced = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

  // النصوص: Search Content Planner، review/copy.md. d = الأيام لحد نهاية آخر يوم (1 = اليوم هو الأخير)
  const TXT = {
    ar: {
      title: 'أجواء رأس السنة 🎄',
      body: 'ثلج وأضواء ملوّنة وسهم هدية يمنحك عملات! وأسهمك صار لها مظهر «أضواء الزينة» هديةً. هذه الأجواء مؤقتة وتنتهي في 10 يناير 2027.',
      ok: 'هيا نحتفل',
      badge: d => { const n = d - 1; return '🎄 ' + (n <= 0 ? 'ينتهي اليوم' : n === 1 ? 'ينتهي غداً' : n === 2 ? 'ينتهي بعد يومين' : n <= 10 ? `ينتهي بعد ${n} أيام` : `ينتهي بعد ${n} يوماً`); },
      setting: 'أجواء رأس السنة',
      settingSub: 'ثلج وأضواء وخلفيات احتفالية حتى 10 يناير',
      gift: 'سهم الهدية',
      giftTip: 'حرّر سهم الهدية 🎁 لتحصل على عملات!',
    },
    en: {
      title: 'New Year Vibes 🎄',
      body: 'Snow, colored lights and a gift arrow that gives coins! Plus the «Festive Lights» arrow style as a present. This theme is temporary and ends on 10 Jan 2027.',
      ok: 'Let’s go!',
      badge: d => { const n = d - 1; return '🎄 ' + (n <= 0 ? 'Ends today' : n === 1 ? 'Ends tomorrow' : `Ends in ${n} days`); },
      setting: 'New Year theme',
      settingSub: 'Snow, lights and festive backgrounds until 10 Jan',
      gift: 'Gift Arrow',
      giftTip: 'Clear the gift arrow 🎁 to win coins!',
    },
  };
  const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'ar');
  const T = k => TXT[lang()][k];

  /** كم سهم هدية بالمرحلة (حسب حجمها)، وأي أسهم: ثابتة لنفس المرحلة حتى لو رجع اللاعب */
  function giftIds(arrows, W, H) {
    if (!on()) return [];
    const plain = arrows.filter(a => !a.kind);
    const n = plain.length >= 150 ? 3 : plain.length >= 60 ? 2 : plain.length >= 12 ? 1 : 0;
    if (!n) return [];
    let h = (W * 131 + H * 7 + arrows.length) | 0;
    const score = a => { h = (Math.imul(h ^ (a.cells[0] + 1), 2654435761) + a.id) | 0; return h >>> 0; };
    return plain.map(a => [score(a), a.id]).sort((x, y) => x[0] - y[0]).slice(0, n).map(x => x[1]);
  }

  // ——— المؤثرات ———
  let snowCv = null, lights = null, badge = null, row = null, raf = 0, flakes = [], lastT = 0, screen = 'home';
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
    if (now - lastT < 33) return;   // ~30 إطار بالثانية بيكفي للثلج
    const dt = Math.min(0.1, (now - lastT) / 1000 || 0.033); lastT = now;
    const sc = activeScreen();
    if (sc !== screen) { screen = sc; snowCv.dataset.screen = sc; if (lights) lights.dataset.screen = sc; }
    const g = snowCv.getContext('2d'), W = snowCv.width, H = snowCv.height;
    g.clearRect(0, 0, W, H);
    const playing = sc === 'game', n = playing ? Math.min(14, flakes.length) : flakes.length;   // باللعب: ثلج خفيف وبطيء ما بيلهي عن الرقعة
    const dark = document.body.dataset.theme === 'dark';
    g.fillStyle = dark ? '#ffffff' : '#ffffff';
    for (let i = 0; i < n; i++) {
      const f = flakes[i];
      f.y += (f.v * (playing ? 0.6 : 1) * dt) / H; f.w += dt * 1.2;
      if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
      const x = f.x * W + Math.sin(f.w) * 10, y = f.y * H;
      g.globalAlpha = f.a * (playing ? 0.55 : 1) * (dark ? 0.9 : 0.85);
      g.beginPath(); g.arc(x, y, f.r, 0, 6.283); g.fill();
    }
    g.globalAlpha = 1;
  }
  function buildLights() {
    const el = document.createElement('div');
    el.className = 'ny-lights'; el.setAttribute('aria-hidden', 'true');
    const cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff'];
    let svg = '<svg viewBox="0 0 400 34" preserveAspectRatio="none"><path d="M0 6 Q50 26 100 8 T200 8 T300 8 T400 6" fill="none" stroke="#2c3e35" stroke-width="1.6"/></svg><div class="ny-bulbs">';
    for (let i = 0; i < 16; i++) {
      const x = (i + 0.5) / 16, sag = Math.abs(Math.sin(Math.PI * ((x * 400) % 100) / 100));   // تقريباً على نفس تموّج السلك
      svg += `<i style="left:${(x * 100).toFixed(2)}%;top:${(6 + sag * 14).toFixed(1)}px;--c:${cols[i % cols.length]};animation-delay:${((i * 0.37) % 1.8).toFixed(2)}s"></i>`;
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
    makeFlakes(reduced ? 18 : 46); sizeSnow();
    root.addEventListener('resize', sizeSnow);
    if (!reduced) raf = requestAnimationFrame(loop); else loop(performance.now() + 100);
  }
  function stop() {
    document.body.classList.remove('ny');
    cancelAnimationFrame(raf); raf = 0;
    if (snowCv) snowCv.remove(); if (lights) lights.remove(); snowCv = lights = null;
    root.removeEventListener('resize', sizeSnow);
  }

  // ——— الشارة بالرئيسية، والإشعار لمرة وحدة، وزر الإعدادات ———
  function renderBadge() {
    const logo = document.querySelector('#home .logo');
    if (!logo) return;
    if (!season()) { if (badge) badge.remove(); badge = null; return; }
    if (!badge) {
      badge = document.createElement('button'); badge.className = 'ny-badge'; badge.type = 'button';
      badge.addEventListener('click', () => notice(true));
      logo.appendChild(badge);
    }
    badge.textContent = T('badge')(daysLeft());
  }
  function notice(force) {
    if (!season() || (!force && st.seen)) return;
    const m = document.getElementById('modal');
    if (!force && m && !m.classList.contains('hidden')) { setTimeout(() => notice(false), 2500); return; }   // نافذة تانية مفتوحة (هدية الدخول…): نستنّى
    if (document.querySelector('.ny-modal')) return;
    st.seen = 1; save();
    const w = document.createElement('div');
    w.className = 'ny-modal'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.innerHTML = `<div class="ny-card"><div class="ny-art" aria-hidden="true"><span>🎄</span><span>❄️</span><span>🎁</span></div><h3></h3><p></p><small></small><button class="btn primary" type="button"></button></div>`;
    w.querySelector('h3').textContent = T('title');
    w.querySelector('p').textContent = T('body');
    w.querySelector('small').textContent = T('badge')(daysLeft());
    const b = w.querySelector('button'); b.textContent = T('ok');
    const close = () => { w.classList.add('out'); setTimeout(() => w.remove(), 220); };
    b.addEventListener('click', close); w.addEventListener('click', e => { if (e.target === w) close(); });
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

  root.Holiday = { season, on, daysLeft, giftIds, T, setOff, refresh, notice, onChange: null };
})(window);
