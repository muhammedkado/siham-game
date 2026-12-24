/* سهام — محرك اللعبة: الرسم، اللمس، التكبير، الحركة */
(function (root) {
  'use strict';
  const DIRS = root.Gen.DIRS;
  const LINE = 0.16;          // سماكة خط السهم (بوحدة الخانة)


  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const HOT = ['#3b82f6', '#9b5de5', '#ff7a1a'];   // ألوان الأسهم أثناء السلسلة
  const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  // العناصر الخاصة: برق (ينطلق لحاله) وقنبلة (نايمة / مشتعلة / عالآخر / منفجرة)
  const ZAP = '#ffc400';
  // أبيض بحافة كهرمانية: بيتميّز عن كل ستايلات الأسهم (حتى الذهبي والحلوى يلي فيهم أصفر)
  let LOOK0 = 1; try { const q = /[?&]look=(\d)/.exec(location.search), k = q ? q[1] : localStorage.getItem('siham.look'); if (k != null && k !== '') LOOK0 = +k === 2 ? 2 : 1; if (q) localStorage.setItem('siham.look', LOOK0); } catch (e) {}
  const BOLT_C = { b: '#fffdf2', e: '#f59e0b', h: '#ffffff' }, BOLT_GLOW = '#ffc400', BOLT_INK = '#f59e0b';
  const BOMB_C = { b: '#5b5f7a', e: '#23253a', h: '#b9bdd6' }, BOMB_LIT = { b: '#be123c', e: '#4c0519', h: '#ffb3c1' };
  const BOMB_HOT = { b: '#ff5a6e', e: '#7f1028', h: '#ffe4e8' }, BURNT_C = { b: '#8d91a3', e: '#4a4d5c', h: '#c9ccd8' };
  // سهم الهدية (ثيم رأس السنة، js/holiday.js): بلونه العادي + شريطة ذهبية وعلبة ذهبية عالذيل (الأحمر = خطر باللعبة)
  const isGift = a => a.kind === 'gift', realKind = a => a.kind && a.kind !== 'gift';
  // السهم الخارق (v3.20): بينطلق ولو طريقه مسدود، وبيكسّر كل سهم على خط سيره
  const SUPER = '#ff6a00', SUPER_C = { b: '#ff7a1a', e: '#b02a00', h: '#ffe08a' }, FIRE = ['#ffffff', '#ffe08a', '#ffc233', '#ff8a00', '#ff4d00'];
  const WIND = 0.34;   // ثواني الشحن قبل الانطلاق
  const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const darkOf = c => { const m = /#([0-9a-f]{6})/i.exec(c || ''); if (!m) return false; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 90; };
  const BULBS = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff'];
  const BOLT_GLYPH = [[13.5, 1.5], [4, 13.5], [10.5, 13.5], [9.5, 22.5], [20, 9.5], [13.2, 9.5]];

  class Engine {
    constructor(canvas, hooks) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.h = hooks || {};
      this.dpr = 1; this.cw = 1; this.ch = 1;
      this.view = { s: 20, ox: 0, oy: 0 };
      this.fitS = 20;
      this.anims = [];
      this.raf = 0;
      this.last = 0;
      this.pointers = new Map();
      this.gesture = null;
      this.theme = { bg: '#fff', cell: '#eef1f8', ink: '#1f2544', accent: '#3b82f6', danger: '#ef4444', ok: '#10b981' };
      this.L = null;
      this.look = LOOK0;
      this._bind();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
      if (ro) ro.observe(canvas.parentElement); else root.addEventListener('resize', () => this.resize());
    }

    setTheme(t) { this.theme = Object.assign({}, this.theme, t); this.kick(); }

    // ——— تحميل مرحلة ———
    load(level, opts) {
      opts = opts || {};
      this.L = level;
      this.hd = null; this.hdBmp = null; this.hdA = 0; this.wonT = 0; this.hdSweep = false; this.asm = 0; this._F = this._Z = null; this._job = false;   // asm: تجميع اللوحة بعد الفوز، _F/_Z: صور الرقعة الثابتة (كاملة / مكبّرة). النسخة الناعمة (HD) اللي تظهر بعد الفوز
      const W = this.W = level.W, H = this.H = level.H;
      this.occ = new Int32Array(W * H).fill(-1);
      this.arrows = level.arrows.map(a => {
        const pts = a.cells.map(c => [(c % W) + 0.5, ((c / W) | 0) + 0.5]);
        return { id: a.id, cells: a.cells, dir: a.dir, pts, alive: true, busy: false, cols: a.cells.map(c => level.color[c] || '#8890a0'),
          kind: a.kind || null, lit: false, fuse: 0, boom: false };
      });
      this.bombs = this.arrows.filter(a => a.kind === 'bomb');
      this.autoQ = []; this.zapN = 0;
      const sp = level.spec || {};
      this.fuseP = { K: sp.fuseK || 5, SL: sp.fuseSlack || 1.6, EX: sp.fuseExtra == null ? 4 : sp.fuseExtra };
      for (const a of this.arrows) for (const c of a.cells) this.occ[c] = a.id;
      if (!level.art && !level.gem && (!opts || opts.gift !== false) && root.Holiday && root.Holiday.season()) { // ثيم رأس السنة: سهم واحد بيصير هدية (مش باليومي ولا قبل المرحلة 5)
        // سهم وراه 3–15 سهم: مش ببلاش من أول حركة، ومش مدفون بآخر الرقعة. وإلا الأقرب لهالمدى
        let best = -1, bestD = Infinity, tries = 0;
        for (const id of root.Holiday.giftIds(this.arrows, W, H)) {
          const k = this._ancestors(this.arrows[id]).size, d = k < 3 ? 3 - k : k > 15 ? k - 15 : 0;
          if (d < bestD) { bestD = d; best = id; }
          if (!d || ++tries >= 60) break;
        }
        if (best >= 0) this.arrows[best].kind = 'gift';
      }
      this.reveal = new Float32Array(W * H);
      this.target = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) {
        if (level.mask[i] && this.occ[i] < 0) { this.reveal[i] = 0; this.target[i] = 0; }
      }
      // الخانات اليتيمة (بدون أسهم) بالوضع العادي: كل وحدة "تابعة" لأقرب سهم وتنكشف لما يطلع،
      // أو لما يمرّ رأس سهم فوقها وهو طالع
      this.orphan = new Uint8Array(W * H);
      // كشف الغطاء: اتجاه الكشف لكل خانة (0 = بلا اتجاه: كشف الفوز القديم)، واتجاه/بُعد الخانات اليتيمة عن سهمها
      this.rdir = new Uint8Array(W * H); this.odir = new Uint8Array(W * H); this.odep = new Uint8Array(W * H);
      this.orphOf = this.arrows.map(() => []);
      {
        const near = new Int32Array(W * H).fill(-1), q = [];
        for (let i = 0; i < W * H; i++) if (this.occ[i] >= 0) { near[i] = this.occ[i]; q.push(i); }
        for (let h = 0; h < q.length; h++) {
          const c = q[h], x = c % W, y = (c / W) | 0;
          for (let k = 0; k < 4; k++) {
            const nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const n = ny * W + nx;
            // للرسم بس: من وين إجت الخانة اليتيمة (اتجاه + بُعد) لحتى تنكشف من جهة سهمها وبالترتيب
            if (near[n] < 0) { near[n] = near[c]; q.push(n); this.odir[n] = k + 1; this.odep[n] = Math.min(9, this.odep[c] + 1); }
          }
        }
        for (let i = 0; i < W * H; i++) if (level.mask[i] && this.occ[i] < 0) {
          this.orphan[i] = 1;
          if (near[i] >= 0) this.orphOf[near[i]].push(i); else this.target[i] = 1;
        }
      }
      // مسار شكل الرقعة وحدودها (للظل والإطار)
      this.maskPath = new Path2D();
      this.edgePath = new Path2D();
      const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && level.mask[y * W + x];
      this._bbs = []; this._colRank = null;   // مستطيل كل سهم (للرسم: ما منرسم اللي برّا الشاشة لما تكون الرقعة مكبّرة)
      for (let i = 0; i < W * H; i++) {
        if (!level.mask[i]) continue;
        const x = i % W, y = (i / W) | 0;
        // الشكل = مستطيل لكل سلسلة خانات متتالية بالسطر (بدل مستطيل لكل خانة: أخف بكتير عالجوال بالرقع الكبيرة)
        if (!m(x - 1, y)) { let x1 = x; while (m(x1 + 1, y)) x1++; this.maskPath.rect(x - 0.01, y - 0.01, x1 - x + 1.02, 1.02); }
        if (!m(x, y - 1)) { this.edgePath.moveTo(x, y); this.edgePath.lineTo(x + 1, y); }
        if (!m(x, y + 1)) { this.edgePath.moveTo(x, y + 1); this.edgePath.lineTo(x + 1, y + 1); }
        if (!m(x - 1, y)) { this.edgePath.moveTo(x, y); this.edgePath.lineTo(x, y + 1); }
        if (!m(x + 1, y)) { this.edgePath.moveTo(x + 1, y); this.edgePath.lineTo(x + 1, y + 1); }
      }
      this.particles = []; this.rings = []; this.sweep = null; this.popFx = null;
      this.hot = 0; this.lastExitPt = null;
      this.total = this.arrows.length;
      this.left = this.total;
      this.hearts = opts.hearts == null ? 3 : opts.hearts;
      this.zen = !!opts.zen;
      this.over = false; this.won = false; this.winT = -1; this.loseT = -1;
      this.hint = null; this.lens = null; this.lensArmed = false; this.trace = null;
      this.superArmed = false; this.aim = null;
      this.freeze = 0; this.punch = null; this.dim = 0; this.white = 0;   // مشهد السهم الخارق
      this.flash = new Map(); this.shake = 0;
      this.anims = []; this.mistakes = 0; this.time = 0;
      this.resize();
      this._ignite(true);
    }

    resize() {
      const p = this.c.parentElement;
      const w = Math.max(1, p.clientWidth), h = Math.max(1, p.clientHeight);
      this.dpr = Math.min(2, root.devicePixelRatio || 1);   // 2 كافية للوضوح، و3 تضاعف شغل الجوال
      this.cw = w; this.ch = h;
      this.c.width = Math.round(w * this.dpr); this.c.height = Math.round(h * this.dpr);
      this.c.style.width = w + 'px'; this.c.style.height = h + 'px';
      this._measure();
      if (this.L) this.fit(false);
      this.kick();
    }

    // اللوحة (canvas) بتغطي الشاشة كلها، والأزرار فوقها. «الهوامش» هي المساحة يلي تحت الأزرار:
    // بالوضع العادي الرقعة بتنحط بين الشريط العلوي والأدوات (n)، ولما تكبّر بتاخد الشاشة كلها تقريباً (f)
    _measure() {
      const m = this.h.insets ? this.h.insets() : null;
      if (m && m.n) this._ins = m;
    }
    _insetsAt(s) {
      const z = { t: 0, r: 0, b: 0, l: 0 }, I = this._ins || { n: z, f: z };
      const k = clamp((s / this.fitS - 1) / 0.25, 0, 1);   // انتقال ناعم بين الوضعين أثناء التكبير
      return { t: I.n.t + (I.f.t - I.n.t) * k, r: I.n.r + (I.f.r - I.n.r) * k, b: I.n.b + (I.f.b - I.n.b) * k, l: I.n.l + (I.f.l - I.n.l) * k };
    }
    /** مركز المساحة المرئية عند تكبير s (لتوسيط سهم بالكاميرا) */
    _center(s) { const I = this._insetsAt(s); return [I.l + (this.cw - I.l - I.r) / 2, I.t + (this.ch - I.t - I.b) / 2]; }

    fit(animated) {
      if (!this.L) return;
      this._measure();
      const pad = 14, I = (this._ins || { n: { t: 0, r: 0, b: 0, l: 0 } }).n;
      const aw = Math.max(40, this.cw - I.l - I.r), ah = Math.max(40, this.ch - I.t - I.b);
      const s = Math.min((aw - pad * 2) / this.W, (ah - pad * 2) / this.H);
      this.fitS = s;
      const target = { s, ox: I.l + (aw - this.W * s) / 2, oy: I.t + (ah - this.H * s) / 2 };
      if (animated) this._animView(target); else { this.view = target; this.kick(); }
    }
    get zoomed() { return this.view.s > this.fitS * 1.03; }

    zoomAt(px, py, s) {
      const v = this.view;
      s = clamp(s, this.fitS, Math.max(this.fitS * 1.01, 64));
      const bx = (px - v.ox) / v.s, by = (py - v.oy) / v.s;
      this._animView(this._clampView({ s, ox: px - bx * s, oy: py - by * s }));
    }

    _clampView(v) {
      const bw = this.W * v.s, bh = this.H * v.s, I = this._insetsAt(v.s);
      const aw = this.cw - I.l - I.r, ah = this.ch - I.t - I.b;
      // حافة الرقعة بتقدر توصل لحد المساحة المرئية بس (ما بتنقطع تحت الأزرار ولا بتضيع برا الشاشة)
      if (bw <= aw) v.ox = I.l + (aw - bw) / 2; else v.ox = clamp(v.ox, this.cw - I.r - bw, I.l);
      if (bh <= ah) v.oy = I.t + (ah - bh) / 2; else v.oy = clamp(v.oy, this.ch - I.b - bh, I.t);
      return v;
    }

    _animView(to) {
      const from = Object.assign({}, this.view);
      this.anims = this.anims.filter(a => a.type !== 'view');
      this.anims.push({ type: 'view', from, to, t: 0, dur: 0.28 });
      this.kick();
    }

    // ——— المنطق ———
    cellXY(i) { return [i % this.W, (i / this.W) | 0]; }

    blockOf(a) {
      const h = a.cells[a.cells.length - 1];
      const [dx, dy] = DIRS[a.dir];
      let [x, y] = this.cellXY(h); x += dx; y += dy;
      let k = 1;
      while (x >= 0 && y >= 0 && x < this.W && y < this.H) {
        const o = this.occ[y * this.W + x];
        if (o >= 0 && o !== a.id) return { id: o, dist: k };
        x += dx; y += dy; k++;
      }
      return null;
    }

    freeArrows() { return this.arrows.filter(a => a.alive && !this.blockOf(a)); }

    pick(bx, by) {
      const cx = Math.floor(bx), cy = Math.floor(by);
      const ids = new Set();
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
        if (x < 0 || y < 0 || x >= this.W || y >= this.H) continue;
        const o = this.occ[y * this.W + x];
        if (o >= 0) ids.add(o);
      }
      const res = [];
      for (const id of ids) {
        const a = this.arrows[id];
        let best = Infinity;
        const p = a.pts;
        if (p.length === 1) best = Math.hypot(bx - p[0][0], by - p[0][1]);
        for (let i = 0; i < p.length - 1; i++) best = Math.min(best, segDist(bx, by, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]));
        const hd = DIRS[a.dir], hp = p[p.length - 1];
        best = Math.min(best, Math.hypot(bx - (hp[0] + hd[0] * 0.3), by - (hp[1] + hd[1] * 0.3)));
        res.push({ a, d: best });
      }
      res.sort((x, y) => x.d - y.d);
      return res;
    }

    /** لمسة على الرقعة بإحداثيات الشاشة */
    tapAt(px, py) {
      if (!this.L || this.over || this.won) return;
      const v = this.view;
      const bx = (px - v.ox) / v.s, by = (py - v.oy) / v.s;
      this._ring(bx, by, 6, 30, 0.42, this.theme.accent, 2, 0.45);
      const cand = this.pick(bx, by);
      const tol = Math.max(0.72, 16 / v.s);
      if (!cand.length || cand[0].d > tol) return;
      // حماية من اللمس الخاطئ (خيار بالإعدادات): إذا كان سهمان قريبين جداً والرقعة صغيرة، نكبّر بدل المخاطرة بقلب.
      // لما الخيار مطفي ما في تكبير تلقائي أبداً، مهما كانت الرقعة كبيرة: اللمسة بتروح لأقرب سهم
      if (this.safeTap !== false && v.s < 26 && cand.length > 1 && (cand[1].d - cand[0].d) < 0.28 && !this.lensArmed) {
        this.zoomAt(px, py, 40);
        if (this.h.onAutoZoom) this.h.onAutoZoom();
        return;
      }
      this.tapArrow(cand[0].a.id);
    }

    tapArrow(id) {
      const a = this.arrows[id];
      if (!a || !a.alive || this.over || this.won) return;
      const block = this.blockOf(a);
      if (this.lensArmed) {
        this.lensArmed = false;
        this.lens = { id, block, t: 2.6 };
        if (this.h.onLens) this.h.onLens(!block);
        this.kick();
        return;
      }
      if (this.hint && this.hint.id === id) this.hint = null;
      if (this.lens) this.lens = null;
      if (!block) this._exit(a);                       // طريقه فاضي: بيطلع عادي، والضربة الخارقة بتضل جاهزة
      else if (this.superArmed) this._super(a);
      else this._bump(a, block);
    }

    // ——— السهم الخارق ———
    armSuper(on) { this.superArmed = !!on; this.aim = null; this.kick(); }

    /** الأسهم الموجودة على خط سير السهم لحد حافة الرقعة، بالترتيب: [{a, dist}] */
    lineOf(a) {
      const out = [], seen = new Set([a.id]), h = a.cells[a.cells.length - 1], [dx, dy] = DIRS[a.dir];
      let [x, y] = this.cellXY(h), k = 1;
      for (x += dx, y += dy; x >= 0 && y >= 0 && x < this.W && y < this.H; x += dx, y += dy, k++) {
        const o = this.occ[y * this.W + x];
        if (o >= 0 && !seen.has(o)) { seen.add(o); out.push({ a: this.arrows[o], dist: k }); }
      }
      return out;
    }

    /** بيشيل كل يلي على الخط (بالمنطق فوراً، وبالرسم لما يوصلهم الراس) وبعدين بيطلع السهم نفسه.
     *  شيل الأسهم بيفتح طرقات بس، فالرقعة بتضل قابلة للحل دائماً */
    _super(a) {
      const line = this.lineOf(a), hit = new Set(line.map(o => o.a.id)), info = { smash: line.length, bombs: 0, gift: false };
      this.superArmed = false; this.aim = null;
      // سهم لسا راجع من اصطدام: منوقف حركته كي ما ينرسم مرتين
      this.anims = this.anims.filter(an => {
        if (an.type !== 'bump' || (an.a !== a && !hit.has(an.a.id))) return true;
        an.a.busy = false;
        if (!an.hit && this.h.onMistake) this.h.onMistake(this.hearts);
        return false;
      });
      line.forEach((o, i) => {
        const b = o.a;
        b.alive = false; this.left--;
        for (const c of b.cells) this.occ[c] = -1;
        if (b.kind === 'bomb' && b.lit && b.fuse > 0) info.bombs++;
        b.fuse = 0;
        if (b.kind === 'gift') info.gift = true;
        this.anims.push({ type: 'smash', a: b, E: b.pts, n: b.pts.length - 1, t: 0, at: 0, dur: 9, i, dist: o.dist, k: line.length, side: i % 2 ? 1 : -1 });
      });
      this.autoQ = this.autoQ.filter(q => !hit.has(q.id));
      this._exit(a, false, info);
    }

    /** لحظة وصول الراس لسهم على خطه: بينكسر وبتنكشف خاناته */
    _smashHit(an) {
      const b = an.a, s = this.view.s, d = b.dir + 1;
      an.hit = true;
      for (const c of b.cells) { this.target[c] = 1; if (!this.rdir[c]) this.rdir[c] = d; }
      for (const c of this.orphOf[b.id] || []) { this.target[c] = 1; if (!this.rdir[c]) this.rdir[c] = this.odir[c] || d; }
      const p = an.p0, cols = b.cells.map(c => this.L.color[c]).filter(Boolean);
      if (!RM) this._shatter(an, cols);
      const pc = cols.concat('#ffffff', '#ffd166', SUPER), m = an.k > 14 ? 5 : an.k > 8 ? 8 : 13;
      for (let i = 0; i < m; i++) {
        const q = Math.random() * Math.PI * 2, sp = (110 + Math.random() * 280) / s, life = 0.35 + Math.random() * 0.45;
        this.particles.push({ kind: i % 3 ? 'spark' : 'star', x: p[0], y: p[1], vx: Math.cos(q) * sp + an.dx * 70 / s, vy: Math.sin(q) * sp + an.dy * 70 / s, drag: 3.4, g: 90 / s,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, s: (2.2 + Math.random() * 4) / s, life, life0: life, c: pc[(Math.random() * pc.length) | 0] });
      }
      // خط طويل: حلقة لكل ضربة تانية، كي ما تتراكم فوق بعض
      if (an.k <= 8 || an.i % 2 === 0) this._ring(p[0], p[1], 5, 46, an.k > 8 ? 0.26 : 0.34, '#ffffff', 7, 0.95);
      if (an.k <= 8) this._ring(p[0], p[1], 3, 30, 0.4, SUPER, 5, 0.9);
      const up = this.anims.find(x => x.sup && !x.burst);
      if (up) { up.cnt = (up.cnt || 0) + 1; up.cntT = this.time; }
      if (!RM) {
        // وقفة خاطفة بكل ضربة (أول الضربات أقوى)، ودفشة للرقعة باتجاه السهم
        this.freeze = Math.max(this.freeze, an.i < 4 ? 0.05 : an.i < 9 ? 0.025 : 0);
        this.punch = { x: an.dx * 4, y: an.dy * 4, t: 0 };
        this.shake = Math.max(this.shake, 0.14);
      }
      if (this.h.onSmash) this.h.onSmash(an.i, an.k);
    }

    /** بيقسم السهم لقطع بألوان الصورة، كل قطعة بتطير لحالها (الموقع بينحسب من الوقت بـ _drawSmash) */
    _shatter(an, cols) {
      const a = an.a, P = a.pts, n = P.length, s = this.view.s, max = an.k > 8 ? 4 : 7, step = Math.max(1, Math.ceil(n / max));
      an.bits = [];
      // القطع بألوان الرسمة نفسها، مع كم قطعة برتقالية مشتعلة
      const own = i => cols[i % (cols.length || 1)];
      for (let i = 0; i < n; i += step) {
        const j = Math.min(n - 1, i + step), head = i + step >= n;
        let seg = P.slice(i, j + 1);
        if (seg.length < 2) { const [dx, dy] = DIRS[a.dir], q = seg[0]; seg = [[q[0] - dx * 0.4, q[1] - dy * 0.4], q]; }
        const m = seg[seg.length >> 1], f = 60 + Math.random() * 150, w = (Math.random() < 0.5 ? -1 : 1) * (70 + Math.random() * 170);
        an.bits.push({ m, pts: seg.map(q => [q[0] - m[0], q[1] - m[1]]), head, c: an.bits.length % 3 === 2 ? '#ff8a00' : own(i) || SUPER,
          vx: (an.dx * f - an.dy * w) / s, vy: (an.dy * f + an.dx * w) / s, vr: (Math.random() - 0.5) * 16 });
      }
    }

    /** نهاية الشحن: السهم بينفجر من مكانه */
    _superGo(an) {
      an.gone = true;
      const [dx, dy] = DIRS[an.a.dir], p = an.a.pts[an.a.pts.length - 1], s = this.view.s;
      this._ring(p[0], p[1], 8, 130, 0.55, SUPER, 10, 0.9); this._ring(p[0], p[1], 4, 80, 0.42, '#ffe08a', 7, 0.95); this._ring(p[0], p[1], 2, 44, 0.3, '#ffffff', 6, 1);
      if (!RM) {
        this.white = 0.3; this.punch = { x: -dx * 9, y: -dy * 9, t: 0 }; this.shake = Math.max(this.shake, 0.2);
        const back = Math.atan2(-dy, -dx);
        for (let i = 0; i < 22; i++) {
          const q = back + (Math.random() - 0.5) * 1.5, sp = (150 + Math.random() * 330) / s, life = 0.3 + Math.random() * 0.4;
          this.particles.push({ kind: i % 4 ? 'spark' : 'star', x: p[0], y: p[1], vx: Math.cos(q) * sp, vy: Math.sin(q) * sp, drag: 3.6, g: 0, rot: Math.random() * 6, vr: 6,
            s: (2.5 + Math.random() * 4.5) / s, life, life0: life, c: FIRE[i % FIRE.length] });
        }
      }
      if (this.h.onSuperGo) this.h.onSuperGo();
    }

    /** السهم وصل للحافة: الانفجار الأخير */
    _superEnd(an) {
      const [dx, dy] = DIRS[an.a.dir], hp = an.a.pts[an.a.pts.length - 1], x = hp[0] + dx * an.edgeU, y = hp[1] + dy * an.edgeU, s = this.view.s, k = an.sup.smash;
      const n = RM ? 12 : 26 + Math.min(18, k * 3), pc = FIRE.concat(an.cols.slice(0, 6));
      for (let i = 0; i < n; i++) {
        const q = (i / n) * Math.PI * 2 + Math.random() * 0.3, sp = (150 + Math.random() * 330) / s, life = 0.5 + Math.random() * 0.55;
        this.particles.push({ kind: i % 3 ? 'spark' : 'star', x, y, vx: Math.cos(q) * sp, vy: Math.sin(q) * sp, drag: 2.8, g: 110 / s, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
          s: (3 + Math.random() * 5) / s, life, life0: life, c: pc[i % pc.length] });
      }
      this._ring(x, y, 10, 190, 0.7, SUPER, 12, 0.85); this._ring(x, y, 6, 120, 0.55, '#ffd166', 8, 0.9); this._ring(x, y, 3, 64, 0.4, '#ffffff', 7, 1);
      if (!RM) {
        this.white = 0.22; this.punch = { x: dx * 11, y: dy * 11, t: 0 }; this.shake = Math.max(this.shake, 0.3);
        this.popFx = { t: 0, dur: 0.4, amp: 0.02 + Math.min(6, k) * 0.003 };
      }
      if (this.h.onSuperEnd) this.h.onSuperEnd(k);
    }

    /** كل الأسهم يلي لازم تطلع قبل هالسهم (يلي عطريقه، ويلي عطريقهم، وهكذا) */
    _ancestors(a) {
      const W = this.W, H = this.H, out = new Set(), st = [a];
      while (st.length) {
        const x = st.pop(), h = x.cells[x.cells.length - 1], [dx, dy] = DIRS[x.dir];
        for (let cx = h % W + dx, cy = ((h / W) | 0) + dy; cx >= 0 && cy >= 0 && cx < W && cy < H; cx += dx, cy += dy) {
          const o = this.occ[cy * W + cx];
          if (o >= 0 && o !== x.id && o !== a.id && !out.has(o)) { out.add(o); st.push(this.arrows[o]); }
        }
      }
      return out;
    }

    /** القنبلة النايمة بتشتعل لما يضل قدامها K أسهم أو أقل. العدّاد بيكفي دائماً للحل المثالي:
     *  (كل يلي لازم يطلع قبلها وقبل القنابل المشتعلة + القنابل نفسها) × هامش + زيادة. */
    _ignite(start) {
      if (!this.bombs.length || this.over || this.won) return;
      const P = this.fuseP;
      for (const b of this.bombs) {
        if (!b.alive || b.lit || b.boom) continue;
        const A = this._ancestors(b);
        if (A.size > P.K) continue;
        const U = new Set(A); U.add(b.id);
        for (const o of this.bombs) if (o !== b && o.alive && o.lit && o.fuse > 0) { this._ancestors(o).forEach(x => U.add(x)); U.add(o.id); }
        b.lit = true; b.fuse = Math.ceil(U.size * P.SL) + P.EX;
        if (!start) { const p = b.pts[(b.pts.length - 1) >> 1]; this._ring(p[0], p[1], 10, 80, 0.7, '#ff4d67', 4, 0.9); this._ring(p[0], p[1], 6, 46, 0.5, '#ffffff', 3, 0.7); }
        if (this.h.onIgnite) this.h.onIgnite(b, !!start);
      }
    }

    /** أسهم البرق يلي فضي طريقها بتنحط بالدور وبتنطلق لحالها ورا بعض */
    _scanBolts() {
      if (this.over || this.won) return;
      for (const a of this.arrows) {
        if (!a.alive || a.kind !== 'bolt' || a.busy || this.autoQ.some(q => q.id === a.id)) continue;
        if (!this.blockOf(a)) this.autoQ.push({ id: a.id, t: 0.26 + this.autoQ.length * 0.1 });
      }
    }

    _explode(b) {
      b.fuse = 0; b.boom = true;       // انفجرت: بتضل سهم عادي "محروق" وبتطلع متل غيرها
      if (!this.zen) this.hearts = Math.max(0, this.hearts - 1);
      this.mistakes++;
      this.flash.set(b.id, 0.9); this.shake = 0.42;
      const p = b.pts[(b.pts.length - 1) >> 1], s = this.view.s;
      const cols = ['#ff4d67', '#ff9f1c', '#ffd166', '#2b2d42', '#ffffff'];
      for (let i = 0; i < 30; i++) {
        const an = (i / 30) * Math.PI * 2 + Math.random() * 0.4, spd = (140 + Math.random() * 220) / s, life = 0.5 + Math.random() * 0.5;
        this.particles.push({ kind: i % 4 ? 'spark' : 'star', x: p[0], y: p[1], vx: Math.cos(an) * spd, vy: Math.sin(an) * spd, drag: 3, g: 30 / s,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, s: (2.5 + Math.random() * 4) / s, life, life0: life, c: cols[i % cols.length] });
      }
      this._ring(p[0], p[1], 8, 120, 0.6, '#ff4d67', 6, 0.9);
      this._ring(p[0], p[1], 4, 70, 0.45, '#ffd166', 4, 0.8);
      if (this.hearts <= 0 && !this.zen) this.over = true;
      if (this.h.onBomb) this.h.onBomb(this.hearts, b);
    }

    /** auto = سهم برق انطلق لحاله (ما بينحسب حركة على عدّاد القنابل) */
    _exit(a, auto, sup) {
      a.alive = false;
      for (const c of a.cells) this.occ[c] = -1;
      this.left--;
      if (this.autoQ.length) this.autoQ = this.autoQ.filter(q => q.id !== a.id);
      const [dx, dy] = DIRS[a.dir];
      const hp = a.pts[a.pts.length - 1];
      // مسافة الخروج: حتى يغادر الذيل حدود الرقعة
      let toEdge = a.dir === 0 ? this.W - hp[0] : a.dir === 2 ? hp[0] : a.dir === 1 ? this.H - hp[1] : hp[1];
      const n = a.pts.length - 1;
      const dist = Math.ceil(toEdge) + n + 2;
      const E = a.pts.slice();
      for (let k = 1; k <= dist + 1; k++) E.push([hp[0] + dx * k, hp[1] + dy * k]);
      const dur = sup ? clamp(0.42 + dist * 0.02, 0.5, 1) : clamp(0.28 + dist * 0.016, 0.34, 0.85);
      const cols = a.cells.map(c => this.L.color[c]).filter(Boolean);
      this.lastExitPt = hp;
      const an = { type: 'exit', a, E, n, dist, t: 0, dur, revealed: 0, edgeU: toEdge, cols, hot: 0, zap: !!auto, sup: sup || null };
      this.anims.push(an);
      if (sup) {
        // وقت وصول الراس لكل سهم على الخط (عكس معادلة الحركة: u = dist × (0.3p + 0.7p²))
        for (const sm of this.anims) if (sm.type === 'smash' && !sm.at) {
          const p = (Math.sqrt(0.09 + 2.8 * Math.min(1, Math.max(0, sm.dist - 0.6) / dist)) - 0.3) / 1.4;
          sm.at = Math.max(0.001, p * dur); sm.dur = sm.at + (RM ? 0.16 : 0.62); sm.t = RM ? 0 : -WIND;
          sm.p0 = [hp[0] + dx * sm.dist, hp[1] + dy * sm.dist]; sm.dx = dx; sm.dy = dy;
        }
        if (!RM) {
          an.t = -WIND;
          // شرارات بتنسحب لعند الراس وقت الشحن
          const s = this.view.s;
          for (let i = 0; i < 20; i++) {
            const q = (i / 20) * Math.PI * 2 + Math.random() * 0.3, r = (46 + Math.random() * 50) / s, life = WIND * (0.7 + Math.random() * 0.3);
            this.particles.push({ kind: 'spark', x: hp[0] + Math.cos(q) * r, y: hp[1] + Math.sin(q) * r, vx: -Math.cos(q) * r / life, vy: -Math.sin(q) * r / life, drag: 0, g: 0, rot: 0, vr: 0,
              s: (2.2 + Math.random() * 2.6) / s, life, life0: life, c: FIRE[1 + i % 4] });
          }
        }
      }
      if (auto) this._ring(hp[0], hp[1], 6, 44, 0.4, ZAP, 4, 0.9);
      // القنابل: القنبلة يلي طلعت قبل الصفر تفكّكت، وكل حركة من اللاعب بتنقّص عدّاد الباقي
      let defused = 0;
      if (a.kind === 'bomb' && a.lit && a.fuse > 0) { defused = a.fuse; a.fuse = 0; }
      if (!auto) for (const b of this.bombs) if (b.alive && b.lit && b.fuse > 0 && --b.fuse === 0) this._explode(b);
      this.zapN = auto ? this.zapN + 1 : 0;
      if (this.h.onExit) this.h.onExit(this.left, this.total, { auto: !!auto, chain: this.zapN, defused, bomb: a.kind === 'bomb', gift: a.kind === 'gift' || !!(sup && sup.gift), smash: sup ? sup.smash : 0, smashBombs: sup ? sup.bombs : 0 });
      an.hot = this.hot;   // التطبيق يحدّث مستوى السلسلة داخل onExit
      this._ignite(false);
      const q0 = this.autoQ.length;
      this._scanBolts();
      if (sup) for (const q of this.autoQ.slice(q0)) q.t += an.dur - an.t;   // البرق يلي انفتح طريقه بيستنى المشهد يخلص
      this.kick();
    }

    _bump(a, block) {
      a.busy = true;
      const [dx, dy] = DIRS[a.dir];
      const hp = a.pts[a.pts.length - 1];
      const E = a.pts.slice();
      for (let k = 1; k <= block.dist + 1; k++) E.push([hp[0] + dx * k, hp[1] + dy * k]);
      const m = block.dist - 1 + 0.32;
      this.anims.push({ type: 'bump', a, E, n: a.pts.length - 1, m, t: 0, dur: clamp(0.3 + m * 0.03, 0.32, 0.6), hit: false, block });
      if (!this.zen) this.hearts = Math.max(0, this.hearts - 1);
      this.mistakes++;
      if (this.hearts <= 0 && !this.zen) this.over = true;
      this.kick();
    }

    addHearts(n) { this.hearts += n; this.over = false; this.loseT = -1; this._ignite(false); this._scanBolts(); this.kick(); }

    /** أقرب قنبلة مشتعلة للانفجار (أو null) */
    urgentBomb() {
      let best = null;
      for (const b of this.bombs) if (b.alive && b.lit && b.fuse > 0 && (!best || b.fuse < best.fuse)) best = b;
      return best;
    }

    /** الأسهم الحرة يلي بتقرّب القنبلة من الطلوع (أو القنبلة نفسها إذا صار طريقها فاضي) */
    bombMoves(b) {
      const A = this._ancestors(b);
      return this.freeArrows().filter(a => !a.busy && (a === b || A.has(a.id)));
    }

    /** ينقل الكاميرا لسهم (زر القنبلة بالشريط العلوي) */
    focusArrow(id) {
      const a = this.arrows[id];
      if (!a || !a.alive) return;
      const p = a.pts[(a.pts.length - 1) >> 1];
      const s = this.fitS >= 20 ? this.view.s : Math.max(this.view.s, 30);
      const [cx, cy] = this._center(s);
      if (s > this.fitS * 1.03) this._animView(this._clampView({ s, ox: cx - p[0] * s, oy: cy - p[1] * s }));
      this._ring(p[0], p[1], 10, 70, 0.7, '#ff4d67', 4, 0.9);
    }

    // ——— حفظ المرحلة والرجوع لها ———
    snapshot() {
      const gone = [], fuse = {};
      for (const a of this.arrows) if (!a.alive) gone.push(a.id);
      for (const b of this.bombs) fuse[b.id] = [b.lit ? 1 : 0, b.fuse, b.boom ? 1 : 0];
      return { gone, fuse, hearts: this.hearts, mistakes: this.mistakes };
    }
    restore(st) {
      const W = this.W, H = this.H, gone = new Set(st.gone || []);
      for (const a of this.arrows) {
        if (!gone.has(a.id)) continue;
        a.alive = false; this.left--;
        for (const c of a.cells) { this.occ[c] = -1; this.target[c] = 1; }
        for (const c of this.orphOf[a.id] || []) this.target[c] = 1;
        const h = a.cells[a.cells.length - 1], [dx, dy] = DIRS[a.dir];
        for (let x = h % W + dx, y = ((h / W) | 0) + dy; x >= 0 && y >= 0 && x < W && y < H; x += dx, y += dy) if (this.orphan[y * W + x]) this.target[y * W + x] = 1;
      }
      for (const b of this.bombs) { const f = st.fuse && st.fuse[b.id]; if (f) { b.lit = !!f[0]; b.fuse = f[1] | 0; b.boom = !!f[2]; } }
      this.reveal.set(this.target);
      this.hearts = st.hearts; this.mistakes = st.mistakes || 0;
      if (this.hearts <= 0 && !this.zen) this.over = true;
      this._ignite(true); this._scanBolts();
      this.kick();
    }

    useHint() {
      let free = this.freeArrows().filter(a => !a.busy);
      if (!free.length) return false;
      const ub = this.urgentBomb();
      if (ub) { const bm = this.bombMoves(ub); if (bm.length) free = bm; }
      // نفضّل السهم الذي يحرّر أكبر عدد من الأسهم الأخرى
      let best = free[0], bestScore = -1;
      for (const a of free) {
        let score = 0;
        for (const b of this.arrows) {
          if (!b.alive || b === a) continue;
          const bl = this.blockOf(b);
          if (bl && bl.id === a.id) score++;
        }
        if (score > bestScore) { bestScore = score; best = a; }
      }
      this.hint = { id: best.id, t: 14, t0: this.time };
      // إذا كانت الرقعة مكبّرة ننقل الكاميرا للسهم
      if (this.zoomed) {
        const p = best.pts[best.pts.length - 1];
        const v = this.view, [cx, cy] = this._center(v.s);
        this._animView(this._clampView({ s: v.s, ox: cx - p[0] * v.s, oy: cy - p[1] * v.s }));
      }
      this.kick();
      return true;
    }

    armLens(on) { this.lensArmed = on; this.kick(); }

    // ——— حلقة الرسم ———
    kick() { if (!this.raf) this.raf = requestAnimationFrame(t => this._frame(t)); }

    _frame(t) {
      this.raf = 0;
      const raw = this.last ? (t - this.last) / 1000 : 0.016;
      let dt = Math.min(0.05, raw);
      // بعد رسمة بطيئة للستايل: ساعة الستايل بتلحق الوقت الحقيقي، بس أي حركة جديدة (انطلاق سهم بعد كبسة) بتبلّش بفريم واحد، بلا قفزة
      if (this._styleWait) { dt = Math.min(dt, 1 / 60); this.time += Math.max(0, Math.min(0.2, raw) - dt); }
      this.last = t;
      const busy = this._step(dt);
      this._draw();
      // وضع التركيز: لما الرقعة مكبّرة اللعبة بتخبّي الأدوات (مع فرق صغير بين الدخول والخروج لحتى ما ترجف)
      if (this.L) {
        const r = this.view.s / this.fitS, f = this._focus ? r > 1.03 : r > 1.08;
        if (f !== !!this._focus) { this._focus = f; if (this.h.onFocus) this.h.onFocus(f); }
      }
      if (busy || this._job) { this._styleWait = false; this.kick(); }
      else if (this._styleAnim) { this._styleWait = true; if (!this._styleT) this._styleT = setTimeout(() => { this._styleT = 0; this.kick(); }, 60); }
      else { this._styleWait = false; this.last = 0; }
    }

    _step(dt) {
      this._styleAnim = false;
      if (!this.L) return false;
      this.time += dt;
      let busy = false, rescan = false;
      const keep = [];
      // وقفة خاطفة (ضربات السهم الخارق): الحركات بتبطّئ لحظة، والشرارات بتكمّل
      let da = dt;
      if (this.freeze > 0) { this.freeze = Math.max(0, this.freeze - dt); da = dt * 0.12; busy = true; }
      for (const an of this.anims) {
        an.t += da;
        const p = clamp(an.t / an.dur, 0, 1);
        if (an.sup) { if (!an.gone && an.t >= 0) this._superGo(an); if (an.gone && !an.burst && !RM) this._embers(an, dt); }
        if (an.type === 'view') {
          const e = easeOut(p);
          this.view = { s: an.from.s + (an.to.s - an.from.s) * e, ox: an.from.ox + (an.to.ox - an.from.ox) * e, oy: an.from.oy + (an.to.oy - an.from.oy) * e };
        } else if (an.type === 'exit') {
          const u = an.dist * (0.3 * p + 0.7 * p * p);
          an.u = u;
          while (an.revealed <= an.n && u > an.revealed + 0.35) {
            this.target[an.a.cells[an.revealed]] = 1;
            // اتجاه الكشف = اتجاه مسار السهم عند هالخانة (الذيل بيلفّ مع الزوايا)
            const c0 = an.a.cells[an.revealed], c1 = an.a.cells[an.revealed + 1], dd = c1 - c0;
            this.rdir[c0] = (c1 == null ? an.a.dir : dd === 1 ? 0 : dd === this.W ? 1 : dd === -1 ? 2 : 3) + 1;
            an.revealed++;
          }
          if (p >= 1) for (const c of an.a.cells) { this.target[c] = 1; if (!this.rdir[c]) this.rdir[c] = an.a.dir + 1; }
          // رأس السهم يمسح الخانات اليتيمة اللي يمرّ فوقها
          if (an.pk == null) an.pk = 1;
          while (an.pk < 1e4 && u > an.pk - 0.3) {
            const hc = an.a.cells[an.a.cells.length - 1], [dx, dy] = DIRS[an.a.dir];
            const x = hc % this.W + dx * an.pk, y = ((hc / this.W) | 0) + dy * an.pk;
            if (x < 0 || y < 0 || x >= this.W || y >= this.H) { an.pk = 1e4; break; }
            if (this.orphan[y * this.W + x]) { this.target[y * this.W + x] = 1; if (!this.rdir[y * this.W + x]) this.rdir[y * this.W + x] = an.a.dir + 1; }
            an.pk++;
          }
          if (p >= 1) for (const c of this.orphOf[an.a.id] || []) {
            this.target[c] = 1;
            // اليتيمة بتنكشف من جهة سهمها، الأقرب فالأبعد (تأخير بصري صغير، الهدف نفسه ما تغيّر)
            if (!this.rdir[c] && this.reveal[c] <= 0) { this.rdir[c] = this.odir[c] || an.a.dir + 1; if (!RM) this.reveal[c] = -0.18 * Math.min(5, this.odep[c] || 1); }
          }
          if (!an.burst && u >= an.edgeU) {
            an.burst = true;
            if (an.sup) this._superEnd(an);
            const [dx, dy] = DIRS[an.a.dir], hp = an.a.pts[an.a.pts.length - 1];
            this._sparks(hp[0] + dx * an.edgeU, hp[1] + dy * an.edgeU, an.a.dir, an.cols, an.hot ? 14 : 9);
          }
        } else if (an.type === 'smash') {
          if (!an.hit && an.t >= an.at) this._smashHit(an);
        } else if (an.type === 'bump') {
          const k = 0.42;
          an.u = p < k ? an.m * easeOut(p / k) : an.m * (1 - easeInOut((p - k) / (1 - k)));
          if (!an.hit && p >= k * 0.85) {
            an.hit = true;
            this.flash.set(an.a.id, 0.7);
            this.flash.set(an.block.id, 0.7);
            this.shake = 0.3;
            if (this.h.onMistake) this.h.onMistake(this.hearts);
          }
          if (p >= 1) { an.a.busy = false; rescan = true; }
        }
        if (p < 1) keep.push(an);
      }
      this.anims = keep;
      if (rescan) this._scanBolts();
      // أسهم البرق: كل واحد بدوره (بعد ما خلصت حلقة الحركات، لأن الخروج بيضيف حركة جديدة)
      if (this.autoQ.length && !this.over) {
        for (const q of this.autoQ) q.t -= dt;
        const due = this.autoQ.filter(q => q.t <= 0);
        if (due.length) {
          this.autoQ = this.autoQ.filter(q => q.t > 0);
          for (const q of due) { const a = this.arrows[q.id]; if (a.alive && !a.busy && !this.blockOf(a)) this._exit(a, true); }
        }
        busy = true;
      }
      if (this.anims.length) busy = true;
      // قنبلة عالآخر بتنبض ← رسم مستمر
      if (!this.won && this.bombs.length && this.bombs.some(b => b.alive && b.lit && b.fuse > 0 && b.fuse <= 3)) busy = true;

      // كشف اللوحة تدريجياً
      for (let i = 0; i < this.reveal.length; i++) {
        const r = this.reveal[i], tg = this.target[i];
        if (r !== tg) {
          const nr = r < tg ? Math.min(tg, r + dt * 3.2) : Math.max(tg, r - dt * 3.2);
          this.reveal[i] = nr; busy = true;
        }
      }
      for (const [id, v] of this.flash) { const nv = v - dt; if (nv <= 0) this.flash.delete(id); else this.flash.set(id, nv); busy = true; }
      if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); busy = true; }
      if (this.punch) { this.punch.t += dt; if (this.punch.t > 0.45) this.punch = null; busy = true; }
      if (this.white > 0) { this.white = Math.max(0, this.white - dt * 1.9); busy = true; }
      const dimTo = !RM && this.anims.some(a => a.sup && !a.burst) ? 1 : 0;
      if (this.dim !== dimTo) { this.dim = dimTo ? Math.min(1, this.dim + dt * 6) : Math.max(0, this.dim - dt * 3.5); busy = true; }
      if (this.hint) { this.hint.t -= dt; if (this.hint.t <= 0 || !this.arrows[this.hint.id].alive) this.hint = null; else busy = true; }
      if (this.lens) { this.lens.t -= dt; if (this.lens.t <= 0) this.lens = null; else busy = true; }
      if (this.lensArmed || this.trace != null || this.aim != null) busy = true;
      // ستايلات متحركة (ذهب، حمم، قوس قزح، مجرّة، صواريخ، أضواء) تحتاج رسم مستمر — 3.19.1: لما ما في شي تاني عم يتحرّك،
      // منرسمها ~16 مرة بالثانية بس (ألوانها بتتبدّل كم مرة بالثانية)، بدل ما نرسم الرقعة كلها 60–120 مرة بالثانية والجوال قاعد
      this._styleAnim = !this.won && !document.hidden && (!this.h.active || this.h.active()) && (this.L.gem ? (this.packSkin != null ? this.packSkin : this.L.skin) % SKINS.length === 10 : this.trail && TRAILS[this.trail % TRAILS.length].anim);

      // الفوز
      const exiting = this.anims.some(a => a.type === 'exit' || a.type === 'smash');
      if (this.left === 0 && !this.won && !exiting) {
        this.won = true;
        for (let i = 0; i < this.target.length; i++) if (this.L.mask[i]) this.target[i] = 1;
        this.winT = this.hd ? 2.8 : 2.1; busy = true;
        this.sweep = { t: 0, dur: 1.1, a: 0.6 };
        if (!this.hd) this.popFx = { t: 0, dur: 0.55, amp: 0.045 };
        this._confetti();
      }
      if (this.won && this.asm < 1) { this.asm = RM ? 1 : Math.min(1, this.asm + dt / 0.85); busy = true; }
      if (this.won && this.hd && this.hd._ready && this.hdA < 1) {
        // البكسلات تذوب وتطلع مكانها اللوحة الحقيقية
        this.wonT += dt;
        this.hdA = clamp((this.wonT - 0.9) / 0.9, 0, 1);
        if (this.hdA > 0 && !this.hdSweep) { this.hdSweep = true; this.sweep = { t: 0, dur: 1.2, a: 0.55 }; }
        busy = true;
      }
      if (this.sweep) { this.sweep.t += dt; if (this.sweep.t > this.sweep.dur + 0.3) this.sweep = null; else busy = true; }
      if (this.popFx) { this.popFx.t += dt; if (this.popFx.t > this.popFx.dur) this.popFx = null; else busy = true; }
      if (this.rings.length) {
        for (const r of this.rings) r.t += dt;
        this.rings = this.rings.filter(r => r.t < r.dur);
        busy = true;
      }
      if (this.particles.length) {
        for (const p of this.particles) {
          if (p.kind) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vy += (p.g || 0) * dt; }
          else p.vy += 26 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
        }
        this.particles = this.particles.filter(p => p.life > 0);
        busy = true;
      }
      if (this.winT > 0) { this.winT -= dt; busy = true; if (this.winT <= 0) { this.winT = -1; if (this.h.onWin) this.h.onWin(); } }
      // الخسارة
      if (this.over && this.loseT < 0 && !this.anims.some(a => a.type === 'bump')) this.loseT = 0.35;
      if (this.over && this.loseT > 0) { this.loseT -= dt; busy = true; if (this.loseT <= 0) { this.loseT = 0; if (this.h.onLose) this.h.onLose(); } }
      return busy;
    }

    _draw() {
      const ctx = this.ctx, th = this.theme;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.cw, this.ch);   // شفاف: خلفية الشاشة المرسومة تبين من ورا الرقعة
      if (!this.L) return;
      const v = this.view, W = this.W, H = this.H, L = this.L;
      const sh = this.shake > 0 ? Math.sin(this.time * 70) * 6 * (this.shake / 0.3) : 0;
      this._sh = sh;
      // الرقعة مكبّرة: منرسم بس الجزء الظاهر عالشاشة (مع هامش خانتين للرؤوس والهالات).
      // بدونها كل سحبة بالإصبع كانت ترسم الرقعة كلها (آلاف الخانات) وتعلّق عالجوالات الأضعف
      // نبضة الرقعة (سلسلة/فوز): تكبير بسيط k حول نص الرقعة
      let pk = 1;
      if (this.popFx) { const p = Math.min(1, this.popFx.t / this.popFx.dur); pk = 1 + this.popFx.amp * Math.sin(Math.PI * p) * (1 - 0.4 * p); }
      let vis = null;
      if (v.s > this.fitS * 1.03 && !this.won) {
        const mg = 2 + 8 / v.s;
        vis = { x0: (-v.ox - sh) / v.s - mg, y0: -v.oy / v.s - mg, x1: (this.cw - v.ox - sh) / v.s + mg, y1: (this.ch - v.oy) / v.s + mg };
        // وقت النبضة منضل نرسم الظاهر بس (قبل: كانت النبضة ترسم الرقعة كلها وهي مكبّرة، فلحظة السلسلة ×3 تتقّل)
        if (pk !== 1) { const cx = W / 2, cy = H / 2; vis = { x0: cx + (vis.x0 - cx) / pk, y0: cy + (vis.y0 - cy) / pk, x1: cx + (vis.x1 - cx) / pk, y1: cy + (vis.y1 - cy) / pk }; }
      }
      this._vis = vis;
      const X0 = vis ? clamp(Math.floor(vis.x0), 0, W - 1) : 0, X1 = vis ? clamp(Math.ceil(vis.x1), 0, W - 1) : W - 1;
      const Y0 = vis ? clamp(Math.floor(vis.y0), 0, H - 1) : 0, Y1 = vis ? clamp(Math.ceil(vis.y1), 0, H - 1) : H - 1;
      let px = 0, py = 0;
      if (this.punch) { const e = Math.exp(-9 * this.punch.t) * Math.cos(34 * this.punch.t); px = this.punch.x * e; py = this.punch.y * e; }
      ctx.translate(v.ox + sh + px, v.oy + py);
      ctx.scale(v.s, v.s);
      if (pk !== 1) { ctx.translate(W / 2, H / 2); ctx.scale(pk, pk); ctx.translate(-W / 2, -H / 2); }

      const fade = 1 - (this.hdA || 0);
      // إذا الصورة الناعمة ظاهرة بالكامل، ما نرسم البكسلات تحتها (أسرع بكثير)
      const skipPixels = fade < 0.02;
      if (!skipPixels) {
      if (this.won) { ctx.globalAlpha = fade; const k = fade * clamp((this.asm - 0.6) / 0.4, 0, 1); ctx.globalAlpha = k; this._shade(this.maskPath); this._assemble(X0, X1, Y0, Y1, fade); ctx.globalAlpha = k; this._rim(this.edgePath); ctx.globalAlpha = 1; }
      } // end skipPixels
      if (this.hdA > 0) {
        const e = easeOut(this.hdA), k = 0.94 + 0.06 * e;
        ctx.save();
        ctx.globalAlpha = e;
        ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
        ctx.drawImage(this.hdBmp || this.hd, 0, 0, W, H);   // ImageBitmap: محفوظة على كرت الشاشة، ما بتنرفع كل فريم
        ctx.restore();
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const lw = Math.max(LINE, 2 / v.s);
      const animIds = new Set(this.anims.filter(a => a.a).map(a => a.a.id));
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 7);

      // الرقعة الثابتة (صورة جاهزة) + يلي عم يتغيّر فوقها
      if (!this.won) this._board(animIds, pulse, vis);
      // وقت الضربة الخارقة باقي الرقعة بيعتم شوي، والسهم وأهدافه بيضلوا مضويين
      if (this.dim > 0) { this._tint('#0b0a24', 0.5 * this.dim); }
      // الأسهم المتحركة
      for (const an of this.anims) {
        if (an.sup) continue;   // السهم الخارق فوق الكل: تحت
        this._drawMove(an, lw, v);
      }
      for (const an of this.anims) if (an.sup) this._drawSuper(an, lw, v);
      // علامات العناصر الخاصة (برق / قنبلة) ومسار القنبلة المشتعلة
      this._specials(lw, animIds);
      // التلميح: مسار الخروج + يد بتكبس عالسهم
      if (this.hint && !animIds.has(this.hint.id)) this._drawHint(lw);
      // العدسة
      if (this.lens) this._drawLens(lw);
      if (this.aim != null) this._drawAim(lw);
      // لمعة الفوز تمر على اللوحة (باستخدام source-atop السريع بدون قص مسارات ثقيل)
      if (this.sweep) {
        const p = Math.min(1, this.sweep.t / this.sweep.dur);
        const dx = 0.86, dy = 0.5, Lh = (W + H) * 0.75;
        const cx = W / 2 + dx * (-Lh + 2 * Lh * easeInOut(p)), cy = H / 2 + dy * (-Lh + 2 * Lh * easeInOut(p));
        const g = ctx.createLinearGradient(cx - dx * 3, cy - dy * 3, cx + dx * 3, cy + dy * 3);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,' + this.sweep.a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      // حلقات (لمسة / سلسلة)
      for (const r of this.rings) {
        const p = r.t / r.dur, e = easeOut(p);
        ctx.globalAlpha = r.a * (1 - p);
        ctx.strokeStyle = r.col; ctx.lineWidth = r.w / v.s;
        ctx.beginPath(); ctx.arc(r.x, r.y, (r.r0 + (r.r1 - r.r0) * e) / v.s, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // شرارات وقصاصات
      for (const pt of this.particles) {
        ctx.save();
        const fade = Math.min(1, pt.life / 0.4);
        ctx.globalAlpha = fade;
        ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot);
        ctx.fillStyle = pt.c;
        if (pt.kind === 'spark') {
          const r = pt.s * (0.35 + 0.65 * Math.min(1, pt.life / pt.life0));
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        } else if (pt.kind === 'star') {
          const r = pt.s * (0.4 + 0.6 * Math.min(1, pt.life / pt.life0));
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rr = k % 2 ? r * 0.38 : r, an = (k * Math.PI) / 4;
            ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
          }
          ctx.closePath(); ctx.fill();
        } else if (pt.shape === 'heart') {
          const r = pt.s * 0.5;
          ctx.rotate(-pt.rot + Math.sin(pt.rot) * 0.4);
          ctx.beginPath();
          ctx.arc(-r * 0.48, -r * 0.15, r * 0.52, Math.PI, 0);
          ctx.arc(r * 0.48, -r * 0.15, r * 0.52, Math.PI, 0);
          ctx.lineTo(0, r * 0.95); ctx.closePath(); ctx.fill();
        } else ctx.fillRect(-pt.s / 2, -pt.s * 0.3, pt.s, pt.s * 0.6);
        ctx.restore();
      }
      if (this.white > 0) { this._tint('#fff', this.white); }
      for (const an of this.anims) if (an.sup && !an.burst) this._drawCount(an, v);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    /** هل السهم (الثابت) بالجزء الظاهر من الرقعة؟ دايماً نعم إذا الرقعة مش مكبّرة */
    _inView(a) {
      const V = this._vis;
      if (!V) return true;
      let b = this._bbs && this._bbs[a.id];
      if (!b) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of a.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        b = [x0, y0, x1, y1];
        if (this._bbs) this._bbs[a.id] = b;
      }
      return b[2] >= V.x0 && b[0] <= V.x1 && b[3] >= V.y0 && b[1] <= V.y1;
    }

    /** حلقة تتوسع (أنصاف الأقطار والسماكة بالبكسل) */
    _ring(x, y, r0, r1, dur, col, w, a) { this.rings.push({ x, y, r0, r1, dur, col, w, a, t: 0 }); this.kick(); }

    /** بلاط الغطاء: مربع واحد مرسوم مسبقاً (وجه بلون الرقعة، لمعة فوق، ظل تحت، فاصل خفيف) بيتكرر كنقش.
     *  بيتجدد بس لما يتغيّر الحجم (درجات) أو الثيم. تحت ~12px للخانة: لون سادة متل قبل */
    _coverPat(s) {
      const N0 = s * (this.dpr || 1);
      if (N0 < 12) return null;
      const N = N0 < 20 ? 16 : N0 < 28 ? 24 : N0 < 40 ? 32 : N0 < 56 ? 48 : N0 < 80 ? 64 : N0 < 112 ? 96 : 128;
      const c = this._pal().tray, k = this._cov;
      if (k && k.N === N && k.c === c) return k.pat;
      const cv = document.createElement('canvas'); cv.width = cv.height = N;
      const g = cv.getContext('2d'), dark = darkOf(c);
      const ins = Math.max(1, N * 0.05), w = N - 2 * ins, r = N * 0.17;
      g.fillStyle = c; g.fillRect(0, 0, N, N);
      g.fillStyle = dark ? 'rgba(0,0,0,.2)' : 'rgba(60,50,90,.045)'; g.fillRect(0, 0, N, N);   // الفاصل
      roundRect(g, ins, ins + N * 0.035, w, w - N * 0.01, r); g.fillStyle = dark ? 'rgba(0,0,0,.28)' : 'rgba(40,40,80,.07)'; g.fill();   // ظل تحت
      roundRect(g, ins, ins - N * 0.015, w, w, r); g.fillStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.75)'; g.fill();   // لمعة فوق
      roundRect(g, ins, ins + N * 0.01, w, w - N * 0.02, r); g.fillStyle = c; g.fill();   // الوجه
      const pat = this.ctx.createPattern(cv, 'repeat');
      if (pat && pat.setTransform) pat.setTransform(new DOMMatrix([1 / N, 0, 0, 1 / N, 0, 0]));
      this._cov = { N, c, pat };
      return pat;
    }
    /** شرارات عند خروج السهم من حافة الرقعة، بألوان الخانات التي كشفها */
    _sparks(x, y, dir, cols, n) {
      const s = this.view.s, [dx, dy] = DIRS[dir];
      const base = Math.atan2(dy, dx);
      for (let i = 0; i < n; i++) {
        const an = base + (Math.random() - 0.5) * 2.1, sp = (70 + Math.random() * 150) / s;
        const life = 0.45 + Math.random() * 0.4;
        this.particles.push({
          kind: Math.random() < 0.25 ? 'star' : 'spark', x, y,
          vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, drag: 3.2, g: 0,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8,
          s: (1.8 + Math.random() * 2.6) / s, life, life0: life,
          c: Math.random() < 0.2 ? '#ffffff' : (cols[(Math.random() * cols.length) | 0] || this.theme.accent),
        });
      }
      this.kick();
    }

    /** احتفال سلسلة صحيحة: نجوم وحلقات عند آخر سهم خرج + نبضة للرقعة */
    celebrate(tier) {
      if (!this.L) return;
      const p = this.lastExitPt || [this.W / 2, this.H / 2];
      const s = this.view.s;
      const cols = ['#ffd166', '#ff9f1c', '#ef476f', '#06d6a0', '#4cc9f0', '#9b5de5'];
      const n = 12 + Math.min(5, tier) * 3;
      for (let i = 0; i < n; i++) {
        const an = (i / n) * Math.PI * 2 + Math.random() * 0.3, sp = (120 + Math.random() * 120 + tier * 20) / s;
        const life = 0.6 + Math.random() * 0.4;
        this.particles.push({
          kind: i % 3 ? 'star' : 'spark', x: p[0], y: p[1],
          vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, drag: 2.6, g: 40 / s,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10,
          s: (3 + Math.random() * 3) / s, life, life0: life,
          c: cols[(i + tier) % cols.length],
        });
      }
      const col = HOT[Math.min(HOT.length - 1, tier >> 1)];
      this._ring(p[0], p[1], 8, 70 + tier * 10, 0.6, col, 4, 0.8);
      this._ring(p[0], p[1], 4, 40 + tier * 6, 0.5, '#ffffff', 3, 0.7);
      this.popFx = { t: 0, dur: 0.32, amp: 0.012 + Math.min(4, tier) * 0.004 };
      if (tier >= 2) this.sweep = { t: 0, dur: 0.9, a: 0.3 };
    }

    /** لمعة خفيفة تمر على الرقعة (تنبيه لطيف عند الخمول) */
    shimmer() { if (this.L && !this.won) { this.sweep = { t: 0, dur: 1.5, a: 0.32 }; this.kick(); } }

    setHot(h) { this.hot = h; }
    /** يوقف كل المؤثرات (لما تنفتح نافذة الفوز) كي ما يضل الكانفس يترسم تحتها */
    calm() { this.asm = 1; this.particles = []; this.rings = []; this.sweep = null; this.popFx = null; if (this.hd) this.hdA = 1; this.kick(); }

    _confetti() {
      const love = this.L.spec && this.L.spec.love;
      let cols = [];
      for (let i = 0; i < this.L.color.length; i++) if (this.L.color[i]) cols.push(this.L.color[i]);
      if (love) cols = ['#e5383b', '#ff4d6d', '#ff8fab', '#ffb3c1', '#c9184a'];
      const k = Math.max(this.W, this.H);
      for (let i = 0; i < 32; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = (0.5 + Math.random() * 0.7) * k * 1.1;
        this.particles.push({
          x: this.W / 2 + (Math.random() - 0.5) * this.W * 0.3, y: this.H * 0.55,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
          s: k * (love ? 0.045 + Math.random() * 0.03 : 0.025 + Math.random() * 0.025), life: 1.4 + Math.random() * 0.8,
          c: cols[(Math.random() * cols.length) | 0] || '#ffd166', shape: love ? 'heart' : null,
        });
      }
    }

    // ——— العناصر الخاصة: اللون والعلامات ———
    _kindCol(a) {
      if (a.kind === 'bolt') return BOLT_C;
      if (a.boom) return BURNT_C;
      if (!a.lit) return BOMB_C;
      return a.fuse <= 3 && Math.sin(this.time * 9) > 0 ? BOMB_HOT : BOMB_LIT;
    }
    /** التلميح واضح: خط مضيء على مسار خروج السهم مع أسهم صغيرة ماشية لبرّا، ويد بتكبس على راس السهم */
    _drawHint(lw) {
      const ctx = this.ctx, v = this.view, th = this.theme, a = this.arrows[this.hint.id];
      if (!a || !a.alive) return;
      const [dx, dy] = DIRS[a.dir], p = a.pts[a.pts.length - 1];
      const len = (a.dir === 0 ? this.W - p[0] : a.dir === 2 ? p[0] : a.dir === 1 ? this.H - p[1] : p[1]) + 0.6;
      const t = this.time - (this.hint.t0 || 0), fadeIn = clamp(t / 0.35, 0, 1);
      const x0 = p[0] + dx * 0.55, y0 = p[1] + dy * 0.55, x1 = p[0] + dx * len, y1 = p[1] + dy * len;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // السهم نفسه بيلمع (حتى بستايلات الأسهم الملوّنة)
      const pts = a.pts.length > 1 ? a.pts : [[p[0] - dx * 0.3, p[1] - dy * 0.3], p];
      ctx.globalAlpha = (0.3 + 0.25 * Math.sin(t * 7)) * fadeIn; ctx.strokeStyle = th.accent; ctx.lineWidth = Math.max(lw * 4.5, 12 / v.s);
      strokePoly(ctx, pts);
      ctx.globalAlpha = 0.9 * fadeIn; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(lw * 0.5, 1.4 / v.s); ctx.setLineDash([0.25, 0.25]); ctx.lineDashOffset = -t * 1.4;
      strokePoly(ctx, pts); ctx.setLineDash([]);
      // شريط مضيء على طول المسار
      ctx.globalAlpha = 0.22 * fadeIn; ctx.strokeStyle = th.accent; ctx.lineWidth = Math.max(lw * 4, 10 / v.s);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      // أسهم صغيرة (›) ماشية لبرّا اللوحة
      const step = Math.max(1.1, 26 / v.s), off = (t * 2.2 * Math.max(1, step / 1.6)) % step, hs = Math.max(0.24, 7 / v.s), wch = Math.max(lw * 1.1, 2.4 / v.s);
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? th.accent : '#fff'; ctx.lineWidth = pass ? wch : wch + Math.max(2 / v.s, lw * 0.6);
        for (let d = 0.9 + off; d < len - 0.2; d += step) {
          const cx = p[0] + dx * d, cy = p[1] + dy * d;
          ctx.globalAlpha = clamp(1 - (d - 0.9) / Math.max(2, len), 0.25, 1) * fadeIn;
          ctx.beginPath();
          ctx.moveTo(cx - dx * hs - dy * hs, cy - dy * hs + dx * hs); ctx.lineTo(cx, cy); ctx.lineTo(cx - dx * hs + dy * hs, cy - dy * hs - dx * hs);
          ctx.stroke();
        }
      }
      ctx.restore();
      // اليد بإحداثيات الشاشة (بتضل بحجم واضح حتى عاللوحات الكبيرة)
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const hx = v.ox + (this._sh || 0) + p[0] * v.s, hy = v.oy + p[1] * v.s;
      const cyc = (t % 1.2) / 1.2, press = cyc < 0.35 ? cyc / 0.35 : cyc < 0.5 ? 1 : Math.max(0, 1 - (cyc - 0.5) / 0.3);
      if (cyc > 0.32 && cyc < 0.95) {           // حلقة لحظة الكبسة
        const k = (cyc - 0.32) / 0.63;
        ctx.globalAlpha = (1 - k) * 0.85 * fadeIn; ctx.strokeStyle = th.accent; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(hx, hy, 8 + k * 26, 0, 7); ctx.stroke();
      }
      const fs = clamp(v.s * 1.5, 38, 52), down = a.dir === 1;      // سهم نازل لتحت: اليد بتجي من فوق كي ما تغطّي المسار
      const lift = (1 - press) * fs * 0.28;
      ctx.globalAlpha = fadeIn;
      ctx.translate(hx, hy + (down ? -lift : lift));
      ctx.rotate(down ? 0.18 : -0.18);
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
      ctx.font = fs.toFixed(0) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = down ? 'bottom' : 'top';
      ctx.fillText(down ? '👇' : '👆', fs * 0.06, down ? fs * 0.12 : -fs * 0.12);
      ctx.restore();
    }
    _specials(lw, animIds) {
      const ctx = this.ctx, v = this.view;
      let any = false;
      for (const a of this.arrows) if (a.alive && a.kind && !a.boom) { any = true; break; }
      if (!any) return;
      // مسار القنبلة المشتعلة: خط أحمر منقّط لحد أول سهم سادد طريقها (اللاعب بيعرف من وين يبلّش)
      for (const b of this.bombs) {
        if (!b.alive || !b.lit || b.fuse <= 0 || animIds.has(b.id)) continue;
        const [dx, dy] = DIRS[b.dir], p = b.pts[b.pts.length - 1], bl = this.blockOf(b);
        const len = bl ? bl.dist - 0.5 : (b.dir === 0 ? this.W - p[0] : b.dir === 2 ? p[0] : b.dir === 1 ? this.H - p[1] : p[1]) + 0.5;
        ctx.globalAlpha = 0.65; ctx.strokeStyle = bl ? '#e11d48' : '#10b981'; ctx.lineWidth = Math.max(lw * 0.8, 1.6 / v.s);
        ctx.setLineDash([0.2, 0.2]);
        ctx.beginPath(); ctx.moveTo(p[0] + dx * 0.45, p[1] + dy * 0.45); ctx.lineTo(p[0] + dx * len, p[1] + dy * len); ctx.stroke();
        ctx.setLineDash([]);
        if (bl) { ctx.beginPath(); ctx.arc(p[0] + dx * (len + 0.5), p[1] + dy * (len + 0.5), 0.42, 0, 7); ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
      // العلامات بإحداثيات الشاشة: بتضل مقروءة حتى لو الخانة صغيرة كتير
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const a of this.arrows) {
        if (!a.alive || !a.kind || a.boom || animIds.has(a.id)) continue;
        const bomb = a.kind === 'bomb';
        const q = bomb ? a.pts[(a.pts.length - 1) >> 1] : a.pts[0];
        const x = v.ox + (this._sh || 0) + q[0] * v.s, y = v.oy + q[1] * v.s;
        if (x < -30 || y < -30 || x > this.cw + 30 || y > this.ch + 30) continue;
        if (a.kind === 'gift') { // علبة هدية صغيرة بشريطة وفيونكة على ذيل السهم
          // علبة ذهبية بشريطة حمرا: شكل + لون، بتنلقى حتى عالرقع الصعبة ولعيون عمى الألوان. بتتمايل 2° بس
          const r = clamp(v.s * 0.46, 9, 14), rot = 0;   // بلا تمايل: الرقعة ما بتنرسم كل إطار، فكان التمايل يتقطّع
          ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
          ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, r * 0.95, r * 0.85, r * 0.22, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#F2B705'; ctx.strokeStyle = '#8A5A00'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.rect(-r * 0.8, -r * 0.45, r * 1.6, r * 1.3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FFCB3D'; ctx.beginPath(); ctx.rect(-r * 0.9, -r * 0.75, r * 1.8, r * 0.4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#C81E3A'; ctx.fillRect(-r * 0.16, -r * 0.75, r * 0.32, r * 1.6); ctx.fillRect(-r * 0.8, r * 0.05, r * 1.6, r * 0.26);
          ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.92, r * 0.3, r * 0.2, -0.5, 0, 7); ctx.ellipse(r * 0.32, -r * 0.92, r * 0.3, r * 0.2, 0.5, 0, 7); ctx.fill();
          ctx.restore();
          continue;
        }
        if (!bomb) {
          const r = clamp(v.s * 0.36, 6, 11), k = (r * 1.5) / 24;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#fff6c2'; ctx.fill();
          ctx.lineWidth = 1.3; ctx.strokeStyle = '#a86a00'; ctx.stroke();
          ctx.beginPath();
          BOLT_GLYPH.forEach((g, i) => { const gx = x + (g[0] - 12) * k, gy = y + (g[1] - 12) * k; if (i) ctx.lineTo(gx, gy); else ctx.moveTo(gx, gy); });
          ctx.closePath(); ctx.fillStyle = '#e08a00'; ctx.fill();
          continue;
        }
        const lit = a.lit && a.fuse > 0, hot = lit && a.fuse <= 3;
        const r = (lit ? clamp(v.s * 0.46, 9, 15) : clamp(v.s * 0.36, 6.5, 11)) * (hot ? 1 + 0.12 * Math.sin(this.time * 9) : 1);
        // فتيل القنبلة
        ctx.strokeStyle = lit ? '#7a4a12' : '#6b6f86'; ctx.lineWidth = Math.max(1.4, r * 0.18);
        ctx.beginPath(); ctx.moveTo(x + r * 0.5, y - r * 0.72); ctx.quadraticCurveTo(x + r * 0.95, y - r * 1.25, x + r * 1.15, y - r * 0.95); ctx.stroke();
        if (lit) { ctx.beginPath(); ctx.arc(x + r * 1.15, y - r * 0.95, r * (0.2 + 0.07 * Math.sin(this.time * 14)), 0, 7); ctx.fillStyle = '#ffb703'; ctx.fill(); }
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
        ctx.fillStyle = hot ? '#e11d48' : lit ? '#1c1b2e' : '#3b3f58'; ctx.fill();
        ctx.lineWidth = lit ? 2 : 1.4; ctx.strokeStyle = hot ? '#ffffff' : lit ? '#ff4d67' : 'rgba(255,255,255,.8)'; ctx.stroke();
        ctx.beginPath(); ctx.arc(x - r * 0.34, y - r * 0.36, r * 0.2, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
        if (lit) {
          ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = '800 ' + (r * (a.fuse > 9 ? 1.05 : 1.3)).toFixed(1) + 'px Baloo, system-ui, sans-serif';
          ctx.fillText(String(a.fuse), x, y + r * 0.08);
        }
      }
      ctx.restore();
    }

    // ——— ستايلات أسهم المراحل (أنابيب ملوّنة لامعة بدل الخط الأسود) ———
    /** ستايل «أضواء الزينة»: سلك أخضر غامق عليه لمبات ملوّنة بتضوي وبتطفي، والرأس نجمة ذهبية */
    _lights(pts, dir, lw, id) {
      const ctx = this.ctx, t = RM ? 0 : (this.time || 0);
      if (pts.length === 1) { const [dx, dy] = DIRS[dir]; pts = [[pts[0][0] - dx * 0.3, pts[0][1] - dy * 0.3], pts[0]]; }
      const dark = darkOf(this.theme && (this.theme.cell || this.theme.bg));
      const cs = this.view ? this.view.s : 40, n = this.arrows ? this.arrows.length : 0;
      const dense = cs < 16 || n >= 40, step = cs < 16 ? 2 : 1, roomy = !dense && cs >= 20, bs = roomy ? 1.3 : 1;   // رقعة مرتاحة: لمبات أكبر بهالة خفيفة   // رقعة كثيفة: بلا هالة ولا لمعة، وعالخانات الصغيرة كتير لمبة كل خانتين
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // السلك: غامق عالفاتح، فاتح عالغامق (عالغامق كان 1.23:1 وما بيبيّن)
      ctx.strokeStyle = dark ? TUBE_K : '#ffffff'; ctx.lineWidth = lw + 0.13; strokePoly(ctx, pts);   // إطار: السلك بيبيّن على أي لون من الرسمة
      ctx.strokeStyle = dark ? '#A8C5B4' : '#1d3b2a'; ctx.lineWidth = lw; strokePoly(ctx, pts);
      // لمبة بنص كل خانة
      let k = 0;
      const ga = ctx.globalAlpha;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0), m = Math.max(1, Math.round(L));
        for (let j = i ? 1 : 0; j <= m; j++) {
          if (i === pts.length - 2 && j === m) break;   // آخر نقطة للرأس
          const kk = k++;
          if (kk % step) continue;
          const u = j / m, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, c = BULBS[(id * 3 + kk) % BULBS.length];
          const lit = ((kk + Math.floor(t * 2.2 + id * 0.7)) % 3) !== 0;   // نفس اللون، بس أغمق لما تطفي
          if (lit && (dark || roomy) && !dense) { ctx.globalAlpha = ga * (dark ? 0.25 : 0.18); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, lw * 1.1, 0, 7); ctx.fill(); ctx.globalAlpha = ga; }
          ctx.fillStyle = lit ? c : edgeOf(c); ctx.beginPath(); ctx.ellipse(x, y, lw * 0.6 * bs, lw * 0.75 * bs, 0, 0, 7); ctx.fill();
          if (lit && !dense) { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(x - lw * 0.18, y - lw * 0.25, lw * 0.17, 0, 7); ctx.fill(); }
        }
      }
      // الرأس: نفس راس السهم العادي (بيورجي الاتجاه) بالذهبي، وما بيلمع
      this._artHead(pts[pts.length - 1], dir, lw * 1.5 * 1.18, (lw * 2.25 - lw * 1.5) / 2, '#FFC93C', '#A86A00');
    }
    // ——— الأسلوب اللامع: أسهم مستقيمة قصيرة ممتلئة بلمعة وظل (متل حبات الحلوى) ———
    _gemSpecial(special, pulse) {
      const th = this.theme, ctx = this.ctx;
      for (const [a] of special) if (this.hint && this.hint.id === a.id) {
        // هالة نابضة حول سهم التلميح
        const p = a.pts, [dx, dy] = DIRS[a.dir];
        ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.25 + 0.3 * pulse; ctx.lineWidth = 1.05; ctx.lineCap = 'round';
        strokePoly(ctx, [[p[0][0] - dx * 0.3, p[0][1] - dy * 0.3], [p[p.length - 1][0] + dx * 0.3, p[p.length - 1][1] + dy * 0.3]]);
        ctx.globalAlpha = 1;
      }
      this._gemBatch(special.map(([a, col]) => ({ a, ox: 0, oy: 0, col })));
    }

    /** يرسم مجموعة أسهم لامعة دفعة وحدة (مجمّعة حسب اللون لسرعة الرسم) */
    _gemBatch(items) {
      const si = this.packSkin != null ? this.packSkin : this.L.skin, sk = si ? SKINS[si % SKINS.length] : null;
      if (sk && sk.draw) {
        // ستايلات تجريبية: كل سهم يترسم لحاله بإحداثيات محلية (x على طول السهم من مركز الذيل)
        const ctx = this.ctx, ga = ctx.globalAlpha, ANG = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
        for (const it of items) {
          const a = it.a, n = a.cells.length, c = it.col || a.cols[n - 1];
          ctx.save();
          ctx.translate(a.pts[0][0] + it.ox, a.pts[0][1] + it.oy);
          ctx.rotate(ANG[a.dir]);
          ctx.lineJoin = 'round'; ctx.lineCap = 'round';
          sk.draw(ctx, n, c, edgeOf(c), lightOf(c), this.time);
          ctx.restore();
          ctx.globalAlpha = ga;
        }
        return;
      }
      const ctx = this.ctx, shadow = new Path2D(), gloss = new Path2D(), by = new Map();
      const grp = c => { let g = by.get(c); if (!g) { g = { body: new Path2D(), depth: new Path2D(), hi: new Path2D() }; by.set(c, g); } return g; };
      for (const it of items) {
        const a = it.a, n = a.cells.length, [dx, dy] = DIRS[a.dir];
        const [x, y] = a.pts[0], X = x + it.ox, Y = y + it.oy;
        const c = it.col || a.cols[n - 1], g = grp(c);
        const s0 = -0.4, tip = n - 1 + 0.44, hb = tip - 0.46, t = 0.25, hw = 0.46;
        const add = (path, ox, oy, k, up) => {
          // k: تصغير حول المحور، up: إزاحة لفوق (للمعة)
          const P = (aa, bb) => [X + ox + dx * aa - dy * bb * k, Y + oy + dy * aa + dx * bb * k - up];
          const pts = [P(s0 + (1 - k) * 0.25, -t), P(hb, -t), P(hb, -hw), P(tip - (1 - k) * 0.3, 0), P(hb, hw), P(hb, t), P(s0 + (1 - k) * 0.25, t)];
          path.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]); path.closePath();
        };
        add(shadow, 0.05, 0.1, 1, 0);
        add(g.depth, 0, 0.075, 1, 0);
        add(g.body, 0, 0, 1, 0);
        add(g.hi, 0, 0, 0.5, 0.075);
        // لمعة بيضا صغيرة عند الذيل
        const gx = X + dx * (s0 + 0.16), gy = Y + dy * (s0 + 0.16) - 0.12;
        gloss.moveTo(gx - Math.abs(dx) * 0.0 - 0.07, gy); gloss.lineTo(gx + 0.07, gy);
      }
      // ترتيب الألوان ثابت للرقعة كلها (أطراف الأسهم بتتداخل شوي، فالترتيب بيبين). قبل كان حسب أول سهم ظاهر،
      // ومع رسم الجزء الظاهر بس كان يتغيّر وقت السحب ويرجف. الألوان الخاصة (تلميح، خطأ…) فوق الكل
      const R = this._colRank || (this._colRank = this.arrows.reduce((m, a) => { const c = a.cols[a.cols.length - 1]; if (!m.has(c)) m.set(c, m.size); return m; }, new Map()));
      const rk = c => (R.has(c) ? R.get(c) : 1e9);
      const groups = [...by].sort((x, y) => rk(x[0]) - rk(y[0]));
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 0.12;
      ctx.fillStyle = ctx.strokeStyle = 'rgba(40,20,40,0.16)'; ctx.fill(shadow); ctx.stroke(shadow);
      for (const [c, g] of groups) { ctx.fillStyle = ctx.strokeStyle = edgeOf(c); ctx.fill(g.depth); ctx.stroke(g.depth); }
      for (const [c, g] of groups) { ctx.fillStyle = ctx.strokeStyle = c; ctx.fill(g.body); ctx.stroke(g.body); }
      ctx.lineWidth = 0.06;
      const ga = ctx.globalAlpha;
      for (const [c, g] of groups) { ctx.globalAlpha = ga * 0.7; ctx.fillStyle = ctx.strokeStyle = lightOf(c); ctx.fill(g.hi); ctx.stroke(g.hi); }
      ctx.globalAlpha = ga * 0.85; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.075; ctx.stroke(gloss);
      ctx.globalAlpha = ga;
    }

    // ——— «فكّ اللوحة» (v3.22): اللوحة ظاهرة كاملة من أول ثانية، وفوقها الأسهم ———
    // اللوحة مسطّحة وناعمة (خانة جنب خانة بلا فراغات)، والسهم فوقها أنبوب بلونه هو مع إطار غامق وراس كبير:
    // هيك بيبيّن متل ما هو على أي لون تحته (16% من خانات الرسومات شبه بيضا و20% شبه سودا). لما يطلع السهم
    // خاناته بتنطّ مكعبات وبتمشي معه، ومكانها بيفضى تماماً (بلا طيف ولا أرضية).
    _pal() { const c = this.theme.cell; if (!this._pl || this._pl.k !== c) this._pl = darkOf(c) ? { k: c, tray: '#1d2243', base: '#070a1c' } : { k: c, tray: '#e3e8f4', base: '#2b2e4d' }; return this._pl; }

    _crk() { if (!this.L || !this.L.color) return new Map(); if (!this._cr || this._cr.L !== this.L) { const m = new Map(); for (const c of this.L.color) if (c && !m.has(c)) m.set(c, m.size); this._cr = { L: this.L, m }; } return this._cr.m; }

    /** لون السهم: الستايل المشترى (الافتراضي حلوى). فوق خانات ملوّنة (تلميح، خطأ…) أبيض */
    _tubeCol(a, over) {
      if (over) return TUBE_W;
      if (a.kind === 'bolt' || a.kind === 'bomb' || a.lit) { const c = this._kindCol(a); return { b: c.b, k: c.e, h: c.h }; }
      const T = TRAILS[(this.trail == null ? 1 : this.trail) % TRAILS.length];
      return T.col ? T.col(a.id, this.time, a) : TUBE_INK;
    }
    /** سماكات السهم حسب التكبير: على الرقع الكبيرة أسمن حتى يضل مقروء */
    _tw() { const lw = Math.max(0.2, 2 / this.view.s), cw = Math.min(lw * 1.5, 0.44); return { cw, ow: clamp(lw * 0.375, 0.07, 0.12), hw: clamp(cw * 1.2, 0.36, 0.42) }; }

    /** يجهّز مسارات مجموعة أسهم مع خاناتها. E = مسار السهم (والامتداد)، u = كم مشي عليه، over = لون موحّد للخانات،
     *  glow = هالة حول السهم. cube: الخانات مكعبات مفصولة (سهم متحرك أو بحالة خاصة)، وإلا بلاط اللوحة المسطّح */
    _geo(items, o) {
      const s = this.view.s, cube = !!(o && o.cube), bw = cube ? 1 - clamp(1 / s, 0.06, 0.1) : 1.02, R = bw * 0.22, hf = bw / 2;
      const G = new Map(), all = new Path2D();
      const get = c => { let g = G.get(c); if (!g) G.set(c, g = new Path2D()); return g; };
      const box = (p, x, y) => { if (!cube) { p.rect(x - hf, y - hf, bw, bw); return; } p.moveTo(x - hf + R, y - hf); p.arcTo(x + hf, y - hf, x + hf, y + hf, R); p.arcTo(x + hf, y + hf, x - hf, y + hf, R); p.arcTo(x - hf, y + hf, x - hf, y - hf, R); p.arcTo(x - hf, y - hf, x + hf, y - hf, R); p.closePath(); };
      for (const it of items) {
        const a = it.a, E = it.E, u = it.u || 0, n = a.cells.length - 1;
        for (let i = 0; i <= n; i++) { const q = E.length > 1 ? pointAt(E, u + i) : E[0]; box(get(it.over || a.cols[i]), q[0], q[1]); if (cube) box(all, q[0], q[1]); }
      }
      if (o && o.cells) for (const c of o.cells) box(get(this.L.color[c]), c % this.W + 0.5, ((c / this.W) | 0) + 0.5);   // الخانات اليتيمة الواقفة: بلاط متل غيره
      // ترتيب الألوان ثابت للرقعة كلها: رسم جزء منها بيطلع مطابق لرسمها كاملة
      const rk = this._crk(), S = new Map([...G].sort((a, b) => (rk.has(a[0]) ? rk.get(a[0]) : 1e6) - (rk.has(b[0]) ? rk.get(b[0]) : 1e6)));
      return { G: S, I: o && o.noInk ? new Map() : this._tubes(items), all, bw, cube };
    }

    /** مسارات الأسهم نفسها مجمّعة حسب اللون (لحالها، لأن الستايلات المتحركة بتبدّل ألوانها وبتنرسم كل فريم) */
    _tubes(items) {
      const I = new Map(), { hw } = this._tw(), eyes = this.look === 2 && this.view.s >= 15, EW = eyes ? { eyes: 1, w: new Path2D(), p: new Path2D() } : null;
      if (this._isLights()) items = items.filter(it => it.over || it.glow);   // «أضواء الزينة»: السلك واللمبات بينرسموا لحالهم (البرق بيضل سهم بهالته)
      for (const it of items) {
        const a = it.a, E = it.E, u = it.u || 0, n = a.cells.length - 1, [dx, dy] = DIRS[a.dir], c = this._tubeCol(a, it.over);
        const key = c.b + '|' + (c.k || '') + '|' + (it.glow || ''); let k = I.get(key); if (!k) I.set(key, k = { b: c.b, e: c.k || TUBE_K, h: c.h || '#ffffff', glow: it.glow, st: new Path2D(), hd: new Path2D() });
        const h = E.length > 1 ? pointAt(E, u + n) : E[0], P = (f, w) => [h[0] + dx * f - dy * w, h[1] + dy * f + dx * w];
        const B = n ? subPath(E, u, u + n - 0.12) : [P(-0.36, 0), P(-0.14, 0)];
        k.st.moveTo(B[0][0], B[0][1]); for (let i = 1; i < B.length; i++) k.st.lineTo(B[i][0], B[i][1]);
        const q = [P(0.42, 0), P(-0.2, hw), P(-0.2, -hw)];
        k.hd.moveTo(q[0][0], q[0][1]); k.hd.lineTo(q[1][0], q[1][1]); k.hd.lineTo(q[2][0], q[2][1]); k.hd.closePath();
        if (eyes) for (const sg of [-1, 1]) { const w = P(-0.04, sg * 0.17), pu = P(0.005, sg * 0.165); EW.w.moveTo(w[0] + 0.105, w[1]); EW.w.arc(w[0], w[1], 0.105, 0, 7); EW.p.moveTo(pu[0] + 0.055, pu[1]); EW.p.arc(pu[0], pu[1], 0.055, 0, 7); }
      }
      if (eyes) I.set('~eyes', EW);
      return I;
    }
    _isLights() { return !!(this.trail && TRAILS[this.trail % TRAILS.length].lights); }

    /** يرسم الخانات (جنب غامق = سماكة اللوحة، وبعده الوجه) وفوقها الأسهم */
    _paint(g, lift) {
      const ctx = this.ctx, { G, I } = g;
      const pass = (f, oy) => { ctx.save(); ctx.translate(0, oy); for (const [c, q] of G) { ctx.fillStyle = f(c); ctx.fill(q); } ctx.restore(); };
      pass(sideOf, 0.1 + (lift || 0)); pass(c => c, 0);
      this._ink(I);
    }
    /** الأسهم: هالة (البرق والقنبلة المشتعلة)، ظل خفيف، إطار، لون، لمعة */
    _ink(I) {
      const ctx = this.ctx, s = this.view.s, ga = ctx.globalAlpha, { cw, ow } = this._tw(), T = []; let eyes = null;
      for (const k of I.values()) if (k.eyes) eyes = k; else T.push(k);
      if (!T.length) return;
      ctx.lineCap = ctx.lineJoin = 'round';
      const edge = () => { for (const k of T) { ctx.lineWidth = cw + 2 * ow; ctx.stroke(k.st); ctx.lineWidth = 2 * ow; ctx.stroke(k.hd); ctx.fill(k.hd); } };
      for (const k of T) if (k.glow) { ctx.globalAlpha = ga * 0.6; ctx.strokeStyle = ctx.fillStyle = k.glow; ctx.lineWidth = cw + 2 * ow + 0.26; ctx.stroke(k.st); ctx.lineWidth = 2 * ow + 0.26; ctx.stroke(k.hd); }
      if (s >= 8.5) { ctx.save(); ctx.translate(0, 0.07); ctx.globalAlpha = ga * 0.22; ctx.strokeStyle = ctx.fillStyle = '#0b0a24'; edge(); ctx.restore(); }
      ctx.globalAlpha = ga;
      for (const k of T) { ctx.strokeStyle = ctx.fillStyle = k.e; ctx.lineWidth = cw + 2 * ow; ctx.stroke(k.st); ctx.lineWidth = 2 * ow; ctx.stroke(k.hd); ctx.fill(k.hd); }
      for (const k of T) { ctx.strokeStyle = ctx.fillStyle = k.b; ctx.lineWidth = cw; ctx.stroke(k.st); ctx.fill(k.hd); }
      if (s >= 8.5) { ctx.globalAlpha = ga * 0.8; ctx.lineWidth = cw * 0.3; for (const k of T) { ctx.strokeStyle = k.h; ctx.stroke(k.st); } ctx.globalAlpha = ga; }
      if (eyes) { ctx.fillStyle = '#ffffff'; ctx.fill(eyes.w); ctx.strokeStyle = TUBE_K; ctx.lineWidth = 0.035; ctx.stroke(eyes.w); ctx.fillStyle = '#14163a'; ctx.fill(eyes.p); }
    }

    /** سهم واحد مع خاناته مكعبات (متحرك أو بحالة خاصة). ring = لون إطار حول المكعبات. flat: بلاط مسطّح (معاينة المتجر) */
    _block(a, E, u, o) {
      const ctx = this.ctx, ga = ctx.globalAlpha, l = o.lift || 0, g = this._geo([{ a, E, u, over: o.over }], { cube: !o.flat });
      ctx.lineJoin = 'round';
      if (l) { ctx.save(); ctx.globalAlpha = ga * 0.2; ctx.translate(l * 0.5, l * 1.3 + 0.1); ctx.fillStyle = '#0b0a24'; ctx.fill(g.all); ctx.restore(); }
      ctx.save(); ctx.translate(0, -l);
      if (o.ring) { ctx.strokeStyle = o.ring; ctx.lineWidth = 2 * clamp(2.2 / this.view.s, 0.12, 0.3); ctx.stroke(g.all); }
      this._paint(g, l * 0.35);
      if (!o.over && this._isLights()) this._lights(subPath(E, u, u + a.cells.length - 1), a.dir, 0.18, a.id);
      ctx.restore();
    }

    /** ظل / أرضية / حدود للشكل المعطى. وقت اللعب الشكل = الخانات يلي لسا عليها سهم بس: وين ما طلع سهم ما بيضل شي */
    _shade(path) { const ctx = this.ctx; ctx.save(); ctx.translate(0.14, 0.22); ctx.fillStyle = this.theme.shadow || 'rgba(20,25,60,0.10)'; ctx.fill(path); ctx.restore(); }
    _floor(path) { this._shade(path); const ctx = this.ctx; ctx.fillStyle = this._coverPat(this.view.s) || this._pal().tray; ctx.fill(path); }
    _rim(path) {
      const ctx = this.ctx; ctx.strokeStyle = this.theme.edge || this.theme.cell; ctx.lineWidth = Math.max(0.06, 1.2 / this.view.s); ctx.lineCap = 'round'; ctx.stroke(path);
    }
    /** لون فوق المرسوم بس (الخلفية ما بتتأثر) */
    _tint(col, a) { const ctx = this.ctx; ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(-2, -2, this.W + 4, this.H + 4); ctx.restore(); }

    /** الخانات يلي لسا موجودة بالرسم (o = قائمة _board): بتنحسب مرة بالفريم وبس إذا في شي لازم ينرسم */
    _live(o) {
      if (o.map) return o.map;
      const m = o.map = new Uint8Array(this.W * this.H);
      for (const l of [o.still, o.bolts]) for (const a of l) for (const c of a.cells) m[c] = 1;
      for (let i = 0; i < m.length; i++) if (this.orphan[i] && this.reveal[i] <= 0) m[i] = 1;
      return m;
    }

    /** الرقعة وقت اللعب. كل شي ثابت (الصينية والقطع الواقفة) بينرسم مرة وحدة على صورة جانبية وبتنلصق كل فريم،
     *  وبتنرسم من جديد بس لما يطلع سهم أو يتغيّر التكبير. فوقها: القطع بلون خاص، القنابل المشتعلة، والستايلات المتحركة */
    _board(animIds, pulse, vis) {
      const ctx = this.ctx, th = this.theme, ln = this.lens, L = this.L, still = [], bolts = [], special = [], lit = [];
      const T = !L.gem && this.trail ? TRAILS[this.trail % TRAILS.length] : null, live = !!(T && T.anim);
      const skin = L.gem ? (this.packSkin != null ? this.packSkin : L.skin) % SKINS.length : 0, gemLive = skin === 10;
      const key = [L.gem ? 'g' + skin : 't' + (this.trail || 0), this.look, th.cell, th.edge, th.shadow, this.dpr].join('|'), ids = new Set(), studs = new Set();
      for (const a of this.arrows) {
        if (!a.alive || animIds.has(a.id)) continue;
        let col = null;
        if (this.trace === a.id || (this.hint && this.hint.id === a.id)) col = th.accent;
        if (this.flash.has(a.id)) col = th.danger;
        if (ln && ln.block && ln.block.id === a.id) col = th.danger;
        if (ln && ln.id === a.id) col = ln.block ? th.danger : th.ok;
        if (col) { special.push([a, col]); continue; }
        if (a.lit && !a.boom && !L.gem) { lit.push(a); continue; }
        if ((a.kind === 'bolt' || a.boom) && !L.gem) bolts.push(a); else still.push(a);
        ids.add(a.boom ? -a.id - 1 : a.id);
      }
      const moving = [];
      for (let i = 0; i < this.orphan.length; i++) if (this.orphan[i] && this.reveal[i] < 1) { if (this.reveal[i] <= 0) studs.add(i); else moving.push(i); }

      // صورتين: F = الرقعة كاملة بحجمها العادي، و Z = الجزء الظاهر وهي مكبّرة
      const v = this.view, d = this.dpr, W = this.W, H = this.H, M = 1.2, o = { still, bolts, live, gemLive }, near = (a, b) => Math.abs(a / b - 1) < 1e-4;
      const full = { x0: -M, y0: -M, x1: W + M, y1: H + M }, atFit = near(v.s, this.fitS);
      let F = this._F; this._job = false;
      const off = F && atFit ? Math.abs(d * (v.ox + F.x * v.s) - Math.round(d * (v.ox + F.x * v.s))) + Math.abs(d * (v.oy + F.y * v.s) - Math.round(d * (v.oy + F.y * v.s))) : 0;
      if (!F || F.key !== key || !near(F.s, this.fitS) || off > 0.02) F = this._F = this._render(F, key, ids, studs, full, this.fitS, 0, o, 1); else this._refresh(F, ids, studs, o);
      let q = F;
      if (!atFit) {
        const need = vis ? { x0: Math.max(-M, vis.x0 + 2), y0: Math.max(-M, vis.y0 + 2), x1: Math.min(W + M, vis.x1 - 2), y1: Math.min(H + M, vis.y1 - 2) } : full;
        let Z = this._Z; const covers = Z && Z.x <= need.x0 + 0.01 && Z.y <= need.y0 + 0.01 && Z.x + Z.w >= need.x1 - 0.01 && Z.y + Z.h >= need.y1 - 0.01;
        const zooming = (this.gesture && this.gesture.type === 'pinch') || this.anims.some(a => a.type === 'view');
        if (zooming) { if (Z && !Z.todo && Z.key === key && covers && v.s / Z.s < 2.6) { this._refresh(Z, ids, studs, o); q = Z; } }   // وقت التكبير الصورة بتتمدد بلا رسم
        else {
          if (!Z || Z.key !== key || !near(Z.s, v.s) || (Z.todo && !covers)) Z = this._Z = this._render(Z, key, ids, studs, need, v.s, 110 / v.s, o, 5);
          else { if (!covers) this._scroll(Z, need, o); this._refresh(Z, ids, studs, o); }
          // أول ما يوقف التكبير: الصورة الواضحة بتنرسم على 5 فريمات (بلا تعليق)، ولحد ما تخلص منعرض الممدودة
          if (Z.todo) { const [a, b, c, e] = Z.todo.shift(); this._patch(Z, a, b, c, e, o); ctx.drawImage(Z.cv, 0, 0, 1, 1, -99, -99, 0.01, 0.01); if (!Z.todo.length) Z.todo = null; }   // اللصقة الوهمية بتجبر المتصفح يرسم الشريط هلق، مو كلهم سوا بالآخر
          if (Z.todo) this._job = true; else q = Z;
        }
      }
      ctx.globalAlpha = 1; ctx.drawImage(q.cv, 0, 0, q.pw, q.ph, q.x, q.y, q.w, q.h);

      if (moving.length) this._studs(moving);
      if (L.gem) { if (gemLive) this._gemBatch(still.filter(a => this._inView(a)).map(a => ({ a, ox: 0, oy: 0, col: null }))); if (special.length) this._gemSpecial(special, pulse); return; }
      if (live) {
        const it = still.filter(a => this._inView(a)).map(a => ({ a, E: a.pts }));
        if (T.lights) for (const o of it) this._lights(o.a.pts, o.a.dir, 0.18, o.a.id); else this._ink(this._tubes(it));
      }
      const up = lit.concat(special.map(x => x[0])).filter(a => this._inView(a));
      if (up.length) { ctx.fillStyle = this._pal().base; ctx.beginPath(); for (const a of up) for (const [x, y] of a.pts) ctx.rect(x - 0.5, y - 0.5, 1, 1); ctx.fill(); }
      for (const a of lit) if (this._inView(a)) this._block(a, a.pts, 0, { ring: this._kindCol(a).b });
      for (const [a, col] of special) if (this._inView(a)) this._block(a, a.pts, 0, { over: col, ring: '#ffffff', lift: this.hint && this.hint.id === a.id && !RM ? 0.1 + 0.08 * pulse : 0 });
    }

    /** صورة جديدة للجزء المطلوب بتكبير s. mg = هامش كي ما كل سحبة تعيد الرسم، parts = على كم فريم */
    _render(old, key, ids, studs, need, s, mg, o, parts) {
      const v = this.view, d = this.dpr, px = d * s, M = 1.2;
      let x = Math.max(-M, need.x0 - mg), y = Math.max(-M, need.y0 - mg); const x1 = Math.min(this.W + M, need.x1 + mg), y1 = Math.min(this.H + M, need.y1 + mg);
      // البكسلات بتطابق الشاشة تماماً، فالصورة ما بتتغبّش
      if (v.s === s) { x = (Math.floor(d * (v.ox + x * s)) / d - v.ox) / s; y = (Math.floor(d * (v.oy + y * s)) / d - v.oy) / s; }
      const pw = Math.max(1, Math.ceil((x1 - x) * px)), ph = Math.max(1, Math.ceil((y1 - y) * px)), cv = (old && old.cv) || document.createElement('canvas');
      if (cv.width < pw || cv.height < ph || cv.width > pw * 1.6 + 64 || cv.height > ph * 1.6 + 64) { cv.width = pw; cv.height = ph; }
      const q = { cv, alt: old && old.alt, key, ids, studs, s, px, x, y, w: pw / px, h: ph / px, pw, ph, todo: null };
      if (parts > 1) { q.todo = []; for (let i = 0; i < parts; i++) { const a = Math.floor(ph * i / parts), b = Math.floor(ph * (i + 1) / parts); q.todo.push([0, a, pw, b - a]); } } else this._patch(q, 0, 0, pw, ph, o);
      return q;
    }

    /** السحب وصل لحافة الصورة: منزيحها ومنرسم الشريط الجديد بس */
    _scroll(q, need, o) {
      const mg = 60 / q.s, M = 1.2, px = q.px;
      const lim = (a, w, lo, hi, n0, n1) => { let t = a; if (n0 < a) t = n0 - mg; else if (n1 > a + w) t = n1 + mg - w; return a + Math.round((clamp(t, lo, Math.max(lo, hi - w)) - a) * px) / px; };
      const x = lim(q.x, q.w, -M, this.W + M + 1 / px, need.x0, need.x1), y = lim(q.y, q.h, -M, this.H + M + 1 / px, need.y0, need.y1);
      const kx = Math.round((x - q.x) * px), ky = Math.round((y - q.y) * px);
      if (Math.abs(kx) >= q.pw || Math.abs(ky) >= q.ph || (!kx && !ky)) { q.x = x; q.y = y; this._patch(q, 0, 0, q.pw, q.ph, o); return; }
      const b = q.alt || document.createElement('canvas'); if (b.width !== q.cv.width || b.height !== q.cv.height) { b.width = q.cv.width; b.height = q.cv.height; }
      const g = b.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, b.width, b.height); g.drawImage(q.cv, 0, 0, q.pw, q.ph, -kx, -ky, q.pw, q.ph);
      q.alt = q.cv; q.cv = b; q.x = x; q.y = y;
      if (kx) this._patch(q, kx > 0 ? q.pw - kx : 0, 0, Math.abs(kx), q.ph, o);
      if (ky) this._patch(q, 0, ky > 0 ? q.ph - ky : 0, q.pw, Math.abs(ky), o);
    }

    /** شو تغيّر من آخر مرة (سهم طلع، زر راح)؟ منرسم مستطيله بس */
    _refresh(q, ids, studs, o) {
      const W = this.W, dirty = [];
      const add = (cells, m) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (const c of cells) { const x = c % W, y = (c / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } dirty.push([x0 - m, y0 - m, x1 + 1 + m, y1 + 1 + m]); };
      const arr = k => this.arrows[k < 0 ? -k - 1 : k].cells;
      for (const k of ids) if (!q.ids.has(k)) add(arr(k), 0.45);
      for (const k of q.ids) if (!ids.has(k)) add(arr(k), 0.45);
      for (const k of studs) if (!q.studs.has(k)) add([k], 0.45);
      for (const k of q.studs) if (!studs.has(k)) add([k], 0.45);
      q.ids = ids; q.studs = studs;
      if (!dirty.length) return;
      // المستطيلات المتداخلة بتندمج
      for (let i = 0; i < dirty.length; i++) for (let j = i + 1; j < dirty.length; j++) {
        const a = dirty[i], b = dirty[j]; if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) continue;
        dirty[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; dirty.splice(j, 1); i = -1; break;
      }
      for (const [x0, y0, x1, y1] of dirty) {
        const a = clamp(Math.floor((x0 - q.x) * q.px), 0, q.pw), b = clamp(Math.floor((y0 - q.y) * q.px), 0, q.ph), c = clamp(Math.ceil((x1 - q.x) * q.px), 0, q.pw), e = clamp(Math.ceil((y1 - q.y) * q.px), 0, q.ph);
        if (c > a && e > b) this._patch(q, a, b, c - a, e - b, o);
      }
    }

    /** يرسم مستطيل (بكسلات) من الصورة الجانبية من الصفر */
    _patch(q, bx, by, bw, bh, o) {
      const v0 = this.view, px = q.px, W = this.W, H = this.H, L = this.L, g = q.cv.getContext('2d'), main = this.ctx, vis0 = this._vis;
      const x = q.x + bx / px, y = q.y + by / px, x1 = x + bw / px, y1 = y + bh / px;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.beginPath(); g.rect(bx, by, bw, bh); g.clip(); g.clearRect(bx, by, bw, bh); g.setTransform(px, 0, 0, px, -q.x * px, -q.y * px);
      this.ctx = g; this.view = Object.assign({}, v0, { s: q.s });   // سماكات الرسم حسب تكبير الصورة نفسها
      this._vis = { x0: x - 1.1, y0: y - 1.1, x1: x1 + 1.1, y1: y1 + 1.1 };
      const inV = a => this._inView(a), X0 = clamp(Math.floor(x) - 1, 0, W - 1), X1 = clamp(Math.ceil(x1), 0, W - 1), Y0 = clamp(Math.floor(y) - 1, 0, H - 1), Y1 = clamp(Math.ceil(y1), 0, H - 1), idle = [];
      const live = this._live(o), body = new Path2D(), edge = new Path2D(), on = (i, j) => i >= 0 && j >= 0 && i < W && j < H && live[j * W + i];
      for (let j = Y0; j <= Y1; j++) for (let i = X0, run = -1; i <= X1; i++) {
        if (!on(i, j)) continue;
        if (run < 0) run = i;
        if (i === X1 || !on(i + 1, j)) { body.rect(run - 0.01, j - 0.01, i - run + 1.02, 1.02); run = -1; }
        if (!on(i, j - 1)) { edge.moveTo(i, j); edge.lineTo(i + 1, j); }
        if (!on(i, j + 1)) { edge.moveTo(i, j + 1); edge.lineTo(i + 1, j + 1); }
        if (!on(i - 1, j)) { edge.moveTo(i, j); edge.lineTo(i, j + 1); }
        if (!on(i + 1, j)) { edge.moveTo(i + 1, j); edge.lineTo(i + 1, j + 1); }
      }
      this._floor(body);
      for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) {
        const c = j * W + i; if (!live[c]) continue;
        if (this.orphan[c]) idle.push(c);
        else if (L.gem) { g.globalAlpha = 0.2; g.fillStyle = L.color[c]; g.fillRect(i, j, 1, 1); g.globalAlpha = 1; }   // الحزم اللامعة: طيف خفيف تحت كل سهم
      }
      this._rim(edge);
      if (idle.length && L.gem) this._studs(idle);
      if (L.gem) { if (!o.gemLive) this._gemBatch(o.still.filter(inV).map(a => ({ a, ox: 0, oy: 0, col: null }))); }
      else {
        // البرق مع باقي الأسهم (بهالة ذهبية)؛ السهم المحروق مكعبات رمادية فوق أرضية غامقة
        const bl = o.bolts.filter(inV), zap = bl.filter(a => !a.boom).map(a => ({ a, E: a.pts, glow: BOLT_GLOW })), burnt = bl.filter(a => a.boom);
        const b = this._geo(o.still.filter(inV).map(a => ({ a, E: a.pts })), { noInk: 1, cells: idle }), z = this._geo(zap, { noInk: 1 });
        for (const [c, q] of z.G) { const f = b.G.get(c); if (f) f.addPath(q); else b.G.set(c, q); }
        if (!o.live) b.I = this._tubes(o.still.filter(inV).map(a => ({ a, E: a.pts })));
        this._paint(b); if (zap.length) this._ink(this._tubes(zap));
        if (burnt.length) { g.fillStyle = this._pal().base; g.beginPath(); for (const a of burnt) for (const [p, r] of a.pts) g.rect(p - 0.5, r - 0.5, 1, 1); g.fill(); }
        for (const a of burnt) this._block(a, a.pts, 0, { over: BURNT_C.b });
      }
      g.restore(); this.ctx = main; this._vis = vis0; this.view = v0;
    }

    /** الخانات اليتيمة (بلا سهم): زر صغير بلون الرسمة، بيروح مع سهمه */
    _studs(list) {
      const ctx = this.ctx, W = this.W, flat = !this.L.gem, bw = flat ? 1 - clamp(1 / this.view.s, 0.06, 0.1) : 1 - clamp(1.3 / this.view.s, 0.1, 0.18), base = new Path2D(), by = new Map();
      for (const i of list) {
        const x = i % W, y = (i / W) | 0, k = 1 - clamp(this.reveal[i], 0, 1); if (k < 0.03) continue;
        const c = this.L.color[i], b = bw * k, o = (1 - b) / 2; let p = by.get(c); if (!p) by.set(c, p = new Path2D());
        if (k > 0.99) base.rect(x, y, 1, 1);
        const r = b * (flat ? 0.22 : 0.34), X = x + o, Y = y + o; p.moveTo(X + r, Y); p.arcTo(X + b, Y, X + b, Y + b, r); p.arcTo(X + b, Y + b, X, Y + b, r); p.arcTo(X, Y + b, X, Y, r); p.arcTo(X, Y, X + b, Y, r); p.closePath();
      }
      ctx.globalAlpha = 1; if (!this.L.gem) { ctx.fillStyle = this._pal().base; ctx.fill(base); }
      for (const [f, oy] of flat ? [[sideOf, 0.1], [c => c, 0]] : [[sideOf, 0.13], [rimOf, -0.015], [c => c, 0.05]]) { ctx.save(); ctx.translate(0, oy); for (const [c, p] of by) { ctx.fillStyle = f(c); ctx.fill(p); } ctx.restore(); }
    }

    /** بعد الفوز: القطع بترجع تتجمّع بموجة من الزاوية، وبتلزق ببعض لوحة كاملة */
    _assemble(X0, X1, Y0, Y1, fade) {
      const ctx = this.ctx, W = this.W, L = this.L, D = this.W + this.H; ctx.globalAlpha = fade;
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const i = y * W + x; if (!L.mask[i]) continue;
        const q = clamp((this.asm * 1.45 - (x + y) / D) / 0.45, 0, 1); if (q <= 0) continue;
        ctx.fillStyle = L.color[i];
        if (q >= 1) { ctx.fillRect(x - 0.01, y - 0.01, 1.02, 1.02); continue; }
        // بتنزل من فوق مع نطّة صغيرة
        const e = 1 + 2.2 * Math.pow(q - 1, 3) + 1.2 * Math.pow(q - 1, 2), z = Math.max(0.05, e), o = (1 - z) / 2;
        roundRect(ctx, x + o, y + o - (1 - q) * 1.6, z, z, 0.3 * z * (1 - q)); ctx.fill();
      }
    }

    _artHead(p, dir, tw, ow, fill, edge) {
      const ctx = this.ctx, [dx, dy] = DIRS[dir], hs = tw * 1.3;
      const tipX = p[0] + dx * hs * 1.08, tipY = p[1] + dy * hs * 1.08;
      const bx = p[0] - dx * hs * 0.2, by = p[1] - dy * hs * 0.2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(bx - dy * hs * 0.78, by + dx * hs * 0.78);
      ctx.lineTo(bx + dy * hs * 0.78, by - dx * hs * 0.78);
      ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineWidth = ow * 2; ctx.strokeStyle = edge; ctx.stroke();
      ctx.fillStyle = fill; ctx.fill();
    }

    /** سهم متحرك واحد (خروج / اصطدام / انكسار) */
    _drawMove(an, lw, v) {
      const ctx = this.ctx, th = this.theme, L = this.L;
      if (an.type === 'smash') { this._drawSmash(an, lw, v); return; }
      if (an.type !== 'exit' && an.type !== 'bump') return;
      const u = an.u || 0;
      let alpha = 1;
      if (an.type === 'exit') alpha = clamp(1.6 - (u / an.dist) * 1.6 + 0.6, 0, 1);
      const hc = an.sup ? SUPER : an.zap ? ZAP : an.hot ? HOT[Math.min(HOT.length, an.hot) - 1] : null;
      if (an.type === 'exit' && u > 0.05 && !an.sup) {
        // ذيل حركة خلف السهم (أعرض وملوّن أثناء السلسلة)
        const L0 = hc ? 3.6 : 2.6, tw = L.gem ? 0.4 : 0.7;
        ctx.strokeStyle = hc || an.a.cols[0]; ctx.lineWidth = tw;
        for (let k = 0; k < 4; k++) {
          const a0 = Math.max(0, u - L0 + (L0 * k) / 4), a1 = Math.max(0, u - L0 + (L0 * (k + 1)) / 4);
          if (a1 - a0 < 0.02) continue;
          ctx.globalAlpha = alpha * (hc ? 0.11 : 0.05) * (k + 1);
          strokePoly(ctx, subPath(an.E, a0, a1));
        }
      }
      ctx.globalAlpha = alpha;
      if (L.gem) {
        const [dx, dy] = DIRS[an.a.dir], ov = an.type === 'bump' && this.flash.has(an.a.id) ? th.danger : null;
        this._gemBatch([{ a: an.a, ox: dx * u, oy: dy * u, col: ov || (an.sup ? SUPER : null) }]);
        ctx.globalAlpha = 1;
        return;
      }
      // القطعة بترتفع شوي وبتنزلق على مسارها؛ وقت السلسلة إلها إطار مضيء
      const bad = an.type === 'bump' && this.flash.has(an.a.id), p = clamp(an.t / 0.12, 0, 1);
      const ring = bad ? '#ffffff' : hc || (an.a.kind === 'bolt' ? BOLT_GLOW : an.a.lit ? this._kindCol(an.a).b : null);
      this._block(an.a, an.E, u, { over: bad ? th.danger : an.sup ? SUPER : an.a.boom ? BURNT_C.b : null, ring, lift: an.type === 'exit' ? 0.22 * easeOut(p) : 0 });
      ctx.globalAlpha = 1;
    }

    /** السهم الخارق: شحن (رجعة لورا + رجفة)، وبعدها لهب وراه وهالة حول الراس */
    _drawSuper(an, lw, v) {
      const ctx = this.ctx, [dx, dy] = DIRS[an.a.dir], u = an.u || 0, w = an.t < 0 ? 1 + an.t / WIND : 1;
      const h = pointAt(an.E, u + an.n), R = (an.t < 0 ? 14 + 26 * w : 40 + 5 * Math.sin(this.time * 45)) / v.s, out = clamp((an.dist - u) / 2.5, 0, 1);
      ctx.save();
      if (an.t < 0) {
        const b = 0.6 * easeOut(w), j = 1.7 * w / v.s;
        ctx.translate(-dx * b + (Math.random() - 0.5) * 2 * j, -dy * b + (Math.random() - 0.5) * 2 * j);
      } else if (!RM) this._flame(an, u, lw, v, out);
      if (!RM) {
        const g = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], R);
        g.addColorStop(0, 'rgba(255,250,215,.95)'); g.addColorStop(0.35, 'rgba(255,190,60,.7)'); g.addColorStop(0.7, 'rgba(255,95,0,.28)'); g.addColorStop(1, 'rgba(255,70,0,0)');
        ctx.globalAlpha = (an.t < 0 ? w : 1) * out; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h[0], h[1], R, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      }
      this._drawMove(an, Math.max(lw * 1.25, Math.min(lw * 2, 3.4 / v.s)), v);
      ctx.restore();
    }

    /** لهب مدبّب ورا السهم: 3 طبقات، كل طبقة مضلّع واحد على طول المسار */
    _flame(an, u, lw, v, out) {
      const ctx = this.ctx, tip = u + an.n, len = Math.min(tip, Math.max(6, 170 / v.s) + an.n), N = 14, W = clamp(lw * 5, 19 / v.s, 34 / v.s);
      if (len < 0.1) return;
      const P = [];
      for (let i = 0; i <= N; i++) P.push(pointAt(an.E, tip - len + (len * i) / N));
      [['#ff3d00', 1, 0.5], ['#ff9500', 0.66, 0.75], ['#ffe27a', 0.34, 0.95]].forEach(([c, k, al], li) => {
        ctx.beginPath();
        const side = sg => { for (let q = 0; q <= N; q++) {
          const i = sg > 0 ? q : N - q, A = P[Math.max(0, i - 1)], B = P[Math.min(N, i + 1)], m = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, f = i / N;
          const w = sg * W * k * Math.pow(Math.max(0, f - li * 0.14), 0.8) * (0.82 + 0.18 * Math.sin(this.time * 48 + i * 1.9 + li * 2 + sg));
          ctx.lineTo(P[i][0] - (B[1] - A[1]) / m * w, P[i][1] + (B[0] - A[0]) / m * w);
        } };
        side(1); side(-1); ctx.closePath();
        ctx.globalAlpha = al * out; ctx.fillStyle = c; ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    /** جمر بيتناثر من الراس وهو طاير */
    _embers(an, dt) {
      an.em = (an.em || 0) + Math.min(0.034, dt) * 110;
      const s = this.view.s, [dx, dy] = DIRS[an.a.dir], h = pointAt(an.E, (an.u || 0) + an.n);
      for (; an.em >= 1; an.em--) {
        const w = (Math.random() - 0.5) * 190, f = -(40 + Math.random() * 130), life = 0.3 + Math.random() * 0.45;
        this.particles.push({ kind: 'spark', x: h[0], y: h[1], vx: (dx * f - dy * w) / s, vy: (dy * f + dx * w) / s, drag: 2, g: -30 / s, rot: 0, vr: 0,
          s: (1.6 + Math.random() * 3.2) / s, life, life0: life, c: FIRE[1 + ((Math.random() * 4) | 0)] });
      }
    }

    /** عدّاد الضربات جنب الراس: بيكبر مع كل سهم بينكسر */
    _drawCount(an, v) {
      if (!an.cnt || an.cnt < 2) return;
      const ctx = this.ctx, d = an.a.dir, h = pointAt(an.E, (an.u || 0) + an.n), px = 24 + Math.min(24, an.cnt * 3), k = 1 + 0.55 * Math.exp(-11 * (this.time - an.cntT));
      const x = v.ox + h[0] * v.s, y = v.oy + h[1] * v.s, off = 30 + px * 0.6;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      // لجهة نص الشاشة، ودايماً جوّا الحواف
      ctx.translate(clamp(d % 2 ? x + (x > this.cw / 2 ? -off : off) : x, px * 1.35, this.cw - px * 1.35), clamp(d % 2 ? y : y + (y > this.ch / 2 ? -off : off), 60, this.ch - 60));
      ctx.scale(k, k); ctx.rotate(-0.08);
      ctx.direction = 'ltr'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = `900 ${px}px Lalezar, sans-serif`;
      ctx.strokeStyle = '#7a1c00'; ctx.lineWidth = px * 0.26; ctx.strokeText('×' + an.cnt, 0, 0);
      ctx.fillStyle = '#ffd84a'; ctx.fillText('×' + an.cnt, 0, 0);
      ctx.restore();
    }

    /** سهم على خط الضربة: بيرجف وهو ناطر، وبعدها ومضة بيضا وبيتفتّت لقطع */
    _drawSmash(an, lw, v) {
      const ctx = this.ctx, a = an.a, L = this.L, tau = an.hit ? an.t - an.at : 0;
      const q = an.hit ? clamp(tau / Math.max(0.01, an.dur - an.at), 0, 1) : 0;
      ctx.save();
      if (an.bits && tau > 0.02) {
        const w = Math.max(0.6, 3.2 / v.s), ed = w + 2.4 / v.s, m = (1 - Math.exp(-3.2 * tau)) / 3.2, g = 210 / v.s * tau * tau;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const b of an.bits) {
          ctx.save();
          ctx.globalAlpha = 1 - q * q;
          ctx.translate(b.m[0] + b.vx * m, b.m[1] + b.vy * m + g); ctx.rotate(b.vr * m * 1.6);
          const k = 1.15 - 0.5 * q; ctx.scale(k, k);
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = ed; strokePoly(ctx, b.pts);
          ctx.strokeStyle = b.c; ctx.lineWidth = w; strokePoly(ctx, b.pts);
          ctx.restore();
        }
        ctx.restore();
        return;
      }
      if (an.hit) ctx.globalAlpha = an.bits ? 1 : 1 - q;
      else if (!RM) { const j = 1.3 / v.s; ctx.translate((Math.random() - 0.5) * 2 * j, (Math.random() - 0.5) * 2 * j); }
      const col = an.hit ? '#ffffff' : null;
      if (L.gem) this._gemBatch([{ a, ox: 0, oy: 0, col }]);
      else this._block(a, a.pts, 0, { over: col, ring: an.hit || RM ? null : '#ffffff' });   // وهي ناطرة: إطار أبيض فوق الرقعة المعتمة
      ctx.restore();
    }

    /** الإصبع نازل والضربة جاهزة: خط السير مضيء لحد الحافة، وكل سهم رح ينكسر معلّم */
    _drawAim(lw) {
      const a = this.arrows[this.aim];
      if (!a || !a.alive) return;
      const ctx = this.ctx, v = this.view, line = this.lineOf(a), [dx, dy] = DIRS[a.dir], p = a.pts[a.pts.length - 1];
      const len = (a.dir === 0 ? this.W - p[0] : a.dir === 2 ? p[0] : a.dir === 1 ? this.H - p[1] : p[1]) + 0.6;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = SUPER;
      const poly = x => strokePoly(ctx, x.pts.length > 1 ? x.pts : [[x.pts[0][0] - DIRS[x.dir][0] * 0.3, x.pts[0][1] - DIRS[x.dir][1] * 0.3], x.pts[0]]);
      const pu = RM ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 9);   // الأهداف بتنبض
      ctx.globalAlpha = 0.36 + 0.22 * pu; ctx.lineWidth = Math.max(lw * 4, 9 / v.s) * (0.9 + 0.25 * pu);
      for (const o of line) poly(o.a);
      ctx.globalAlpha = 0.7; poly(a);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + dx * len, p[1] + dy * len);
      ctx.globalAlpha = 0.3; ctx.lineWidth = Math.max(0.8, 16 / v.s); ctx.stroke();
      ctx.globalAlpha = 0.95; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(0.12, 2.4 / v.s);
      ctx.setLineDash([0.35, 0.35]); ctx.lineDashOffset = -this.time * 4; ctx.stroke();
      ctx.restore();
    }

    _drawLens(lw) {
      const ctx = this.ctx, th = this.theme, ln = this.lens;
      const a = this.arrows[ln.id];
      if (!a || !a.alive) return;
      const [dx, dy] = DIRS[a.dir];
      const p = a.pts[a.pts.length - 1];
      let len;
      if (ln.block) len = ln.block.dist - 0.5;
      else len = a.dir === 0 ? this.W - p[0] + 0.5 : a.dir === 2 ? p[0] + 0.5 : a.dir === 1 ? this.H - p[1] + 0.5 : p[1] + 0.5;
      const alpha = Math.min(1, ln.t / 0.4);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ln.block ? th.danger : th.ok;
      ctx.lineWidth = lw * 0.9;
      ctx.setLineDash([0.18, 0.18]);
      ctx.beginPath();
      ctx.moveTo(p[0] + dx * 0.45, p[1] + dy * 0.45);
      ctx.lineTo(p[0] + dx * len, p[1] + dy * len);
      ctx.stroke();
      ctx.setLineDash([]);
      if (ln.block) {
        const ex = p[0] + dx * (len + 0.5), ey = p[1] + dy * (len + 0.5);
        ctx.lineWidth = lw * 1.1;
        ctx.beginPath(); ctx.arc(ex, ey, 0.42, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // ——— اللمس والتكبير ———
    _bind() {
      const c = this.c;
      c.style.touchAction = 'none';
      const pos = e => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      c.addEventListener('pointerdown', e => {
        c.setPointerCapture && c.setPointerCapture(e.pointerId);
        const p = pos(e);
        this.pointers.set(e.pointerId, { x: p.x, y: p.y, x0: p.x, y0: p.y });
        if (this.pointers.size === 1) {
          const g = { type: 'tap', x0: p.x, y0: p.y, long: false };
          if (this.superArmed) this._aimAt(p.x, p.y);          // تصويب: الرفع بيطلق، والسحب بيلغي
          else g.timer = setTimeout(() => this._longPress(g), 400);
          this.gesture = g;
        } else if (this.pointers.size === 2) {
          if (this.gesture && this.gesture.timer) clearTimeout(this.gesture.timer);
          this.trace = null; this.aim = null;
          const [a, b] = [...this.pointers.values()];
          this.gesture = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx0: (a.x + b.x) / 2, my0: (a.y + b.y) / 2, v0: Object.assign({}, this.view) };
        }
      });
      c.addEventListener('pointermove', e => {
        const pt = this.pointers.get(e.pointerId);
        if (!pt) return;
        const p = pos(e);
        const px = pt.x, py = pt.y;
        pt.x = p.x; pt.y = p.y;
        const g = this.gesture;
        if (!g) return;
        if (g.type === 'pinch' && this.pointers.size >= 2) {
          const [a, b] = [...this.pointers.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const s = clamp(g.v0.s * d / g.d0, this.fitS * 0.9, Math.max(this.fitS, 70));
          const bx = (g.mx0 - g.v0.ox) / g.v0.s, by = (g.my0 - g.v0.oy) / g.v0.s;
          this.view = this._clampView({ s, ox: mx - bx * s, oy: my - by * s });
          this.kick();
        } else if (g.type === 'tap') {
          if (Math.hypot(p.x - g.x0, p.y - g.y0) > 9) {
            clearTimeout(g.timer); this.aim = null; this.kick();
            if (g.long) return; // أثناء التتبع
            g.type = this.zoomed ? 'pan' : 'none';
          }
        } else if (g.type === 'pan') {
          this.view = this._clampView({ s: this.view.s, ox: this.view.ox + (p.x - px), oy: this.view.oy + (p.y - py) });
          this.kick();
        }
      });
      const up = e => {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.delete(e.pointerId);
        const g = this.gesture;
        if (g && g.timer) clearTimeout(g.timer);
        if (this.aim != null) { this.aim = null; this.kick(); }
        if (g && g.type === 'tap' && !g.long && e.type === 'pointerup') this.tapAt(g.x0, g.y0);
        if (g && g.long) { this.trace = null; this.kick(); }
        if (g && g.type === 'pinch') {
          this.gesture = { type: 'none' };
          if (this.view.s < this.fitS) this.fit(true); else this.kick();   // الأصابع ارتفعت: الرقعة بتنرسم واضحة
        }
        if (!this.pointers.size) this.gesture = null;
      };
      c.addEventListener('pointerup', up);
      c.addEventListener('pointercancel', up);
      c.addEventListener('wheel', e => {
        e.preventDefault();
        const p = pos(e);
        const v = this.view;
        const s = clamp(v.s * Math.exp(-e.deltaY * 0.0015), this.fitS, Math.max(this.fitS, 70));
        const bx = (p.x - v.ox) / v.s, by = (p.y - v.oy) / v.s;
        this.view = this._clampView({ s, ox: p.x - bx * s, oy: p.y - by * s });
        this.kick();
      }, { passive: false });
    }

    /** نفس شرط tapAt (المسافة) حتى يلي بيبيّن هو يلي رح ينطلق */
    _aimAt(px, py) {
      if (!this.L || this.over || this.won) return;
      const v = this.view, cand = this.pick((px - v.ox) / v.s, (py - v.oy) / v.s);
      if (!cand.length || cand[0].d > Math.max(0.72, 16 / v.s)) return;
      const a = cand[0].a;
      if (a.alive && this.blockOf(a)) { this.aim = a.id; this.kick(); }
    }

    _longPress(g) {
      if (!this.L || this.gesture !== g || g.type !== 'tap') return;
      const v = this.view;
      const cand = this.pick((g.x0 - v.ox) / v.s, (g.y0 - v.oy) / v.s);
      if (!cand.length || cand[0].d > Math.max(0.75, 16 / v.s)) return;
      g.long = true;
      this.trace = cand[0].a.id;
      if (this.h.onTrace) this.h.onTrace();
      this.kick();
    }
  }

  // لون حافة السهم الملوّن: أغمق من لونه، أو أفتح قليلاً إذا كان اللون داكناً جداً
  const edgeCache = {};
  function edgeOf(hex) {
    let e = edgeCache[hex];
    if (e) return e;
    const n = parseInt(String(hex).slice(1, 7), 16) || 0;
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum < 70) { r += (255 - r) * 0.3; g += (255 - g) * 0.3; b += (255 - b) * 0.3; }
    else { r *= 0.66; g *= 0.66; b *= 0.68; }
    e = '#' + [r, g, b].map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
    edgeCache[hex] = e;
    return e;
  }
  // ——— ستايلات الأسهم (تجريبية: كل لوحة بالحزمة بستايل مختلف) ———
  // كل رسمة بإحداثيات محلية: الذيل عند 0، الرأس عند n-1، والسهم يأشّر لـ +x
  const pth = (g, pts) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); };
  const line = (g, x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const fillStroke = (g, f, e, w) => { g.fillStyle = f; g.fill(); if (e) { g.strokeStyle = e; g.lineWidth = w; g.stroke(); } };
  const basic = (g, n, t, hw) => { const s0 = -0.42, tip = n - 1 + 0.45, hb = tip - 0.46;
    pth(g, [[s0, -t], [hb, -t], [hb, -hw], [tip, 0], [hb, hw], [hb, t], [s0, t]]); };
  const SKINS = [
    { name: { ar: 'حلوى لامعة', en: 'Glossy candy' } },
    { name: { ar: 'سهم رماية 🏹', en: 'Archery' }, draw(g, n, c, e, lt) {
      const s0 = -0.44, tip = n - 1 + 0.47;
      g.strokeStyle = e; g.lineWidth = 0.17; line(g, s0 + 0.12, 0, tip - 0.3, 0);
      g.strokeStyle = c; g.lineWidth = 0.1; line(g, s0 + 0.12, 0, tip - 0.3, 0);
      for (const k of [-1, 1]) { pth(g, [[s0, 0], [s0 + 0.06, 0.32 * k], [s0 + 0.32, 0.3 * k], [s0 + 0.3, 0]]); fillStroke(g, lt, e, 0.045); }
      pth(g, [[tip, 0], [tip - 0.4, -0.27], [tip - 0.3, 0], [tip - 0.4, 0.27]]); fillStroke(g, c, e, 0.05);
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 0.035; line(g, tip - 0.08, -0.03, tip - 0.3, -0.17);
    } },
    { name: { ar: 'رؤوس متتابعة ›››', en: 'Chevrons' }, draw(g, n, c, e) {
      const s0 = -0.3, tip = n - 1 + 0.38, k = n === 1 ? 2 : n * 2, step = (tip - s0) / k;
      for (let i = 0; i < k; i++) { const x = s0 + (i + 1) * step, h = i === k - 1 ? 0.36 : 0.28;
        for (const [col, w] of [[e, 0.24], [c, 0.15]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x - h * 0.75, -h); g.lineTo(x, 0); g.lineTo(x - h * 0.75, h); g.stroke(); } }
    } },
    { name: { ar: 'عيون ظريفة 👀', en: 'Cuties' }, draw(g, n, c, e) {
      const s0 = -0.42, tip = n - 1 + 0.46, r = 0.36;
      g.beginPath(); g.arc(s0 + r, 0, r, Math.PI / 2, Math.PI * 1.5); g.lineTo(tip - 0.32, -r); g.lineTo(tip, 0); g.lineTo(tip - 0.32, r); g.closePath();
      fillStroke(g, c, e, 0.06);
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(s0 + 0.3, -0.17, 0.1, 0.05, -0.5, 0, 7); g.fill();
      const ex = tip - 0.5;
      for (const y of [-0.14, 0.14]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, y, 0.1, 0, 7); g.fill(); g.fillStyle = '#1d1b2e'; g.beginPath(); g.arc(ex + 0.035, y, 0.055, 0, 7); g.fill(); }
    } },
    { name: { ar: 'وهج النيون ✨', en: 'Neon' }, draw(g, n, c, e, lt) {
      basic(g, n, 0.15, 0.38);
      g.strokeStyle = c; g.globalAlpha *= 0.25; g.lineWidth = 0.26; g.stroke(); g.globalAlpha /= 0.25;
      g.fillStyle = 'rgba(20,16,40,.82)'; g.fill();
      g.strokeStyle = c; g.lineWidth = 0.09; g.stroke();
      g.strokeStyle = lt; g.lineWidth = 0.03; g.stroke();
    } },
    { name: { ar: 'طوابع ملونة', en: 'Sticker' }, draw(g, n, c, e) {
      g.save(); g.translate(0.04, 0.07); basic(g, n, 0.2, 0.42); g.fillStyle = g.strokeStyle = 'rgba(30,20,50,.22)'; g.lineWidth = 0.2; g.fill(); g.stroke(); g.restore();
      basic(g, n, 0.2, 0.42); g.strokeStyle = '#fff'; g.lineWidth = 0.18; g.stroke(); g.fillStyle = c; g.fill();
    } },
    { name: { ar: 'بكسل كلاسيكي 👾', en: '8-bit' }, draw(g, n, c, e, lt) {
      const u = 0.16, s0 = -0.4, tip = n - 1 + 0.48, hb = tip - 3 * u;
      const rects = [[s0, -u, hb - s0, 2 * u]];
      for (let j = 0; j < 3; j++) rects.push([hb + j * u, -(3 - j) * u, u, 2 * (3 - j) * u]);
      g.fillStyle = e; for (const [x, y, w, h] of rects) g.fillRect(x, y + 0.06, w, h);
      g.fillStyle = c; for (const [x, y, w, h] of rects) g.fillRect(x, y, w, h);
      g.fillStyle = lt; for (const [x, y, w] of rects) g.fillRect(x, y, w, 0.05);
    } },
    { name: { ar: 'طائرة ورقية ✈️', en: 'Paper plane' }, draw(g, n, c, e, lt) {
      const s0 = -0.44, tip = n - 1 + 0.47;
      pth(g, [[tip, 0], [s0, -0.38], [s0 + 0.22, 0], [s0, 0.38]]); fillStroke(g, c, e, 0.05);
      pth(g, [[tip, 0], [s0, -0.38], [s0 + 0.22, 0]]); g.fillStyle = lt; g.fill();
      g.strokeStyle = e; g.lineWidth = 0.035; line(g, s0 + 0.22, 0, tip - 0.04, 0);
    } },
    { name: { ar: 'عصا السكاكر 🍬', en: 'Candy cane' }, draw(g, n, c, e) {
      basic(g, n, 0.22, 0.44); g.fillStyle = c; g.fill();
      g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 0.1;
      for (let x = -1; x < n + 0.6; x += 0.3) line(g, x, 0.5, x + 0.45, -0.5);
      g.restore(); basic(g, n, 0.22, 0.44); g.strokeStyle = e; g.lineWidth = 0.055; g.stroke();
    } },
    { name: { ar: 'أزرار 🔘', en: 'Buttons' }, draw(g, n, c, e, lt) {
      if (n > 1) { g.strokeStyle = e; g.lineWidth = 0.32; line(g, 0, 0, n - 1, 0); }
      for (let i = 0; i < n; i++) {
        g.beginPath(); g.arc(i, 0.05, 0.41, 0, 7); g.fillStyle = e; g.fill();
        g.beginPath(); g.arc(i, 0, 0.41, 0, 7); g.fillStyle = c; g.fill();
        g.beginPath(); g.arc(i - 0.1, -0.13, 0.13, 0, 7); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();
      }
      const h = n - 1; pth(g, [[h + 0.24, 0], [h - 0.13, -0.22], [h - 0.13, 0.22]]); g.fillStyle = '#fff'; g.fill();
      for (let i = 0; i < n - 1; i++) { g.beginPath(); g.arc(i, 0, 0.08, 0, 7); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); }
    } },
    { name: { ar: 'صواريخ 🚀', en: 'Rockets' }, draw(g, n, c, e, lt, time) {
      const s0 = -0.3, tip = n - 1 + 0.47, r = 0.25;
      const fl = 0.16 + 0.05 * Math.sin(time * 18 + n);
      pth(g, [[s0 + 0.04, -0.12], [s0 - fl, 0], [s0 + 0.04, 0.12]]); g.fillStyle = '#ffb703'; g.fill();
      pth(g, [[s0 + 0.04, -0.06], [s0 - fl * 0.55, 0], [s0 + 0.04, 0.06]]); g.fillStyle = '#fff3b0'; g.fill();
      for (const k of [-1, 1]) { pth(g, [[s0, 0.12 * k], [s0 - 0.04, 0.4 * k], [s0 + 0.3, 0.2 * k]]); fillStroke(g, e, null); }
      g.beginPath(); g.moveTo(s0, -r); g.lineTo(tip - 0.36, -r); g.quadraticCurveTo(tip - 0.05, -r * 0.6, tip, 0); g.quadraticCurveTo(tip - 0.05, r * 0.6, tip - 0.36, r); g.lineTo(s0, r); g.closePath();
      fillStroke(g, c, e, 0.05);
      g.beginPath(); g.arc(tip - 0.48, 0, 0.1, 0, 7); fillStroke(g, '#bde0fe', e, 0.04);
    } },
  ];
  root.ArrowSkins = SKINS.map(k => k.name);

  // ——— ستايلات أسهم المراحل (تُشترى بالعملات من المتجر) ———
  const TUBE_K = '#161a3a', TUBE_W = { b: '#ffffff', h: '#ffffff' }, TUBE_INK = { b: '#1f2544', k: '#ffffff', h: '#5a6296' };
  const CANDY = ['#ff4d8d', '#ffb703', '#06d6a0', '#3a86ff', '#9b5de5', '#ff7a1a', '#00b4d8', '#e63946'];
  const hsl = (h, s, l) => 'hsl(' + Math.round(h) + ',' + s + '%,' + l + '%)';
  const fix = c => ({ b: c, e: edgeOf(c), h: lightOf(c) });
  const TRAILS = [
    { name: { ar: 'حبر كلاسيكي', en: 'Classic ink' }, sw: ['#1f2544'] },
    { name: { ar: 'أنابيب حلوى ملونة', en: 'Candy tubes' }, sw: CANDY.slice(0, 4), col: id => fix(CANDY[(id * 5) % CANDY.length]) },
    { name: { ar: 'جليد ناصع', en: 'Ice' }, sw: ['#9bdcff', '#cdeffd', '#3a86c8'], col: id => (id % 3 ? { b: '#8fd3ff', e: '#2f78c4', h: '#ffffff' } : { b: '#bfe9ff', e: '#3a86c8', h: '#ffffff' }) },
    { name: { ar: 'أطياف النيون', en: 'Neon' }, glow: true, sw: ['#ff2bd6', '#00e5ff', '#b3ff00'], col: id => { const c = ['#ff2bd6', '#00e5ff', '#b3ff00', '#ffd400'][id % 4]; return { b: c, e: '#1b1035', h: '#ffffff' }; } },
    { anim: true, name: { ar: 'بريق الذهب', en: 'Gold' }, sw: ['#f5b700', '#fff1a8', '#8a5a00'], col: (id, t) => ({ b: (Math.floor(t * 2 + id * 0.37) % 7) === 0 ? '#ffd84d' : '#f5b700', e: '#8a5a00', h: '#fff6c2' }) },
    { anim: true, name: { ar: 'حمم بركانية 🌋', en: 'Lava' }, glow: true, sw: ['#ff5400', '#ffd166', '#7a1500'], col: (id, t) => { const k = Math.floor(t * 6 + id * 1.7) % 3; return { b: ['#ff5400', '#ff7b00', '#ff3d00'][k], e: '#7a1500', h: '#ffd166' }; } },
    { anim: true, name: { ar: 'قوس قزح 🌈', en: 'Rainbow' }, sw: ['#ff4d4d', '#ffd400', '#2ecc71', '#3a86ff', '#9b5de5'], col: (id, t) => { const h = (Math.round(((id * 47 + t * 60) % 360) / 15) * 15); return { b: hsl(h, 90, 58), e: hsl(h, 70, 32), h: hsl(h, 100, 86) }; } },
    { anim: true, name: { ar: 'سديم المجرة 🌌', en: 'Galaxy' }, glow: true, sw: ['#7b2ff7', '#f107a3', '#1a0b3d'], col: (id, t) => { const h = 260 + 50 * Math.sin(t * 1.5 + id); const hq = Math.round(h / 10) * 10; return { b: hsl(hq, 85, 55), e: '#160a33', h: '#f5e1ff' }; } },
    // ——— حصرية للميداليات (لا تُشترى) ———
    { anim: true, medal: true, glow: true, name: { ar: 'ألماس نقي 💎', en: 'Diamond 💎' }, sw: ['#c9f3ff', '#ffffff', '#2f86c0'], col: (id, t) => ((Math.floor(t * 3 + id * 0.53) % 9) === 0 ? { b: '#ffffff', e: '#3aa0d8', h: '#ffffff' } : { b: id % 2 ? '#a8e8ff' : '#c9f3ff', e: '#2f86c0', h: '#ffffff' }) },
    { anim: true, medal: true, glow: true, name: { ar: 'شفق قطبي 🌠', en: 'Aurora 🌠' }, sw: ['#2bffb1', '#4cc9f0', '#b388ff'], col: (id, t) => { const h = Math.round((170 + 75 * Math.sin(t * 1.2 + id * 0.45)) / 10) * 10; return { b: hsl(h, 85, 58), e: hsl(h, 70, 24), h: hsl(h, 100, 88) }; } },
    { anim: true, medal: true, name: { ar: 'تاج ملكي 👑', en: 'Royal 👑' }, sw: ['#7b35a8', '#f5b700', '#2b0f40'], col: (id, t) => ((id + Math.floor(t * 1.5)) % 3 === 0 ? { b: '#f5b700', e: '#7a4a00', h: '#fff1a8' } : { b: '#7b35a8', e: '#2b0f40', h: '#e6c8ff' }) },
    { anim: true, medal: true, glow: true, name: { ar: 'سهم أسطوري 🔱', en: 'Legendary 🔱' }, sw: ['#00e5ff', '#ff3d7f', '#ffd166'], col: (id, t) => { const h = [190, 330, 45][Math.floor((t * 0.8 + id * 0.21) % 3)]; return { b: hsl(h, 95, 58), e: hsl(h, 80, 26), h: '#ffffff' }; } },
    // ——— 12 · موسمي: هدية ثيم رأس السنة (لا يُشترى؛ يبقى لمن أخذه بعد انتهاء الثيم) ———
    { anim: true, lights: true, holiday: true, name: { ar: 'أضواء الزينة 🎄', en: 'Festive Lights 🎄' }, sw: BULBS.slice(0, 4), col: () => ({ b: '#2d6a4f', e: '#1d3b2a', h: '#95d5b2' }) },
  ];
  root.ArrowTrails = TRAILS.map(k => ({ name: k.name, sw: k.sw, holiday: !!k.holiday }));

  const lumC = {};
  function lumOf(c) {
    if (lumC[c] != null) return lumC[c];
    const n = parseInt(String(c).slice(1, 7), 16) || 0, f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return (lumC[c] = 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255));
  }
  /** جنب القطعة: دايماً أغمق من وجهها */
  const sideC = {};
  function sideOf(c) { return sideC[c] || (sideC[c] = '#' + [16, 8, 0].map(k => Math.round((((parseInt(String(c).slice(1, 7), 16) || 0) >> k) & 255) * (k ? 0.6 : 0.66)).toString(16).padStart(2, '0')).join('')); }
  /** حافة الضوء: للألوان الغامقة أفتح من lightOf، وإلا القطع السودا بتلزق ببعض بالعين */
  function rimOf(c) { return lumOf(c) < 0.06 ? lightOf(lightOf(c)) : lightOf(c); }
  const lightCache = {};
  function lightOf(hex) {
    let e = lightCache[hex];
    if (e) return e;
    const n = parseInt(String(hex).slice(1, 7), 16) || 0;
    const m = v => Math.round(v + (255 - v) * 0.42).toString(16).padStart(2, '0');
    e = '#' + m((n >> 16) & 255) + m((n >> 8) & 255) + m(n & 255);
    lightCache[hex] = e;
    return e;
  }
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  function pointAt(E, t) {
    const i = clamp(Math.floor(t), 0, E.length - 2);
    const f = t - i;
    return [E[i][0] + (E[i + 1][0] - E[i][0]) * f, E[i][1] + (E[i + 1][1] - E[i][1]) * f];
  }
  function subPath(E, a, b) {
    const out = [pointAt(E, a)];
    for (let i = Math.ceil(a); i <= Math.floor(b); i++) if (i > a && i < b && i < E.length) out.push(E[i]);
    out.push(pointAt(E, b));
    return out;
  }
  function strokePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /** معاينة ستايل أسهم في المتجر: kind = 'trail' | 'skin' */
  root.drawArrowPreview = function (canvas, kind, idx, time) {
    const dpr = Math.min(3, root.devicePixelRatio || 1);
    const w = canvas.clientWidth || 120, h = canvas.clientHeight || 90;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    const s = Math.min(w / 4.4, h / 3.4);
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (w - 4.4 * s) / 2 + dpr * s * 0.2, dpr * (h - 3.4 * s) / 2 + dpr * s * 0.2);
    const f = Object.create(Engine.prototype);
    f.ctx = ctx; f.time = time || 0; f.theme = { ink: '#1f2544', cell: document.body.dataset.theme === 'dark' ? '#20253d' : '#eef1f8' };   // الغامق: سلك «أضواء الزينة» فاتح بالمعاينة كمان
    if (kind === 'trail') {
      f.trail = idx;
      f.view = { s };
      // نفس قطع اللعبة: شكل القطعة ثابت، والستايل = الخط المحفور عليها ولون الرأس
      const C = ['#ff8a3d', '#4cc9f0', '#ff5d8f'];
      const A = [
        { id: 0, pts: [[0.5, 2.6], [0.5, 1.6], [0.5, 0.6], [1.5, 0.6], [2.5, 0.6]], dir: 0 },
        { id: 1, pts: [[1.5, 2.6], [1.5, 1.6], [2.5, 1.6]], dir: 0 },
        { id: 2, pts: [[2.5, 2.6], [3.5, 2.6], [3.5, 1.6], [3.5, 0.6]], dir: 3 },
      ];
      for (const a of A) { a.cells = a.pts; a.cols = a.pts.map(() => C[a.id]); f._block(a, a.pts, 0, { flat: 1 }); }
    } else {
      f.packSkin = idx; f.L = { skin: idx };
      const C = ['#ff5d8f', '#ffb703', '#4cc9f0', '#06d6a0', '#9b5de5'];
      const mk = (x, y, n, dir, c) => {
        const D = DIRS[dir], pts = [], cells = [], cols = [];
        for (let i = 0; i < n; i++) { pts.push([x + D[0] * i, y + D[1] * i]); cells.push(i); cols.push(c); }
        return { a: { pts, cells, cols, dir }, ox: 0, oy: 0, col: null };
      };
      f._gemBatch([mk(0.5, 0.5, 2, 0, C[0]), mk(3.4, 0.5, 2, 1, C[2]), mk(0.5, 1.6, 1, 3, C[1]), mk(1.7, 2.6, 2, 0, C[3]), mk(1.6, 1.6, 1, 0, C[4])]);
    }
  };

  root.Engine = Engine;
})(window);
