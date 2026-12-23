/* سهام — عامل الخدمة (PWA): اللعب بدون إنترنت
 * رقم النسخة بيجي من رابط التسجيل sw.js?v=… (SIHAM_VERSION في index.html — ما في رقم تاني هون يتغيّر).
 * نسخة جديدة = رابط تسجيل جديد = عامل جديد بكاش جديد، والكاش القديم بينمسح أول ما يتفعّل.
 * - فتح الصفحة: من الشبكة أولاً (فالإصدار الجديد بيوصل من أول تشغيل)، ومن الكاش إذا ما في إنترنت
 * - js / css / fonts / img: من الكاش فوراً، ونسخة الكاش بتتجدد بالخلفية
 * - daily/ (خرائط الترند، بتتغير كل يوم): من الشبكة أولاً
 * - أي شي تاني (Firebase و Google وكل موقع خارجي، وملف APK): ما منلمسه وما منخزّنه
 */
'use strict';
const VERSION = new URL(self.location.href).searchParams.get('v') || '0';
const CACHE = 'siham-' + VERSION;
const ROOT = new URL('./', self.location.href).pathname;   // مجلد اللعبة، مثلاً /siham-game/
const HOME = './';                                          // مفتاح الصفحة الرئيسية بالكاش

// هيكل اللعبة: بينحفظ كله عند التثبيت حتى تشتغل بلا إنترنت من ثاني تشغيل.
// ملف CSS أو JS جديد بـ index.html لازم ينضاف هون كمان (صور img/hd و daily/ بتنحفظ لما تنعرض أول مرة)
const SHELL = [HOME].concat(
  ['css/style.css', 'css/holiday.css',
    'js/i18n.js', 'js/langs.js', 'js/pictures.js', 'js/trend.js', 'js/generator.js', 'js/sfx-data.js', 'js/audio.js', 'js/holiday.js', 'js/story.js',
    'js/engine.js', 'js/vendor/fb-app.js', 'js/vendor/fb-auth.js', 'js/cloud.js', 'js/app.js'].map(f => f + '?v=' + VERSION),
  ['fonts/baloo-ar.woff2', 'fonts/baloo-lat.woff2', 'fonts/lalezar-ar.woff2', 'fonts/lalezar-lat.woff2',
    'img/bg-day.jpg', 'img/bg-night.jpg', 'img/bg-day-ny.jpg', 'img/bg-night-ny.jpg',
    'img/bg-day-blur.jpg', 'img/bg-night-blur.jpg', 'img/bg-day-ny-blur.jpg', 'img/bg-night-ny-blur.jpg', 'img/chest-closed.webp', 'img/chest-open.webp']);

self.addEventListener('install', e => {
  // no-cache: نسأل السيرفر دائماً، حتى ما يدخل الكاش الجديد ملف قديم من كاش المتصفح
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('siham-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const store = (key, res) => caches.open(CACHE).then(c => c.put(key, res));

/** من الشبكة أولاً؛ إذا فشلت (بلا إنترنت) من الكاش. key: المفتاح يلي بتنحفظ تحته */
function networkFirst(e, key, init) {
  return fetch(e.request, init)
    .then(res => { if (res.status === 200) e.waitUntil(store(key, res.clone())); return res; })
    .catch(() => caches.open(CACHE).then(c => c.match(key)).then(hit => hit || Response.error()));
}

/** ملف بنسخة (…?v=) ما بيتجدد بالكاش إلا إذا جاي من نفس النشر يلي جايه منه الصفحة المحفوظة: GitHub Pages بيتجاهل ?v=
 *  وبيعطي كل ملفات النشر الواحد نفس Last-Modified. هيك صفحة قديمة بالكاش ما بتلاقي حالها مع سكربت إصدار أجدد
 *  (فتح اللعبة خلال دقائق النشر، وبعدها تشغيل بلا إنترنت = لعبة ما بتبلّش) */
function sameDeploy(c, req, res) {
  if (!new URL(req.url).searchParams.has('v')) return Promise.resolve(true);
  return c.match(HOME).then(home => {
    const a = home && home.headers.get('last-modified'), b = res.headers.get('last-modified');
    return !a || !b || a === b;
  });
}

/** من الكاش فوراً إذا موجود، والشبكة بتجدد نسخة الكاش للمرة الجاية */
function staleWhileRevalidate(e) {
  return caches.open(CACHE).then(c => c.match(e.request).then(hit => {
    const fresh = fetch(e.request);
    if (!hit) return fresh.then(res => { if (res.status === 200) e.waitUntil(c.put(e.request, res.clone())); return res; });
    e.waitUntil(fresh.then(res => (res.status === 200 ? sameDeploy(c, e.request, res).then(ok => (ok ? c.put(e.request, res) : null)) : null)).catch(() => { /* بلا إنترنت: نسخة الكاش بتكفي */ }));
    return hit;
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return;
  const path = url.pathname.slice(ROOT.length);
  if (req.mode === 'navigate' && (path === '' || path.endsWith('.html'))) {
    // صفحات اللعبة بس (تنزيل siham.apk كمان "تنقّل"، وما منلمسه). الرئيسية إلها مفتاح واحد مهما كان الرابط (./ أو index.html أو مع ?…)
    e.respondWith(networkFirst(e, path === '' || path === 'index.html' ? HOME : url.pathname, { cache: 'no-cache' }));
  } else if (path.startsWith('daily/')) {
    e.respondWith(networkFirst(e, req));
  } else if (/^(js|css|fonts|img)\//.test(path)) {
    e.respondWith(staleWhileRevalidate(e));
  }
});
