/* سهام — واجهة التطبيق: الشاشات، الحفظ، الأوضاع */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const KEY = 'siham.v1';

  // ——— الحفظ ———
  const DEFAULT = {
    level: 1, stars: {}, hints: 3, lenses: 3, pics: {}, pack: {}, gifts: [], ad: { wins: 0, last: 0 },
    daily: { last: null, streak: 0 },
    set: { theme: 'light', sound: true, music: true, vibe: true, lang: 'en', safe: true, timer: true },
    seen: {},
    // اقتصاد اللعبة: عملات + ستايلات أسهم + صندوق كنز + هدية يومية
    coins: 50, own: { trail: [0, 1], skin: [0] }, eq: { trail: 1, skin: 0 }, chest: 0, chestReady: 0,
    login: { last: null, day: 0 },
    // إحصائيات: أفضل نتيجة لكل مرحلة + عدد مراحل اليوم
    rec: {}, today: { d: null, n: 0 }, wins: 0,
    // الحساب ولوحة الصدارة: الاسم والصورة + نقاط هذا الأسبوع
    prof: { n: '', a: -1, t: 0 }, wk: { id: '', s: 0 },
    // الميداليات: الدرجة المحققة لكل ميدالية + عدّادات التقدم
    med: {}, mp: {},
    // خرائط الترند: {رقم المرحلة: معرّف اللوحة} (0 = لوحة عادية — المرحلة بلّشت قبل ما توصل خريطة جديدة)
    lvPic: {},
  };
  const fresh = () => JSON.parse(JSON.stringify(DEFAULT));
  let S, hadSave = false;
  try { hadSave = !!localStorage.getItem(KEY); S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = fresh(); }
  // v3.2: «حماية اللمس الذكي» صارت مغلقة افتراضياً — مرة واحدة فقط للاعبين الحاليين (بعدها اختيارهم محفوظ)
  if (!S.seen) S.seen = {};
  // القصة (نسخة تجريبية بس، بينشال قبل Google Play): ?story=reset بيرجّع القصة من أولها، ?story=letter بيعتبر الرسالة انقطعت مبارح
  try { const q = /[?&]story=(reset|letter)/.exec(location.search);
    if (q && q[1] === 'reset') { for (const k in S.seen) if (/^st(_|Gap$|Letter$|Night$)/.test(k)) delete S.seen[k]; localStorage.setItem(KEY, JSON.stringify(S)); }
    if (q && q[1] === 'letter') { for (const k of ['stLetter', 'stNight']) if (S.seen[k]) S.seen[k] = '2000-01-01'; localStorage.setItem(KEY, JSON.stringify(S)); } } catch (e) { /* ignore */ }
  // design-fixes: اللاعب الجديد يبدأ واللمس الذكي مفعّل؛ الإطفاء لمرة واحدة يبقى للحفظ القديم فقط
  if (!S.seen.safeOff) { S.seen.safeOff = 1; if (hadSave) S.set = Object.assign({}, S.set, { safe: false }); }
  S.set = Object.assign({}, DEFAULT.set, S.set);
  // أول تشغيل بعد التنزيل: منسأل عن اللغة (lp = 0 لحد ما يختار). الحفظ القديم بلا lp = اختار من قبل، ما منسأله
  if (!hadSave) S.set.lp = 0;
  S.daily = Object.assign({}, DEFAULT.daily, S.daily);
  S.own = Object.assign(fresh().own, S.own); S.eq = Object.assign(fresh().eq, S.eq); S.login = Object.assign(fresh().login, S.login);
  S.prof = Object.assign(fresh().prof, S.prof);
  if (S.prof.a < 0) S.prof.a = Math.floor(Math.random() * 24);
  // ثيم رأس السنة (js/holiday.js): ستايل «أضواء الزينة» (رقم 12) هدية لكل لاعب خلال فترة الثيم، ويبقى معه بعدها
  const HOLI_TRAIL = 12;
  if (window.Holiday) Holiday.canNotice = () => current === 'home' && (S.level || 1) >= 2 && !langOpen;   // الإشعار بالرئيسية بس، وبعد ما يخلص المرحلة 1
  if (window.Holiday && Holiday.season() && !S.own.trail.includes(HOLI_TRAIL)) { S.own.trail.push(HOLI_TRAIL); S.seen.nyTrail = 0; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
  Gen.setLevelPics(() => S.lvPic);
  // التذكيرات (تطبيق أندرويد): الحالة هون لأن كل حفظ بيعيد حساب الخطة (التفاصيل بقسم «التذكيرات» تحت)
  const NF_KEY = 'siham.notif', NF = { api: 0, d: {}, last: '', t: 0, hidAt: 0 };
  try { const nb = window.AndroidBridge; NF.api = nb && nb.notifApi && nb.notifPlan ? nb.notifApi() | 0 : 0; } catch (e) { NF.api = 0; }
  try { NF.d = JSON.parse(localStorage.getItem(NF_KEY) || '{}') || {}; } catch (e) { NF.d = {}; }
  const nfSoon = () => { if (NF.api) { clearTimeout(NF.t); NF.t = setTimeout(nfSync, 1500); } };
  let cloudOn = false, cloudT = 0;
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
    nfSoon();
    if (cloudOn) { clearTimeout(cloudT); cloudT = setTimeout(() => cloudPush(), 4000); }
  };

  // النص الناقص بأي لغة بيرجع للإنجليزي (اللغة الافتراضية). العربي والإنجليزي بـ i18n.js، والباقي بـ langs.js
  const t = k => (I18N[S.set.lang] || I18N.en)[k] || I18N.en[k] || I18N.ar[k] || k;
  const RTL = { ar: 1 };
  const isRtl = () => !!RTL[S.set.lang];
  /** اسم لوحة أو ستايل ({ar, en}): لغة اللاعب، أو ترجمته من langs.js (مفتاحها الاسم الإنجليزي)، أو الإنجليزي (خرائط الترند بس ar/en) */
  const nm = o => (!o ? '' : o[S.set.lang] || ((I18N[S.set.lang] || {})._names || {})[o.en] || o.en || o.ar || '');

  // ——— أدوات ———
  // داخل تطبيق أندرويد: الاهتزاز ولون الأشرطة عبر جسر التطبيق (AndroidBridge)
  const NATIVE = window.AndroidBridge || null;
  // v3.19: «حمّلها من Google Play» بس بمتصفح أندرويد (مو داخل التطبيق، ولا آيفون ولا كمبيوتر). خفيف، واللاعب بيقدر يخفيه
  const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.siham.arrows';
  const PLAY_WEB = !NATIVE && /Android/i.test(navigator.userAgent || '') && location.protocol !== 'file:';
  const PLAY_HIDE = 'siham.playHide';
  let playHidden = false;
  try { playHidden = !!localStorage.getItem(PLAY_HIDE); } catch (e) { /* ignore */ }
  const playOn = () => PLAY_WEB && !playHidden;
  const playUrl = src => PLAY_URL + '&utm_source=siham-web&utm_campaign=' + src;
  // ——— الإعلانات (داخل تطبيق أندرويد فقط) ———
  // بدون بانر (سبّب ضغطات بالغلط تحت شريط التنقل). إعلان بين المراحل بحد أقصى مرة كل 3 مراحل ودقيقتين،
  // وإعلانات بمكافأة يختارها اللاعب بنفسه (تلميحات، عدسات، قلب إضافي، هدية الفوز)
  const ADS = (() => { try { return !!(NATIVE && NATIVE.adsOn && NATIVE.adsOn()); } catch (e) { return false; } })();
  const Ads = {
    cbs: {},
    ready() { if (!ADS) return false; try { return !!NATIVE.rewardedReady(); } catch (e) { return false; } },
    reward(tag, cb) {
      // إعلان واحد بوقت واحد: لمسة ثانية قبل ما يرد التطبيق كانت تضيّع مكافأة الأولى (الـ90 ثانية صمام أمان إذا ما وصل رد)
      if (!ADS || Date.now() - (Ads.busy || 0) < 90000) return;
      Ads.busy = Date.now(); Ads.cbs[tag] = cb;
      try { NATIVE.showRewarded(tag); } catch (e) { delete Ads.cbs[tag]; Ads.busy = 0; }
    },
    /** اطلب من التطبيق تحميل إعلان بمكافأة من هلق إذا ما في واحد جاهز */
    preload() { if (ADS) try { if (NATIVE.loadRewarded) NATIVE.loadRewarded(); } catch (e) { /* ignore */ } },
    /** متل reward، بس إذا الإعلان لسا ما حمّل بننتظره (لحد 15 ثانية) بدل ما نخفي الخيار عن اللاعب.
     *  btn = الزر يلي انكبس: بينكتب عليه «جارٍ التحميل»، وإذا تسكّرت النافذة أو تبدّلت بيتلغى الانتظار */
    rewardWait(tag, cb, btn) {
      if (!ADS || Ads.waiting) return;
      if (Ads.ready()) { Ads.reward(tag, cb); return; }
      const label = btn ? btn.innerHTML : '', t0 = Date.now();
      const live = () => !btn || (btn.isConnected && !$('modal').classList.contains('hidden'));
      if (btn) { btn.classList.add('busy'); btn.innerHTML = t('adLoading'); }
      Ads.preload();
      Ads.waiting = setInterval(() => {
        const ok = Ads.ready(), gone = !live();
        if (!ok && !gone && Date.now() - t0 < 15000) return;
        clearInterval(Ads.waiting); Ads.waiting = null;
        if (btn) { btn.classList.remove('busy'); btn.innerHTML = label; }
        if (gone) return;
        if (ok) Ads.reward(tag, cb); else toast(t('adFail'));
      }, 400);
    },
    /** مغادرة شاشة الفوز أو الخسارة (كل جولة تُحسب): go = فتح الصفحة الجاية.
     *  الإعلان، إذا إجا وقته، بيطلع قبلها مش بعدها: سياسة AdMob بتمنع إعلان بيظهر فوق صفحة انفتحت وإيد اللاعب عليها */
    between(go) {
      if (Ads.next) return;   // لمسة تانية والإعلان عم يفتح
      if (!ADS || G.mode === 'gift') { go(); return; }
      S.ad.wins = (S.ad.wins || 0) + 1; save();
      let ok = S.level >= 5 && S.ad.wins >= 3 && Date.now() - (S.ad.last || 0) >= 120000;
      try { ok = ok && !!NATIVE.interReady(); } catch (e) { ok = false; }
      if (!ok) { go(); return; }
      S.ad.wins = 0; S.ad.last = Date.now(); save();
      Ads.next = () => { clearTimeout(Ads.nextT); Ads.next = null; go(); };
      Ads.nextT = setTimeout(() => Ads.next && Ads.next(), 4000);   // صمام أمان: ما فتح الإعلان ولا وصل جواب
      try { NATIVE.interstitial(); } catch (e) { Ads.next(); }
    },
  };
  window.__adEvent = function (type, tag) {
    if (tag === 'inter') {
      if (type === 'shown') clearTimeout(Ads.nextT);                 // الإعلان مفتوح: منستنى لحد ما يتسكّر
      else { if (type === 'closed') { S.ad.last = Date.now(); save(); } if (Ads.next) Ads.next(); }
      return;
    }
    const cb = Ads.cbs[tag];
    delete Ads.cbs[tag];
    Ads.busy = 0;
    if (type === 'reward') { S.ad.last = Date.now(); save(); if (cb) cb(); }
    else if (type === 'failed') toast(t('adFail'));
  };

  function vibrate(ms) {
    if (!S.set.vibe) return;
    try {
      if (NATIVE) NATIVE.vibrate(String([].concat(ms)));
      else if (navigator.vibrate) navigator.vibrate(ms);
    } catch (e) { /* ignore */ }
  }
  let toastTimer = 0;
  function toast(msg, ms, html) {
    const el = $('toast');
    if (html) el.innerHTML = msg; else el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2200);
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // الوقت: mm:ss، وبعد الساعة h:mm:ss. تقريب لتحت: نفس الرقم باللعب وبالفوز وبالترتيب
  const fmtT = ms => { const v = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(v / 3600), m = String(Math.floor(v / 60) % 60).padStart(2, '0'), x = String(v % 60).padStart(2, '0'); return h ? h + ':' + m + ':' + x : m + ':' + x; };
  const icon = (id, cls) => `<svg class="ico ${cls || ''}"><use href="#${id}"/></svg>`;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const yesterday = () => { const d = new Date(Date.now() - 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  /** عدد الأيام بين تاريخين محليين (YYYY-MM-DD)، b ناقص a */
  const dayGap = (a, b) => { const p = x => { const [y, m, d] = String(x).split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };
  const cssVar = n => getComputedStyle(document.body).getPropertyValue(n).trim();

  /** يرسم لوحة (من فن البكسل أو من رقعة مرحلة) على canvas */
  function drawPic(canvas, src, mode) {
    // src: {W,H,mask,color} ؛ mode: 'full' | 'silhouette'
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const size = canvas.clientWidth || canvas.width;
    canvas.width = size * dpr; canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const s = size / Math.max(src.W, src.H);
    const ox = (size - src.W * s) / 2, oy = (size - src.H * s) / 2;
    const sil = cssVar('--cell');
    for (let i = 0; i < src.W * src.H; i++) {
      if (!src.mask[i]) continue;
      const x = i % src.W, y = (i / src.W) | 0;
      ctx.fillStyle = mode === 'silhouette' ? sil : src.color[i];
      ctx.fillRect(Math.floor(ox + x * s), Math.floor(oy + y * s), Math.ceil(s) + 0.5, Math.ceil(s) + 0.5);
    }
  }
  const picBoard = id => Gen.buildBoard(PICTURES.find(p => p.id === id), 32, false);
  /** النسخة الناعمة (HD) من لوحة — null إذا ما إلها نسخة (لوحات التعليم والهدايا) */
  function picHD(id, size, mirror, cb, k) {
    const pic = PICTURES.find(p => p.id === id);
    if (!pic || !(pic.shapes || pic.hd)) return null;
    return hdCanvas(pic, Math.max(6, Math.round(size || 20)), !!mirror, k || 32, false, cb);
  }
  /** يرسم لوحة بنسختها الناعمة إذا موجودة، وإلا بالبكسل */
  // fallback: لوحة جاهزة أو دالة بتحسبها (بس إذا لزمت). الدقة على قد حجم الكانفس المعروض، مش 32 بكسل لكل خانة
  function drawArt(canvas, id, size, mirror, mode, fallback) {
    const dpr = Math.min(3, window.devicePixelRatio || 1), sz = canvas.clientWidth || canvas.width;
    const k = Math.max(4, Math.min(32, Math.ceil(sz * dpr / Math.max(6, Math.round(size || 20)))));
    const hd = id ? picHD(id, size, mirror, () => drawArt(canvas, id, size, mirror, mode, fallback), k) : null;
    if (!hd || !hd._ready) { const fb = typeof fallback === 'function' ? fallback() : fallback; if (fb) drawPic(canvas, fb, mode); return; }
    canvas.width = sz * dpr; canvas.height = sz * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, sz, sz);
    const s = Math.min(sz / hd.width, sz / hd.height) * 0.96, w = hd.width * s, h = hd.height * s;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(hd, (sz - w) / 2, (sz - h) / 2, w, h);
    if (mode === 'silhouette') { ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = cssVar('--cell'); ctx.fillRect(0, 0, sz, sz); ctx.globalCompositeOperation = 'source-over'; }
  }
  const picCount = () => Gen.journeyPics().filter(p => S.pics[p.id]).length;

  // ——— خرائط الترند (من الإنترنت) ———
  const trendPics = () => (window.Trend ? Trend.list() : []);
  /** أحدث خريطة ترند ما شافها اللاعب بتنحط بمرحلته الحالية (مرة وحدة؛ المراحل اللي خلّصها ما بتتغير) */
  function assignTrend() {
    const n = S.level;
    if (!S.lvPic || typeof S.lvPic !== 'object') S.lvPic = {};
    if (n < 4 || n in S.lvPic) return false;
    const used = new Set(Object.values(S.lvPic));
    const p = trendPics().find(x => !used.has(x.id) && !S.pics[x.id] && !S.pack[x.id]);
    if (!p) return false;
    S.lvPic[n] = p.id; save();
    return true;
  }
  let trendAt = 0;
  function trendRefresh() {
    if (!window.Trend) return;
    trendAt = Date.now();
    Trend.refresh(() => Object.values(S.lvPic || {}).filter(Boolean)).then(fresh => {
      nfSoon();   // إعدادات التذكيرات عن بُعد بتيجي بنفس الملف
      if (!fresh.length) return;
      assignTrend();
      if (current === 'home') renderHome();
      else if (current === 'pack') renderPack();
      else if (current === 'gallery') renderGallery();
      if (current !== 'game') toast(t('trendNew'), 2600);
    });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - trendAt > 3 * 3600e3) trendRefresh(); });

  // ——— الشاشات ———
  let current = 'home', prevScreen = 'home';
  // صفحات شريط التنقل السفلي: التنقل بينها ما بيغيّر «رجوع» (بيرجع للمكان اللي جيت منه قبلها)
  const TABS = ['levels', 'gallery', 'shop', 'ranks', 'medals'];
  function show(id) {
    if (id === 'back') id = prevScreen === 'settings' ? 'home' : prevScreen;
    if (id !== current && !(TABS.includes(id) && TABS.includes(current))) prevScreen = current;
    // بين صفحات الشريط السفلي (والرئيسية): تبديل فوري بلا تلاشي، فالشريط ما بيرمش ولا بيتحرك
    const navPage = s => s === 'home' || TABS.includes(s);
    document.body.classList.toggle('tab-swap', navPage(id) && navPage(current));
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    current = id;
    if (id === 'game') { try { engine.kick(); } catch (e) { /* المحرّك لسا ما انعمل */ } }
    if (id === 'home') renderHome();
    if (id === 'levels') renderLevels();
    if (id === 'gallery') renderGallery();
    if (id === 'settings') renderSettings();
    if (id === 'pack') renderPack();
    if (id === 'shop') renderShop();
    if (id === 'ranks') renderRanks();
    if (id === 'medals') renderMedals();
    coinUI();
    hold('menu', id !== 'game'); timerUI();
    if (id === 'game') requestAnimationFrame(() => engine.resize());
    else { Music.stop(); idleStop(); }
    if (id === 'home') homePopups();
  }
  // نوافذ الرئيسية (هدية الدخول، الأوسمة، الحساب، التحديث): وحدة بكل رجعة، بعد ما تهدى الشاشة، وكل وحدة بوقتها
  let homePopT = 0;
  function homePopups(delay) {
    clearTimeout(homePopT);
    const steps = [maybeLogin, maybeStory, maybeMedals, maybeAskAccount, maybeUpdate];
    const next = i => {
      if (i >= steps.length || current !== 'home' || modalOpen) return;
      if (nyOpen()) { homePopT = setTimeout(() => next(i), 1500); return; }   // إشعار رأس السنة مفتوح: نستنّى يتسكّر
      steps[i]();
      if (!modalOpen) homePopT = setTimeout(() => next(i + 1), 250);
    };
    homePopT = setTimeout(() => next(0), delay || 700);
  }
  // نفس شريط التنقل تحت كل صفحة من صفحاته، والزر تبع الصفحة الحالية معلّم
  { const nav = document.querySelector('#home .bottom-nav');
    TABS.forEach(id => {
      const n = nav.cloneNode(true), on = n.querySelector(`[data-go="${id}"]`);
      n.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
      if (on) { on.classList.add('on'); on.setAttribute('aria-current', 'page'); }
      $(id).appendChild(n);
    });
    const hb = nav.querySelector('[data-go="home"]'); hb.classList.add('on'); hb.setAttribute('aria-current', 'page'); }
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { Sound.click(); if (b.dataset.go !== current) show(b.dataset.go); }));

  function applyI18n() {
    document.documentElement.lang = S.set.lang;
    document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
    document.title = t('appName');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  }
  function applyTheme() {
    document.body.dataset.theme = S.set.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = cssVar('--bg');
    if (NATIVE) try { NATIVE.setBars(cssVar('--bg'), S.set.theme === 'dark'); } catch (e) { /* ignore */ }
    engine.setTheme({ bg: cssVar('--bg'), cell: cssVar('--cell'), ink: cssVar('--ink'), dot: cssVar('--sub'), accent: cssVar('--accent'), danger: cssVar('--danger'), ok: cssVar('--ok'), edge: cssVar('--edge'), shadow: cssVar('--board-shadow'), ghost: parseFloat(cssVar('--ghost')) || 0.13 });
    Sound.setEnabled(S.set.sound);
    Music.setEnabled(S.set.music);
  }

  // ——— الرئيسية ———
  // صورة اللوحة القادمة: بتنرسم بعد ما تظهر الشاشة (مش بنفس لحظة الانتقال)، وبس إذا تغيّرت المرحلة أو الصورة أو حجم الكانفس
  let homePicKey = '', homePicRaf = 0;
  function homePic() {
    cancelAnimationFrame(homePicRaf);
    homePicRaf = requestAnimationFrame(() => requestAnimationFrame(() => {
      homePicRaf = 0;
      if (current !== 'home') return;
      const spec = Gen.levelSpec(S.level), cv = $('h-mystery'), size = spec.w || spec.f;
      const key = [S.level, spec.pic, size, spec.mirror ? 1 : 0, cv.clientWidth, window.devicePixelRatio || 1].join('|');
      if (!cv.clientWidth || key === homePicKey) return;   // مخفية (زر «متابعة» مكانها): ما في داعي نرسم
      homePicKey = key;
      drawArt(cv, spec.pic, size, spec.mirror, 'full', () => Gen.buildBoard(PICTURES.find(p => p.id === spec.pic), size, spec.mirror));
    }));
  }
  function totalStars() { return Object.values(S.stars).reduce((a, b) => a + b, 0); }
  function renderHome() {
    $('h-stars').textContent = totalStars();
    $('h-pics').textContent = picCount() + '/' + Gen.journeyPics().length;
    $('h-level').textContent = t('level') + ' ' + S.level;
    assignTrend();
    homePic();
    $('h-pack').textContent = Gen.packPics().filter(p => S.pack[p.id]).length + '/' + Gen.packPics().length;
    renderRank(); renderChestBar(); stBtn();
    $('h-play').classList.toggle('hidden', !playOn());
    const run = runLoad();
    $('h-resume').classList.toggle('hidden', !run);
    $('home').classList.toggle('has-resume', !!run);   // زر «متابعة» بياخد مكان صورة اللوحة القادمة بالشاشات القصيرة
    if (run) { $('h-resume-t').textContent = t('resume') + ' · ' + runTitle(run); $('h-resume-p').textContent = run.pct + '%'; }
    $('h-daily').innerHTML = S.daily.last === today() ? t('dailyDone') : (S.daily.streak > 0 && S.daily.last === yesterday() ? icon('i-fire') + ' ' + t('streak') + ' ' + S.daily.streak : dailyLabel());
  }

  // ——— المراحل ———
  let lvKey = '';
  function renderLevels() {
    const g = $('level-grid');
    const max = Math.max(S.level + 15, 40);
    // 3.19.7: الأزرار (مع النجوم) ما بتنبنى من جديد بكل فتحة إذا ما تغيّر شي — كانت أبطأ صفحة بالشريط
    const key = [S.set.lang, S.level, max, JSON.stringify(S.stars)].join('|');
    if (key === lvKey && g.childElementCount) { const c0 = g.querySelector('.cur'); if (c0) c0.scrollIntoView({ block: 'center' }); return; }
    lvKey = key;
    let h = '';
    for (let n = 1; n <= max; n++) {
      if (n > S.level) { h += `<button class="lv locked" disabled aria-label="${t('level')} ${n} · ${t('locked')}">${n}${icon('i-lock')}</button>`; continue; }
      const st = S.stars[n] || 0;
      h += `<button class="lv ${n === S.level ? 'cur' : ''}" data-n="${n}">${n}<span class="st">${[1, 2, 3].map(i => icon('i-star', i <= st ? 'on' : '')).join('')}</span></button>`;
    }
    g.innerHTML = h;
    g.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => startLevel(+b.dataset.n)));
    const cur = g.querySelector('.cur'); if (cur) cur.scrollIntoView({ block: 'center' });
  }

  // ——— المعرض ———
  // ——— صور الشبكات (المعرض، حزم اللوحات) ———
  // 3.19.6: كانت كل الصور تنرسم بفريم واحد (المعرض 28 صورة، الحزم 48) فالشاشة تعلق نص ثانية لثانيتين.
  // هلق: كل فريم ~8 ms من الرسم والباقي بالفريم اللي بعده (اللي فوق أول)، وإذا ما تغيّر شي ما منعيد الرسم أبداً
  const tileJob = {};
  function drawTiles(name, jobs) {
    const id = tileJob[name] = (tileJob[name] || 0) + 1;
    const step = () => {
      if (tileJob[name] !== id) return;   // انرسمت الشاشة من جديد: هالدفعة القديمة بتوقف
      const t0 = performance.now();
      while (jobs.length && performance.now() - t0 < 8) jobs.shift()();
      if (jobs.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const tileKey = (g, extra) => [document.body.dataset.theme || '', S.set.lang, window.devicePixelRatio || 1, g.clientWidth, extra].join('|');
  let galKey = '', packKey = '';
  function renderGallery() {
    const g = $('gal-grid');
    // الكلاسيكية + خرائط الترند اللي كشفها اللاعب بالمراحل
    const pics = Gen.journeyPics().concat(trendPics().filter(p => S.pics[p.id]).reverse());
    $('gal-count').textContent = pics.filter(p => S.pics[p.id]).length + '/' + pics.length;
    const key = tileKey(g, pics.map(p => p.id + (S.pics[p.id] ? '+' : '-')).join(','));
    if (key === galKey && g.childElementCount) return;   // نفس اللوحات ونفس الحجم: الصور المرسومة لسا مكانها
    galKey = key;
    g.innerHTML = pics.map(p => `<div class="gal ${S.pics[p.id] ? '' : 'locked'}">${S.pics[p.id] ? '' : `<i class="gal-lock" aria-label="${t('locked')}">${icon('i-lock')}</i>`}<canvas data-p="${p.id}"></canvas><span>${S.pics[p.id] ? esc(nm(p.name)) : t('qMark')}</span></div>`).join('');
    drawTiles('gal', [...g.querySelectorAll('canvas')].map(c => () => drawArt(c, c.dataset.p, 24, false, S.pics[c.dataset.p] ? 'full' : 'silhouette', () => picBoard(c.dataset.p))));
  }

  // ——— حيوانات من أسهم + الخرائط الخاصة (هدايا عبر رابط) ———
  /** الرابط يحمل الرقعة كاملة بعد # : الاسم~العرض~الطول~الألوان~البيانات */
  function decodeGift(raw) {
    try {
      const [nm, w, h, pal, data] = String(raw).split('~');
      const W = +w, H = +h;
      if (!(W > 1 && H > 1 && W <= 64 && H <= 90) || !data) return null;
      const cols = (pal.match(/[0-9a-fA-F]{6}/g) || []).map(c => '#' + c.toLowerCase());
      const bin = atob(data.replace(/-/g, '+').replace(/_/g, '/'));
      if (bin.length !== W * H) return null;
      const mask = new Uint8Array(W * H), color = new Array(W * H).fill(null), fixed = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) {
        const v = bin.charCodeAt(i), k = v & 127;
        if (k && cols[k - 1]) { mask[i] = 1; color[i] = cols[k - 1]; fixed[i] = v & 128 ? 1 : 0; }
      }
      return { id: 'g' + Gen.hashStr(String(raw)).toString(36), name: decodeURIComponent(nm).slice(0, 40), board: { W, H, mask, color, fixed } };
    } catch (e) { return null; }
  }
  const gifts = () => S.gifts.map(decodeGift).filter(Boolean);

  function renderPack() {
    const g = $('pack-grid'), pics = Gen.packPics(), gl = gifts();
    $('pack-count').textContent = pics.filter(p => S.pack[p.id]).length + '/' + pics.length;
    const stars = st => `<span class="st">${[1, 2, 3].map(i => icon('i-star', i <= st ? 'on' : '')).join('')}</span>`;
    const GN = { animals: 'packAnimals', sea: 'packSea', sweets: 'packSweets', classic: 'packClassic', trend: 'packTrend' };
    // الترند أول شي بالشاشة والأحدث فوق (أرقامه بآخر القائمة فما بتتغير أرقام اللوحات القديمة)
    const groups = Gen.packGroups().filter(gr => gr.count), recent = Date.now() - 2 * 864e5;
    groups.sort((a, b) => (b.key === 'trend') - (a.key === 'trend'));
    const key = tileKey(g, [today(), gl.map(x => x.id + ':' + (S.pack[x.id] || 0)).join(','), groups.map(gr => gr.key + gr.start + ':' + gr.count).join(','), pics.map(p => p.id + ':' + (S.pack[p.id] || 0)).join(',')].join('/'));
    if (key === packKey && g.childElementCount) return;
    packKey = key;
    g.innerHTML = gl.map(x => `<button class="pk love" data-k="g:${x.id}"><canvas></canvas><span>${esc(x.name)}</span>${stars(S.pack[x.id] || 0)}</button>`).join('')
      + groups.map(gr => {
        const items = pics.slice(gr.start, gr.start + gr.count).map((p, j) => [p, gr.start + j]);
        if (gr.key === 'trend') items.reverse();
        const done = items.filter(([p]) => S.pack[p.id]).length;
        const isNew = gr.key === 'trend' ? items.some(([p]) => p.d && Date.parse(p.d) >= recent) : gr.key === 'sea' || gr.key === 'sweets';
        return `<h4 class="pk-head">${t(GN[gr.key])}${isNew ? `<i class="new">${t('newBadge')}</i>` : ''}<small>${done}/${gr.count}</small></h4>`
          + items.map(([p, i]) => `<button class="pk" data-k="p:${i}"><canvas></canvas><span>${esc(nm(p.name))}</span>${stars(S.pack[p.id] || 0)}</button>`).join('');
      }).join('');
    g.querySelectorAll('.pk').forEach(b => b.addEventListener('click', () => {
      Sound.unlock(); Sound.click();
      const k = b.dataset.k;
      if (k[0] === 'g') startGift(k.slice(2)); else startPack(+k.slice(2));
    }));
    drawTiles('pack', [...g.querySelectorAll('.pk')].map(b => () => {
      const k = b.dataset.k;
      if (k[0] === 'g') { drawPic(b.querySelector('canvas'), gl.find(x => x.id === k.slice(2)).board, 'full'); return; }
      const i = +k.slice(2), pic = pics[i];
      drawArt(b.querySelector('canvas'), pic.id, 20, false, 'full', () => Gen.packBoard(i));
    }));
  }

  function checkGift() {
    const m = /[#&]gift=([^&]+)/.exec(location.hash || '');
    if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    const g = decodeGift(m[1]);
    if (!g) return;
    if (!gifts().some(x => x.id === g.id)) { S.gifts.unshift(m[1]); save(); }
    modal(`<h3>🎁</h3><p>${t('giftTitle')}</p><h3 class="gift-name">${esc(g.name)}</h3><canvas id="m-pic"></canvas>
      <div class="m-actions"><button class="btn primary" data-a="play">${t('giftPlay')}</button><button class="btn" data-a="later">${t('later')}</button></div>`,
    { play: () => { closeModal(); startGift(g.id); }, later: () => { closeModal(); show('pack'); } });
    requestAnimationFrame(() => drawPic($('m-pic'), g.board, 'full'));
  }

  // ——— الإعدادات ———
  function renderSettings() {
    let priv = false;
    try { priv = ADS && NATIVE.privacyRequired(); } catch (e) { /* ignore */ }
    $('set-privacy').classList.toggle('hidden', !priv);
    // بمتصفح أندرويد: سطر Google Play بدل ملف APK
    $('set-apk').classList.toggle('hidden', !!NATIVE || PLAY_WEB || location.protocol === 'file:');
    $('set-play').classList.toggle('hidden', !playOn());
    updUI();
    document.querySelectorAll('#set-theme button').forEach(b => b.classList.toggle('on', b.dataset.v === S.set.theme));
    $('set-lang-v').textContent = langLabel(S.set.lang);
    $('set-acc-sub').textContent = accLabel();
    $('set-music').checked = S.set.music;
    $('set-sound').checked = S.set.sound; $('set-vibe').checked = S.set.vibe; $('set-safe').checked = S.set.safe; $('set-timer').checked = S.set.timer !== false;
    nfUI();
  }
  document.querySelectorAll('#set-theme button').forEach(b => b.addEventListener('click', () => { S.set.theme = b.dataset.v; save(); applyTheme(); renderSettings(); }));
  $('set-lang').addEventListener('click', () => { Sound.click(); langPick(false); });

  // ——— اختيار اللغة: أول تشغيل بعد التنزيل (ما بيتسكّر إلا باختيار؛ Back = الإنجليزي الافتراضي)، ومن الإعدادات ———
  const LANGS = window.I18N_LANGS || [['en', 'English'], ['ar', 'العربية']];
  const langLabel = c => (LANGS.find(l => l[0] === c) || LANGS[0])[1];
  let langOpen = null;
  // البلد ← اللغة، بس للبلاد يلي إلها لغة وحدة واضحة من لغاتنا (الهند متعددة اللغات: الهندي بس من لغة الهاتف)
  const COUNTRY_LANG = { ar: 'SA IQ KW QA BH AE OM YE JO SY LB PS EG LY TN DZ MA SD MR', tr: 'TR', ja: 'JP', zh: 'CN', id: 'ID', pt: 'BR PT AO MZ', es: 'ES MX CO PE CL VE EC BO PY UY AR GT HN SV NI CR PA CU DO', fr: 'FR', de: 'DE AT', ru: 'RU BY' };
  const TZ_LANG = {
    ar: /^(Asia\/(Riyadh|Baghdad|Kuwait|Qatar|Bahrain|Dubai|Muscat|Aden|Amman|Damascus|Beirut|Gaza|Hebron)|Africa\/(Cairo|Tripoli|Tunis|Algiers|Casablanca|El_Aaiun|Khartoum|Nouakchott))$/,
    tr: /^(Europe|Asia)\/Istanbul$/, ja: /^Asia\/Tokyo$/, zh: /^Asia\/(Shanghai|Urumqi|Chongqing|Harbin)$/, id: /^Asia\/(Jakarta|Pontianak|Makassar|Jayapura)$/,
    pt: /^(America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Maceio|Santarem|Noronha|Eirunepe)|Europe\/Lisbon|Atlantic\/(Madeira|Azores)|Africa\/(Luanda|Maputo))$/,
    es: /^(Europe\/Madrid|Atlantic\/Canary|America\/(Mexico_City|Monterrey|Cancun|Merida|Chihuahua|Hermosillo|Mazatlan|Tijuana|Matamoros|Bahia_Banderas|Ojinaga|Ciudad_Juarez|Bogota|Lima|Santiago|Punta_Arenas|Caracas|Guayaquil|La_Paz|Asuncion|Montevideo|Buenos_Aires|Argentina\/.+|Guatemala|Tegucigalpa|El_Salvador|Managua|Costa_Rica|Panama|Havana|Santo_Domingo))$/,
    fr: /^Europe\/Paris$/, de: /^Europe\/(Berlin|Vienna|Busingen)$/,
    ru: /^(Europe\/(Moscow|Kaliningrad|Samara|Volgograd|Saratov|Ulyanovsk|Astrakhan|Kirov|Minsk)|Asia\/(Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Magadan|Sakhalin|Srednekolymsk|Kamchatka|Anadyr))$/,
  };
  /** لغة الجهاز: {c, sure} — sure = من لغات الهاتف نفسها؛ وإلا تخمين من البلد (رمز المنطقة أو المنطقة الزمنية) */
  function deviceLang() {
    const have = c => LANGS.some(l => l[0] === c);
    let tags = [];
    try { tags = (navigator.languages && navigator.languages.length ? [...navigator.languages] : [navigator.language]).filter(Boolean).map(String); } catch (e) { /* ignore */ }
    let zhHant = false;
    for (const tag of tags) {
      const c = tag.split(/[-_]/)[0].toLowerCase();
      if (c === 'zh' && /hant|-tw|-hk|-mo|_tw|_hk|_mo/i.test(tag)) { zhHant = true; continue; }   // صيني تقليدي: ترجمتنا مبسّطة، فتخمين بس
      if (have(c)) return { c, sure: true };
    }
    if (zhHant) return { c: 'zh', sure: false };
    for (const tag of tags) {
      const r = (tag.split(/[-_]/).slice(1).find(x => /^[A-Za-z]{2}$/.test(x)) || '').toUpperCase();
      if (r) for (const c in COUNTRY_LANG) if (COUNTRY_LANG[c].split(' ').includes(r)) return { c, sure: false };
    }
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }
    for (const c in TZ_LANG) if (TZ_LANG[c].test(tz)) return { c, sure: false };
    return null;
  }
  function langPick(first, then, guess) {
    if (langOpen) return;
    const w = document.createElement('div');
    w.className = 'lang-pick' + (first ? ' first' : '');
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'lp-title');
    w.innerHTML = `<div class="lp-card">${first ? '' : `<button class="lp-x" data-x="1" aria-label="${esc(t('close'))}">${icon('i-x')}</button>`}
      <div class="lp-globe" aria-hidden="true">🌐</div><h3 id="lp-title">${esc(t('pickLang'))}</h3>
      <div class="lp-list">${LANGS.map(([c, n]) => `<button class="lp-b${(!first || guess) && c === S.set.lang ? ' on' : ''}" data-l="${c}" lang="${c}" dir="${RTL[c] ? 'rtl' : 'ltr'}">${esc(n)}</button>`).join('')}</div></div>`;
    const done = c => {
      if (c) { S.set.lang = c; S.set.lp = 1; save(); applyI18n(); }
      w.remove(); langOpen = null;
      if (current === 'settings') renderSettings();
      if (then) then();
    };
    w.addEventListener('click', e => {
      const b = e.target.closest('[data-l],[data-x]');
      if (b) { Sound.click(); done(b.dataset.l || null); } else if (!first && e.target === w) done(null);
    });
    $('app').appendChild(w);
    langOpen = { first, done };
    const on = w.querySelector('.lp-b.on') || w.querySelector('.lp-b'); if (on && (!first || guess)) on.focus({ preventScroll: true });
  }
  $('set-sound').addEventListener('change', e => { S.set.sound = e.target.checked; save(); Sound.setEnabled(S.set.sound); });
  $('set-music').addEventListener('change', e => {
    S.set.music = e.target.checked; save();
    Music.setEnabled(S.set.music);
  });
  $('set-account').addEventListener('click', () => { Sound.click(); accountModal(); });
  $('set-privacy').addEventListener('click', () => { try { NATIVE.privacyOptions(); } catch (e) { /* ignore */ } });
  $('set-update').addEventListener('click', () => { Sound.click(); if (Upd.st === 'none') updCheck(true); else updModal(); });
  $('h-update').addEventListener('click', () => { Sound.click(); updModal(); });
  $('set-vibe').addEventListener('change', e => { S.set.vibe = e.target.checked; save(); vibrate(20); });
  $('set-safe').addEventListener('change', e => { S.set.safe = e.target.checked; save(); engine.safeTap = S.set.safe; });
  $('set-timer').addEventListener('change', e => { S.set.timer = e.target.checked; save(); timerUI(); });
  $('set-reset').addEventListener('click', () => {
    modal(`<h3>⚠️</h3><p>${t('resetConfirm')}</p><div class="m-actions"><button class="btn" data-a="yes" style="color:var(--danger)">${t('yes')}</button><button class="btn primary" data-a="no">${t('no')}</button></div>`, {
      yes: () => { const set = S.set, gf = S.gifts, pf = S.prof; S = fresh(); S.set = set; S.gifts = gf; S.prof = pf; runClear('*'); save(); applyStyle(); closeModal(); show('home'); },
      no: closeModal,
    });
  });

  // ——— النوافذ ———
  let modalOpen = null;
  function modal(html, actions, opts) {
    $('modal-card').className = 'modal-card' + (opts && opts.cls ? ' ' + opts.cls : '');
    $('modal-card').scrollTop = 0;
    $('modal-card').innerHTML = html;
    $('modal').classList.remove('hidden');
    modalOpen = Object.assign({ actions }, opts || {});
    if (opts && opts.locked && current === 'game') hold('modal', true);   // خسارة / تعريف عنصر جديد: هالوقت ما بينحسب
    $('modal-card').querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => { Sound.click(); actions[b.dataset.a](); }));
  }
  function closeModal() { $('modal').classList.add('hidden'); modalOpen = null; hold('modal', false); if (current === 'home') { setTimeout(maybeStory, 300); setTimeout(maybeMedals, 450); setTimeout(maybeUpdate, 1300); } }

  // ——— القصة «قفل الأسهم» (النبضات والنصوص والرسومات بـ story.js) ———
  // الحالة بـ S.seen: st_<id> انشافت، stGap فوزات من آخر نبضة، stLetter / stNight تاريخ آخر دليل بالفصل (تتمته من اليوم يلي بعده)
  const ST = window.Story || null;
  const stT = k => ST.T(S.set.lang, k);
  const stSeen = id => !!S.seen['st_' + id];
  /** تتمة الفصل وصلت (اليوم يلي بعد آخر دليل فيه) وما انقرت */
  const stDue = ch => { const c = ST && ST.CH[ch]; return !!c && stSeen(c.last) && !stSeen(c.rest) && !!S.seen[c.date] && today() > S.seen[c.date]; };
  /** الفصل مفتوح؟ (الأول دايماً، وغيره بعد ما تنقرا تتمة يلي قبله) */
  const stOpen = ch => ch === 1 || stSeen(ST.CH[ch - 1].rest);
  const stDueBeat = () => (ST && ST.BEATS.find(b => b.next && stDue(b.ch))) || null;
  /** بطاقة نبضة: صورة + سطر + سطر صغير + زر واحد. replay: من الدفتر (ما بتتسجل من جديد) */
  function storyCard(b, done, replay) {
    const tx = stT(b.id), who = b.who ? stT('who')[b.who] : '';
    modal(`<span class="st-ch">${esc(stT('chapter')[b.ch])}</span><div class="st-art"><canvas id="st-pic"></canvas></div>
      ${who ? `<span class="st-who">${esc(who)}</span>` : ''}<p class="st-line">${esc(tx[0])}</p><p class="st-sub">${esc(tx[1])}</p>
      <div class="m-actions"><button class="btn primary" data-a="ok">${esc(stT(b.pre && !replay ? 'start' : 'go'))}</button></div>`,
    { ok: () => { closeModal(); if (done) done(); } }, { locked: true, cls: 'story' });
    ST.draw($('st-pic'), b.art);
    if (replay) return;
    S.seen['st_' + b.id] = 1; S.seen.stGap = b.pre || b.next ? 9 : 0;      // بعد الافتتاح (أو تتمة فصل): الدليل التالي بأول فوز
    if (ST.CH[b.ch].last === b.id) S.seen[ST.CH[b.ch].date] = today();
    save(); stBtn();
    if (Sound.reward) Sound.reward();
  }
  /** بعد الفوز بمرحلة رحلة: الدليل التالي إذا إجا وقته. اللاعب الجديد بياخده عند مرحلته بالضبط؛
      اللاعب القديم (معدّي المرحلة من قبل) بياخد دليل كل فوزين لحد ما يلحق */
  function storyWin(done) {
    const b = ST && G.mode === 'journey' && stSeen('open') ? ST.BEATS.find(x => x.lv && !stSeen(x.id)) : null;
    if (!b || G.n < b.lv || !stOpen(b.ch)) return done();
    if (G.n !== b.lv) { S.seen.stGap = (S.seen.stGap || 0) + 1; if (S.seen.stGap < 2) { save(); return done(); } }
    storyCard(b, done);
  }
  /** زر القصة بالرئيسية: مفتاح (وبعد ما يفيق نشّاب: نشّاب)، ونقطة حمرا إذا في شي جديد */
  function stBtn() {
    const el = $('h-story'); if (!el) return;
    if (!ST) { el.classList.add('hidden'); return; }
    el.classList.toggle('new', !stSeen('open') || !!stDueBeat());
    const art = stSeen('nashab') ? 'nashab' : 'key', cv = el.querySelector('canvas');
    if (cv.dataset.art !== art && cv.clientWidth) { cv.dataset.art = art; ST.draw(cv, art); }
  }
  /** دفتر الدكّان: أدلة فصل واحد (كبسة بتعيد بطاقتها)، والسؤال المفتوح، ووين الدليل التالي. الفصول المفتوحة بتبويبات */
  function storyJournal(ch) {
    if (!ST) return;
    if (!stSeen('open')) { storyCard(ST.BEATS[0], () => storyJournal()); return; }
    const chs = Object.keys(ST.CH).map(Number).filter(stOpen);
    if (!ch) ch = chs[chs.length - 1];
    const due = stDue(ch), acts = { close: closeModal }, back = () => storyJournal(ch), list = ST.BEATS.filter(b => b.ch === ch);
    const tiles = list.map((b, i) => {
      if (stSeen(b.id)) { acts['b' + i] = () => storyCard(b, back, true); return `<button class="st-cl" data-a="b${i}" aria-label="${esc(stT(b.id)[0])}"><canvas data-art="${b.art}"></canvas></button>`; }
      if (b.next && due) { acts['b' + i] = () => storyCard(b, back); return `<button class="st-cl new" data-a="b${i}" aria-label="${esc(stT('stHere')[ch])}">${ST.CH[ch].icon}</button>`; }
      return `<span class="st-cl lock" aria-label="${esc(stT('locked'))}">${t('qMark')}</span>`;
    }).join('');
    const tabs = chs.length > 1 ? `<div class="st-tabs">${chs.map(c => { acts['c' + c] = () => storyJournal(c); return `<button data-a="c${c}" class="${c === ch ? 'on' : ''}" aria-pressed="${c === ch}">${c} · ${esc(stT('tab')[c])}</button>`; }).join('')}</div>` : '';
    const nx = list.find(x => x.lv && !stSeen(x.id)), last = !ST.CH[ch + 1];
    const status = nx ? (S.level <= nx.lv ? stT('stNext').replace('{n}', nx.lv) : stT('stSoon')) : stSeen(ST.CH[ch].rest) ? stT(last ? 'stDone' : 'stChDone') : stT(due ? 'stHere' : 'stWait')[ch];
    modal(`<span class="st-ch">${esc(stT('journal'))}${tabs ? '' : ' · ' + esc(stT('chapter')[ch])}</span>${tabs}<p class="st-q">${esc(stT('question'))}</p>
      <div class="st-grid${list.length > 8 ? ' five' : ''}">${tiles}</div><div class="st-status">${esc(status)}</div>
      <div class="m-actions"><button class="btn primary" data-a="close">${t('close')}</button></div>`, acts, { cls: 'story' });
    $('modal-card').querySelectorAll('canvas[data-art]').forEach(c => ST.draw(c, c.dataset.art));
  }
  /** تتمة الفصل (بقية الرسالة / الأثر): بتطلع لحالها بالرئيسية من اليوم يلي بعد آخر دليل */
  function maybeStory() {
    const b = stDueBeat();
    if (current !== 'home' || modalOpen || !b) return;
    if (nyOpen()) { setTimeout(maybeStory, 1500); return; }
    storyCard(b);
  }

  // ——— ساعة الجولة ———
  // بتمشي بس واللاعب عم يلعب فعلاً. hold(سبب) بيوقفها لحد ما ينشال السبب: التطبيق بالخلفية أو فوقه إعلان،
  // نافذة مقفولة (الخسارة، تعريف عنصر جديد)، برّا شاشة اللعب، أو خلصت الأسهم (حركة الفوز ما بتنحسب)
  const Clock = { acc: 0, since: 0, holds: new Set() };
  const clk = () => Clock.acc + (Clock.since ? performance.now() - Clock.since : 0);
  function clkReset(ms) { Clock.acc = ms || 0; Clock.holds.clear(); Clock.since = performance.now(); }
  function hold(why, on) {
    const H = Clock.holds;
    if (on) { if (!H.size && Clock.since) { Clock.acc += performance.now() - Clock.since; Clock.since = 0; } H.add(why); }
    else if (H.delete(why) && !H.size) Clock.since = performance.now();
  }
  // العدّاد فوق الرقعة (بنص سطر النسبة): كل نص ثانية، وبيكتب بس لما تتغير الثانية. مش بالزن، ومخفي إذا اللاعب طفاه
  let tickT = 0, tickTxt = '';
  function timerUI() {
    const el = $('g-time');
    clearInterval(tickT); tickT = 0;
    const on = current === 'game' && S.set.timer !== false && G.mode !== 'zen';
    el.hidden = !on;
    if (!on) return;
    const put = () => { const x = fmtT(clk()); if (x !== tickTxt) { tickTxt = x; el.textContent = x; } };
    tickTxt = ''; put(); tickT = setInterval(put, 500);
  }

  // ——— اللعب ———
  const G = { mode: 'journey', n: 1, level: null, usedChance: false, combo: 0, lastExit: 0, coachStep: 0, streak: 0, best: 0, miss: 0, nudge: 0 };
  // القلوب والنجوم حسب حجم المرحلة: مرحلة 250 سهم مو متل مرحلة 30
  const heartsFor = total => 3 + (total >= 100 ? 1 : 0) + (total >= 200 ? 1 : 0);
  const starsFor = (total, mistakes) => { const a = Math.floor(total / 80); return mistakes <= a ? 3 : mistakes <= 2 * a + 1 ? 2 : 1; };
  const hotOf = n => (n >= 12 ? 3 : n >= 8 ? 2 : n >= 5 ? 1 : 0);

  // ——— حفظ المرحلة الجارية: اللاعب بيطلع (أو النظام بيسكّر التطبيق) وبيرجع بيكمّل من نفس المكان ———
  // كل لعبة إلها خانة حفظ لحالها (مرحلة الرحلة، تحدي اليوم، كل لوحة بالحزم…): بدء لعبة تانية أو الفوز فيها ما بيمسح تقدّم غيرها.
  // زر «متابعة» بالرئيسية بيكمّل آخر لعبة انلعبت
  const RUN_KEY = 'siham.runs', RUN_OLD = 'siham.run', RUN_MAX = 6;
  const runKey = r => r.mode + ':' + (r.mode === 'journey' ? r.n : r.mode === 'pack' ? r.pk : r.mode === 'gift' ? r.gift : r.mode === 'daily' ? r.day : '');
  const curRunKey = () => runKey({ mode: G.mode, n: G.n, pk: G.mode === 'pack' && Gen.packPics()[G.pk] ? Gen.packPics()[G.pk].id : null, gift: G.mode === 'gift' && G.gift ? G.gift.id : null, day: today() });
  /** الخانات الصالحة بس: تحدي يوم فات، أو لوحة/هدية انحذفت من اللعبة، بتنشال (وإلا «متابعة» بيعلق عليها) */
  function runsAll() {
    let all = {};
    try {
      all = JSON.parse(localStorage.getItem(RUN_KEY) || '{}') || {};
      const old = JSON.parse(localStorage.getItem(RUN_OLD) || 'null');   // الخانة الوحيدة القديمة (قبل 3.14.5)
      if (old && old.v === 1) { old.at = old.at || 1; all[runKey(old)] = old; localStorage.removeItem(RUN_OLD); localStorage.setItem(RUN_KEY, JSON.stringify(all)); }
    } catch (e) { return {}; }
    let dirty = false;
    for (const k of Object.keys(all)) {
      const r = all[k];
      const ok = r && r.v === 1 && r.st && (r.mode !== 'daily' || r.day === today())
        && (r.mode !== 'pack' || Gen.packPics().some(p => p.id === r.pk)) && (r.mode !== 'gift' || gifts().some(g => g.id === r.gift));
      if (!ok) { delete all[k]; dirty = true; }
    }
    if (dirty) runsPut(all);
    return all;
  }
  function runsPut(all) { try { localStorage.setItem(RUN_KEY, JSON.stringify(all)); } catch (e) { /* ignore */ } }
  const runSig = lv => { let h = (lv.W * 131 + lv.H) | 0; for (const a of lv.arrows) h = (Math.imul(h, 31) + a.cells[0] * 7 + a.cells.length * 3 + a.dir + (a.kind ? 11 : 0)) | 0; return lv.arrows.length + ':' + (h >>> 0).toString(36); };
  /** key: بدونه = خانة اللعبة الحالية، '*' = كل الخانات (مسح التقدّم/تبديل الحساب) */
  function runClear(key) {
    if (key === '*') { try { localStorage.removeItem(RUN_KEY); localStorage.removeItem(RUN_OLD); } catch (e) { /* ignore */ } return; }
    const all = runsAll(); delete all[key || curRunKey()]; runsPut(all);
  }
  /** عنوان اللعبة المحفوظة بلغة اللاعب الحالية (title المحفوظ بلغة وقت الحفظ: بس للهدايا، أو احتياط) */
  function runTitle(r) {
    try {
      if (r.mode === 'journey' && r.n) return t('level') + ' ' + r.n;
      if (r.mode === 'pack') { const p = Gen.packPics().find(x => x.id === r.pk); if (p) return nm(p.name); }
      if (r.mode === 'daily' && r.day) return t('dailyDay').replace('{n}', Gen.dailyIndex(r.day) + 1);
      if (r.mode === 'zen') return t('zen');
    } catch (e) { /* ignore */ }
    return r.title || '';
  }
  /** آخر لعبة انلعبت (لزر «متابعة») */
  function runLoad() {
    let best = null;
    for (const r of Object.values(runsAll())) if (!best || (r.at || 0) > (best.at || 0)) best = r;
    return best;
  }
  // 3.19.1: بعد كل سهم الحفظ بيصير بعد شوي (مو جوّا كبسة السهم): فريم انطلاق السهم أخف. الخروج من التطبيق بيحفظ فوراً
  let runSaveT = 0;
  function runSaveSoon() { if (!runSaveT) runSaveT = setTimeout(() => { runSaveT = 0; runSave(); }, 250); }
  function runSave() {
    if (runSaveT) { clearTimeout(runSaveT); runSaveT = 0; }
    if (!engine.L || engine.L !== G.level || engine.won || engine.left === engine.total || engine.left === 0) return;
    const r = {
      v: 1, mode: G.mode, n: G.n, pk: G.mode === 'pack' ? Gen.packPics()[G.pk].id : null, gift: G.mode === 'gift' ? G.gift.id : null,
      day: G.mode === 'daily' ? today() : null, seed: G.level.spec.seed, sig: runSig(G.level), st: engine.snapshot(),
      ms: Math.round(clk()), used: G.usedChance ? 1 : 0, adH: G.adHearts || 0, coinH: G.coinHearts || 0,
      best: G.best, streak: G.streak, hints: G.hintsUsed, lens: G.lensUsed, misses: G.misses, bombs: G.bombsOut, zap: G.zapBest, sup: G.sup, smash: G.smashBest,
      title: $('g-title').textContent, pct: Math.round(100 * (1 - engine.left / engine.total)), at: Date.now(),
    };
    const all = runsAll(); all[runKey(r)] = r;
    const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0));
    keys.slice(RUN_MAX).forEach(k => delete all[k]);
    runsPut(all);
  }
  const runFor = (mode, key) => runsAll()[runKey({ mode, n: key, pk: key, gift: key, day: today() })] || null;
  function resumeRun() {
    const r = runLoad();
    if (!r) { renderHome(); return; }
    if (r.mode === 'journey') startLevel(r.n);
    else if (r.mode === 'pack') startPack(Gen.packPics().findIndex(p => p.id === r.pk));
    else if (r.mode === 'gift') startGift(r.gift);
    else if (r.mode === 'daily') startDaily();
    else startZen(r);
  }

  /** عدّاد القنبلة مكان شارة الصعوبة: أقرب قنبلة للانفجار، والكبسة عليه بتنقل الكاميرا لعندها */
  function updateBombChip() {
    const el = $('g-diff'), ub = engine.L ? engine.urgentBomb() : null;
    if (ub && !engine.won) {
      el.innerHTML = `💣 <b dir="ltr">${ub.fuse}</b>`;
      el.classList.add('bomb'); el.classList.toggle('hot', ub.fuse <= 3); el.dataset.bomb = ub.id;
    } else if (el.classList.contains('bomb')) {
      el.classList.remove('bomb', 'hot'); delete el.dataset.bomb; el.textContent = G.diffLabel || '';
    }
  }
  /** مرحلة تعريف القنبلة: السهم يلي لازم يطلع هلق بيضوي (تلميح مجاني) */
  function guideBomb() {
    if (!G.level || G.level.spec.intro !== 'bomb' || engine.over || engine.won) return;
    const ub = engine.urgentBomb(); if (!ub) return;
    const mv = engine.bombMoves(ub); if (!mv.length) return;
    engine.hint = { id: (mv.find(a => a === ub) || mv[0]).id, t: 40 }; engine.kick();
  }

  const engine = new Engine($('board'), {
    /** 3.19.1: الستايل المتحرك بينرسم بس وشاشة اللعب ظاهرة (قبل: كان يضل يرسم الرقعة المخفية بالرئيسية وباقي الشاشات) */
    active: () => current === 'game',
    /** المساحة المرئية فوق اللوحة (اللوحة بتغطي كل الشاشة): n = عادي بين الشريط والأدوات، f = وقت التكبير */
    insets() {
      // offsetTop بدل getBoundingClientRect: ما بيتأثر بحركة الاختفاء (transform) تبع الأدوات وزر التصغير
      const g = $('game'), H = g.clientHeight; if (H < 50) return null;
      const q = sel => document.querySelector(sel), hud = q('#game .hud'), stats = q('#game .g-stats');
      const side = parseFloat(getComputedStyle(g).paddingLeft) || 16;
      return {
        n: { t: hud.offsetTop + hud.offsetHeight + 16, b: Math.max(0, H - q('#game .tools').offsetTop), l: side, r: side },
        f: { t: hud.offsetTop + stats.offsetTop + stats.offsetHeight + 10, b: Math.max(0, H - $('g-unzoom').offsetTop + 8), l: 8, r: 8 },
      };
    },
    /** وضع التركيز: الرقعة مكبّرة ← نخبّي التلميح والعدسة والشريط لمساحة لعب أكبر */
    onFocus(on) {
      $('game').classList.toggle('focus', on);
      // العدسة المفعّلة بتضل مفعّلة وزرها ظاهر (قبل: كانت تنطفي بصمت فاللمسة التالية تخسّر قلب)
    },
    onExit(left, total, info) {
      info = info || {};
      if (!left) hold('done', true);
      superExit(info, left);
      const now = performance.now();
      G.combo = now - G.lastExit < 1400 ? G.combo + 1 : 0;
      G.lastExit = now;
      G.streak++; G.best = Math.max(G.best, G.streak); G.miss = 0; G.nudge = 0;
      engine.setHot(hotOf(G.streak));
      Sound.pop(total - left - 1, total, G.combo);
      if (info.auto) { Sound.zap(info.chain); G.zapBest = Math.max(G.zapBest || 0, info.chain); }
      const gsig = info.gift && G.level ? runSig(G.level) : '';
      if (info.gift && !(S.nyG || []).includes(gsig)) { // سهم الهدية (ثيم رأس السنة): عملات فورية، مرة وحدة لكل مرحلة (الإعادة ما بتعطي كمان)
        S.nyG = (S.nyG || []).concat(gsig).slice(-400);
        S.coins += HOLI_GIFT; G.giftCoins = (G.giftCoins || 0) + HOLI_GIFT; save(); Sound.coins();
        floater(`<span class="fl-emo">🎁</span><b dir="ltr">+${HOLI_GIFT}</b><small>${esc(S.seen.nyGift ? Holiday.T('gift') : Holiday.T('giftTip'))}</small>`, 't3 gift');
        S.seen.nyGift = 1;
      }
      Music.setProgress(1 - left / total);
      vibrate(info.auto ? 16 : 10);
      updateHud();
      hideCoach(); hideNudge();
      idleArm();
      streakFx(left, total, info.smash);
      if (info.smashBombs) { G.bombsOut = (G.bombsOut || 0) + info.smashBombs; if (left > 0) floater(`<b>${t('bombSafe')}</b>`, 'info'); Sound.defuse(); }
      // تفاعل متسلسل: سهمين برق أو أكتر ورا بعض
      if (info.auto && info.chain >= 2 && left > 0) { floater(`<b dir="ltr">⚡ ×${info.chain}</b><small>${t('zapChain')}</small>`, 't4'); glow('#ffc400'); }
      if (info.defused) { G.bombsOut = (G.bombsOut || 0) + 1; if (left > 0) floater(`<b>${t('bombSafe')}</b>`, 'info'); Sound.defuse(); }
      else if (!info.auto) { const ub = engine.urgentBomb(); if (ub && ub.fuse <= 3) Sound.tick(ub.fuse); }
      updateBombChip(); guideBomb();
      runSaveSoon();
      if (left === 0) { settleWin(); engine.fit(true); }   // آخر سهم: الفوز بينحفظ هلق، ورجّع الزوم لوضعه الطبيعي
    },
    onIgnite(b, start) {
      if (start) return;                 // بداية المرحلة أو الرجوع لها: launch بيحدّث العدّاد
      updateBombChip(); guideBomb();
      Sound.ignite(); vibrate([20, 30, 20]);
      floater(`<b>${t('bombLit').replace('{n}', b.fuse)}</b>`, 'info');
      if (!S.seen.bombLit) { S.seen.bombLit = 1; save(); setTimeout(() => { if (current === 'game' && engine.urgentBomb()) nudgeShow(t('nudgeBomb'), '💣', true); }, 1100); }
    },
    onBomb(hearts) {
      Sound.boom(); vibrate([60, 40, 110]);
      G.combo = 0;
      if (G.streak >= 3) { const sb = $('g-streak'); stopAnim(sb); sb.classList.remove('bump'); sb.classList.add('broke'); }
      G.streak = 0; engine.setHot(0);
      updateHud(true); updateBombChip();
      floater(`<b>${t('bombBoom')}</b>`, 'info');
      glow('#ff4d67');
      runSave();
    },
    onSuperGo() { Sound.superGo(); vibrate(45); },
    onSmash(i) { Sound.smash(i); vibrate(18); },
    onSuperEnd(n) {
      Sound.superEnd(n); vibrate([70, 30, 40]);
      if (current !== 'game') return;
      glow('#ff6a00');
      if (engine.left > 0) floater(`<b dir="ltr">💥 ×${n}</b><small>${t('superSmash')}</small>`, 't3 sup');
    },
    onMistake(hearts) {
      superDrain();
      Sound.bump(); vibrate([40, 30, 60]);
      G.combo = 0;
      if (G.streak >= 3) { const sb = $('g-streak'); stopAnim(sb); sb.classList.remove('bump'); sb.classList.add('broke'); }
      G.streak = 0; engine.setHot(0);
      G.miss++; G.misses++;
      updateHud(true);
      if (G.mode === 'journey' && G.n === 1 && !S.seen.coach2) { S.seen.coach2 = 1; save(); coach(t('coach2')); }
      else if (G.miss >= 2 && !G.calmShown && (engine.zen || hearts > 0)) {
        G.calmShown = true;
        nudgeShow(G.mode === 'zen' || S.lenses > 0 ? t('calmLens') : t('calm'), '😌', true);
      }
      runSave();
    },
    onWin, onLose,
    onLens(ok) { setTimeout(runSave, 0); G.lensUsed = (G.lensUsed || 0) + 1; Sound.lens(ok); toast(ok ? t('lensClear') : t('lensBlocked')); if (G.mode !== 'zen') { S.lenses--; save(); } setLensUI(false); updateTools(); },
    onAutoZoom() { toast(t('autoZoom')); vibrate(15); },
    onTrace() { vibrate(15); hideCoach(); },
  });
  engine.safeTap = S.set.safe;

  // الوقت لا يُحسب والتطبيق في الخلفية
  document.addEventListener('visibilitychange', () => {
    hold('hid', document.hidden);
    if (document.hidden && current === 'game') runSave();
  });
  { const pP = window.__appPause, pR = window.__appResume;
    window.__appPause = () => { hold('app', true); if (runSaveT) runSave(); if (pP) pP(); };   // حفظ معلّق (بعد سهم) بيصير فوراً
    window.addEventListener('pagehide', () => { if (runSaveT) runSave(); });
    window.__appResume = () => { hold('app', false); if (pR) pR(); }; }

  function startLevel(n) {
    // المرحلة الحالية: إذا ما إلها خريطة ترند بنثبّت إنها عادية، كي ما تتغير رسمتها لو وصلت خريطة وهو عم يلعب
    if (n === S.level && n >= 4) { assignTrend(); if (!(n in S.lvPic)) { S.lvPic[n] = 0; save(); } }
    G.mode = 'journey'; G.n = n;
    $('g-title').textContent = t('level') + ' ' + n;
    launch(Gen.makeLevel(Gen.levelSpec(n)), 3, false, runFor('journey', n));
    const tips = { 1: 'coach1', 3: 'coach3', 4: 'coach4', 5: 'coach5' };
    if (modalOpen) return;               // بطاقة «عنصر جديد» مفتوحة
    const tip = () => {
      if (tips[n] && !S.seen[tips[n]]) { S.seen[tips[n]] = 1; save(); setTimeout(() => coach(t(tips[n])), 350); }
      else if (G.level.spec.boss) setTimeout(() => { if (current === 'game' && G.mode === 'journey' && G.n === n) nudgeShow(t('bossLv'), '🔥', true); }, 400);
    };
    // افتتاح القصة: مرة وحدة، قبل أول كبسة بأول مرحلة رحلة بيبلّشها اللاعب (الوقت واقف والبطاقة مفتوحة)
    if (ST && !stSeen('open')) storyCard(ST.BEATS[0], tip); else tip();
  }
  function startPack(i) {
    const pic = Gen.packPics()[i];
    if (!pic) { show('pack'); return; }
    G.mode = 'pack'; G.n = 0; G.pk = i;
    const lv = Gen.makeLevel(Gen.packSpec(i));
    $('g-title').textContent = nm(pic.name);
    launch(lv, 3, false, runFor('pack', pic.id));
  }
  function startGift(id) {
    const g = gifts().find(x => x.id === id);
    if (!g) { show('pack'); return; }
    G.mode = 'gift'; G.n = 0; G.gift = g;
    $('g-title').textContent = g.name;
    launch(Gen.makeLevel(Gen.customSpec(g)), 3, false, runFor('gift', g.id));
  }
  /* v3.19: التحدي اليومي على قد مستوى اللاعب (3 مستويات، نفس الرقعة لكل اللاعبين بنفس المستوى باليوم نفسه).
   * المستوى بيتثبّت لليوم أول ما يبدأ اللاعب التحدي (S.daily.bd/b)، حتى لو فتح مرحلة جديدة بنص اليوم
   * ما بتتغير رقعته ولا لوحته. ويوم التحديث: إذا كان بلّش أو خلّص تحدي اليوم بنسخة قديمة بيضل على «صعب جداً». */
  // اسم المستوى نفسه بكل مكان (الرئيسية، اللعبة، المتصدرون): أول سطر من نص الرئيسية بلا الإيموجي
  const dailyName = b => (b === 2 ? t('dailyHard') : t('dailyBand')[b] || t('dailyHard')).split('<br>')[0].replace(/^\S+\s+/, '');
  // نتيجة العادي/الصعب على مفتاح خاص (d{اليوم}-b0 / -b1): نسخة 3.18 بتنشر S.rec['d'+اليوم] على لوحة «صعب جداً» وما بتعرف المستوى
  const dKey = (td, b) => 'd' + td + (b === 0 || b === 1 ? '-b' + b : '');
  function dailyBand(lock) {
    const td = today(), d = S.daily;
    if (d.bd === td && (d.b === 0 || d.b === 1 || d.b === 2)) return d.b;
    const old = d.last === td || (S.rec['d' + td] && S.rec['d' + td].b == null) || !!runsAll()['daily:' + td];
    const b = old ? 2 : Gen.dailyBandOf(S.level);
    if (lock) { d.bd = td; d.b = b; save(); }
    return b;
  }
  function dailyLabel() {
    const b = dailyBand(), n = Gen.dailyIndex(today()) + 1;
    return b === 2 ? t('dailyHard').replace('{n}', n) : (t('dailyBand')[b] || t('dailyHard')).replace('{n}', n);
  }
  function startDaily() {
    G.mode = 'daily'; G.n = 0;
    const b = dailyBand(true);
    $('g-title').textContent = t('dailyDay').replace('{n}', Gen.dailyIndex(today()) + 1);
    launch(Gen.makeLevel(Gen.dailySpec(today(), b)), 3, false, runFor('daily'));
    $('g-diff').textContent = G.diffLabel = dailyName(b);
  }
  /** run: جولة استرخاء محفوظة نكمّلها (وإلا لوحة عشوائية جديدة) */
  function startZen(run) {
    G.mode = 'zen'; G.n = 0;
    $('g-title').textContent = t('zen');
    const r = run && run.mode === 'zen' ? run : null;
    launch(Gen.makeLevel(Gen.zenSpec(r ? r.seed : (Math.random() * 1e9) >>> 0)), 0, true, r);
  }
  /** run: جولة محفوظة لنفس المرحلة (نتأكد إن الرقعة نفسها قبل ما نكمّلها) */
  function launch(level, hearts, zen, run) {
    if (run && run.sig !== runSig(level)) { runClear(runKey(run)); run = null; }
    G.level = level; G.usedChance = false; G.combo = 0;
    G.streak = 0; G.best = 0; G.miss = 0; G.nudge = 0; G.calmShown = false; G.adHearts = 0; G.coinHearts = 0; G.bonus = 0; G.giftCoins = 0;
    clkReset(0); G.hintsUsed = 0; G.lensUsed = 0; G.misses = 0;
    G.bombsOut = 0; G.zapBest = 0; G.resumedDead = false; G.win = null;
    G.sup = 0; G.supNeed = superNeed(level.arrows.length); G.smashBest = 0;
    hearts = zen ? 0 : heartsFor(level.arrows.length);
    G.maxHearts = hearts;
    applyStyle();
    hideCoach(); hideNudge(true); closeModal(); setLensUI(false); clearFx();
    show('game');
    if (window.Holiday) Holiday.board(level.arrows.length);
    engine.load(level, { hearts, zen, gift: G.mode !== 'daily' && G.mode !== 'zen' && !(G.mode === 'journey' && G.n < 5) && !(S.nyG || []).includes(runSig(level)) });   // هدية أخدها قبل: ما منرجّع نعرض العلبة   // مو بالاسترخاء: كل رقعة استرخاء جديدة كانت بتدفع من جديد
    if (run) {
      engine.restore(run.st);
      G.usedChance = !!run.used; G.adHearts = run.adH || 0; G.coinHearts = run.coinH || 0;
      G.best = run.best || 0; G.streak = run.streak || 0; G.hintsUsed = run.hints || 0; G.lensUsed = run.lens || 0; G.misses = run.misses || 0;
      G.bombsOut = run.bombs || 0; G.zapBest = run.zap || 0;
      G.sup = Math.min(G.supNeed, run.sup || 0); G.smashBest = run.smash || 0;
      clkReset(run.ms || 0); timerUI();
      G.resumedDead = engine.over;
      engine.setHot(hotOf(G.streak));
      if (!engine.over) toast(t('resumed'));
    }
    // نجهّز النسخة الناعمة من اللوحة (تظهر مكان البكسلات لحظة الفوز)
    const sp = level.spec || {};
    if (sp.pic && G.mode !== 'gift') setTimeout(() => {
      if (engine.L !== level) return;
      const pic = PICTURES.find(p => p.id === sp.pic);
      if (!pic || !(pic.shapes || pic.hd)) return;
      const sz = Math.max(6, Math.round(sp.w || sp.f)), r = rasterize(pic, sz, !!sp.mirror);
      if (r.W !== level.W || r.H !== level.H) return;
      let bmpDone = false;
      const toBmp = cv => { if (bmpDone || engine.L !== level || !window.createImageBitmap) return; bmpDone = true; createImageBitmap(cv).then(bm => { if (engine.L === level) engine.hdBmp = bm; }).catch(() => {}); };
      engine.hd = picHD(sp.pic, sz, sp.mirror, toBmp, 32);
      if (engine.hd && engine.hd._ready) toBmp(engine.hd);
    }, 450);
    idleArm();
    const cells = level.mask.reduce((a, b) => a + b, 0);
    const diff = (level.spec && level.spec.diff) || Gen.difficultyOf(level.art ? level.arrows.length * 3.5 : cells);
    $('g-diff').classList.remove('bomb', 'hot'); delete $('g-diff').dataset.bomb;
    $('g-diff').textContent = G.diffLabel = zen ? '🍃' : t(diff);
    G.diff = zen ? null : diff;
    // موسيقى هادئة أو حماسية حسب المرحلة
    G.style = zen || G.mode === 'pack' || G.mode === 'gift' ? 'calm'
      : G.mode === 'daily' ? 'hype'
      : (diff === 'hard' || diff === 'expert' || diff === 'insane' || (G.n > 3 && G.n % 5 === 0)) ? 'hype' : 'calm';
    G.seed = level.spec.seed;
    Music.start(G.style, G.seed);
    if (run) Music.setProgress(1 - engine.left / engine.total);
    updateHud(); updateTools(); updateBombChip(); superUI();
    newElements(level);
  }
  /** أول مرة بيشوف اللاعب سهم برق أو قنبلة: بطاقة تعريف قبل ما يبلّش (الوقت ما بينحسب وهي مفتوحة) */
  function newElements(level) {
    const kinds = ['bolt', 'bomb'].filter(k => !S.seen[k] && level.arrows.some(a => a.kind === k));
    if (window.Holiday && !S.seen.nyGiftCard && engine.arrows.some(a => a.kind === 'gift')) kinds.push('gift');   // سهم الهدية: بطاقة تعريف أول مرة
    const next = () => {
      const k = kinds.shift();
      if (!k) {
        if (level.spec.intro === 'bolt') setTimeout(() => { if (engine.L === level) coach(t('coachBolt')); }, 300);
        if (level.spec.intro === 'bomb') setTimeout(() => { if (engine.L === level) { coach(t('coachBomb')); guideBomb(); } }, 300);
        return;
      }
      if (k === 'gift') {
        modal(`<span class="ne-tag">${t('newEl')}</span><div class="ne-ic ny-gift-ic">🎁</div><h3>${esc(Holiday.T('gift'))}</h3><p>${esc(Holiday.T('giftDesc'))}</p>
        <div class="m-actions"><button class="btn primary" data-a="ok">${t('letsGo')}</button></div>`,
        { ok: () => { S.seen.nyGiftCard = 1; save(); closeModal(); next(); } }, { locked: true, cls: ' newel' });
        Sound.reward(); return;
      }
      const ic = k === 'bolt'
        ? '<div class="ne-ic bolt"><svg viewBox="0 0 24 24"><path d="M13.5 1.5L4 13.5h6.5L9.5 22.5 20 9.5h-6.8z" fill="#fff" stroke="#b97500" stroke-width="1.2" stroke-linejoin="round"/></svg></div>'
        : '<div class="ne-ic bomb"><span dir="ltr">9</span></div>';
      const nsh = ST && stSeen('nashab') ? `<div class="ne-story"><canvas id="ne-st"></canvas><span>${esc(stT(k))}</span></div>` : '';
      modal(`<span class="ne-tag">${t('newEl')}</span>${ic}<h3>${t(k + 'Name')}</h3>${nsh}<p>${t(k + 'Desc')}</p>
        <div class="m-actions"><button class="btn primary" data-a="ok">${t('letsGo')}</button></div>`,
      { ok: () => { S.seen[k] = 1; save(); closeModal(); next(); } }, { locked: true, cls: ' newel' });
      if (nsh) ST.draw($('ne-st'), 'nashab');
      Sound.reward();
    };
    if (kinds.length) next();
    else if (level.spec.intro === 'bomb') guideBomb();
  }
  function restart() {
    if (engine.L && engine.left === 0 && !engine.over && (!engine.won || engine.winT > 0)) return;   // خلال حركة الفوز: النتيجة انحفظت وشاشة الفوز جاية
    runClear();
    if (G.mode === 'journey') startLevel(G.n);
    else if (G.mode === 'daily') startDaily();
    else if (G.mode === 'pack') startPack(G.pk);
    else if (G.mode === 'gift') startGift(G.gift.id);
    else launch(G.level, 0, true);
  }

  function updateHud(lost, gained) {
    $('g-left').textContent = engine.left;
    const hb = $('g-hearts');
    if (engine.zen) { hb.innerHTML = '<span class="inf">∞</span>'; hb._h = ''; }
    else {
      const max = Math.max(G.maxHearts || 3, engine.hearts);
      let h = '';
      for (let i = 0; i < max; i++) h += icon('i-heart', i < engine.hearts ? (gained && i === engine.hearts - 1 ? 'gain' : '') : 'lost' + (lost && i === engine.hearts ? ' breaking' : ''));
      if (hb._h !== h || lost || gained) { hb.innerHTML = h; hb._h = h; }   // 3.19.1: مع كل سهم كانت القلوب تنبنى من جديد (ترتيب صفحة بكل كبسة)
    }
    const pct = Math.round(100 * (1 - engine.left / engine.total));
    $('g-bar').style.width = pct + '%';
    $('g-pct').textContent = pct + '% ' + t('revealed');
  }
  // ——— السهم الخارق (v3.20) ———
  // كل سهم صحيح بيشحن الحلقة. لما تمتلي: زر، تصويب، وأي سهم مسدود بينطلق وبيكسّر كل يلي بطريقه.
  // الغلطة بتنزّل نص الشحن (إذا لسا ما امتلت). مو بالتحدي اليومي: نتيجته على لوحة صدارة مشتركة مع النسخ الأقدم، ولا قبل المرحلة 6.
  // المحاكاة (sim على 15 مرحلة): 2–8 ضربات بالمرحلة، واختيار الهدف منيح بيكسّر حوالي ضعف العشوائي
  const SUPER_FROM = 6;
  const superNeed = total => Math.max(8, Math.min(26, Math.round(6 + total * 0.1)));
  const superOn = () => G.mode !== 'daily' && !(G.mode === 'journey' && G.n < SUPER_FROM);
  const superReady = () => superOn() && G.sup >= G.supNeed;
  const superTarget = () => engine.arrows.some(a => a.alive && engine.blockOf(a));
  function superUI() {
    const b = $('t-super'), on = superOn(), rd = superReady(), armed = rd && engine.superArmed;
    b.classList.toggle('hidden', !on);
    b.style.setProperty('--p', on ? Math.min(1, G.sup / G.supNeed).toFixed(3) : 0);
    b.classList.toggle('ready', rd); b.classList.toggle('armed', armed);
    $('game').classList.toggle('super-ready', rd); $('game').classList.toggle('super-on', armed);
  }
  function superArm(on) { if (on && engine.lensArmed) setLensUI(false); engine.armSuper(on); superUI(); }
  function superExit(info, left) {
    if (!superOn()) return;
    if (info.smash) { G.sup = 0; G.smashBest = Math.max(G.smashBest || 0, info.smash); Sound.superWind(); superUI(); return; }
    if (info.auto || G.sup >= G.supNeed) return;
    G.sup++;
    superUI();
    if (!superReady() || !left || !superTarget()) return;
    Sound.superReady(); vibrate([12, 30, 24]);
    if (S.seen.sup) floater(`<b>${t('superReady')}</b>`, 'info'); else superIntro(engine.L);
  }
  function superDrain() { if (superOn() && !superReady()) { G.sup = Math.floor(G.sup / 2); superUI(); } }
  /** أول مرة بتجهز: بطاقة تعريف (الوقت واقف)، وبعدها الضربة مفعّلة مباشرة ليجرّبها */
  function superIntro(L) {
    setTimeout(() => {
      if (S.seen.sup || engine.L !== L || current !== 'game' || modalOpen || engine.over || engine.won || !engine.left || !superReady()) return;
      modal(`<span class="ne-tag">${t('newEl')}</span><div class="ne-ic super">${icon('i-super')}</div><h3>${t('superName')}</h3><p>${t('superDesc')}</p>
        <div class="m-actions"><button class="btn primary" data-a="ok">${t('letsGo')}</button></div>`,
      { ok: () => { S.seen.sup = 1; save(); closeModal(); if (superTarget()) { superArm(true); coach(t('superCoach')); } } }, { locked: true, cls: ' newel' });
      Sound.reward();
    }, 650);
  }
  $('t-super').addEventListener('click', () => {
    if (engine.over || engine.won || !superOn()) return;
    if (!superReady()) { Sound.click(); toast(t('superCharge').replace('{n}', G.supNeed - G.sup)); return; }
    if (engine.superArmed) { superArm(false); Sound.click(); return; }
    if (!superTarget()) { toast(t('lensClear')); return; }
    superArm(true); Sound.click(); toast(t('superCoach'));
  });
  function updateTools() {
    const zen = G.mode === 'zen';
    const bh = $('b-hint'), bl = $('b-lens');
    bh.textContent = zen ? '∞' : S.hints; bh.classList.toggle('zero', !zen && S.hints <= 0);
    bl.textContent = zen ? '∞' : S.lenses; bl.classList.toggle('zero', !zen && S.lenses <= 0);
  }
  function setLensUI(on) { engine.armLens(on); $('t-lens').classList.toggle('armed', on); $('game').classList.toggle('lens-on', on); }

  let coachTimer = 0;
  function coach(txt) { const c = $('coach'); c.textContent = txt; c.classList.remove('hidden'); clearTimeout(coachTimer); coachTimer = setTimeout(hideCoach, 3000); }
  function hideCoach() { $('coach').classList.add('hidden'); }

  // ——— التواصل مع اللاعب ———
  // 1) كلمات طائرة (سلسلة / محطات) — بالدور حتى لا تتراكب
  const FX = { queue: [], timer: 0 };
  function floater(html, cls) {
    // كلمة سلسلة جديدة تلغي كلمة سلسلة أقدم ما زالت تنتظر دورها
    if (cls !== 'info') FX.queue = FX.queue.filter(q => q.cls === 'info' || / gift$/.test(q.cls || ''));   // رسالة سهم الهدية ما بتنلغى
    FX.queue.push({ html, cls });
    if (!FX.timer) nextFloater();
  }
  function nextFloater() {
    const it = FX.queue.shift();
    if (!it) { FX.timer = 0; return; }
    $('fx').querySelectorAll('.floater').forEach(o => o.classList.add('gone'));
    const el = document.createElement('div');
    el.className = 'floater ' + (it.cls || '');
    el.innerHTML = it.html;
    $('fx').appendChild(el);
    setTimeout(() => el.remove(), 1900);
    FX.timer = setTimeout(nextFloater, / gift$/.test(it.cls || '') ? 1250 : 720);   // رسالة الهدية بتضل أطول
  }
  function clearFx() {
    FX.queue = []; clearTimeout(FX.timer); FX.timer = 0; $('fx').innerHTML = '';
    const sb = $('g-streak'), g = $('glow');
    stopAnim(sb); stopAnim(g); sb.className = 'streak'; g.classList.remove('on');
  }
  // إعادة تشغيل حركة بدون «void el.offsetWidth»: هيداك بيجبر المتصفح يعيد ترتيب الصفحة كلها جوّا كبسة السهم
  // (لحظة السلسلة ×3 كانت تاخد 2–3 أضعاف وقت الكبسة العادية وتبطّئ الأسهم عالجوالات الأضعف)
  function stopAnim(el) { if (el._an) { el._an.cancel(); el._an = null; } }
  function playAnim(el, kf, ms, cls) {
    if (!el.animate) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); return; }   // متصفح قديم: الطريقة القديمة
    stopAnim(el); el.classList.remove(cls);
    el._an = el.animate(kf, ms);
  }
  const GLOW_KF = [{ opacity: 0, easing: 'ease-out' }, { opacity: 1, offset: 0.18, easing: 'ease-out' }, { opacity: 0 }];   // = glowFlash
  const BUMP_KF = [{ transform: 'none', easing: 'ease' }, { transform: 'scale(1.35)', offset: 0.4, easing: 'ease' }, { transform: 'none' }];   // = streakBump
  function glow(col) { const g = $('glow'); g.style.setProperty('--gc', col); playAnim(g, GLOW_KF, 800, 'on'); }

  // 2) السلسلة: أسهم صحيحة على التوالي بدون خطأ
  const TIERS = [3, 5, 8, 12, 16, 20, 25, 30];
  const TCOL = ['#10b981', '#3b82f6', '#9b5de5', '#f43f5e', '#f59e0b', '#ef476f'];
  function tierOf(n) {
    const i = TIERS.indexOf(n);
    if (i >= 0) return i;
    return n > 30 && n % 10 === 0 ? TIERS.length - 1 + (n - 30) / 10 : -1;
  }
  function streakFx(left, total, smash) {
    const n = G.streak;
    if (n >= 3) {
      const sb = $('g-streak');
      let bd = sb.firstElementChild;
      if (!bd) { sb.innerHTML = '<bdi dir="ltr"></bdi>'; bd = sb.firstElementChild; }
      bd.textContent = '🔥 ×' + n;
      if (sb.className !== 'streak show') sb.className = 'streak show';
      playAnim(sb, BUMP_KF, 350, 'bump');
    }
    if (left === 0) return;   // الفوز له احتفاله الخاص
    let fired = false;
    const tier = tierOf(n);
    if (tier >= 0) {
      fired = true;
      const k = Math.min(5, tier), words = t('combo');
      floater(`<b>${words[Math.min(words.length - 1, tier)]}</b><small>${n} ${t('inRow')}</small>`, 't' + k);
      Sound.combo(Math.min(6, tier));
      engine.celebrate(tier);
      glow(TCOL[k]);
      vibrate([12, 40, 18]);
      if (n === 5 && !S.seen.streak && !engine.zen) { S.seen.streak = 1; save(); setTimeout(() => nudgeShow(t('coachStreak'), '🔥', true), 900); }
    }
    // كل 10 على التوالي ترجع قلباً ضائعاً
    if (!engine.zen && n % 10 === 0 && engine.hearts < (G.maxHearts || 3)) {
      engine.addHearts(1); updateHud(false, true);
      floater(`<b>${t('heartGift')}</b>`, 'info');
      setTimeout(() => Sound.heart(), fired ? 720 : 0);
      fired = true;
    }
    // محطات: نصف اللوحة، آخر سهم
    const pct = 1 - left / total, prev = 1 - (left + 1 + (smash || 0)) / total;
    let ms = null;
    if (total >= 8 && prev < 0.5 && pct >= 0.5) ms = t('half');
    else if (left === 1 && total >= 5) ms = t('lastOne');
    if (ms) { floater(`<b>${ms}</b>`, 'info'); setTimeout(() => Sound.milestone(), fired ? 720 : 0); }
  }

  // 3) تلميح نصي لطيف عند الخمول — يتدرّج: عام ← منطقة ← اتجاه ← اقتراح التلميح
  let idleTimer = 0, nudgeTimer = 0, nudgeSticky = false;
  function idleArm() {
    clearTimeout(idleTimer);
    if (current !== 'game' || !engine.L || engine.won || engine.over) return;
    const base = G.mode === 'journey' && G.n <= 2 ? 7000 : G.mode === 'zen' ? 18000 : 11000;
    idleTimer = setTimeout(idleNudge, base + Math.min(3, G.nudge) * 3500);
  }
  function idleStop() { clearTimeout(idleTimer); hideNudge(true); }
  function idleNudge() {
    if (current !== 'game' || engine.won || engine.over) return;
    if (modalOpen || document.hidden || !$('coach').classList.contains('hidden') || engine.anims.length || engine.trace != null) { idleTimer = setTimeout(idleNudge, 2500); return; }
    const m = nudgeText();
    if (m) {
      nudgeShow(m.txt, m.ic);
      engine.shimmer();
      if (m.tool) callTool(m.tool);
    }
    G.nudge++;
    idleArm();
  }
  function nudgeTarget(free) {
    const ub = engine.urgentBomb();
    if (ub) { const bm = engine.bombMoves(ub); if (bm.length) free = bm; }
    const keep = free.find(a => a.id === G.nudgeId);
    if (keep) return keep;
    let best = free[0], bs = -1;
    for (const a of free) {
      let sc = 0;
      for (const b of engine.arrows) { if (b.alive && b !== a) { const bl = engine.blockOf(b); if (bl && bl.id === a.id) sc++; } }
      if (sc > bs) { bs = sc; best = a; }
    }
    G.nudgeId = best.id;
    return best;
  }
  function nudgeText() {
    const free = engine.freeArrows().filter(a => !a.busy);
    if (!free.length) return null;
    const st = G.nudge;
    if (st === 0 && engine.urgentBomb()) return { txt: t('nudgeBomb'), ic: '💣' };
    if (st === 0) {
      if (free.length === 1) return { txt: t('nudgeOne'), ic: '🔎' };
      if (free.length === 2) return { txt: t('nudgeTwo'), ic: '👀' };
      G.tipFlip = !G.tipFlip;
      if (G.tipFlip) return { txt: t('nudgeCount').replace('{n}', free.length), ic: '👀' };
      const tips = t('tips');
      S.tipIdx = ((S.tipIdx || 0) + 1) % tips.length;
      return { txt: tips[S.tipIdx], ic: '💡' };
    }
    const a = nudgeTarget(free);
    const p = a.pts[a.pts.length - 1];
    const fx = p[0] / engine.W, fy = p[1] / engine.H;
    const col = fx < 0.36 ? 0 : fx > 0.64 ? 2 : 1, row = fy < 0.36 ? 0 : fy > 0.64 ? 2 : 1;
    const r = t('regions')[row * 3 + col];
    if (st === 1) return { txt: t('nudgeArea').replace('{r}', r), ic: '🧭' };
    if (st === 3) {
      if (G.mode === 'zen' || S.hints > 0) return { txt: t('nudgeHint'), ic: '💡', tool: 't-hint' };
      return { txt: t('nudgeRest'), ic: '😌' };
    }
    return { txt: t('nudgeDir').replace('{r}', r).replace('{d}', t('dirs')[a.dir]), ic: '🎯' };
  }
  function nudgeShow(txt, ic, sticky) {
    const n = $('nudge');
    $('nudge-t').textContent = txt;
    n.querySelector('.nudge-ic').textContent = ic || '💡';
    n.classList.remove('hidden');
    n.style.animation = 'none'; void n.offsetWidth; n.style.animation = '';
    nudgeSticky = !!sticky;
    Sound.nudge();
    clearTimeout(nudgeTimer); nudgeTimer = setTimeout(() => hideNudge(true), sticky ? 6500 : 7500);
  }
  function hideNudge(force) { if (force || !nudgeSticky) { $('nudge').classList.add('hidden'); nudgeSticky = false; } }
  function callTool(id) { const b = $(id); b.classList.remove('call'); void b.offsetWidth; b.classList.add('call'); setTimeout(() => b.classList.remove('call'), 3200); }
  // أي لمسة = نشاط: نخفي التنبيه ونعيد العدّ
  $('board').addEventListener('pointerdown', () => { hideNudge(); idleArm(); });
  document.querySelector('#game .tools').addEventListener('pointerdown', () => { hideNudge(true); idleArm(); });
  $('nudge').addEventListener('click', () => { hideNudge(true); idleArm(); });

  /** عرض اختياري: شاهد إعلاناً واحصل على أداتين */
  function offerAd(kind) {
    modal(`<h3>🎬</h3><p>${t(kind === 'hint' ? 'adHintQ' : 'adLensQ')}</p><div class="m-actions"><button class="btn primary" data-a="watch">${t('watchAd')}</button><button class="btn" data-a="no">${t('no')}</button></div>`, {
      watch: () => {
        closeModal();
        Ads.reward(kind, () => {
          if (kind === 'hint') S.hints += 2; else S.lenses += 2;
          save(); updateTools(); Sound.hint();
          toast(t('adThanks') + (kind === 'hint' ? ' +2 💡' : ' +2 🔍'));
        });
      },
      no: closeModal,
    });
  }

  $('t-hint').addEventListener('click', () => {
    if (engine.over || engine.won) return;
    if (G.mode !== 'zen' && S.hints <= 0) { if (Ads.ready()) offerAd('hint'); else toast(t('noHints').replace('{n}', ECON.freeHintEvery)); return; }
    if (!engine.useHint()) { toast(t('noFree')); return; }
    Sound.hint(); vibrate(10); G.hintsUsed++;
    if (G.mode !== 'zen') { S.hints--; save(); }
    updateTools();
  });
  $('t-lens').addEventListener('click', () => {
    if (engine.over || engine.won) return;
    if (engine.lensArmed) { setLensUI(false); return; }
    if (G.mode !== 'zen' && S.lenses <= 0) { if (Ads.ready()) offerAd('lens'); else toast(t('noLens').replace('{n}', ECON.freeLensEvery)); return; }
    if (engine.superArmed) superArm(false);
    setLensUI(true); Sound.click(); toast(t('lensArmed'));
  });
  $('t-fit').addEventListener('click', () => { engine.fit(true); Sound.click(); });
  $('g-unzoom').addEventListener('click', () => { engine.fit(true); Sound.click(); });
  $('g-restart').addEventListener('click', () => { Sound.click(); restart(); });
  $('g-back').addEventListener('click', () => { Sound.click(); confirmQuit(); });
  $('btn-play').addEventListener('click', () => { Sound.unlock(); startLevel(S.level); });
  $('h-story').addEventListener('click', () => { Sound.click(); storyJournal(); });
  $('btn-daily').addEventListener('click', () => { Sound.unlock(); startDaily(); });
  $('btn-zen').addEventListener('click', () => { Sound.unlock(); startZen(); });
  $('btn-pack').addEventListener('click', () => { Sound.unlock(); Sound.click(); show('pack'); });

  const exitTo = () => G.mode === 'pack' || G.mode === 'gift' ? 'pack' : G.mode === 'journey' && prevScreen === 'levels' ? 'levels' : 'home';
  /** الخروج من المرحلة: التقدم محفوظ (زر «متابعة» بالرئيسية)، فما في داعي لنافذة تأكيد */
  function confirmQuit() {
    // آخر سهم طلع ونافذة الفوز جاية: الخروج هلق كان يضيّع الفوز (والمتابعة ترجع على 97%)
    if (engine.L && engine.left === 0 && !engine.over && (!engine.won || engine.winT > 0)) return;
    if (!engine.won && !engine.over) runSave();
    show(exitTo());
  }
  $('h-resume').addEventListener('click', () => { Sound.unlock(); Sound.click(); resumeRun(); });
  $('g-diff').addEventListener('click', () => { const id = $('g-diff').dataset.bomb; if (id != null) { Sound.click(); engine.focusArrow(+id); } });

  // ——— مشاركة اللوحة المكتملة من نافذة الفوز: صورة PNG (بطاقة 1080×1350 فيها اسم اللعبة، اللوحة واسمها) ———
  const SITE = 'https://muhammedkado.github.io/siham-game/';
  // داخل تطبيق أندرويد ما في زر مشاركة: WebView ما بيشارك ملفات، وما في جسر مشاركة بالتطبيق
  const CAN_SHARE = !NATIVE;
  const PLAY_IC = '<svg class="gp-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#00d7fe" d="M3.6 1.8 13.4 12l-9.8 10.2c-.4-.2-.6-.7-.6-1.2V3c0-.5.2-1 .6-1.2z"/><path fill="#ffce00" d="m16.8 8.6-3.4 3.4 3.4 3.4 3.8-2.2c.9-.5.9-1.9 0-2.4z"/><path fill="#00f076" d="M3.6 1.8c.3-.2.8-.2 1.2 0l12 6.8-3.4 3.4z"/><path fill="#ff3a44" d="m13.4 12 3.4 3.4-12 6.8c-.4.2-.9.2-1.2 0z"/></svg>';
  /** hd=true: النسخة الناعمة يلي ظهرت لحظة الفوز (إذا جاهزة) مرسومة بمقاس البطاقة؛ وإلا بكسلات اللوحة، كل خانة مربع بعدد بكسلات صحيح (حادّة بلا تنعيم) */
  function shareCard(hd) {
    const L = G.level, sp = L.spec || {}, W = 1080, H = 1350, BOX = 780;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = cssVar('--bg'); c.fillRect(0, 0, W, H);
    c.beginPath(); if (c.roundRect) c.roundRect(60, 230, 960, 860, 56); else c.rect(60, 230, 960, 860);
    c.fillStyle = cssVar('--card'); c.fill(); c.lineWidth = 4; c.strokeStyle = cssVar('--line'); c.stroke();
    const k = Math.max(1, Math.floor(Math.min(BOX / L.W, BOX / L.H)));
    const ox = Math.round((W - L.W * k) / 2), oy = Math.round(660 - L.H * k / 2);
    const art = hd && engine.L === L && engine.hd && engine.hd._ready ? picHD(sp.pic, sp.w || sp.f, sp.mirror, null, k) : null;
    if (art && art._ready) c.drawImage(art, ox, oy);
    else for (let i = 0; i < L.W * L.H; i++) if (L.mask[i]) { c.fillStyle = L.color[i]; c.fillRect(ox + (i % L.W) * k, oy + ((i / L.W) | 0) * k, k, k); }
    c.textAlign = 'center'; c.direction = isRtl() ? 'rtl' : 'ltr';
    const line = (s, y, font, fill) => { c.font = font; c.fillStyle = fill; c.fillText(s, W / 2, y, W - 120); };
    const candy = c.createLinearGradient(0, 60, 0, 190);     // نفس تدرّج اسم اللعبة بالرئيسية
    candy.addColorStop(0, '#ff4d8d'); candy.addColorStop(0.6, '#ff7a1a'); candy.addColorStop(1, '#ffb703');
    line(t('appName'), 170, '150px Lalezar, Baloo, sans-serif', candy);
    line(nm(L.picName), 1185, '84px Lalezar, Baloo, sans-serif', cssVar('--ink'));
    line(t('tagline'), 1250, '600 40px Baloo, sans-serif', cssVar('--sub'));
    line(SITE.replace(/^https:\/\/|\/$/g, ''), 1310, '600 30px Baloo, sans-serif', cssVar('--sub'));
    return cv;
  }
  /** كله بنفس لمسة الزر (بلا انتظار) حتى ما يرفض المتصفح نافذة المشاركة */
  function shareWin() {
    let png = '';
    try { png = shareCard(true).toDataURL('image/png'); }
    catch (e) { try { png = shareCard(false).toDataURL('image/png'); } catch (e2) { /* ignore */ } }     // صورة HD من file:// بتقفل الـcanvas: منرجع للبكسلات
    const text = t('shareText').replace('{name}', nm(G.level.picName)), title = t('appName');
    const fname = 'siham-' + ((G.level.spec || {}).pic || 'art') + '.png';
    const download = () => { const a = document.createElement('a'); a.href = png; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); toast(t('shareSaved')); };
    let file = null;
    try {
      const bin = atob(png.split(',')[1]), buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      file = new File([buf], fname, { type: 'image/png' });
      if (!navigator.canShare || !navigator.canShare({ files: [file] })) file = null;
    } catch (e) { file = null; }
    // المتصفح بيشارك ملفات: الصورة مع النص والرابط. إذا فشلت المشاركة (مو إلغاء من اللاعب) الصورة بتنزل عالجهاز
    if (file) { navigator.share({ files: [file], title, text: text + ' ' + SITE }).catch(e => { if (e && e.name !== 'AbortError') download(); }); return; }
    // وإلا: الصورة بتنزل عالجهاز، والنص مع الرابط بيتشاركوا (أو بينتسخوا إذا ما في مشاركة)
    if (png) download();
    if (navigator.share) navigator.share({ title, text, url: SITE }).catch(() => { /* ignore */ });
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text + ' ' + SITE).then(() => toast(t('shareCopied')), () => { /* ignore */ });
  }

  /* v3.19: الفوز بينحفظ لحظة ما يطلع آخر سهم (مو بعد حركة الفوز): فتح المرحلة الجاية، العملات، سلسلة التحدي اليومي،
   * الأرقام القياسية والميداليات. هيك إذا سكّر اللاعب اللعبة أو رجع لورا خلال الحركة ما بيضيع شي.
   * بتنعمل مرة وحدة بالجولة (G.win)، وonWin بعدين بس بيعرض النتيجة المحفوظة. */
  function settleWin() {
    if (G.win) return G.win;
    G.dailyNew = false;
    runClear();
    const stars = G.mode === 'zen' ? 3 : G.usedChance ? 1 : starsFor(engine.total, engine.mistakes);
    if (G.mode !== 'pack' && G.mode !== 'gift') S.pics[G.level.pic] = 1;
    const packId = G.mode === 'pack' ? Gen.packPics()[G.pk].id : G.mode === 'gift' ? G.gift.id : null;
    G.packFirst = !!packId && !S.pack[packId];
    // ——— العملات (انظر ECON) ———
    // أول مرة: مكافأة ثابتة + نجوم + بدون خطأ + سلسلة (بسقف). الإعادة: فقط على التحسّن (نجمة جديدة / رقم قياسي)
    const rewards = [], earn = [];
    const prevStars = G.mode === 'journey' ? (S.stars[G.n] || 0) : packId ? (S.pack[packId] || 0) : 0;
    const firstClear = (G.mode === 'journey' && G.n === S.level) || ((G.mode === 'pack' || G.mode === 'gift') && G.packFirst);
    if (packId) S.pack[packId] = Math.max(S.pack[packId] || 0, stars);
    const streakCoins = Math.min(ECON.streakCap, Math.floor(G.best / ECON.streakPer));
    if (firstClear) {
      earn.push([t('cFirst'), G.mode === 'journey' ? ECON.level : ECON.pack], [t('cStars'), stars * ECON.star]);
      if (engine.mistakes === 0) earn.push([t('cPerfect'), ECON.perfect]);
      if (streakCoins) earn.push([t('cStreak'), streakCoins]);
      if (G.bombsOut) earn.push([t('cBombs'), G.bombsOut * ECON.bomb]);
    } else if (G.mode !== 'zen' && G.mode !== 'daily' && stars > prevStars) earn.push([t('cStars'), (stars - prevStars) * ECON.star]);
    if (G.mode === 'journey') {
      S.stars[G.n] = Math.max(S.stars[G.n] || 0, stars);
      if (G.n === S.level) {
        S.chest = (S.chest || 0) + 1;
        if (S.chest >= CHEST_EVERY) { S.chest = 0; S.chestReady = (S.chestReady || 0) + 1; }
        S.level = G.n + 1;
        if (G.n % ECON.freeHintEvery === 0) { S.hints++; rewards.push('+1 💡'); }
        if (G.n % ECON.freeLensEvery === 0) { S.lenses++; rewards.push('+1 🔍'); }
      }
    } else if (G.mode === 'daily' && S.daily.last !== today()) {
      S.daily.streak = S.daily.last === yesterday() ? S.daily.streak + 1 : 1;
      S.daily.last = today(); G.dailyNew = true;
      S.hints++; S.lenses++; rewards.push('+1 💡', '+1 🔍', '🔥 ' + S.daily.streak);
      earn.push([t('cDaily'), ECON.daily + ECON.dailyStreak * Math.min(5, S.daily.streak)]);
    }
    // ——— إحصائيات الجولة ———
    hold('done', true);   // الوقت وقف من لحظة ما طلع آخر سهم
    const ms = Math.max(1000, clk()), secs = ms / 1000, total = engine.total;
    const acc = Math.round(100 * total / (total + G.misses));
    const score = G.mode === 'zen' ? 0 : Math.max(total * 5, Math.round(total * 10 + stars * 100 + G.best * 5
      + Math.max(0, (total * 2.5 - secs) * 4) - G.hintsUsed * 25));
    const td = today();
    if (S.today.d !== td) S.today = { d: td, n: 0 };
    S.today.n++; S.wins = (S.wins || 0) + 1;
    const wid = window.Cloud ? Cloud.weekId() : '';
    if (!S.wk || S.wk.id !== wid) S.wk = { id: wid, s: 0 };
    S.wk.s += score;
    const dB = G.mode === 'daily' ? G.level.spec.band : null;   // مستوى الرقعة يلي انلعبت فعلاً (حتى لو خلصت بعد نص الليل)
    const rk = G.mode === 'journey' ? 'j' + G.n : G.mode === 'daily' ? dKey(td, dB) : packId ? 'p' + packId : null;
    const prev = rk && S.rec[rk];
    const newScore = !!rk && !!prev && score > prev.s, newTime = !!rk && !!prev && ms < prev.t;
    if (rk) S.rec[rk] = Object.assign({ s: Math.max(score, prev ? prev.s : 0), t: Math.min(ms, prev ? prev.t : ms) }, G.mode === 'daily' ? { b: dB } : null);
    if (!firstClear && G.mode !== 'daily' && (newScore || newTime)) earn.push([t('cRecord'), ECON.record]);
    if (G.giftCoins && window.Holiday) earn.push(['🎁 ' + Holiday.T('gift'), G.giftCoins]);   // انحسبت وقت طلع السهم، هون بس منعرضها
    const coinsWon = earn.reduce((a, e) => a + e[1], 0);
    S.coins += coinsWon - (G.giftCoins || 0);
    medalWin(ms);
    const newMedals = medalCheck();
    G.win = { stars, rewards, earn, ms, acc, score, prev, newScore, newTime, coinsWon, newMedals, firstClear };
    save();
    return G.win;
  }

  function onWin() {
    const W = settleWin();
    updateBombChip();
    Music.stop(); idleStop(); engine.calm();
    if (engine.zoomed) engine.fit(true);
    Sound.win(); vibrate([20, 40, 20, 40, 60]);
    updateTools(); coinUI();
    const { stars, rewards, earn, ms, acc, score, prev, newScore, newTime, coinsWon, newMedals } = W;
    let bonusDone = false, coinTotal = coinsWon;
    // نعرضها كدالة: بعد فتح الصندوق نرجّع نافذة الفوز بدل ما تبقى الشاشة بلا أزرار
    // بطاقة التذكيرات: بعد الفوز التالت (وفرصة تانية وحدة بعد 3 أيام). «تفعيل» بس بيفتح نافذة إذن النظام
    const nfAsk = nfCardDue();
    let nfDone = false;
    if (nfAsk) { NF.d.askN = (NF.d.askN || 0) + 1; NF.d.askAt = Date.now(); nfSave(); nfStat('card'); }
    const showWin = again => {
    const name = esc(nm(G.level.picName));
    const love = G.mode === 'gift';
    const sub = G.mode === 'daily' ? t('dailyWin') : love ? `${t('loveWin')}: <b style="color:#e5383b">${name}</b>` : `${t('winSub')}: <b>${name}</b>`;
    const flawless = G.mode !== 'zen' && engine.mistakes === 0 ? `<p style="color:var(--ok);font-weight:700;margin-top:-6px">${t('perfect')}</p>` : '';
    // الوقت تحت النجوم: رقم قياسي جديد، أو أفضل وقت قبل إذا ما كسره (أول مرة: الوقت بس)
    const timeLine = G.mode === 'zen' ? '' : `<p class="m-time"><span aria-hidden="true">⏱</span> <b dir="ltr">${fmtT(ms)}</b>${newTime ? ` <i class="st-rec">${t('newRecord')}</i>` : prev && prev.t ? ` <small>· ${t('bestT').replace('{n}', `<bdi dir="ltr">${fmtT(prev.t)}</bdi>`)}</small>` : ''}</p>`;
    const recB = on => on ? ` <i class="st-rec">${t('newRecord')}</i>` : '';
    const statsHtml = `<div class="m-stats">
        ${G.diff ? `<div><span>${t('stDiff')}</span><b>${esc(G.diffLabel || t(G.diff))}</b></div>` : ''}
        ${G.mode === 'zen' ? `<div><span>${t('stTime')}</span><b>${fmtT(ms)}</b></div>` : ''}
        ${G.mode === 'zen' ? '' : `<div><span>${t('stScore')}</span><b>${recB(newScore)}<em id="m-score">0</em></b></div>`}
        <div><span>${t('stToday')}</span><b>${S.today.n}</b></div>
      </div>
      <div class="m-chips">
        <span title="${t('stAcc')}">${icon('i-target')}<b>${acc}%</b><small>${t('stAcc')}</small></span>
        <span title="${t('stMiss')}">${icon('i-x')}<b>${G.misses}</b><small>${t('stMiss')}</small></span>
        <span title="${t('stHints')}">${icon('i-bulb')}<b>${G.hintsUsed}</b><small>${t('stHints')}</small></span>
        ${G.best >= 3 ? `<span title="${t('bestStreak')}">${icon('i-fire')}<b>${G.best}</b><small>${t('streak')}</small></span>` : ''}
        ${G.zapBest >= 2 ? `<span class="zp" title="${t('stZap')}">⚡<b>×${G.zapBest}</b><small>${t('stZap')}</small></span>` : ''}
        ${G.smashBest >= 2 ? `<span title="${t('superSmash')}">💥<b>×${G.smashBest}</b><small>${t('superSmash')}</small></span>` : ''}
        ${G.bombsOut ? `<span title="${t('stBombs')}">💣<b>${G.bombsOut}</b><small>${t('stBombs')}</small></span>` : ''}
      </div>`;
    const path = G.mode === 'journey' ? `<div class="m-path">${[0, 1, 2, 3, 4].map(i => {
      const n = G.n + i, cls = i === 0 ? 'cur' : n < S.level ? 'done' : n === S.level ? 'next' : '';
      return `<span class="${cls}">${n}</span>`;
    }).join('')}</div>` : '';
    const bonusBtn = !love && !bonusDone && Ads.ready() ? `<button class="btn ad-btn" data-a="bonus">${coinsWon ? t('adDouble') : t('adBonus')}</button>` : '';
    const hasNextPack = G.mode === 'pack' && G.pk + 1 < Gen.packPics().length;
    const nextBtn = G.mode === 'journey' || hasNextPack ? `<button class="btn primary" data-a="next">${t('next')} <span class="fwd" aria-hidden="true">➜</span></button>` : G.mode === 'zen' ? `<button class="btn primary" data-a="zen">${t('newZen')}</button>` : '';
    const homeBtn = G.mode === 'pack' || G.mode === 'gift' ? `<button class="btn" data-a="pack">${t('more')} 🐾</button>` : `<button class="btn" data-a="home">${t('home')}</button>`;
    const shareBtn = CAN_SHARE ? `<button class="btn" data-a="share">${t('share')}</button>` : '';     // زر صغير جنب «الرئيسية»، تحت «التالي»
    modal(`<h3>${love ? '❤️' : t('winTitle')}</h3><p>${sub}</p>
      <canvas id="m-pic"></canvas>
      ${G.mode === 'zen' ? '' : `<div class="m-stars">${[1, 2, 3].map(i => icon('i-star', i <= stars ? 'on' : '')).join('')}</div>`}
      ${flawless}${timeLine}
      ${coinsWon ? `<div class="m-coins"><div class="mc-rows">${earn.filter(e => e[1]).map(e => `<span>${esc(e[0])}<b dir="ltr">+${e[1]}</b></span>`).join('')}</div><div class="mc-total">${icon('i-coin')}<b id="m-coin-n" dir="ltr">+0</b></div></div>` : ''}
      ${rewards.length ? `<div class="m-reward">${t('reward')}: ${rewards.join(' ')}</div>` : ''}
      ${nfAsk && !nfDone ? `<div class="nf-card" id="nf-card"><b>${esc(t('nfAskT'))}</b><p>${esc(t('nfAskB'))}</p><div class="nf-acts"><button class="btn primary" data-a="nfYes">${esc(t('nfAskYes'))}</button><button class="btn" data-a="nfNo">${esc(t('later'))}</button></div></div>` : ''}
      <button class="m-more-btn" data-a="more" aria-expanded="false">${t('details')} <span aria-hidden="true">▾</span></button>
      <div class="m-more">${statsHtml}
      ${G.mode === 'zen' || love ? '' : nearHtml()}
      ${path}</div>
      <div class="m-actions">${S.chestReady ? `<button class="btn chest-btn" data-a="chest">${icon('i-chest')} ${S.chestReady > 1 ? t('openChests').replace('{n}', chestWord(S.chestReady)) : t('openChest')}</button>` : ''}${nextBtn}${bonusBtn}${shareBtn}${homeBtn}</div>
      ${playOn() && G.mode !== 'gift' ? `<a class="m-play" href="${playUrl('win')}" target="_blank" rel="noopener">${PLAY_IC}${t('playGet')}</a>` : ''}`,
    {
      chest: () => openChest(false, () => showWin(true)),
      nfYes: () => { nfDone = true; const c = $('nf-card'); if (c) c.remove(); nfEnable('card'); },
      nfNo: () => { nfDone = true; NF.d.ans = 'n'; nfSave(); nfStat('no'); const c = $('nf-card'); if (c) c.remove(); },
      share: shareWin,
      more: () => { const c = $('modal-card'), b = c.querySelector('.m-more-btn'), open = c.classList.toggle('more'); b.setAttribute('aria-expanded', open); b.firstChild.textContent = t('details') + ' '; b.lastChild.textContent = open ? '▴' : '▾'; },
      next: () => Ads.between(() => { G.mode === 'pack' ? startPack(G.pk + 1) : startLevel(G.n + 1); }),
      zen: () => Ads.between(() => startZen()),
      home: () => Ads.between(() => { closeModal(); show('home'); }),
      pack: () => Ads.between(() => { closeModal(); show('pack'); }),
      bonus: () => Ads.reward('bonus', () => {
        bonusDone = true;
        if (coinsWon) { S.coins += coinsWon; coinTotal = coinsWon * 2; Sound.coins(); countUp($('m-coin-n'), coinTotal, 600); }
        else { S.hints++; S.lenses++; Sound.hint(); }
        save(); updateTools(); coinUI();
        const b = document.querySelector('#modal [data-a=bonus]');
        if (b) { b.disabled = true; b.textContent = coinsWon ? t('adDoubleDone') : t('adBonusDone'); }
      }),
       }, { cls: 'win' });
    document.querySelectorAll('.m-stars .ico.on').forEach((el, i) => { el.style.animationDelay = (0.15 + i * 0.18) + 's'; });
    if (coinsWon) { if (again) $('m-coin-n').textContent = '+' + coinTotal; else countUp($('m-coin-n'), coinsWon, 700); }
    const scEl = $('m-score');
    if (scEl && again) scEl.textContent = score;
    else if (scEl) { const s0 = performance.now(); const tick = now => { const p = Math.min(1, (now - s0) / 900); scEl.textContent = Math.round(score * (1 - Math.pow(1 - p, 3))); if (p < 1 && scEl.isConnected) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    if (!again && (newScore || newTime)) setTimeout(() => { Sound.reward && Sound.reward(); vibrate([15, 30, 15]); }, 900);
    coinUI();
    const sp = G.level.spec || {};
    requestAnimationFrame(() => drawArt($('m-pic'), G.mode === 'gift' ? null : sp.pic, sp.w || sp.f, sp.mirror, 'full', G.level));
    };
    storyWin(() => { if (newMedals.length) medalCeremony(newMedals, () => showWin(false)); else showWin(false); });   // دليل القصة أولاً، بعدين الأوسمة ونافذة الفوز
    if (W.firstClear && !nfAsk) reviewAsk();
  }

  /* v3.19: طلب التقييم داخل تطبيق أندرويد (Play In-App Review) مرة وحدة: بعد فوز أول مرة بالمراحل 8–12
   * (مو بعد خسارة أو خروج، ولا مع بطاقة التذكيرات). Google هي يلي بتقرر إذا بتظهر النافذة؛ بالويب ما بيعمل شي */
  const REVIEW_KEY = 'siham.rv';
  function reviewAsk() {
    if (!NATIVE || typeof NATIVE.askReview !== 'function' || G.mode !== 'journey' || G.usedChance || G.n < 8 || G.n > 12) return;
    try { if (localStorage.getItem(REVIEW_KEY)) return; } catch (e) { return; }
    const n = G.n;
    // بعد ما تبيّن شاشة الفوز؛ إذا كمّل اللاعب لمرحلة تانية بسرعة منأجّلها لفوز جاي (لسا ضمن 8–12)
    setTimeout(() => {
      if (!modalOpen || modalOpen.cls === 'story' || current !== 'game' || G.n !== n) return;   // بطاقة القصة مفتوحة: منأجّل لفوز جاي
      try { localStorage.setItem(REVIEW_KEY, String(n)); NATIVE.askReview(); } catch (e) { /* ignore */ }
    }, 1800);
  }

  function onLose() {
    if (!G.resumedDead) medalLose();     // رجوع لجولة محفوظة خلصت قلوبها: الخسارة انحسبت من قبل
    G.resumedDead = false;
    Music.stop(); idleStop();
    Sound.lose();
    const hp = ECON.heart * ((G.coinHearts || 0) + 1);
    const chance = !G.usedChance ? `<button class="btn primary" data-a="chance">${t('secondChance')}</button>`
      : (ADS ? `<button class="btn heart" data-a="adheart">${t('adHeart')}</button>` : '')     // خيار الإعلان موجود دائماً: بلا حد، وحتى لو الإعلان لسا عم يحمّل
        + `<button class="btn heart ${S.coins < hp ? 'poor' : ''}" data-a="coinheart">${t('coinHeart').replace('{n}', `${icon('i-coin')} ${hp}`)}</button>`;
    const resume = () => { closeModal(); engine.addHearts(1); updateHud(false, true); updateBombChip(); setTimeout(runSave, 0); Music.start(G.style, G.seed); Music.setProgress(1 - engine.left / engine.total); idleArm(); };
    modal(`<h3>💔</h3><h3 style="font-size:22px">${t('loseTitle')}</h3><p>${t('loseSub')}</p><div class="m-actions">${chance}<button class="btn ${G.usedChance ? 'primary' : ''}" data-a="retry">${t('tryAgain')}</button><button class="btn link" data-a="home">${t('home')}</button></div>`,
      {
        chance: () => { G.usedChance = true; resume(); },
        adheart: () => Ads.rewardWait('heart', () => { G.adHearts = (G.adHearts || 0) + 1; resume(); }, $('modal-card').querySelector('[data-a="adheart"]')),
        coinheart: () => {
          if (S.coins < hp) { Sound.bump(); toast(t('notEnough').replace('{n}', hp - S.coins)); return; }
          S.coins -= hp; G.coinHearts = (G.coinHearts || 0) + 1; save(); coinUI(); Sound.coin(1); resume();
        },
        retry: () => Ads.between(() => restart()),
        home: () => Ads.between(() => { runClear(); closeModal(); show(exitTo()); }),
      }, { locked: true });
    Ads.preload();
  }

  // زر الرجوع في أندرويد: يعيد true إذا عالجه التطبيق
  let lastBack = 0;
  window.__onBack = function () {
    if (langOpen) { langOpen.done(langOpen.first ? S.set.lang : null); return true; }   // أول تشغيل: Back = يبقى على اللغة المعروضة (الإنجليزي، أو تخمين البلد)
    const ny = document.querySelector('.ny-modal:not(.out)'); if (ny) { ny.querySelector('.btn').click(); return true; }   // إشعار رأس السنة: Back بيسكّره
    if (modalOpen) { if (!modalOpen.locked) closeModal(); return true; }
    if (current === 'game') { confirmQuit(); return true; }
    if (current !== 'home') { show('home'); return true; }
    const now = Date.now();
    if (now - lastBack < 2000) return false;
    lastBack = now; toast(t('exitApp'));
    return true;
  };

  // ——— الاقتصاد: عملات، متجر، صندوق كنز، هدية يومية ———
  // ——— ميزان الاقتصاد ———
  // الهدف: ~30–45 عملة لكل مرحلة جديدة، فيشتري اللاعب شيئاً صغيراً كل يوم لعب تقريباً،
  // ويحتاج أسابيع لجمع كل الستايلات. الإعادة لا تعطي إلا على التحسّن، والسلاسل لها سقف.
  const HOLI_GIFT = 5;   // عملات كل سهم هدية
  const ECON = {
    level: 10, pack: 15, star: 5, perfect: 5, streakPer: 3, streakCap: 10, record: 5,
    daily: 50, dailyStreak: 10, freeHintEvery: 5, freeLensEvery: 4,
    adCoins: 30, adCoinsPerDay: 5, heart: 60, bomb: 8, update: 50,
    hints: { n: 3, p: 120 }, lenses: { n: 3, p: 100 },
  };
  const TRAIL_PRICE = [0, 0, 300, 500, 800, 1200, 1600, 2200];
  const SKIN_PRICE = [0, 200, 250, 300, 400, 500, 600, 750, 900, 1100, 1500];
  const CHEST_EVERY = 5;
  const RANKS = [0, 15, 40, 90, 160, 260];
  const LOGIN = [{ c: 20 }, { h: 1 }, { c: 30 }, { l: 1 }, { c: 50 }, { h: 1, l: 1 }, { chest: 1 }];
  const LOGIN_WEEK = [1, 1.5, 2];   // مضاعف العملات: الأسبوع الأول، التاني، التالت وطالع
  const priceOf = (kind, i) => (kind === 'trail' ? TRAIL_PRICE : SKIN_PRICE)[i] || 0;
  const styleName = (kind, i) => ((kind === 'trail' ? window.ArrowTrails : window.ArrowSkins)[i] || {}).name || ((window.ArrowSkins || [])[i]) || {};

  function applyStyle() { engine.trail = S.eq.trail || 0; engine.packSkin = S.eq.skin || 0; engine.kick(); }
  function coinUI() {
    ['h-coins', 's-coins'].forEach(id => { const el = $(id); if (el) el.textContent = S.coins; });
    // نقطة على زر المتجر إذا في شي بتقدر تشتريه
    let can = false;
    ['trail', 'skin'].forEach(k => (k === 'trail' ? TRAIL_PRICE : SKIN_PRICE).forEach((p, i) => { if (p && p <= S.coins && !S.own[k].includes(i)) can = true; }));
    document.querySelectorAll('.nav-shop .dot').forEach(d => d.classList.toggle('hidden', !can));
  }
  function countUp(el, n, ms) {
    if (!el) return;
    const t0 = performance.now();
    Sound.coin(1.1);
    let ticks = 0;
    const step = now => {
      const p = Math.min(1, (now - t0) / ms), v = Math.round(n * (1 - Math.pow(1 - p, 3)));
      el.textContent = '+' + v;
      if (Math.floor(p * 6) > ticks) { ticks = Math.floor(p * 6); if (ticks < 6) Sound.coin(1 + ticks * 0.07); }
      if (p < 1) requestAnimationFrame(step); else { el.parentElement.classList.add('done'); Sound.coins(); }
    };
    requestAnimationFrame(step);
  }
  function renderRank() {
    const st = totalStars(); let r = 0;
    while (r + 1 < RANKS.length && st >= RANKS[r + 1]) r++;
    const next = RANKS[r + 1];
    $('h-rank').innerHTML = `<b>${esc(t('rank')[r])}</b>` + (next ? `<span class="rk-track"><span style="width:${Math.round(100 * (st - RANKS[r]) / (next - RANKS[r]))}%"></span></span><small>${st}/${next} ★</small>` : '');
  }
  function renderChestBar() {
    const ready = S.chestReady > 0, n = S.chest || 0;
    $('h-chest').classList.toggle('ready', ready);
    $('h-chest-fill').style.width = (ready ? 100 : Math.round(100 * n / CHEST_EVERY)) + '%';
    $('h-chest-txt').textContent = ready ? (S.chestReady > 1 ? t('chestsReady').replace('{n}', chestWord(S.chestReady)) : t('chestReady')) : t('chestIn').replace('{n}', CHEST_EVERY - n);
  }
  $('h-chest').addEventListener('click', () => { Sound.unlock(); if (S.chestReady > 0) openChest(); else { Sound.click(); toast(t('chestIn').replace('{n}', CHEST_EVERY - (S.chest || 0))); } });

  /** يعطي جوائز ويرجع سطور العرض */
  function grant(r) {
    const out = [];
    if (r.c) { S.coins += r.c; out.push(`${icon('i-coin')} +${r.c}`); }
    if (r.h) { S.hints += r.h; out.push(`💡 +${r.h}`); }
    if (r.l) { S.lenses += r.l; out.push(`🔍 +${r.l}`); }
    if (r.style) { S.own[r.style.kind].push(r.style.i); out.push(`✨ ${esc(nm(styleName(r.style.kind, r.style.i)))}`); }
    save(); updateTools(); coinUI();
    return out;
  }
  function rollChest(big) {
    const r = { c: (big ? 80 : 30) + Math.floor(Math.random() * 5) * 5 };
    if (Math.random() < (big ? 0.8 : 0.4)) r.h = 1;
    if (Math.random() < (big ? 0.6 : 0.3)) r.l = 1;
    // فرصة نادرة لستايل أسهم جديد (من الرخيصين فقط)
    if (Math.random() < (big ? 0.5 : 0.08)) {
      const pool = [];
      TRAIL_PRICE.forEach((p, i) => { if (p && p <= 500 && !S.own.trail.includes(i)) pool.push({ kind: 'trail', i }); });
      SKIN_PRICE.forEach((p, i) => { if (p && p <= 400 && !S.own.skin.includes(i)) pool.push({ kind: 'skin', i }); });
      if (pool.length) r.style = pool[(Math.random() * pool.length) | 0];
    }
    return r;
  }
  /** صندوق الكنز: رسمتين (مسكّر/مفتوح) من Dreamina على نفس الإطار، فالتبديل بينهن بيطلع كأنو الغطاء انفتح */
  const CHEST_IMG = { closed: 'img/chest-closed.webp', open: 'img/chest-open.webp' };
  Object.values(CHEST_IMG).forEach(src => { const i = new Image(); i.src = src; });     // تحميل مسبق: ما بيبيّن فراغ أول ما تنفتح النافذة
  function chestSvg() {
    return `<div class="cm-svg cm-art" aria-hidden="true"><img class="cm-closed" src="${CHEST_IMG.closed}" alt="" draggable="false"><img class="cm-opened" src="${CHEST_IMG.open}" alt="" draggable="false"></div>`;
  }
  function lootTiles(r) {
    const tiles = [];
    if (r.c) tiles.push({ ic: icon('i-coin'), n: r.c, cnt: 1, lb: t('coins') });
    if (r.h) tiles.push({ ic: `<svg class="ico" style="color:#ffb703"><use href="#i-bulb"/></svg>`, n: '+' + r.h, lb: t('hint') });
    if (r.l) tiles.push({ ic: `<svg class="ico" style="color:#8ecbff"><use href="#i-lens"/></svg>`, n: '+' + r.l, lb: t('lens') });
    if (r.style) tiles.push({ ic: '<span class="cm-emo">✨</span>', n: esc(nm(styleName(r.style.kind, r.style.i))), lb: t('rareLoot'), rare: 1 });
    return tiles;
  }
  /** «3 صناديق» / «صندوقين» (بصيغة المفعول، وهيك مستعملة بكل النصوص) */
  function chestWord(n) {
    if (S.set.lang !== 'ar') return t('chestsN').replace('{n}', n);
    return n === 2 ? 'صندوقين' : n <= 10 ? n + ' صناديق' : n + ' صندوقاً';
  }
  // أماكن الصناديق بالمشهد لما يكونوا أكتر من واحد (بوحدة عرض الصندوق): الخلفيين أصغر وأعلى، والأماميين أكبر
  const CHEST_SPOTS = {
    1: [[0, 0, 1]],
    2: [[-0.27, 0, 0.7], [0.27, 0, 0.7]],
    3: [[-0.37, -0.13, 0.56], [0.37, -0.13, 0.56], [0, 0, 0.72]],
    4: [[-0.2, -0.2, 0.5], [0.2, -0.2, 0.5], [-0.33, 0, 0.62], [0.33, 0, 0.62]],
    5: [[-0.42, -0.2, 0.47], [0, -0.25, 0.5], [0.42, -0.2, 0.47], [-0.23, 0, 0.6], [0.23, 0, 0.6]],
  };
  /** فتح الصناديق. إذا في أكتر من صندوق جاهز بينفتحوا كلهم سوا: بيطقّوا واحد ورا التاني مع عدّاد، والجوائز بتنجمع ببطاقات وحدة */
  function openChest(big, after) {
    let n = 1;
    if (!big) { n = S.chestReady | 0; if (n <= 0) return; }
    // الجوائز بتنحسب وبتنحفظ فوراً (مو بعد الحركة)، فإذا تسكّر التطبيق بنص المشهد ما بيضيع شي
    const sum = { c: 0, h: 0, l: 0 }, styles = [];
    for (let i = 0; i < n; i++) {
      const r = rollChest(big);
      sum.c += r.c || 0; sum.h += r.h || 0; sum.l += r.l || 0;
      if (r.style) { S.own[r.style.kind].push(r.style.i); styles.push(r.style); }
    }
    if (!big) S.chestReady = 0;
    S.coins += sum.c; S.hints += sum.h; S.lenses += sum.l; save();
    const tiles = lootTiles(sum).concat(styles.map(st => ({ ic: '<span class="cm-emo">✨</span>', n: esc(nm(styleName(st.kind, st.i))), lb: t('rareLoot'), rare: 1 })));
    const shown = Math.min(n, 5), spots = CHEST_SPOTS[shown];
    let sky = '';
    for (let i = 0; i < 16; i++) sky += `<i style="left:${(Math.random() * 96).toFixed(0)}%;top:${(Math.random() * 62).toFixed(0)}%;--z:${(5 + Math.random() * 8).toFixed(0)}px;--d:${(1.6 + Math.random() * 2).toFixed(1)}s;--dl:${(Math.random() * 2.4).toFixed(1)}s"></i>`;
    modal(`<div class="cm-sky">${sky}</div><div class="cm-fx" id="cm-fx"></div>
      <h3>${n > 1 ? `${t('chests')} <span class="cm-x" dir="ltr">×${n}</span>` : t('chest')}</h3>
      <div class="cm-stage${n > 1 ? ' multi' : ''}" id="chest-big"><i class="cm-halo"></i><i class="cm-rays"></i><i class="cm-beam"></i>
        ${spots.map((p, i) => `<div class="cm-chest" style="--x:${p[0]};--y:${p[1]};--s:${p[2]};--dl:${(i * 0.17).toFixed(2)}s;z-index:${3 + (p[1] === 0 ? 2 : 0)}">${chestSvg()}</div>`).join('')}
        <b class="cm-count hidden" id="cm-count" dir="ltr"></b></div>
      <div class="cm-zone"><p class="cm-tap" id="cm-tap">${t(n > 1 ? 'tapOpenN' : 'tapOpen')}</p><p class="cm-sum hidden" id="cm-sum">${t('chestsOpened').replace('{n}', chestWord(n))}</p><div class="cm-loot hidden" id="chest-loot"></div></div>
      <div class="m-actions"><button class="btn ad-btn hidden" data-a="dbl">${t('chestDouble')}</button><button class="btn primary hidden" data-a="ok">${t('collect')}</button></div>`, {
      dbl: () => Ads.reward('chest2', () => {
        grant({ c: sum.c, h: sum.h, l: sum.l });
        const loot = $('chest-loot');
        if (loot) loot.querySelectorAll('.cm-card b').forEach(el => { const m = /^\+(\d+)$/.exec(el.textContent.trim()); if (m) el.textContent = '+' + 2 * +m[1]; });
        const b = document.querySelector('#modal [data-a=dbl]'); if (b) { b.disabled = true; b.textContent = t('adDoubleDone'); }
        Sound.coins();
      }),
      ok: () => { closeModal(); updateTools(); coinUI(); if (current === 'home') renderHome(); if (styles[0]) offerTry(styles[0], after); else if (after) after(); },
    }, { locked: true, cls: ' chestm' });
    Sound.unlock();
    const stage = $('chest-big'), chests = [...stage.querySelectorAll('.cm-chest')], fx = $('cm-fx'), cnt = $('cm-count');
    let opened = false;
    /** شظايا من مكان عنصر: عملات وجواهر ونجوم */
    const burst = (el, count, power) => {
      if (!fx || !el.isConnected) return;
      const a = el.getBoundingClientRect(), o = fx.getBoundingClientRect();
      const cx = a.left - o.left + a.width / 2, cy = a.top - o.top + a.height * 0.45;
      const GEM = ['#ff5d8f', '#4cc9f0', '#57e39a', '#c77dff'];
      let h = '';
      for (let i = 0; i < count; i++) {
        const side = (i / Math.max(1, count - 1)) * 2 - 1;
        const dx = (side * 150 + (Math.random() - 0.5) * 50) * power, dy = -(80 + Math.random() * 130) * power;
        const kind = i % 4 === 0 ? 'd' : i % 4 === 2 ? 's' : 'c';
        h += `<b class="cm-p ${kind}" style="left:${cx.toFixed(0)}px;top:${cy.toFixed(0)}px;--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--rot:${(Math.random() * 720 - 360).toFixed(0)}deg;--dl:${(Math.random() * 0.2).toFixed(2)}s;--sz:${((12 + Math.random() * 13) * (0.75 + power * 0.25)).toFixed(0)}px${kind === 'd' ? ';color:' + GEM[i % GEM.length] : ''}">${kind === 'c' ? icon('i-coin') : kind === 'd' ? '◆' : '✦'}</b>`;
      }
      fx.insertAdjacentHTML('beforeend', h);
    };
    const confetti = () => {
      if (!fx) return;
      const COL = ['#ff5d8f', '#ffd166', '#4cc9f0', '#57e39a', '#c77dff', '#fff'];
      let h = '';
      for (let i = 0; i < 26; i++) h += `<i class="cm-cf" style="left:${(Math.random() * 100).toFixed(0)}%;--c:${COL[i % COL.length]};--h:${(180 + Math.random() * 220).toFixed(0)}px;--rot:${(Math.random() * 900 - 450).toFixed(0)}deg;--d:${(1.5 + Math.random() * 1.2).toFixed(2)}s;--dl:${(Math.random() * 0.5).toFixed(2)}s"></i>`;
      fx.insertAdjacentHTML('beforeend', h);
    };
    const pop = (el, last) => {
      el.classList.remove('shake'); el.classList.add('open');
      burst(el, n === 1 ? 30 : last ? 20 : 9, n === 1 || last ? 1 : 0.6);
    };
    const reveal = () => {
      const loot = $('chest-loot'); if (!loot || !stage.isConnected) return;
      updateTools(); coinUI();
      if (n > 1) $('cm-sum').classList.remove('hidden');
      loot.innerHTML = tiles.map((x, i) => `<div class="cm-card${x.rare ? ' rare' : ''}" style="animation-delay:${i * 0.18}s"><div class="cm-ic">${x.ic}</div><b dir="ltr"${x.cnt ? ` data-cnt="${x.n}"` : ''}>${x.cnt ? '+0' : x.n}</b><small>${x.lb}</small></div>`).join('');
      loot.classList.remove('hidden');
      loot.querySelectorAll('[data-cnt]').forEach(el => {
        const to = +el.dataset.cnt, t0 = performance.now();
        const step = now => { const k = Math.min(1, (now - t0) / 800); el.textContent = '+' + Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
        setTimeout(() => requestAnimationFrame(step), 300);
      });
      setTimeout(() => { Sound.reward(); }, 150);
      const ok = document.querySelector('#modal [data-a=ok]'), dbl = document.querySelector('#modal [data-a=dbl]');
      setTimeout(() => { if (ok) ok.classList.remove('hidden'); if (dbl && Ads.ready()) dbl.classList.remove('hidden'); }, 250 + tiles.length * 180);
    };
    const open = () => {
      if (opened || !stage.isConnected) return; opened = true;
      $('cm-tap').classList.add('hidden');
      chests.forEach(c => c.classList.add('shake'));
      vibrate([15, 30, 15]);
      const gap = n > 1 ? Math.max(90, Math.min(260, 1500 / n)) : 0, T0 = 480;
      for (let i = 0; i < n; i++) setTimeout(() => {
        if (!stage.isConnected) return;
        if (i === 0) {
          stage.classList.add('lit'); Sound.chest(); vibrate([20, 40, 30, 40, 80]);
          const card = $('modal-card'); if (card) { card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 700); }
        } else { Sound.coin(1 + Math.min(i, 10) * 0.06); vibrate(12); }
        // الصناديق الظاهرة (5 كحد أقصى) بتنفتح بالتتابع مع العدّاد حتى لو العدد الحقيقي أكبر
        const upTo = Math.floor((i + 1) * shown / n);
        for (let k = 0; k < upTo; k++) if (!chests[k].classList.contains('open')) pop(chests[k], i === n - 1);
        if (n > 1) { cnt.textContent = `${i + 1}/${n}`; cnt.classList.remove('hidden', 'tick'); void cnt.offsetWidth; cnt.classList.add('tick'); }
        if (i === n - 1 && n > 1) confetti();
      }, T0 + i * gap);
      if (n === 1) setTimeout(confetti, T0 + 120);
      setTimeout(reveal, T0 + (n - 1) * gap + 650);
    };
    stage.addEventListener('click', open);
    setTimeout(open, 2600);
  }
  // ===================== الميداليات =====================
  // ميداليات بدرجات (برونز/فضة/ذهب) + سرية + أسطورية. المراحل الصغيرة (<30 سهماً) لا تُحسب
  // في السلاسل حتى لا تُستغل بإعادة مرحلة سهلة.
  const MEDAL_TRAIL0 = 8;               // ستايلات الأسهم 8..10 للذهبيات، 11 للأسطورية (لا تُشترى)
  const MEDAL_GOLD_TRAILS = [8, 9, 10], MEDAL_LEGEND_TRAIL = 11;
  const mp = k => S.mp[k] || 0;
  const MEDALS = [
    { id: 'flaw', ic: '✨', tiers: [5, 15, 30], v: () => mp('flawBest'), cur: () => mp('flawRun') },
    { id: 'sniper', ic: '🎯', tiers: [20, 40, 60], v: () => mp('arrowBest') },
    { id: 'loyal', ic: '🔥', tiers: [7, 30, 100], v: () => Math.max(mp('dailyBest'), S.daily.last === today() || S.daily.last === yesterday() ? S.daily.streak || 0 : 0) },
    { id: 'mind', ic: '🧠', tiers: [5, 20, 50], v: () => mp('noHelp') },
    { id: 'bolt', ic: '⚡', tiers: [1, 5, 20], v: () => mp('bolt') },
    { id: 'travel', ic: '🗺️', tiers: [50, 150, 300], v: () => S.level - 1 },
    { id: 'perfect', ic: '⭐', tiers: [30, 100, 250], v: () => Object.values(S.stars).filter(x => x >= 3).length },
    { id: 'collect', ic: '🖼️', tiers: [10, 25, 0], v: () => picCount() + Gen.packPics().filter(p => p.pack !== 'trend' && S.pack[p.id]).length },
    { id: 'owl', ic: '🌙', secret: 1, goal: 1, v: () => mp('owl') },
    { id: 'stubborn', ic: '💪', secret: 1, goal: 1, v: () => mp('stub') },
    { id: 'edge', ic: '❤️', secret: 1, goal: 10, v: () => mp('edge') },
    { id: 'dperf', ic: '👑', secret: 1, goal: 7, v: () => mp('dperf') },
    { id: 'legend', ic: '💎', legend: 1, goal: 8, v: () => MEDALS.filter(m => m.tiers && (S.med[m.id] || 0) >= 3).length },
  ];
  const tiersOf = m => m.tiers.map(x => x || (Gen.journeyPics().length + Gen.packPics().filter(p => p.pack !== 'trend').length));
  const mName = m => (t('md')[m.id] || [m.id])[0];
  // اسم ميدالية فيه كلمة طويلة (Perfectionniste، Коллекционер…): خط أصغر بالبطاقة بدل ما تنكسر الكلمة بنصها
  const longWord = n => String(n).split(/\s+/).some(w => [...w].length > 9);
  const mDesc = m => (t('md')[m.id] || ['', ''])[1];
  const tierName = tr => t('medalTiers')[tr - 1] || '';
  const tierRank = tr => [0, 1, 2, 4, 3, 5][tr];          // السرية بين الفضية والذهبية
  // ——— رسم الميدالية (SVG): حافة مسنّنة معدنية + حلقة + مينا ملوّنة لكل ميدالية + رمز أبيض ———
  const MD_COL = { flaw: '#0fa89a', sniper: '#e5484d', loyal: '#f2621a', mind: '#cf3d97', bolt: '#3e63dd', travel: '#2f9e64', perfect: '#ee9b00', collect: '#6e56cf', owl: '#2c2a73', stubborn: '#a15c28', edge: '#e2366f', dperf: '#8e4ec6', legend: '#17123f' };
  const MD_ROSETTE = (() => { let d = ''; const n = 22; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? 44.8 : 49.2, a = Math.PI * i / n - Math.PI / 2; d += (i ? 'L' : 'M') + (50 + r * Math.cos(a)).toFixed(1) + ' ' + (50 + r * Math.sin(a)).toFixed(1); } return d + 'Z'; })();
  const mixHex = (h, to, k) => { const a = parseInt(h.slice(1), 16), b = parseInt(to.slice(1), 16); const c = sh => Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k); return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1); };
  function medalSvg(m, tier, locked, o) {
    o = o || {};
    const unknown = !o.g && m.secret && locked;
    const metal = locked ? 0 : Math.max(0, Math.min(5, Math.floor(+tier) || 0));   // رقم فقط: يدخل في HTML
    let col = o.col || (unknown ? '#454a66' : MD_COL[m.id] || '#666');
    if (locked && !unknown) col = mixHex(col, '#b9bdcc', 0.55);
    const g = o.g || (unknown ? 'q' : m.id);
    return `<svg class="md-svg${metal === 5 ? ' prism' : ''}" viewBox="0 0 100 100" aria-hidden="true" style="color:${col}">
      <path d="${MD_ROSETTE}" fill="url(#mdm${metal})" stroke="rgba(0,0,0,.22)" stroke-width="1"/>
      <circle cx="50" cy="50" r="41.5" fill="url(#mdm${metal})" stroke="rgba(0,0,0,.3)" stroke-width="1.4"/>
      <circle cx="50" cy="50" r="38.6" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.3" stroke-dasharray="1.6 2.4"/>
      <circle cx="50" cy="50" r="34" fill="${col}"/><circle cx="50" cy="50" r="34" fill="url(#mdshade)"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(0,0,0,.32)" stroke-width="2.2"/>
      <svg x="26" y="26" width="48" height="48" viewBox="0 0 24 24" opacity="${locked && !unknown ? 0.8 : 1}"><use href="#mg-${g}"/></svg>
      <path d="M25 43a26 26 0 0 1 36-24" stroke="#fff" stroke-opacity=".38" stroke-width="5" stroke-linecap="round" fill="none"/>
      ${locked && !unknown && !o.nolock ? '<g><circle cx="79" cy="79" r="14" fill="#2b2d42" stroke="#fff" stroke-width="3"/><rect x="72.5" y="78" width="13" height="9.5" rx="2" fill="#fff"/><path d="M75.2 78v-3.2a3.8 3.8 0 0 1 7.6 0V78" stroke="#fff" stroke-width="2.4" fill="none"/></g>' : ''}
    </svg>`;
  }
  function medalDisc(m, tier, cls, locked) {
    return `<span class="md-disc ${cls || ''}${locked ? ' lockd' : ''}">${medalSvg(m, tier, locked)}</span>`;
  }
  function medalMedal(m, tier) {
    const locked = !tier, col = locked ? '#9aa0b4' : MD_COL[m.id] || '#888';
    return `<div class="md-medal" style="--rbc:${col}"><i class="rb l"></i><i class="rb r"></i>${medalDisc(m, tier || 1, 'big', locked)}</div>`;
  }
  // ——— الميداليات في لوحة الصدارة ———
  /** ما يُنشر: m = {id: درجة} للميداليات المحققة فقط، f = رقم الميدالية المعروضة (-1 لا شيء) */
  function medalPub() {
    const m = {};
    MEDALS.forEach(x => { if (S.med[x.id]) m[x.id] = S.med[x.id]; });
    return { m, f: showIdx(m) };
  }
  const medTier = (x, lv) => x.tiers ? lv : lv ? (x.legend ? 5 : 4) : 0;
  function showIdx(m) {
    const pick = S.prof.f;
    if (pick != null && pick >= 0 && MEDALS[pick] && m[MEDALS[pick].id]) return pick;
    let best = -1, br = 0;
    MEDALS.forEach((x, i) => { const r = tierRank(medTier(x, m[x.id] || 0)); if (r > br) { br = r; best = i; } });
    return best;
  }
  function rkMedal(r) {
    const m = r && r.m; if (!m || typeof m !== 'object') return '';
    const n = Object.keys(m).filter(k => MEDALS.some(x => x.id === k)).length; if (!n) return '';
    const x = MEDALS[r.f] && m[MEDALS[r.f].id] ? MEDALS[r.f] : null;
    return `<span class="rk-md" title="${t('medals')}: ${n}" aria-label="${t('medals')}: ${n}">${x ? `<span class="md-disc xs">${medalSvg(x, medTier(x, m[x.id]), false)}</span>` : ''}<i dir="ltr">${n}</i></span>`;
  }
  /** صف لوحة الصدارة يكتبه لاعب آخر: نقبل فقط الأنواع المتوقعة قبل العرض (الأرقام أرقام، الميداليات المعروفة فقط) */
  const rowInt = (v, lo, hi) => { v = Math.floor(+v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };
  function cleanRow(r) {
    const o = { id: String(r.id), n: String(r.n == null ? '' : r.n).slice(0, 16) };
    for (const [k, lo, hi] of [['a', 0, 999], ['s', 0, 5e7], ['t', 0, 864e5], ['l', 0, 1e5], ['f', -1, MEDALS.length - 1]]) if (r[k] != null) o[k] = rowInt(r[k], lo, hi);
    if (r.m && typeof r.m === 'object') { o.m = {}; MEDALS.forEach(x => { const v = rowInt(r.m[x.id], 0, 5); if (v) o.m[x.id] = v; }); }
    return o;
  }
  /** شارة المرحلة اللي وصلها اللاعب (تختفي إذا الصف قديم وما فيه مرحلة) */
  function rkLv(l) { l = Math.floor(+l); return l > 0 ? `<span class="rk-lv" title="${t('level')} ${l}"><small>${t('level')}</small> <b dir="ltr">${l}</b></span>` : ''; }
  /** خزانة لاعب من لوحة الصدارة */
  function playerCard(r) {
    const m = (r.m && typeof r.m === 'object') ? r.m : {};
    const n = MEDALS.filter(x => m[x.id]).length;
    const cells = MEDALS.map((x, i) => {
      const lv = m[x.id] || 0, tr = medTier(x, lv);
      return `<span class="pc-md${i === r.f && lv ? ' fav' : ''}" title="${esc(lv || !x.secret ? mName(x) : t('medalSecret'))}"><span class="md-disc sm${tr ? '' : ' lockd'}">${medalSvg(x, tr || (x.legend ? 5 : x.secret ? 4 : 1), !tr, { nolock: 1 })}</span>${tr ? `<i class="t${tr}"></i>` : ''}</span>`;
    }).join('');
    const golds = MEDALS.filter(x => x.tiers && m[x.id] >= 3).length;
    modal(`<div class="pc-head"><span class="rk-av big">${av(r.a)}</span><h3>${esc(r.n || t('player'))}</h3>${r.l ? `<small>${t('level')} ${r.l}</small>` : ''}</div>
      <div class="pc-sum"><span><b dir="ltr">${n}</b> / ${MEDALS.length} ${t('medals')}</span>${golds ? `<span><span class="md-disc xs">${medalSvg({}, 3, false, { col: '#e0a100', g: 'perfect' })}</span><b dir="ltr">${golds}</b></span>` : ''}</div>
      ${n || r.m ? `<div class="pc-grid">${cells}</div>` : `<p class="sub">${t('noMedals')}</p>`}
      <div class="m-actions"><button class="btn primary" data-a="ok">${t('ok')}</button></div>`, { ok: closeModal }, { cls: ' pcard' });
  }
  /** نسبة اللاعبين اللي معهم ميدالية بدرجة معينة (من لوحة "الكل")، مع ذاكرة ساعة */
  const rarCache = {};
  async function medalRarity(x, lv) {
    if (!window.Cloud || !Cloud.ok || navigator.onLine === false) return null;
    const key = x.id + lv, now = Date.now();
    if (rarCache[key] && now - rarCache[key].at < 3600e3) return rarCache[key].p;
    if (!rarCache.den || now - rarCache.den.at > 3600e3) rarCache.den = { at: now, p: await Cloud.count('f', 'GREATER_THAN_OR_EQUAL', -1) };
    const den = rarCache.den.p; if (!den) return null;
    const own = await Cloud.count('m.' + x.id, 'GREATER_THAN_OR_EQUAL', lv);
    const p = Math.min(100, 100 * own / den);
    rarCache[key] = { at: now, p };
    return p;
  }
  const fmtPct = p => p == null ? '' : (p < 1 ? (p === 0 ? '0' : '<1') : p < 10 ? p.toFixed(1).replace(/\.0$/, '') : Math.round(p)) + '%';
  function fillRarity(el, x, lv) {
    if (!el) return;
    medalRarity(x, lv).then(p => { if (p == null || !el.isConnected) return; el.innerHTML = `🌍 ${t('rarity').replace('{p}', `<b dir="ltr">${fmtPct(p)}</b>`)}`; el.classList.add('on'); }).catch(() => {});
  }
  /** يحدّث العدّادات بعد الفوز */
  function medalWin(ms) {
    if (G.mode === 'zen' || G.mode === 'gift') return;
    const M = S.mp, flawless = engine.mistakes === 0 && !G.usedChance, big = engine.total >= 30;
    const hard = G.diff === 'hard' || G.diff === 'expert' || G.diff === 'insane';
    if (G.mode === 'journey' || G.mode === 'daily') M.arrowBest = Math.max(M.arrowBest || 0, G.best || 0);
    if (big) {
      if (flawless) { M.flawRun = (M.flawRun || 0) + 1; M.flawBest = Math.max(M.flawBest || 0, M.flawRun); }
      else M.flawRun = 0;
      if (engine.hearts === 1) M.edge = (M.edge || 0) + 1;
    }
    if (hard && !G.hintsUsed && !G.lensUsed) M.noHelp = (M.noHelp || 0) + 1;
    if (hard && flawless && ms / engine.total <= 1250) M.bolt = (M.bolt || 0) + 1;
    if (new Date().getHours() < 4) M.owl = 1;
    const key = medalKey();
    if (M.lz && M.lz.k === key && M.lz.c >= 5) M.stub = 1;
    M.lz = null;
    if (G.mode === 'daily' && G.dailyNew && flawless) M.dperf = (M.dperf || 0) + 1;
    M.dailyBest = Math.max(M.dailyBest || 0, S.daily.streak || 0);
  }
  function medalLose() {
    if (G.mode === 'zen' || G.mode === 'gift') return;
    const M = S.mp, key = medalKey();
    M.flawRun = 0;
    if (G.mode === 'journey' || G.mode === 'daily') M.arrowBest = Math.max(M.arrowBest || 0, G.best || 0);
    M.lz = M.lz && M.lz.k === key ? { k: key, c: M.lz.c + 1 } : { k: key, c: 1 };
    save();
  }
  const medalKey = () => G.mode === 'journey' ? 'j' + G.n : G.mode === 'daily' ? 'd' + today() : 'p' + G.pk;

  /** يمنح الدرجات الجديدة وجوائزها ويرجع قائمتها */
  function medalCheck() {
    const out = [];
    const give = (m, tier) => {
      const r = { m, tier, c: [0, 50, 150, 400, 150, 1000][tier], chest: tier === 2 || tier === 4 ? 1 : 0, trail: null };
      if (tier === 3) { const tr = MEDAL_GOLD_TRAILS.find(i => !S.own.trail.includes(i)); if (tr != null) r.trail = tr; else r.chest = 1; }
      if (tier === 5 && !S.own.trail.includes(MEDAL_LEGEND_TRAIL)) r.trail = MEDAL_LEGEND_TRAIL;
      S.coins += r.c; if (r.chest) S.chestReady = (S.chestReady || 0) + r.chest;
      if (r.trail != null) S.own.trail.push(r.trail);
      out.push(r);
    };
    for (const m of MEDALS) {
      const had = S.med[m.id] || 0, v = m.v();
      if (m.tiers) {
        const got = tiersOf(m).filter(x => v >= x).length;
        for (let tr = had + 1; tr <= got; tr++) give(m, tr);
        if (got > had) S.med[m.id] = got;
      } else if (!had && v >= m.goal) { S.med[m.id] = 1; give(m, m.legend ? 5 : 4); }
    }
    if (out.length) { S.medT = Date.now(); save(); updateTools(); }
    return out;
  }
  const nyOpen = () => !!document.querySelector('.ny-modal');   // إشعار رأس السنة مفتوح: نستنّى يتسكّر
  function maybeMedals() {
    if (current !== 'home' || modalOpen) return;
    if (nyOpen()) { setTimeout(maybeMedals, 1500); return; }
    const nw = medalCheck();
    if (nw.length) medalCeremony(nw);
  }

  /** مشهد الفوز بميدالية (أو عدة ميداليات) */
  function medalCeremony(list, after) {
    const top = list.reduce((a, b) => tierRank(b.tier) > tierRank(a.tier) ? b : a);
    const hi = {}; list.forEach(x => { if (!hi[x.m.id] || x.tier > hi[x.m.id].tier) hi[x.m.id] = x; });
    const rest = Object.values(hi).filter(x => x.m !== top.m);
    const coins = list.reduce((a, x) => a + x.c, 0), chests = list.reduce((a, x) => a + x.chest, 0), trails = list.filter(x => x.trail != null);
    const need = top.m.tiers ? tiersOf(top.m)[top.tier - 1] : top.m.goal;
    modal(`<div class="cm-fx" id="cm-fx"></div><h3>${list.length > 1 ? t('medalNew2') : t('medalNew')}</h3>
      <div class="md-stage" id="md-stage"><i class="md-rays"></i>${medalMedal(top.m, top.tier)}</div>
      <span class="md-tier t${top.tier}">${tierName(top.tier)}</span>
      <h3 class="md-name">${mName(top.m)}</h3>
      <p class="md-desc">${mDesc(top.m)}${top.m.tiers || top.m.goal > 1 ? ` · <b dir="ltr">${need}</b>` : ''}</p>
      <p class="md-rar" id="md-rar"></p>
      ${rest.length ? `<div class="md-more">${rest.map(x => `<span title="${esc(mName(x.m))}">${medalDisc(x.m, x.tier, 'sm')}</span>`).join('')}</div>` : ''}
      <div class="md-rew">${coins ? `<span>${icon('i-coin')}<b dir="ltr">+${coins}</b></span>` : ''}${chests ? `<span>${icon('i-chest')}<b dir="ltr">+${chests}</b></span>` : ''}${trails.map(x => `<span class="rare">✨ ${esc(nm(styleName('trail', x.trail)))}</span>`).join('')}</div>
      <div class="m-actions"><button class="btn primary" data-a="ok">${t('medalCont')}</button></div>`,
    { ok: () => { closeModal(); coinUI(); if (current === 'home') renderHome(); if (after) after(); } }, { locked: true, cls: ' chestm medalm' });
    Sound.unlock(); setTimeout(() => Sound.chest(), 250); setTimeout(() => Sound.reward(), 900);
    if (cloudOn) { cloudPush().then(() => fillRarity($('md-rar'), top.m, top.m.tiers ? top.tier : 1)); }
    vibrate([20, 40, 30, 40, 80]);
    setTimeout(() => {
      const fx = $('cm-fx'), st = $('md-stage'); if (!fx || !st) return;
      const cx = fx.clientWidth / 2, cy = st.offsetTop + st.offsetHeight / 2;
      let h = '';
      for (let i = 0; i < 24; i++) {
        const dx = ((i / 24) * 2 - 1) * 150 + (Math.random() - 0.5) * 40, dy = -(70 + Math.random() * 120), k = i % 3;
        h += `<b class="cm-p ${k ? 's' : 'g'}" style="left:${cx}px;top:${cy}px;--dx:${dx | 0}px;--dy:${dy | 0}px;--rot:${(Math.random() * 720 - 360) | 0}deg;--dl:${(Math.random() * 0.2).toFixed(2)}s;--sz:${(13 + Math.random() * 12) | 0}px">${k === 2 ? '★' : '✦'}</b>`;
      }
      fx.innerHTML = h;
    }, 650);
  }

  /** أقرب ميدالية لشاشة الفوز: "باقي 2 لميدالية بلا غلطة الفضية" */
  function medalNear() {
    let best = null;
    for (const m of MEDALS) {
      if (!m.tiers) continue;
      const e = S.med[m.id] || 0; if (e >= 3) continue;
      const need = tiersOf(m)[e], v = m.cur ? m.cur() : m.v(), left = need - v;
      if (v <= 0 || left <= 0 || left > Math.max(2, Math.ceil(need * 0.1))) continue;
      const r = v / need;
      if (!best || r > best.r) best = { m, left, tier: e + 1, r };
    }
    return best;
  }
  function nearHtml() {
    const n = medalNear(); if (!n) return '';
    return `<div class="m-near">${medalDisc(n.m, n.tier, 'xs')}<span>${t('medalNear').replace('{n}', `<b dir="ltr">${n.left}</b>`)} <b>${mName(n.m)}</b> ${t('medalTiersAl')[n.tier - 1]}</span></div>`;
  }

  /** صفحة الميداليات */
  let mdKey = '';
  function renderMedals() {
    // 3.19.7: الأقراص (SVG) ما بتنرسم من جديد إذا ما تغيّر لا وسام ولا تقدّم ولا لغة ولا ثيم
    const key = [S.set.lang, document.body.dataset.theme || '', MEDALS.map(m => { let v = ''; try { v = m.cur ? m.cur() : m.v ? m.v() : ''; } catch (e) { /* ignore */ } return (S.med[m.id] || 0) + ':' + v; }).join(',')].join('|');
    if (key === mdKey && $('md-grid').childElementCount) return;
    mdKey = key;
    const cnt = tr => MEDALS.filter(m => m.tiers && (S.med[m.id] || 0) >= tr).length;
    const sec = MEDALS.filter(m => m.secret && S.med[m.id]).length, nSec = MEDALS.filter(m => m.secret).length;
    $('md-sum').innerHTML = (S.med.legend ? `<span class="legend">💎 ${t('legendTitle')}</span>` : '')
      + [[3, cnt(3), '#e0a100'], [2, cnt(2), '#8d99ad'], [1, cnt(1), '#b4692f']].map(([tr, n, c]) => `<span><span class="md-disc xs">${medalSvg({}, tr, false, { col: c, g: 'perfect' })}</span><b>${n}</b></span>`).join('')
      + `<span><span class="md-disc xs">${medalSvg({}, 4, false, { col: '#5b2fb0', g: 'q' })}</span><b dir="ltr">${sec}/${nSec}</b></span>`;
    $('md-grid').innerHTML = MEDALS.map((m, i) => {
      const e = S.med[m.id] || 0;
      const tierShow = m.tiers ? e : e ? (m.legend ? 5 : 4) : 0;
      let prog = '';
      if (m.tiers) {
        if (e >= 3) prog = `<small class="done">✓ ${t('medalDone')}</small>`;
        else { const need = tiersOf(m)[e], v = Math.min(need, m.cur ? m.cur() : m.v()); prog = `<small dir="ltr" class="num">${v} / ${need}</small>`; }
        prog = `<span class="md-pips">${[1, 2, 3].map(k => `<i class="${e >= k ? 'on p' + k : ''}"></i>`).join('')}</span>` + prog;
      } else if (e) prog = `<small class="done">✓ ${tierName(tierShow)}</small>`;
      else if (m.secret) prog = `<small>${t('medalSecretSub')}</small>`;
      else { const v = Math.min(m.goal, m.v()); prog = `<span class="md-bar"><i style="width:${Math.round(100 * v / m.goal)}%"></i></span><small dir="ltr" class="num">${v} / ${m.goal}</small>`; }
      const nm = m.secret && !e ? t('medalSecret') : mName(m);
      let pct = 0, rc = '';
      if (m.tiers && e < 3) { const need = tiersOf(m)[e], v = m.cur ? m.cur() : m.v(); pct = Math.min(100, Math.round(100 * v / need)); rc = ['#cf8a4c', '#9aa6b8', '#f2b400'][e]; }
      else if (m.legend && !e) { pct = Math.round(100 * Math.min(m.goal, m.v()) / m.goal); rc = '#c98bff'; }
      const disc = medalDisc(m, tierShow || (m.legend ? 5 : m.secret ? 4 : 1), '', !tierShow);
      return `<button class="md-card ${tierShow ? 'got t' + tierShow : ''} ${m.legend ? 'legend' : ''}" data-md="${i}"><span class="md-ring${rc ? '' : ' none'}" style="--p:${pct};--rc:${rc || 'transparent'}">${disc}</span><b${longWord(nm) ? ' class="long"' : ''}>${nm}</b>${m.secret && !e ? '' : `<small class="md-cond">${mDesc(m)}</small>`}${prog}</button>`;
    }).join('');
    $('md-grid').querySelectorAll('[data-md]').forEach(b => b.addEventListener('click', () => { Sound.click(); medalInfo(MEDALS[+b.dataset.md]); }));
  }
  function medalInfo(m) {
    const e = S.med[m.id] || 0;
    if (m.secret && !e) { modal(`${medalMedal(m, 0)}<h3>${t('medalSecret')}</h3><p>${t('medalSecretSub')}</p><div class="m-actions"><button class="btn primary" data-a="ok">${t('ok')}</button></div>`, { ok: closeModal }, { cls: ' mdinfo' }); return; }
    const rewards = ['', `${icon('i-coin')} 50`, `${icon('i-coin')} 150 + ${icon('i-chest')}`, `${icon('i-coin')} 400 + ✨`];
    let rows = '';
    if (m.tiers) {
      rows = `<div class="md-rows">${tiersOf(m).map((x, k) => `<div class="${e > k ? 'on' : ''}">${medalDisc(m, k + 1, 'xs')}<span>${tierName(k + 1)}<em class="rar" dir="ltr" data-rt="${k + 1}"></em></span><b dir="ltr">${x}</b><small>${rewards[k + 1]}</small>${e > k ? '<em>✓</em>' : ''}</div>`).join('')}</div>`;
      const v = m.v();
      rows += `<p class="md-now">${m.cur ? `${t('medalNow')}: <b dir="ltr">${m.cur()}</b> · ${t('medalBest')}: <b dir="ltr">${v}</b>` : `${t('medalNow')}: <b dir="ltr">${v}</b>`}</p>`;
    } else {
      rows = `<div class="md-rows"><div class="${e ? 'on' : ''}">${medalDisc(m, m.legend ? 5 : 4, 'xs')}<span>${tierName(m.legend ? 5 : 4)}</span><b dir="ltr">${Math.min(m.goal, m.v())}/${m.goal}</b><small>${m.legend ? `${icon('i-coin')} 1000 + ✨` : rewards[2]}</small>${e ? '<em>✓</em>' : ''}</div></div>`;
    }
    const idx = MEDALS.indexOf(m), shown = e && showIdx(medalPub().m) === idx;
    const showBtn = e ? `<button class="btn${shown ? ' on' : ''}" data-a="show" ${shown ? 'disabled' : ''}>${shown ? '✓ ' + t('showcased') : '📌 ' + t('showcase')}</button>` : '';
    modal(`${medalMedal(m, m.tiers ? e : e ? (m.legend ? 5 : 4) : 0)}<h3>${mName(m)}</h3><p class="md-desc">${mDesc(m)}</p><p class="md-rar" id="md-rar"></p>${rows}<div class="m-actions"><button class="btn primary" data-a="ok">${t('ok')}</button>${showBtn}</div>`, {
      ok: closeModal,
      show: () => { S.prof.f = idx; S.prof.t = Date.now(); save(); toast('📌 ' + t('showcased')); medalInfo(m); },
    }, { cls: ' mdinfo' });
    if (e) fillRarity($('md-rar'), m, m.tiers ? e : 1);
    document.querySelectorAll('#modal .rar[data-rt]').forEach(el => medalRarity(m, +el.dataset.rt).then(p => { if (p != null && el.isConnected) el.textContent = fmtPct(p); }).catch(() => {}));
  }

  function offerTry(st, after) {
    modal(`<h3>✨</h3><h3 style="font-size:22px">${t('newStyle')}</h3><canvas class="m-prev" id="m-prev"></canvas><p><b>${esc(nm(styleName(st.kind, st.i)))}</b></p>
      <div class="m-actions"><button class="btn primary" data-a="use">${t('tryStyle')}</button><button class="btn" data-a="no">${t('later')}</button></div>`,
    { use: () => { S.eq[st.kind] = st.i; save(); applyStyle(); closeModal(); toast(t('equipped')); if (after) after(); }, no: () => { closeModal(); if (after) after(); } });
    requestAnimationFrame(() => drawArrowPreview($('m-prev'), st.kind, st.i, 0));
  }

  // هدية الدخول اليومية (7 أيام وبعدين ترجع)
  function maybeLogin() {
    if (current !== 'home' || modalOpen || S.level < 2 || S.login.last === today()) return;
    if (nyOpen()) { setTimeout(maybeLogin, 1500); return; }
    // v3.19: يوم سماح 🧊 — إذا فات يوم واحد بس، والسماح ما انستخدم آخر 7 أيام، السلسلة بتكمل. يومين أو أكتر: من الأول
    const td = today(), gap = S.login.last ? dayGap(S.login.last, td) : 99;
    const freeze = gap === 2 && S.login.day > 0 && (!S.login.fz || dayGap(S.login.fz, td) >= 7);
    // v3.21: العدّ بيكمل بعد اليوم 7 (اليوم 8، 9…) بدل ما يرجع لليوم 1، وعملات الأسبوع التاني ×1.5 والتالت وطالع ×2
    const done = gap === 1 || freeze ? Math.max(0, Math.floor(+S.login.day) || 0) : 0;
    const idx = done % LOGIN.length, week = (done - idx) / LOGIN.length, mul = LOGIN_WEEK[Math.min(week, LOGIN_WEEK.length - 1)];
    const LG = LOGIN.map(r => r.c ? Object.assign({}, r, { c: Math.round(r.c * mul) }) : r);
    const lbl = r => r.chest ? icon('i-chest') : r.c ? `${icon('i-coin')}<b>${r.c}</b>` : `${r.h ? '💡' + r.h : ''}${r.l ? ' 🔍' + r.l : ''}`;
    modal(`<h3>🎁 ${t('loginTitle')}</h3><p>${week ? t('loginWeek').replace('{w}', week + 1).replace('×{x}', `<bdi dir="ltr" style="white-space:nowrap">×${mul}</bdi>`) : t('loginSub')}</p>${freeze ? `<p class="login-fz">${t('loginFreeze')}</p>` : ''}<div class="login-grid">${LG.map((r, i) => `<div class="ld ${i < idx ? 'got' : i === idx ? 'today' : ''} ${r.chest ? 'big' : ''}"><small>${t('loginDay').replace('{n}', done - idx + i + 1)}</small><span>${lbl(r)}</span></div>`).join('')}</div>
      <div class="m-actions">${!LOGIN[idx].chest && Ads.ready() ? `<button class="btn ad-btn" data-a="claim2">${t('loginDouble')}</button>` : ''}<button class="btn primary" data-a="claim">${t('claim')}</button></div>`, {
      claim: () => claimLogin(1),
      claim2: () => Ads.reward('login2', () => claimLogin(2)),
    }, { locked: true });
    function claimLogin(k) {
      if (S.login.last === today()) return;
      S.login = Object.assign({ last: today(), day: done + 1 }, freeze ? { fz: today() } : S.login.fz ? { fz: S.login.fz } : null);
      const r = LG[idx];
      if (r.chest) { save(); openChest(true); return; }
      const lines = grant({ c: r.c && r.c * k, h: r.h && r.h * k, l: r.l && r.l * k });
      closeModal(); Sound.reward(); toast(lines.join(' &nbsp; '), 2600, true); renderHome();
    }
  }

  // ——— المتجر ———
  let shopTab = 'trail', shopRaf = 0, shopIO = null;
  document.querySelectorAll('#shop-tabs button').forEach(b => b.addEventListener('click', () => { Sound.click(); shopTab = b.dataset.v; renderShop(); }));
  const adLeft = () => ECON.adCoinsPerDay - (S.ad.cd && S.ad.cd.d === today() ? S.ad.cd.n : 0);
  function renderShop() {
    document.querySelectorAll('#shop-tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === shopTab));
    const g = $('shop-grid');
    if (shopTab === 'tools') {
      const tools = [{ k: 'h', n: ECON.hints.n, p: ECON.hints.p, ic: '💡', lbl: t('buyHints'), have: S.hints }, { k: 'l', n: ECON.lenses.n, p: ECON.lenses.p, ic: '🔍', lbl: t('buyLenses'), have: S.lenses }];
      g.innerHTML = tools.map((x, i) => `<div class="sh-card tool-card"><div class="sh-ic">${x.ic}<i>${x.have}</i></div><b>${x.lbl}</b><button class="sh-btn buy ${x.p > S.coins ? 'poor' : ''}" data-tool="${i}">${icon('i-coin')} ${x.p}</button>${x.p > S.coins ? `<small class="sh-need">${t('notEnough').replace('{n}', x.p - S.coins)}</small>` : ''}</div>`).join('')
        + (Ads.ready() ? `<div class="sh-card tool-card"><div class="sh-ic">🎬</div><b>+${ECON.adCoins} ${t('coins')}</b><button class="sh-btn buy" data-adcoins="1" ${adLeft() ? '' : 'disabled'}>${adLeft() ? t('watchAd') + ` (${adLeft()})` : t('adLimit')}</button></div>` : '');
      g.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => {
        const x = tools[+b.dataset.tool];
        if (S.coins < x.p) { Sound.bump(); toast(t('notEnough').replace('{n}', x.p - S.coins)); return; }
        S.coins -= x.p; if (x.k === 'h') S.hints += x.n; else S.lenses += x.n;
        save(); updateTools(); Sound.reward(); toast(x.ic + ' +' + x.n); renderShop(); coinUI();
      }));
      g.querySelectorAll('[data-adcoins]').forEach(b => b.addEventListener('click', () => { if (!adLeft()) return; Ads.reward('coins', () => {
        if (!S.ad.cd || S.ad.cd.d !== today()) S.ad.cd = { d: today(), n: 0 };
        S.ad.cd.n++; S.coins += ECON.adCoins; save(); coinUI(); Sound.coins(); renderShop();
      }); }));
      cancelAnimationFrame(shopRaf);
      return;
    }
    const kind = shopTab, list = kind === 'trail' ? window.ArrowTrails : window.ArrowSkins.map(n => ({ name: n }));
    const holiNow = !!(window.Holiday && Holiday.season());
    const cards = list.map((it, i) => {
      const own = S.own[kind].includes(i), on = S.eq[kind] === i, p = priceOf(kind, i);
      if (it.holiday && !own) return '';   // ستايل موسمي: ما بينباع، بيظهر بس لمين أخده
      const btn = own && it.holiday && !on ? `<button class="sh-btn" data-eq="${i}">${t('equip')}</button><small class="sh-need">${esc(window.Holiday ? Holiday.T('present') : '')}</small>` : !own && kind === 'trail' && i >= MEDAL_TRAIL0 ? `<button class="sh-btn medal" disabled>🏅 ${t('medalOnly')}</button>` : on ? `<button class="sh-btn on" disabled>${t('equipped')}</button>` : own ? `<button class="sh-btn" data-eq="${i}">${t('equip')}</button>` : `<button class="sh-btn buy ${p > S.coins ? 'poor' : ''}" data-buy="${i}">${icon('i-coin')} ${p}</button>${p > S.coins ? `<small class="sh-need">${t('notEnough').replace('{n}', p - S.coins)}</small>` : ''}`;
      return `<div class="sh-card ${on ? 'on' : ''} ${own ? '' : 'locked'}">${it.holiday && holiNow ? `<i class="ny-new">${t('newBadge')}</i>` : ''}<canvas data-i="${i}"></canvas><b>${esc(nm(it.name))}</b>${btn}</div>`;
    });
    // بموسم رأس السنة: ستايل العيد أول وحدة بالقائمة
    g.innerHTML = (holiNow ? list.map((it, i) => it.holiday ? cards[i] : '').concat(list.map((it, i) => it.holiday ? '' : cards[i])) : cards).join('');
    g.querySelectorAll('[data-eq]').forEach(b => b.addEventListener('click', () => { Sound.click(); S.eq[kind] = +b.dataset.eq; save(); applyStyle(); renderShop(); }));
    g.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.buy, p = priceOf(kind, i);
      if (kind === 'trail' && i >= MEDAL_TRAIL0) return;
      if (S.coins < p) { Sound.bump(); vibrate(30); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); toast(t('notEnough').replace('{n}', p - S.coins)); return; }
      S.coins -= p; S.own[kind].push(i); S.eq[kind] = i; save(); applyStyle();
      Sound.reward(); vibrate([15, 30, 15]); toast(t('bought'));
      renderShop(); coinUI();
      const card = g.querySelector(`canvas[data-i="${i}"]`); if (card) card.parentElement.classList.add('pop');
    }));
    const cvs = [...g.querySelectorAll('canvas')];
    cancelAnimationFrame(shopRaf);
    // 3.19.7: كانت كل الكروت (13) تتحرك بكل فريم حتى اللي برّا الشاشة، فالصفحة تتقل والكبسات تتأخر.
    // هلق: الرسمة الأولى على دفعات، والحركة بس للكروت الظاهرة
    const vis = new Set(cvs);
    if (shopIO) shopIO.disconnect();
    shopIO = window.IntersectionObserver ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target); })) : null;
    if (shopIO) cvs.forEach(c => shopIO.observe(c));
    const t0 = performance.now();
    const loop = now => {
      if (current !== 'shop' || shopTab !== kind) { if (shopIO) shopIO.disconnect(); return; }
      for (const c of vis) drawArrowPreview(c, kind, +c.dataset.i, (now - t0) / 1000);
      shopRaf = requestAnimationFrame(loop);
    };
    drawTiles('shop', cvs.map(c => () => drawArrowPreview(c, kind, +c.dataset.i, 0)).concat([() => { shopRaf = requestAnimationFrame(loop); }]));
  }

  // ——— الحساب والسحابة ولوحة الصدارة ———
  const AVATARS = ['🐰', '🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐧', '🐨', '🐵', '🐱', '🐶', '🐻', '🐮', '🐷', '🐳', '🦋', '🐢', '🦉', '🐝', '🦀', '🐬', '🦒'];
  const av = i => AVATARS[((i % AVATARS.length) + AVATARS.length) % AVATARS.length];
  const CU = () => (window.Cloud && Cloud.ok ? Cloud.user : null);
  function myName() {
    if (S.prof.n) return S.prof.n;
    const u = CU();
    if (u && u.name) return u.name.split(' ')[0].slice(0, 16);
    return t('player') + ' ' + (u ? u.uid.slice(-4).toUpperCase() : '');
  }
  const accLabel = () => { const u = CU(); return !u || u.anon ? t('guest') + ' · ' + t('saveProgress') : (u.email || 'Google'); };
  const totalScore = () => Object.values(S.rec || {}).reduce((a, r) => a + (r.s || 0), 0) + 50 * totalStars();
  const SKIP = { set: 1, gifts: 1, ad: 1, sync: 1, pend: 1, pt: 1 };
  // العملات والتلميحات والعدسات والصناديق بتنقص لما تنصرف، فما بينفع ناخد الأكبر وقت الدمج
  // (كان الصرف بلا إنترنت يرجع). منحفظ قيمها وقت آخر تزامن مع السحابة (S.sync، على الجهاز بس)،
  // وبالدمج: قيمة السحابة + اللي تغيّر هون من بعد آخر تزامن.
  // كل رفع بيحمل علامة (pt) منسجّلها قبل الإرسال (S.pend): إذا وصل الرفع وما وصلنا الرد (التطبيق تسكّر)،
  // منعرف من العلامة إنو السحابة صارت متل هالنسخة، فما منخصم الصرف مرتين
  const SPEND = ['coins', 'hints', 'lenses', 'chestReady'];
  const syncOf = (o, u) => { const r = { u }; SPEND.forEach(k => { r[k] = o[k] || 0; }); return r; };
  const mx = (a, b) => { const r = Object.assign({}, a); for (const k in b || {}) r[k] = Math.max(r[k] || 0, b[k] || 0); return r; };
  const uni = (a, b) => [...new Set([...(a || []), ...(b || [])])].sort((x, y) => x - y);
  const newer = (a, b, k) => ((b && b[k]) || '') > ((a && a[k]) || '') ? b : a;
  /** دمج التقدم المحلي مع المحفوظ في السحابة: نأخذ الأفضل من الاثنين فلا يضيع شيء */
  function mergeSave(a, b, uid) {
    const o = Object.assign({}, b, a);
    o.level = Math.max(a.level || 1, b.level || 1);
    o.stars = mx(a.stars, b.stars); o.pics = mx(a.pics, b.pics); o.pack = mx(a.pack, b.pack);
    for (const k of ['coins', 'hints', 'lenses', 'chestReady', 'wins']) o[k] = Math.max(a[k] || 0, b[k] || 0);
    // نفس الحساب تزامن من هالجهاز قبل: السحابة + فرق الجهاز (صرف أو ربح) — بدون تزامن سابق (حساب جديد هون) منضل على الأكبر
    const pe = uid && b.pt ? (a.pend || []).find(x => x.k === b.pt && x.u === uid) : null;
    const base = pe || (uid && a.sync && a.sync.u === uid ? a.sync : null);
    if (base) for (const k of SPEND) o[k] = Math.max(0, (b[k] || 0) + (a[k] || 0) - (base[k] || 0));
    o.own = { trail: uni(a.own && a.own.trail, b.own && b.own.trail), skin: uni(a.own && a.own.skin, b.own && b.own.skin) };
    o.rec = Object.assign({}, b.rec);
    for (const k in a.rec || {}) {
      const x = a.rec[k], y = o.rec[k], bx = x.b == null ? 2 : x.b, by = y && (y.b == null ? 2 : y.b);
      // التحدي اليومي بمستويين مختلفين على جهازين: منحتفظ بنتيجة المستوى الأصعب (ما منخلط الأوقات)
      o.rec[k] = !y ? x : bx !== by ? (bx > by ? x : y) : Object.assign({ s: Math.max(x.s, y.s), t: Math.min(x.t, y.t) }, x.b != null ? { b: x.b } : null);
    }
    o.daily = newer(a.daily, b.daily, 'last'); o.login = newer(a.login, b.login, 'last');
    o.today = a.today && b.today && a.today.d === b.today.d ? { d: a.today.d, n: Math.max(a.today.n, b.today.n) } : newer(a.today, b.today, 'd');
    o.wk = a.wk && b.wk && a.wk.id === b.wk.id ? { id: a.wk.id, s: Math.max(a.wk.s, b.wk.s) } : newer(a.wk, b.wk, 'id');
    o.seen = Object.assign({}, b.seen, a.seen);
    if (a.nyG || b.nyG) o.nyG = [...new Set([...(b.nyG || []), ...(a.nyG || [])])].slice(-400);   // هدايا رأس السنة المأخوذة من أي جهاز: ما بتنعاد
    o.lvPic = Object.assign({}, b.lvPic, a.lvPic);
    o.med = mx(a.med, b.med); o.mp = Object.assign({}, b.mp, a.mp);
    for (const k in (b.mp || {})) if (typeof b.mp[k] === 'number' && typeof (a.mp || {})[k] === 'number') o.mp[k] = Math.max(a.mp[k], b.mp[k]);
    o.prof = ((b.prof && b.prof.t) || 0) > ((a.prof && a.prof.t) || 0) ? b.prof : a.prof;
    return o;
  }
  let lastPub = '', pushing = null, mdRulesOk = true, lvRulesOk = true;
  function cloudPush() {
    if (!CU() || navigator.onLine === false) return Promise.resolve();
    if (pushing) return pushing.then(() => cloudPush());
    const data = {}; for (const k in S) if (!SKIP[k]) data[k] = S[k];
    const uid = CU().uid, tok = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    data.pt = tok;
    S.pend = (S.pend || []).filter(x => x.u === uid).slice(-3).concat(Object.assign(syncOf(data, uid), { k: tok }));
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
    const who = { n: myName(), a: S.prof.a % AVATARS.length }, td = today(), dr = [0, 1, 2].map(b => S.rec[dKey(td, b)]), sc = totalScore();
    const md = medalPub();
    const pub = JSON.stringify([who, sc, S.level, S.wk, dr.map(r => r && r.t), md]);
    pushing = (async () => {
      await Cloud.save(JSON.stringify(data));
      // السحابة صارت متل هالنسخة: هي نقطة الأساس للدمج الجاي (بدون save() لحتى ما نعيد الرفع)
      if (CU() && CU().uid === uid) { S.sync = syncOf(data, uid); S.pend = []; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
      if (pub !== lastPub) {
        const jobs = [];
        // الميداليات مع الصف العام؛ إذا القواعد القديمة رفضتها نرسل بدونها (وما نعيد المحاولة بهالجلسة)
        const pubRow = (fn, row) => jobs.push((mdRulesOk ? fn(Object.assign({}, row, md)) : Promise.reject(0)).catch(() => { mdRulesOk = false; return fn(row); }));
        if (sc > 0) pubRow(Cloud.board, Object.assign({ s: sc, l: S.level }, who));
        // المرحلة مع صفوف الأسبوع واليوم؛ إذا القواعد رفضت الحقل نرسل بدونه (النتيجة تُنشر دائماً)
        const lvFn = fn => row => lvRulesOk ? fn(Object.assign({}, row, { l: S.level })).catch(() => fn(row).then(x => { lvRulesOk = false; return x; })) : fn(row);
        if (S.wk && S.wk.id === Cloud.weekId() && S.wk.s > 0) pubRow(lvFn(Cloud.week), Object.assign({ s: S.wk.s }, who));
        dr.forEach((r, b) => { if (r && r.t >= 3000) pubRow(lvFn(row => Cloud.day(row, b)), Object.assign({ t: Math.round(r.t) }, who)); });
        await Promise.all(jobs);
        lastPub = pub;
        for (const k in rkCache) delete rkCache[k];
      }
    })().catch(e => console.warn('cloud', e.message)).finally(() => { pushing = null; });
    return pushing;
  }
  let cloudUid = null;
  async function onCloudUser(u) {
    cloudOn = true;
    if (u.uid !== cloudUid) {
      cloudUid = u.uid; lastPub = '';
      try {
        const raw = await Cloud.load();
        if (raw) {
          const keep = { set: S.set, gifts: S.gifts, ad: S.ad }, cloud = JSON.parse(raw);
          S = Object.assign(mergeSave(S, cloud, u.uid), keep);
          S.sync = syncOf(cloud, u.uid); S.pend = []; delete S.pt;   // دمجنا اللي بالسحابة: الفرق الباقي هو اللي لسا ما انرفع
          if (!S.own.trail.includes(S.eq.trail)) S.eq.trail = 1;
          if (!S.own.skin.includes(S.eq.skin)) S.eq.skin = 0;
          try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } nfSoon();
          applyStyle(); coinUI(); updateTools();
          if (current !== 'game') show(current);
        }
      } catch (e) { console.warn('cloud load', e.message); }
    }
    if (current === 'settings') renderSettings();
    if (current === 'ranks') renderRanksHead();
    if (modalOpen && modalOpen.acct) accountModal();
    cloudPush();
  }

  const AE = { 'auth/invalid-email': 'aeEmail', 'auth/missing-email': 'aeEmail', 'auth/wrong-password': 'aePass', 'auth/invalid-credential': 'aePass', 'auth/invalid-login-credentials': 'aePass', 'auth/user-not-found': 'aePass', 'auth/missing-password': 'aeWeak', 'auth/email-already-in-use': 'aeExists', 'auth/weak-password': 'aeWeak', 'auth/network-request-failed': 'aeNet', 'auth/too-many-requests': 'aeMany', 'auth/operation-not-allowed': 'aeOff', 'auth/unauthorized-domain': 'aeOff', 'auth/popup-blocked': 'aePopup', 'auth/user-mismatch': 'aeMismatch' };
  function accountModal(intro) {
    const u = CU(), on = !!(window.Cloud && Cloud.ok);
    const guestUser = !u || u.anon;
    const avs = AVATARS.map((e, i) => `<button class="av ${i === S.prof.a % AVATARS.length ? 'on' : ''}" data-av="${i}">${e}</button>`).join('');
    const prof = `<div class="ac-prof"><div class="ac-me"><span class="ac-av" id="ac-av">${av(S.prof.a)}</span><input id="ac-name" maxlength="16" value="${esc(myName())}" placeholder="${t('namePh')}"></div><div class="av-row">${avs}</div><small class="sub">${t('profile')}</small></div>`;
    const google = on && Cloud.canGoogle() ? `<button class="btn g-btn" data-a="google"><svg viewBox="0 0 48 48" width="22" height="22"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg><span>${t('withGoogle')}</span></button><div class="ac-or"><span>${t('or')}</span></div>` : '';
    const body = !on ? `<p class="sub">${t('needOnline')}</p>`
      : guestUser ? `${google}<input id="ac-email" type="email" dir="ltr" autocomplete="email" placeholder="${t('email')}"><input id="ac-pass" type="password" dir="ltr" autocomplete="current-password" placeholder="${t('password')}">
        <p class="ac-err" id="ac-err"></p>
        <div class="ac-two"><button class="btn primary" data-a="in">${t('signIn')}</button><button class="btn" data-a="up">${t('signUp')}</button></div>
        <button class="ac-link" data-a="forgot">${t('forgot')}</button>`
      : `<div class="ac-who">${u.google ? '🟢 Google' : '✉️'} <b dir="ltr">${esc(u.email)}</b><small>${t('progressSafe')}</small></div><p class="ac-err" id="ac-err"></p>`;
    modal(`<h3>${guestUser ? t('saveProgress') : t('account')}</h3>
      ${guestUser ? `<p>${intro ? t('saveNudge') : t('saveProgressSub')}</p>` : ''}
      ${prof}${body}
      <div class="m-actions">${guestUser ? '' : `<button class="btn" data-a="out" style="color:var(--danger)">${t('signOut')}</button>`}<button class="btn" data-a="close">${guestUser ? t('later') : t('done')}</button></div>
      ${on && u ? `<button class="ac-link ac-del" data-a="del">${t('delAcc')}</button>` : ''}`, {
      close: () => { saveProf(); closeModal(); },
      google: () => run(() => Cloud.google()),
      in: () => creds(Cloud.signIn),
      up: () => creds(Cloud.signUp),
      forgot: () => { const e = ($('ac-email').value || '').trim(); if (!e) return err('aeEmail'); run(() => Cloud.reset(e), () => toast(t('resetSent'), 3500)); },
      out: () => modal(`<h3>👋</h3><p>${t('signOutQ')}</p><div class="m-actions"><button class="btn" data-a="yes" style="color:var(--danger)">${t('signOut')}</button><button class="btn primary" data-a="no">${t('no')}</button></div>`, {
        no: () => accountModal(),
        yes: async () => {
          await cloudPush();
          const set = S.set, gf = S.gifts; S = fresh(); S.set = set; S.gifts = gf; S.prof.a = Math.floor(Math.random() * 24); runClear('*');
          cloudUid = null; lastPub = '';
          try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } nfSoon();
          await Cloud.signOut().catch(() => {});
          applyStyle(); closeModal(); show('home');
        },
      }),
      // حذف الحساب: إعادة تحقق (Google/كلمة المرور) ← حذف السحابة والحساب ← مسح التقدم المحلي ← ضيف جديد
      del: () => {
        saveProf();
        const kind = Cloud.reauthKind();
        modal(`<h3>🗑️</h3><p>${t('delQ')}</p>
          ${kind === 'password' ? `<input id="ac-pass" type="password" dir="ltr" autocomplete="current-password" placeholder="${t('delPw')}">` : ''}
          <p class="ac-err" id="ac-err"></p>
          <div class="m-actions"><button class="btn" data-a="yes" style="color:var(--danger)">${t('delYes')}</button><button class="btn primary" data-a="no">${t('no')}</button></div>`, {
          no: () => accountModal(),
          yes: () => {
            const pw = $('ac-pass') ? $('ac-pass').value : '';
            if (kind === 'password' && pw.length < 6) return err('aePass');
            run(async () => {
              await Cloud.reauth(pw);
              await Cloud.deleteAccount();
              const set = S.set, gf = S.gifts; S = fresh(); S.set = set; S.gifts = gf; S.prof.a = Math.floor(Math.random() * 24); runClear('*');
              cloudUid = null; lastPub = '';
              try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } nfSoon();
              await Cloud.signOut().catch(() => {});
            }, () => { applyStyle(); closeModal(); show('home'); toast(t('delDone'), 3500); });
          },
        });
      },
    }, { acct: 1 });
    const card = $('modal-card');
    card.querySelectorAll('[data-av]').forEach(b => b.addEventListener('click', () => {
      Sound.click(); S.prof.a = +b.dataset.av; S.prof.t = Date.now();
      card.querySelectorAll('[data-av]').forEach(x => x.classList.toggle('on', x === b)); $('ac-av').textContent = av(S.prof.a); save();
    }));
    function saveProf() {
      const el = $('ac-name'); if (!el) return;
      const n = el.value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
      if (n && n !== myName()) { S.prof.n = n; S.prof.t = Date.now(); save(); }
    }
    function err(k) { const e = $('ac-err'); if (e) { e.textContent = t(k); e.classList.add('show'); } else toast(t(k)); Sound.bump(); }
    function creds(fn) {
      const e = ($('ac-email').value || '').trim(), p = $('ac-pass').value || '';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return err('aeEmail');
      if (p.length < 6) return err('aeWeak');
      run(() => fn(e, p));
    }
    function run(job, done) {
      if (navigator.onLine === false) return err('aeNet');
      saveProf();
      card.querySelectorAll('button,input').forEach(b => { b.disabled = true; });
      card.classList.add('busy');
      job().then(() => {
        card.classList.remove('busy');
        if (done) { done(); card.querySelectorAll('button,input').forEach(b => { b.disabled = false; }); return; }
        closeModal(); Sound.reward(); toast(t('welcomeBack'), 3000);
        if (current === 'ranks') renderRanks();
      }).catch(e => {
        card.classList.remove('busy');
        card.querySelectorAll('button,input').forEach(b => { b.disabled = false; });
        if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return;
        console.warn('auth', e && e.code, e && e.message);
        err(AE[e && e.code] || 'aeGen');
      });
    }
  }
  /** بعد عدة مراحل كضيف: نذكّر مرة واحدة بحفظ التقدم */
  function maybeAskAccount() {
    const u = CU();
    if (current !== 'home' || modalOpen || !u || !u.anon || S.level < 8 || S.seen.acct) return;
    S.seen.acct = 1; save();
    accountModal(true);
  }

  let rkTab = 'week';
  const rkCache = {};
  function renderRanksHead() {
    const u = CU();
    $('rk-acc').innerHTML = `<span class="ac-av">${av(S.prof.a)}</span><span class="rk-acc-t"><b>${esc(myName())}</b><small>${esc(accLabel())}</small></span><i>${!u || u.anon ? t('saveProgress') : '✎'}</i>`;
    $('rk-acc').classList.toggle('guest', !u || u.anon);
  }
  async function renderRanks(force) {
    renderRanksHead();
    document.querySelectorAll('#rk-tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === rkTab));
    const days = 7 - ((new Date().getUTCDay() + 6) % 7);
    // لوحة اليوم: لوحة مستوى تحدي اللاعب اليوم بس (عادي / صعب / صعب جداً)
    const band = rkTab === 'day' ? dailyBand() : null, ck = rkTab === 'day' ? 'day' + band : rkTab;
    $('rk-note').textContent = rkTab === 'week' ? t('rkWeekNote').replace('{n}', days) : rkTab === 'all' ? t('rkAllNote') : t('rkDayNote') + ' · ' + dailyName(band);
    const list = $('rk-list'), me = $('rk-me'), tab = rkTab;
    if (!window.Cloud || !Cloud.ok || navigator.onLine === false) { list.innerHTML = `<p class="rk-empty">📡<br>${t('rkOffline')}</p>`; me.innerHTML = ''; return; }
    const c = rkCache[ck];
    if (!c) list.innerHTML = `<p class="rk-empty">${t('rkLoading')}</p>`;
    try {
      if (!c || force || Date.now() - c.at > 30000) {
        await cloudPush();
        rkCache[ck] = { at: Date.now(), rows: (await Cloud.top(tab, 50, band)).map(cleanRow) };
      }
      if (tab !== rkTab || current !== 'ranks') return;
      const rows = rkCache[ck].rows, u = CU(), uid = u && u.uid;
      const val = r => tab === 'day' ? fmtT(r.t) : r.s.toLocaleString('en');
      const medal = i => i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1;
      list.innerHTML = rows.length ? rows.map((r, i) => `<div class="rk-row ${r.id === uid ? 'me' : ''} ${i < 3 ? 'top' : ''}" data-rk="${i}"><span class="rk-n">${medal(i)}</span><span class="rk-av">${av(r.a)}</span><span class="rk-who"><b class="rk-name" dir="auto">${esc(r.n)}</b>${rkLv(r.id === uid ? S.level : r.l)}</span>${rkMedal(r.id === uid ? medalPub() : r)}<span class="rk-v">${val(r)}</span></div>`).join('')
        : `<p class="rk-empty">🏆<br>${t('rkEmpty')}</p>`;
      list.querySelectorAll('[data-rk]').forEach(el => el.addEventListener('click', () => { const r = rows[+el.dataset.rk]; Sound.click(); playerCard(r.id === uid ? Object.assign({}, r, medalPub(), { n: myName(), a: S.prof.a }) : r); }));
      const mine = tab === 'all' ? totalScore() : tab === 'week' ? (S.wk && S.wk.id === Cloud.weekId() ? S.wk.s : 0) : (S.rec[dKey(today(), band)] || {}).t;
      const inTop = rows.findIndex(r => r.id === uid);
      if (!mine) { me.innerHTML = `<div class="rk-row me"><span class="rk-n">–</span><span class="rk-av">${av(S.prof.a)}</span><span class="rk-who"><b class="rk-name" dir="auto">${esc(myName())}</b>${rkLv(S.level)}</span><span class="rk-v small">${tab === 'day' ? t('rkPlayDaily') : t('rkPlay')}</span></div>`; return; }
      const pos = inTop >= 0 ? inTop + 1 : await Cloud.rank(tab, mine, band);
      if (tab !== rkTab) return;
      me.innerHTML = `<div class="rk-row me" data-me="1"><span class="rk-n">${pos}</span><span class="rk-av">${av(S.prof.a)}</span><span class="rk-who"><b class="rk-name"><bdi>${esc(myName())}</bdi> <small>(${t('rkYou')})</small></b>${rkLv(S.level)}</span>${rkMedal(medalPub())}<span class="rk-v">${tab === 'day' ? fmtT(mine) : mine.toLocaleString('en')}</span></div>`;
      me.querySelector('[data-me]').addEventListener('click', () => { Sound.click(); playerCard(Object.assign({ n: myName(), a: S.prof.a, l: S.level }, medalPub())); });
    } catch (e) {
      console.warn('ranks', e.message);
      if (!rkCache[ck]) list.innerHTML = `<p class="rk-empty">📡<br>${t('rkOffline')}</p>`;
    }
  }
  document.querySelectorAll('#rk-tabs button').forEach(b => b.addEventListener('click', () => { Sound.click(); rkTab = b.dataset.v; renderRanks(); }));
  $('rk-acc').addEventListener('click', () => { Sound.click(); accountModal(); });
  if (window.Cloud && Cloud.ok) { Cloud.onUser(onCloudUser); Cloud.start(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && cloudOn) { clearTimeout(cloudT); cloudPush(); } });

  // ——— التذكيرات (تطبيق أندرويد فقط؛ نسخة الويب ما فيها شي من هالقسم) ———
  // اللعبة بتحسب «خطة» التذكيرات الجاية بنصوصها النهائية بلغة اللاعب وبتسلّمها للتطبيق (AndroidBridge.notifPlan)،
  // والتطبيق بس بيخزّنها وبيعرضها بوقتها (Notif.java). الخطة بتنعمل من جديد بعد كل حفظ وعند كل فتح وإغلاق،
  // فاللي عمله اللاعب (حلّ التحدي، كمّل المرحلة، فتح الصندوق) بيلغي تذكيره تلقائياً.
  // كل تذكير = شي واحد محدد وصحيح باللعبة، وبيفتح عليه مباشرة:
  //   streak/medal: سلسلة تحدي اليوم بخطر (أو قبل ميدالية «المواظب» بتحدٍّ واحد)        ← تحدي اليوم
  //   level:        مرحلة أو لوحة تركها اللاعب بنصها (مو تحدي اليوم ولا هدية ولا استرخاء)  ← نفس المرحلة
  //   chest:        باقي مرحلة وحدة لصندوق الكنز، أو صندوق جاهز ما انفتح                 ← المرحلة الجاية / الصندوق
  // ما في تذكير «ارجع» عام: اللاعب اللي ما عنده ولا شي من هدول ما بيوصله شي.
  // التسلسل بعد آخر فتح: اليوم (السلسلة بخطر بس)، بكرا (السلسلة إذا انحل تحدي اليوم)، وبعدين كل حقيقة مرة وحدة
  // بأول يوم فاضي من +1 و+3 و+7 (المرحلة قبل الصندوق)، وبعدها سكوت.
  // القواعد: إشعار واحد باليوم كحد أقصى وثلاثة بالأسبوع، ولا شي بعد cut (21:00). الموعد بعد ساعة لعب اللاعب المعتادة
  // بـ 75 دقيقة (بتتعلّمها اللعبة عالجهاز)، وآخره last (19:45) لأن منبّه أندرويد ممكن يتأخر لحد ساعة.
  // لاعب المسا المتأخر (موعده بعد last) ما بيتذكّر بكرا: أيامه +2 و+4 و+7، وتذكير السلسلة ما بيوصله.
  // إعدادات عن بُعد بملف الترند (on/off/last/cut/cap7/stat، trend.js) = مفتاح إيقاف. بيانات هالقسم عالجهاز بس (siham.notif).
  // العدّاد المجهول (nfStat): التطبيق بيبعت «كم مرة» انعرضت البطاقة أو انعرض/انفتح تذكير، بدون أي معرّف (Notif.java).
  const NF_DEF = { last: 1185, cut: 1260, cap7: 3 };
  const NF_TIMES = [540, 720, 900, 1020, 1080, 1140, 1185];   // خيارات «وقت التذكير» (دقيقة من اليوم)
  const nfSave = () => { try { localStorage.setItem(NF_KEY, JSON.stringify(NF.d)); } catch (e) { /* ignore */ } };
  const nfState = () => { try { return String(NATIVE.notifState() || 'ask'); } catch (e) { return 'ask'; } };
  const pad2 = n => String(n).padStart(2, '0');
  const dayAt = k => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + k); };
  const dstr = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  function nfCfg() {
    const r = Object.assign({}, NF_DEF, (window.Trend && Trend.notif && Trend.notif()) || {});
    r.last = Math.max(600, Math.min(1320, r.last | 0));
    r.cut = Math.max(r.last + 30, Math.min(1410, r.cut | 0));
    r.cap7 = Math.max(1, Math.min(7, r.cap7 | 0));
    r.off = Array.isArray(r.off) ? r.off : [];
    return r;
  }
  /** عطلة نهاية الأسبوع حسب منطقة الهاتف (الجمعة والسبت بأغلب البلاد العربية): التذكير بيبلّش 10:00 بدل 15:00 (بعد المدرسة) */
  let nfWk = null;
  function nfWeekend(d) {
    if (!nfWk) {
      try { const L = new Intl.Locale(navigator.language || 'en'), w = L.getWeekInfo ? L.getWeekInfo() : L.weekInfo; if (w && Array.isArray(w.weekend) && w.weekend.length) nfWk = w.weekend; } catch (e) { /* ignore */ }
      if (!nfWk) { let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ } nfWk = TZ_LANG.ar.test(tz) && tz !== 'Asia/Dubai' ? [5, 6] : [6, 7]; }
    }
    return nfWk.includes(d.getDay() || 7);
  }
  /** بداية جلسة (فتح اللعبة، أو رجوع بعد نص ساعة بالخلفية): منسجّل الساعة، والأيام الأقدم وزنها أقل (×0.9 لكل يوم لعب) */
  function nfSession() {
    const now = new Date(), td = today();
    if (!Array.isArray(NF.d.h) || NF.d.h.length !== 24) NF.d.h = new Array(24).fill(0);
    if (NF.d.hd !== td) { NF.d.h = NF.d.h.map(v => Math.round(v * 900) / 1000); NF.d.hd = td; NF.d.days = (NF.d.days || 0) + 1; }
    if (NF.d.h0 == null) NF.d.h0 = now.getHours();
    NF.d.h[now.getHours()] += 1;
    nfSave();
  }
  /** ساعة اللعب المعتادة (0–23)، أو null للاعب جديد (أقل من 3 أيام لعب) */
  function nfUsual() {
    const h = NF.d.h;
    if (!Array.isArray(h) || h.length !== 24 || (NF.d.days || 0) < 3) return null;
    let best = -1, hour = null;
    for (let i = 0; i < 24; i++) { const v = h[(i + 23) % 24] / 4 + h[i] / 2 + h[(i + 1) % 24] / 4; if (v > best) { best = v; hour = i; } }
    return hour;
  }
  /** موعد التذكير بعد k أيام: {m: دقيقة من اليوم، late: لاعب مسا متأخر} */
  function nfSlot(k, c) {
    if (Number.isInteger(NF.d.at)) return { m: Math.max(420, Math.min(c.last, NF.d.at)), late: false };   // وقت اختاره اللاعب
    const u = nfUsual(), start = nfWeekend(dayAt(k)) ? 600 : 900;
    let m = (u == null ? (NF.d.h0 == null ? 18 : NF.d.h0) : u) * 60 + 105, late = false;   // نص الساعة + 75 دقيقة
    if (m > c.last) { late = u != null; m = c.last; }   // اللاعب الجديد بيتذكّر بكرا بكل الأحوال (آخر موعد)
    if (m < start) m = start + 15;
    return { m, late };
  }
  function nfText(key, v, n, title) {
    const a = t(key), x = Array.isArray(a) && a[v];
    if (!Array.isArray(x) || !x[0]) return null;
    const f = s => String(s || '').replace('{n}', n == null ? '' : String(n)).replace('{t}', title == null ? '' : String(title));
    return { t: f(x[0]), b: f(x[1]) };
  }
  /** المرحلة أو اللوحة اللي تركها اللاعب بنصها. تحدي اليوم بيخلص بنص الليل، والهدية والاسترخاء مو «مرحلة».
   *  للخطة: آخر 3 أيام بس. any = عند فتح التذكير: مهما كان عمرها، لأن التذكير نفسه ممكن ينفتح بعد أيام من الحفظ */
  function nfRun(any) {
    let best = null;
    for (const r of Object.values(runsAll())) {
      if ((r.mode !== 'journey' && r.mode !== 'pack') || (!any && Date.now() - (r.at || 0) > 3 * 864e5)) continue;
      if (!best || (r.at || 0) > (best.at || 0)) best = r;
    }
    return best && runTitle(best) ? best : null;
  }
  /** العدّاد المجهول: اسم حدث قصير بس، والتطبيق بيجمعه وبيبعته بدون أي معرّف */
  function nfStat(ev) { if (NF.api) try { NATIVE.notifStat(String(ev)); } catch (e) { /* نسخة تطبيق أقدم */ } }
  /** الخطة: القنوات (بلغة اللعبة) + التذكيرات الجاية، كل واحد {k نوع، v صيغة، ch قناة، d تاريخ محلي، m من دقيقة، u لحد دقيقة، t، b، go شاشة} */
  function nfPlan() {
    const c = nfCfg(), on = !!(NF.d.ok && c.on !== 0);
    const plan = { v: 2, on, cap7: c.cap7, st: c.stat === 0 ? 0 : 1, ch: [], items: [] };
    const chs = t('nfCh');
    ['daily', 'game'].forEach((id, i) => { const x = Array.isArray(chs) && chs[i]; if (x) plan.ch.push({ id, n: x[0], d: x[1] }); });
    if (!on) return plan;
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    const item = (k, type, key, v, n, title, ch, go) => {
      if (c.off.includes(type)) return false;
      const x = nfText(key, v, n, title);
      if (!x) return false;
      plan.items.push({ k: type, v, ch, d: dstr(dayAt(k)), m: k === 0 ? Math.max(nfSlot(0, c).m, nowM + 90) : nfSlot(k, c).m, u: c.cut, t: x.t, b: x.b, go });
      return true;
    };
    const rot = (k, n) => { const d = dayAt(k); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % n; };   // الصيغة بتتبدّل كل يوم
    const st = S.daily.streak || 0, best = mp('dailyBest');
    const streak = k => {   // السلسلة st بتنكسر إذا ما انلعب تحدي هداك اليوم؛ قبل ميدالية «المواظب» بيوم: نص الميدالية
      const goal = [7, 30, 100].find(x => x === st + 1 && best < x);
      return goal ? item(k, 'medal', 'nfMedal', rot(k, 3), goal, null, 'daily', 'daily') : item(k, 'streak', 'nfStreak', rot(k, 3), st, null, 'daily', 'daily');
    };
    const late = nfSlot(1, c).late, days = late ? [2, 4, 7] : [1, 3, 7];
    // اليوم: اللاعب فاتح اللعبة وما لعب تحدي اليوم، وسلسلته من مبارح بخطر
    if (S.daily.last === yesterday() && st >= 2 && !nfSlot(0, c).late && Math.max(nfSlot(0, c).m, nowM + 90) <= c.last) streak(0);
    // بكرا: السلسلة (إذا انحل تحدي اليوم). لاعب المسا المتأخر ما بيلحقه التذكير قبل ما تنكسر، فما منبعته
    if (!late && S.daily.last === today() && st >= 2 && streak(1)) days.shift();
    // حقائق اللعبة، كل وحدة مرة وحدة بأول يوم فاضي: المرحلة اللي ما خلصت، وبعدها صندوق الكنز
    const run = nfRun();
    if (run && days.length) {
      const pct = run.pct | 0;
      if (item(days[0], 'level', 'nfLevel', pct >= 20 ? 0 : 1, pct, runTitle(run), 'game', 'run')) days.shift();
    }
    const ready = (S.chestReady | 0) > 0, near = (S.chest | 0) === CHEST_EVERY - 1;
    if ((ready || near) && days.length) item(days[0], 'chest', 'nfChest', ready ? 1 : 0, null, null, 'game', ready ? 'chest' : 'play');
    return plan;
  }
  /** نبعت الخطة للتطبيق (force: حتى لو ما تغيّرت — عند الفتح والإغلاق، لأن التطبيق بيتجاهل خطة أقدم من آخر فتح) */
  function nfSync(force) {
    clearTimeout(NF.t);
    if (!NF.api) return;
    let json;
    try { json = JSON.stringify(nfPlan()); } catch (e) { return; }
    if (!force && json === NF.last) return;
    NF.last = json;
    try { NATIVE.notifPlan(json); } catch (e) { /* ignore */ }
  }
  /** اللاعب وافق (من البطاقة أو الإعدادات): إذن النظام إذا لازم */
  function nfEnable(src) {
    NF.d.ok = 1; NF.d.ans = 'y'; nfSave();
    nfStat(src === 'card' ? 'yes' : 'on');
    const st = nfState();
    if (st === 'on') { toast(t('nfOn')); nfSync(true); }
    else if (st === 'ask') { try { NATIVE.notifAsk(); } catch (e) { /* ignore */ } }
    else { toast(t('nfOff'), 3000); try { NATIVE.notifSettings(); } catch (e) { /* ignore */ } }
    if (current === 'settings') nfUI();
  }
  window.__notifEvent = (type, st) => {
    if (type !== 'perm') return;
    // جواب نافذة الإذن يلي طلعت لحالها أول ما انفتحت اللعبة: «سماح» = التذكيرات شغّالة. «رفض» = بتضل مطفية (مو «متوقفة من الهاتف»)
    if (NF.pend) { NF.pend = 0; if (st === 'on') { NF.d.ok = 1; NF.d.ans = 'y'; nfSave(); } }
    if (st === 'on' && NF.d.ok) toast(t('nfOn'));
    nfSync(true);
    if (current === 'settings') nfUI();
  };
  function nfCardDue() {
    if (!NF.api || NF.d.ok || (S.wins || 0) < 3 || G.mode === 'gift') return false;
    const n = NF.d.askN || 0;
    if (n >= 2 || nfState() === 'blocked') return false;
    if (NF.d.la && Date.now() - NF.d.la < 3 * 864e5) return false;   // انسأل أول ما انفتحت اللعبة: البطاقة فرصة تانية بس بعد 3 أيام
    return n === 0 || (Date.now() - (NF.d.askAt || 0) > 3 * 864e5 && (G.mode === 'daily' || (S.login.day || 0) >= 3));
  }
  /** فتح اللعبة من تذكير: الشاشة المناسبة (بدون ما نقطع نافذة مهمة). كل طريق بيتأكد إنو الشي لسا موجود */
  function nfRoute(r) {
    if (!r || langOpen) return;
    if (current === 'game' && (engine.won || (modalOpen && modalOpen.locked))) return;
    if (current === 'game') runSave();
    const home = () => { if (modalOpen && !modalOpen.locked) closeModal(); if (current !== 'home') show('home'); };
    const run = r === 'run' ? nfRun(true) : null, pk = run && run.mode === 'pack' ? Gen.packPics().findIndex(p => p.id === run.pk) : -1;
    if (r === 'daily' && S.daily.last !== today()) startDaily();
    else if (run && run.mode === 'journey') startLevel(run.n);
    else if (run && pk >= 0) startPack(pk);
    else if (r === 'play') startLevel(S.level);
    else if (r === 'zen') startZen();
    else if (r === 'chest') { home(); if ((S.chestReady | 0) > 0 && !modalOpen) openChest(); }
    else home();
  }
  window.__notifOpen = r => nfRoute(String(r || ''));
  function nfBoot() {
    if (!NF.api) return;
    nfSession();
    let r = '';
    try { r = String(NATIVE.notifTakeOpen() || ''); } catch (e) { /* ignore */ }
    nfSync(true);
    if (r) nfRoute(r);
    else if (!/[#&]gift=/.test(location.hash || '')) setTimeout(nfLaunchAsk, 700);   // رابط هدية: الهدية أول (checkGift بيمسح الرابط بعد هالسطر)
  }
  /** 3.19.3: نافذة إذن الإشعارات (أندرويد 13+) أول ما تنفتح اللعبة — مرة وحدة، والبطاقة بعد الفوز بتضل فرصة تانية بعد 3 أيام.
   *  ما منسأل: إذا الإذن موجود (أو أندرويد 12 وأقدم: ما في نافذة)، أو انرفض مرتين، أو اللاعب طفّى التذكيرات بالإعدادات، أو التذكيرات موقفة عن بُعد،
   *  أو اللعبة انفتحت على شي تاني (هدية، مرحلة من تذكير) */
  function nfLaunchAsk() {
    if (!NF.api || NF.d.la || langOpen || current !== 'home') return;
    if ((NF.d.ans === 'y' && !NF.d.ok) || nfCfg().on === 0 || nfState() !== 'ask') return;
    NF.d.la = NF.d.askAt = Date.now(); NF.pend = 1; nfSave();
    try { if (NATIVE.notifAskLaunch) NATIVE.notifAskLaunch(); else NATIVE.notifAsk(); } catch (e) { NF.pend = 0; }
  }
  /** سطور الإعدادات: «التذكيرات اليومية» + (لما تكون شغّالة) «تذكيرات العودة» و«وقت التذكير» */
  function nfUI() {
    const has = !!NF.api, st = has ? nfState() : 'off', on = has && !!NF.d.ok && st === 'on';
    $('set-nf').classList.toggle('hidden', !has);
    $('set-nft').classList.toggle('hidden', !on);
    if (!has) return;
    $('set-nf-on').checked = on;
    $('set-nf-sub').textContent = NF.d.ok && st !== 'on' ? t('nfOff') : t('nfRowSub');
    const loc = S.set.lang === 'ar' ? 'ar-u-nu-latn' : S.set.lang, last = nfCfg().last;
    const fmt = m => { try { return new Intl.DateTimeFormat(loc, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, Math.floor(m / 60), m % 60)); } catch (e) { return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); } };
    const sel = $('set-nft-v');
    sel.innerHTML = `<option value="auto">${esc(t('nfAuto'))}</option>` + NF_TIMES.filter(m => m <= last).map(m => `<option value="${m}">${esc(fmt(m))}</option>`).join('');
    sel.value = Number.isInteger(NF.d.at) && NF_TIMES.includes(NF.d.at) && NF.d.at <= last ? String(NF.d.at) : 'auto';
  }
  $('set-nf-on').addEventListener('change', e => { if (e.target.checked) nfEnable(); else { NF.d.ok = 0; nfSave(); nfStat('off'); nfSync(true); nfUI(); } });
  $('set-nft-v').addEventListener('change', e => { const v = e.target.value; if (v === 'auto') delete NF.d.at; else NF.d.at = +v; nfSave(); nfSync(true); });
  if (NF.api) {
    const pP = window.__appPause, pR = window.__appResume;
    window.__appPause = () => { NF.hidAt = Date.now(); if (current === 'game') runSave(); nfSync(true); if (pP) pP(); };   // الحفظ أولاً: الخطة لازم تشوف المرحلة اللي بنصها
    window.__appResume = () => {
      if (NF.hidAt && Date.now() - NF.hidAt > 30 * 60e3) nfSession();
      NF.hidAt = 0; nfSync(true);
      if (current === 'settings') nfUI();
      if (pR) pR();
    };
  }

  // ——— تحديث اللعبة من داخلها (تطبيق أندرويد من Google Play فقط) ———
  // التطبيق بيسأل Google Play إذا في نسخة أحدث. إذا في: زر صغير بالرئيسية وسطر بالإعدادات موجودين دائماً،
  // ونافذة اختيارية (مو إجبارية) بتنعرض بالرئيسية بس، مو بنص مرحلة: أول مرة فوراً، وبعدها مرة كل يومين،
  // و3 مرات كحد أقصى لكل نسخة. «حدّث الآن» = تنزيل بالخلفية واللاعب مكمّل لعب، ولما يخلص بنسأله يعيد التشغيل.
  // بعد التحديث: هدية عملات (ECON.update). الحالة محفوظة عالجهاز بس (مو بالسحابة) لأنها بتخص هالجهاز.
  const UPD_KEY = 'siham.upd', UPD_EVERY = 2 * 864e5, UPD_MAX = 3;
  const Upd = { on: false, st: 'none', code: 0, pct: 0, flex: true, vn: '', checkedAt: 0, manual: false, readyAsked: false, thanks: '', d: {} };
  try { Upd.on = !!(NATIVE && NATIVE.updateCheck && NATIVE.versionCode); } catch (e) { /* ignore */ }
  try { Upd.d = JSON.parse(localStorage.getItem(UPD_KEY) || '{}') || {}; } catch (e) { Upd.d = {}; }
  const updSave = () => { try { localStorage.setItem(UPD_KEY, JSON.stringify(Upd.d)); } catch (e) { /* ignore */ } };
  function updCheck(manual) {
    if (!Upd.on) return;
    if (manual) { Upd.manual = true; toast(t('updChecking')); }
    else if (Date.now() - Upd.checkedAt < 30 * 60e3) return;
    Upd.checkedAt = Date.now();
    try { NATIVE.updateCheck(); } catch (e) { Upd.manual = false; }
  }
  /** زر الرئيسية وسطر الإعدادات حسب الحالة */
  function updUI() {
    const hb = $('h-update'), row = $('set-update'), st = Upd.st, has = Upd.on && st !== 'none';
    hb.classList.toggle('hidden', !has);
    hb.className = hb.className.replace(/ (available|progress|ready)/g, '') + (has ? ' ' + st : '');
    $('h-update-b').textContent = st === 'progress' ? Upd.pct + '%' : st === 'ready' ? '✓' : '1';
    row.classList.toggle('hidden', !Upd.on);
    row.classList.toggle('has', has); row.classList.toggle('ready', st === 'ready');
    $('set-upd-sub').textContent = st === 'available' ? t('updAvail') : st === 'progress' ? t('updDl') + ' ' + Upd.pct + '%' : st === 'ready' ? t('updReadyT')
      : (Upd.vn ? t('updVer').replace('{v}', Upd.vn) + ' · ' : '') + t('updNone');
    $('set-upd-b').textContent = st === 'available' ? t('updGo') : st === 'ready' ? '↻' : st === 'progress' ? Upd.pct + '%' : '›';
  }
  /** اللاعب قرر يحدّث (أو يثبّت النسخة يلي نزلت) */
  function updGo() {
    try {
      if (Upd.st === 'ready') NATIVE.updateInstall();
      else if (Upd.st !== 'available') return;
      else if (Upd.flex) NATIVE.updateStart();      // نافذة Google Play الصغيرة بتأكد، وبعدها التنزيل بالخلفية
      else NATIVE.openStore();                       // التحديث من جوّا اللعبة مو متاح على هالجهاز: صفحة المتجر
    } catch (e) { /* ignore */ }
  }
  /** نافذة التحديث حسب الحالة: متوفر / عم ينزل / جاهز للتثبيت */
  function updModal() {
    const st = Upd.st;
    if (!Upd.on || st === 'none') return;
    if (st === 'progress') {
      modal(`<div class="ne-ic upd">⬇️</div><h3>${t('updDl')}</h3><div class="upd-bar"><i id="upd-fill" style="width:${Upd.pct}%"></i></div><p class="upd-pct" id="upd-pct" dir="ltr">${Upd.pct}%</p><p>${t('updDlSub')}</p>
        <div class="m-actions"><button class="btn primary" data-a="ok">${t('ok')}</button></div>`, { ok: closeModal }, { cls: 'newel', upd: st });
    } else if (st === 'ready') {
      Upd.readyAsked = true;
      modal(`<div class="ne-ic upd ok">✅</div><h3>${t('updReadyT')}</h3><p>${t('updReadySub')}</p>
        <div class="m-actions"><button class="btn primary" data-a="go">${t('updRestart')}</button><button class="btn" data-a="later">${t('later')}</button></div>`,
      { go: () => { closeModal(); updGo(); }, later: closeModal }, { cls: 'newel', upd: st });
    } else {
      modal(`<div class="ne-tag upd">${t('updTag')}</div><div class="ne-ic upd">🚀</div><h3>${t('updTitle')}</h3><p>${t('updSub')}</p>
        <p class="upd-gift">${t('updGift').replace('{n}', `${icon('i-coin')} <span dir="ltr">${ECON.update}</span>`)}</p>
        <div class="m-actions"><button class="btn primary" data-a="go">${t('updNow')}</button><button class="btn" data-a="later">${t('later')}</button></div>`,
      { go: () => { closeModal(); updGo(); }, later: closeModal }, { cls: 'newel', upd: st });
    }
  }
  /** السؤال التلقائي: بالرئيسية بس، وبدون إلحاح */
  function maybeUpdate() {
    if (!Upd.on || current !== 'home' || modalOpen) return;
    if (nyOpen()) { setTimeout(maybeUpdate, 1500); return; }
    if (Upd.thanks) {
      const v = Upd.thanks; Upd.thanks = '';
      modal(`<div class="ne-ic upd ok">🎉</div><h3>${t('updThanksT')}</h3><p>${t('updThanksSub').replace('{v}', `<b dir="ltr">${esc(v)}</b>`)}</p>
        <p class="upd-gift">${icon('i-coin')} <span dir="ltr">+${ECON.update}</span></p>
        <div class="m-actions"><button class="btn primary" data-a="ok">${t('ok')}</button></div>`, { ok: closeModal }, { cls: 'newel' });
      Sound.reward(); coinUI();
      return;
    }
    if (S.level < 2) return;
    if (Upd.st === 'ready') { if (!Upd.readyAsked) updModal(); return; }
    if (Upd.st !== 'available' || (Upd.d.n || 0) >= UPD_MAX || Date.now() - (Upd.d.later || 0) < UPD_EVERY) return;
    Upd.d.n = (Upd.d.n || 0) + 1; Upd.d.later = Date.now(); updSave();
    updModal();
  }
  /** أحداث التحديث من تطبيق أندرويد */
  window.__updEvent = function (type, a, b) {
    const manual = Upd.manual, was = Upd.st;
    if (type === 'available') {
      Upd.manual = false; Upd.st = 'available'; Upd.code = a | 0; Upd.flex = !!b;
      if (Upd.d.code !== Upd.code) { Upd.d.code = Upd.code; Upd.d.n = 0; Upd.d.later = 0; updSave(); }      // نسخة أحدث من يلي سألنا عنها: العدّ من أول
      updUI();
      if (manual) { if (!modalOpen) updModal(); } else maybeUpdate();
    } else if (type === 'none' || type === 'error') {
      Upd.manual = false;
      if (type === 'none') Upd.st = 'none';
      updUI();
      if (manual) toast(t(type === 'none' ? 'updNone' : 'updErr'), 2600);
    } else if (type === 'progress') {
      Upd.manual = false; Upd.st = 'progress'; Upd.pct = was === 'progress' ? Math.max(Upd.pct, a | 0) : a | 0;
      updUI();
      if (was !== 'progress') toast(t('updStarted'), 3000);
      if (modalOpen && modalOpen.upd === 'progress' && $('upd-fill')) { $('upd-fill').style.width = Upd.pct + '%'; $('upd-pct').textContent = Upd.pct + '%'; }
    } else if (type === 'ready') {
      Upd.manual = false; Upd.st = 'ready'; if (a) Upd.code = a | 0;
      updUI();
      if (was === 'ready') return;
      if (modalOpen && modalOpen.upd) updModal();                                   // نافذة التنزيل مفتوحة: بتتحول لـ«جاهز»
      else if (current === 'home' && !modalOpen) maybeUpdate();
      else toast(t('updReadyToast'), 3500);                                         // بنص مرحلة: ما منقاطعه
    } else if (type === 'canceled') {
      // اللاعب رفض بنافذة Google Play أو لغى التنزيل = «لاحقاً». منطلب معلومات جديدة لأن القديمة بتنستعمل مرة وحدة
      Upd.st = 'available'; Upd.d.later = Date.now(); updSave(); updUI();
      setTimeout(() => { Upd.checkedAt = 0; updCheck(); }, 1500);
    } else if (type === 'failed') {
      Upd.st = 'available'; Upd.flex = false; updUI();       // الضغطة الجاية بتفتح صفحة المتجر
      if (modalOpen && modalOpen.upd) closeModal();
      toast(t('updFail'), 3800);
    } else if (type === 'installing') toast(t('updInstalling'), 4000);
  };
  (function updInit() {
    if (!Upd.on) return;
    let vc = 0;
    try { vc = NATIVE.versionCode() | 0; Upd.vn = String(NATIVE.versionName() || ''); } catch (e) { /* ignore */ }
    // اللعبة انفتحت بنسخة أحدث من آخر مرة على هالجهاز = اللاعب حدّث: هدية وشكر (أول تشغيل بعد التنزيل ما بينحسب)
    if (vc && Upd.d.vc && vc > Upd.d.vc) { S.coins += ECON.update; save(); Upd.thanks = Upd.vn || String(vc); Upd.d.n = 0; Upd.d.later = 0; Upd.d.code = 0; }
    if (vc && Upd.d.vc !== vc) { Upd.d.vc = vc; updSave(); }
    setTimeout(updCheck, 2500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) updCheck(); });
  })();

  // ——— تطبيق ويب (PWA): اللعب بدون إنترنت + التثبيت على الجهاز ———
  // عامل الخدمة (sw.js) بيتسجّل على https أو localhost بس، ومو داخل تطبيق أندرويد (ملفاته محلية أصلاً).
  // رقم النسخة بالرابط: إصدار جديد = عامل جديد وكاش جديد من أول تشغيل، بلا إعادة تحميل للصفحة
  const VERSION = window.SIHAM_VERSION || '';
  if (!NATIVE && 'serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js?v=' + encodeURIComponent(VERSION)).catch(() => { /* ignore */ }); });
  }
  // سطر «ثبّت اللعبة» بالإعدادات: بيظهر بس لما المتصفح يقول إن التثبيت متاح، واللاعب بيقدر يخفيه (محفوظ عالجهاز بس)
  const PWA_HIDE = 'siham.pwaHide';
  let pwaEvt = null, pwaHidden = false;
  try { pwaHidden = !!localStorage.getItem(PWA_HIDE); } catch (e) { /* ignore */ }
  const pwaUI = () => $('set-install').classList.toggle('hidden', !pwaEvt || pwaHidden);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pwaEvt = e; pwaUI(); });     // preventDefault: بلا شريط المتصفح فوق اللعب
  window.addEventListener('appinstalled', () => { pwaEvt = null; pwaUI(); });
  $('set-install-go').addEventListener('click', () => { Sound.click(); const e = pwaEvt; pwaEvt = null; pwaUI(); try { e.prompt(); } catch (err) { /* ignore */ } });
  $('set-install-x').addEventListener('click', () => { Sound.click(); pwaHidden = true; pwaUI(); try { localStorage.setItem(PWA_HIDE, '1'); } catch (e) { /* ignore */ } });
  $('h-play').href = playUrl('home'); $('set-play-go').href = playUrl('settings');
  $('h-play').addEventListener('click', () => Sound.click());
  $('set-play-go').addEventListener('click', () => Sound.click());
  // ✕ بالإعدادات: بيخفي الرابط من كل مكان (الرئيسية وشاشة الفوز كمان)
  $('set-play-x').addEventListener('click', () => { Sound.click(); playHidden = true; renderSettings(); $('h-play').classList.add('hidden'); try { localStorage.setItem(PLAY_HIDE, '1'); } catch (e) { /* ignore */ } });

  // للاختبار
  window.__siham = { nf: { plan: () => nfPlan(), sync: nfSync, d: () => NF.d, route: nfRoute, card: () => nfCardDue(), slot: k => nfSlot(k, nfCfg()), run: () => nfRun() }, engine, G, S: () => S, runLoad, runClear, resumeRun, startLevel, startDaily, startZen, idleNudge, startPack, startGift, decodeGift, openChest, maybeLogin, show, accountModal, mergeSave, Upd, maybeUpdate, updModal, setLang: c => { S.set.lang = c; applyI18n(); show(current); }, langPick };

  const testAds = (() => { try { return !!NATIVE.testAds(); } catch (e) { return false; } })();   // نسخة المختبرين: إعلانات Google التجريبية
  $('set-version').textContent = 'Siham ' + VERSION + (testAds ? ' · test ads' : '');   // رقم النسخة من index.html (المكان الوحيد)
  // 3.19.1: عدّاد سلاسة مخفي — 5 كبسات على رقم النسخة. بيقيس فريمات اللعب الحقيقية على جوال اللاعب (كبسة على العدّاد = تصفير)
  const Perf = { on: false, el: null, iv: [], probe: [], pl: 0, t: 0, taps: 0, tapT: 0 };
  { const f0 = engine._frame.bind(engine);
    engine._frame = t => { if (Perf.on && engine.last && !engine._styleWait && t - engine.last < 1000) {   /* الرسم البطيء المقصود للستايل ما بينحسب */ Perf.iv.push(t - engine.last); if (Perf.iv.length > 900) Perf.iv.splice(0, 300); } f0(t); }; }
  function perfShow() {
    const iv = Perf.iv, n = iv.length, s = iv.slice().sort((a, b) => a - b), pr = Perf.probe.slice().sort((a, b) => a - b);
    const hz = pr.length ? Math.round(1000 / pr[pr.length >> 1]) : 0, q = k => (n ? s[Math.min(n - 1, Math.floor(n * k))] : 0);
    const avg = n ? iv.reduce((a, b) => a + b, 0) / n : 0, miss = n && hz ? iv.filter(x => x > 1500 / hz).length : 0;
    Perf.el.textContent = `${hz}Hz | play ${n ? Math.round(1000 / avg) : '-'} fps | p95 ${q(0.95).toFixed(1)} ms | max ${(s[n - 1] || 0).toFixed(0)} ms | missed ${n ? Math.round(100 * miss / n) : 0}% | >50ms ${iv.filter(x => x > 50).length} | n ${n}`;
  }
  function perfProbe(t) {
    if (!Perf.on) return;
    if (Perf.pl) { Perf.probe.push(t - Perf.pl); if (Perf.probe.length > 120) Perf.probe.shift(); }
    Perf.pl = t;
    if (t - Perf.t > 500) { Perf.t = t; perfShow(); }
    requestAnimationFrame(perfProbe);
  }
  function perfSet(on) {
    Perf.on = on;
    try { if (on) localStorage.setItem('siham.fps', '1'); else localStorage.removeItem('siham.fps'); } catch (e) { /* ignore */ }
    if (!on) { if (Perf.el) Perf.el.remove(); Perf.el = null; return; }
    if (!Perf.el) { Perf.el = document.createElement('div'); Perf.el.id = 'perf'; Perf.el.dir = 'ltr'; Perf.el.addEventListener('click', () => { Perf.iv = []; perfShow(); }); document.body.appendChild(Perf.el); }
    Perf.iv = []; Perf.probe = []; Perf.pl = 0; requestAnimationFrame(perfProbe);
  }
  $('set-version').addEventListener('click', () => {
    const now = Date.now(); Perf.taps = now - Perf.tapT < 1500 ? Perf.taps + 1 : 1; Perf.tapT = now;
    if (Perf.taps >= 5) { Perf.taps = 0; perfSet(!Perf.on); toast(Perf.on ? 'FPS on' : 'FPS off'); }
  });
  try { if (localStorage.getItem('siham.fps')) perfSet(true); } catch (e) { /* ignore */ }
  // أول تشغيل: لغة الهاتف إذا عنا ياها = بلا سؤال. وإلا تخمين من البلد = القائمة بتنفتح بهاللغة ومعلّمة. وإلا القائمة بالإنجليزي
  let langGuess = false;
  if (S.set.lp === 0) {
    const d = deviceLang();
    if (d && d.sure) { S.set.lang = d.c; S.set.lp = 1; save(); }
    else if (d) { S.set.lang = d.c; langGuess = true; }
  }
  applyI18n(); applyTheme(); applyStyle();
  // أول تشغيل: اللغة قبل أي شي (هدية الدخول، نوافذ الرئيسية، رابط هدية)
  const boot = () => { show('home'); nfBoot(); checkGift(); setTimeout(trendRefresh, 1500); };
  if (S.set.lp === 0) langPick(true, boot, langGuess); else boot();
  window.addEventListener('hashchange', checkGift);
})();
