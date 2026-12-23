/* سهام — القصة «قفل الأسهم»، الفصل الأول «المفتاح»
 * هون: نبضات القصة (متى بتطلع)، نصوصها (عربي + إنجليزي؛ باقي اللغات بتاخد الإنجليزي لحد ما تتترجم)، ورسومات البطاقات.
 * الرسومات بنفس نظام أشكال pictures.js بس مو جوّا PICTURES: ما بتدخل بالمراحل ولا بالمعرض ولا بأي عدّاد.
 * الحالة كلها مفاتيح بـ S.seen (بتندمج بين الأجهزة لحالها): st_<id> = انشافت، stGap = فوزات من آخر نبضة،
 * stLetter = تاريخ اليوم يلي انقطعت فيه الرسالة (الباقي «بيوصل» من اليوم يلي بعده).
 */
(function (root) {
  'use strict';
  const { C, E, Rr, P, Ln, CUT } = root;
  const D = { sh: 'n' };
  const PAL = {
    y: '#ffe08a', a: '#d99a06', p: '#f8ecc9', q: '#dcc48f', k: '#4a3b34', t: '#14b8a6', l: '#8cf0e2', u: '#0d8a7c',
    w: '#ecd9b4', x: '#cdb284', d: '#a86a36', f: '#70431f', z: '#3a86ff', s: '#fff7df', h: '#ff5d8f',
  };
  const star4 = (x, y, R, c) => P([x, y - R, x + R * 0.28, y - R * 0.28, x + R, y, x + R * 0.28, y + R * 0.28, x, y + R, x - R * 0.28, y + R * 0.28, x - R, y, x - R * 0.28, y - R * 0.28], c, D);

  const ART = {
    // المفتاح: حلقة وساق وسنّين
    key: [
      C(50, 27, 22, 'Y', { g: 'k' }), CUT(C(50, 27, 10.5)),
      Rr(44, 46, 12, 46, 3, 'Y', { g: 's' }),
      Rr(55, 66, 17, 9, 2, 'Y', { g: 's' }), Rr(55, 80, 12, 9, 2, 'Y', { g: 's' }),
      Rr(40, 44, 20, 8, 3, 'a'),
      star4(82, 16, 8, 'W'), star4(20, 60, 5, 'W'),
    ],
    // ورقة بخط الجد
    note: [
      P([20, 14, 82, 19, 79, 88, 15, 83], 'p'),
      P([82, 19, 68, 18, 81, 33], 'q', D),
      Ln([30, 33, 62, 36], 2.6, 'k', D), Ln([28, 45, 70, 49], 2.6, 'k', D), Ln([27, 57, 52, 60], 2.6, 'k', D),
      Ln([30, 73, 58, 75.5], 3.2, 'R', D), P([56, 69, 67, 76.5, 55, 82], 'R', D),
    ],
    // قنديل الدكّان
    lamp: [
      C(50, 11, 7, 'a'), CUT(C(50, 11, 3.4)),
      P([41, 18, 59, 18, 66, 31, 34, 31], 'a'),
      P([34, 31, 66, 31, 71, 72, 29, 72], 'y', { g: 'gl' }),
      E(50, 56, 7.5, 12, 0, 'O', D), E(50, 60, 3.6, 6.5, 0, 's', D),
      Ln([34, 31, 29, 72], 3, 'a', D), Ln([66, 31, 71, 72], 3, 'a', D), Ln([50, 31, 50, 40], 2.4, 'a', D),
      Rr(26, 71, 48, 9, 3, 'a'), Rr(34, 80, 32, 7, 2, 'a'),
    ],
    // نشّاب: سهم من أسهم اللوحة، بعيون ولسان
    nashab: [
      Ln([56, 52, 56, 70, 26, 70, 26, 94], 15, 't', D),
      Ln([52.5, 55, 52.5, 66.5, 22.5, 66.5, 22.5, 91], 2.2, 'l', D),
      P([56, 4, 92, 52, 20, 52], 't', { g: 'hd' }),
      C(45, 37, 8.5, 'W', D), C(67, 37, 8.5, 'W', D),
      C(47, 38.5, 4.2, 'K', D), C(69, 38.5, 4.2, 'K', D), C(48.4, 37, 1.4, 'W', D), C(70.4, 37, 1.4, 'W', D),
      Ln([49, 47.2, 56, 49.2, 63, 47.2], 1.8, 'K', D),
      E(58.5, 51.5, 3.4, 4.4, 0, 'h', D),
    ],
    // رسمة لجدار الدكّان، وفيها باب
    wall: [
      Rr(8, 12, 84, 76, 5, 'N'),
      Rr(15, 19, 70, 62, 2, 'p', D),
      Ln([15, 33, 85, 33], 1.6, 'x', D), Ln([15, 47, 85, 47], 1.6, 'x', D), Ln([15, 61, 85, 61], 1.6, 'x', D),
      Ln([30, 19, 30, 33], 1.6, 'x', D), Ln([68, 19, 68, 33], 1.6, 'x', D), Ln([22, 33, 22, 47], 1.6, 'x', D), Ln([76, 33, 76, 47], 1.6, 'x', D),
      Ln([28, 47, 28, 61], 1.6, 'x', D), Ln([72, 47, 72, 61], 1.6, 'x', D), Ln([22, 61, 22, 81], 1.6, 'x', D), Ln([78, 61, 78, 81], 1.6, 'x', D),
      Ln([38, 81, 38, 50, 41, 42, 50, 38, 59, 42, 62, 50, 62, 81], 3, 'z', D),
      C(57, 64, 2.2, 'z', D),
    ],
    // الباب، والجدار متشقق، ورسالة مختومة
    door: [
      Rr(6, 6, 88, 88, 7, 'w'),
      Ln([22, 6, 30, 20, 25, 30, 33, 42], 2.2, 'k', D), Ln([30, 20, 38, 22], 1.8, 'k', D),
      Ln([82, 94, 76, 80, 80, 72], 2, 'k', D),
      E(50, 46, 14, 17, 0, 'd', { g: 'dr' }), Rr(36, 46, 28, 48, 0, 'd', { g: 'dr' }),
      Ln([45, 31, 45, 92], 1.4, 'f', D), Ln([55, 31, 55, 92], 1.4, 'f', D),
      C(59.5, 64, 2.6, 'Y', D),
      P([8, 70, 36, 63, 41, 83, 13, 90], 's'),
      Ln([8, 70, 25, 80, 36, 63], 1.6, 'q', D),
      C(25, 79.5, 4.6, 'R', D),
    ],
    // الرسالة بنصّيها، وسهم ذهبي
    letter: [
      P([12, 18, 47, 14, 44, 28, 49, 42, 44, 56, 48, 70, 45, 86, 10, 82], 'p'),
      P([55, 15, 88, 20, 86, 88, 53, 86, 56, 72, 52, 58, 57, 44, 52, 30], 'p'),
      Ln([19, 30, 38, 28.5], 2.4, 'k', D), Ln([18, 41, 40, 40], 2.4, 'k', D), Ln([18, 52, 36, 51], 2.4, 'k', D),
      Ln([62, 31, 80, 33], 2.4, 'k', D), Ln([63, 42, 81, 44], 2.4, 'k', D),
      Ln([17, 70, 35, 66], 3.4, 'Y', D), P([33, 60.5, 43, 64.5, 35.5, 72], 'Y', D),
      C(70, 68, 8, 'R'), C(70, 68, 3.4, 'r', D),
    ],
  };

  // ——— النبضات بالترتيب. lv: أول مرحلة ممكن تطلع بعدها (فوز بالرحلة). pre: قبل اللعب. next: باليوم التالي ———
  const BEATS = [
    { id: 'open', art: 'key', pre: 1 },
    { id: 'note', art: 'note', lv: 1, who: 'note' },
    { id: 'lamp', art: 'lamp', lv: 5 },
    { id: 'nashab', art: 'nashab', lv: 10, who: 'nashab' },
    { id: 'wall', art: 'wall', lv: 15, who: 'nashab' },
    { id: 'door', art: 'door', lv: 20, who: 'letter' },
    { id: 'rest', art: 'letter', next: 1, who: 'letter2' },
  ];

  const TXT = {
    ar: {
      chapter: 'الفصل الأول · المفتاح', clue: 'دليل جديد', go: 'تابع', start: 'افتح الدكّان',
      journal: 'دفتر الدكّان', question: 'ماذا خبّأ الجد، ولماذا أقفل عليه بالأسهم؟',
      who: { note: 'ورقة بخط الجد', nashab: 'نشّاب', letter: 'رسالة مختومة، نصفها ممزّق', letter2: 'بقية الرسالة' },
      open: ['دكّان الجد سليم مغلق منذ سنة. اليوم وصل مفتاحه إلى حفيدته سهام.', 'لوحاته كلها مقفلة بالأسهم، ولا تُفتح إلا بالترتيب الصحيح.'],
      note: ['«من يفهم الترتيب… يفهمني.»', 'وُجدت داخل أول لوحة فُتحت.'],
      lamp: ['قنديل الدكّان أضاء وحده. كأنّ أحداً كان ينتظر.', 'ويبقى مضيئاً مع كل يوم عودة.'],
      nashab: ['«أخيراً! سنة كاملة وأنا معلّق هنا.»', 'نشّاب: أول سهم صنعه الجد… وأطولها لساناً.'],
      wall: ['«رسمة لجدار الدكّان… وفيها باب ليس عندنا!»', 'الجد لا يرسم شيئاً بلا سبب.'],
      door: ['«يا سهام، لا تفتحي الباب قبل أن…»', 'النصف الآخر أُرسل بالبريد. يصل غداً صباحاً.'],
      rest: ['«…تجدي السهم الذهبي. ولا تثقي بمن يسأل عنه.»', 'انتهى الفصل الأول. الفصل الثاني قريباً.'],
      bolt: 'نشّاب: «هذا زنبرك جدّك. لا ينتظر إذناً.»',
      stNext: 'الدليل التالي في لوحة المرحلة {n}', stSoon: 'الدليل التالي في لوحة قريبة',
      stWait: 'بقية الرسالة تصل غداً صباحاً', stHere: 'وصلت بقية الرسالة! المسها لتقرأها', stDone: 'انتهى الفصل الأول. الفصل الثاني قريباً',
      stStart: 'ابدأ اللعب لتفتح الدكّان', locked: 'لم يُكتشف بعد',
    },
    en: {
      chapter: 'Chapter 1 · The Key', clue: 'New clue', go: 'Continue', start: 'Open the shop',
      journal: 'Shop journal', question: 'What did Grandpa hide, and why lock it with arrows?',
      who: { note: 'A note in Grandpa’s hand', nashab: 'Nashab', letter: 'A sealed letter, torn in half', letter2: 'The rest of the letter' },
      open: ['Grandpa Salim’s shop has been shut for a year. Today its key reached Siham.', 'His granddaughter finds every painting locked with arrows. They open only in the right order.'],
      note: ['“Whoever understands the order… understands me.”', 'Found inside the first painting she opened.'],
      lamp: ['The shop lantern lit by itself. As if someone had been waiting.', 'It stays lit every day you come back.'],
      nashab: ['“Finally! A whole year hanging on this wall.”', 'Nashab: the first arrow Grandpa ever made… and the cheekiest.'],
      wall: ['“A sketch of the shop wall… with a door we don’t have!”', 'Grandpa never drew anything without a reason.'],
      door: ['“Siham, do not open the door before you…”', 'The other half was sent by post. It arrives tomorrow morning.'],
      rest: ['“…find the golden arrow. And trust no one who asks about it.”', 'End of Chapter 1. Chapter 2 is coming soon.'],
      bolt: 'Nashab: “That’s Grandpa’s spring. It never waits for permission.”',
      stNext: 'Next clue: the painting of level {n}', stSoon: 'Next clue: a painting coming up',
      stWait: 'The rest of the letter arrives tomorrow morning', stHere: 'The rest of the letter is here! Tap to read', stDone: 'End of Chapter 1. Chapter 2 is coming soon',
      stStart: 'Start playing to open the shop', locked: 'Not found yet',
    },
  };
  const T = (lang, k) => { const a = TXT[lang] || TXT.en; return a[k] != null ? a[k] : TXT.en[k]; };

  /** يرسم رسمة البطاقة على canvas (مربّع)، بدقة الشاشة */
  function draw(canvas, art) {
    const shapes = ART[art];
    if (!shapes || !root.hdCanvas) return;
    const dpr = Math.min(3, root.devicePixelRatio || 1), sz = canvas.clientWidth || 150;
    const k = Math.max(6, Math.min(40, Math.ceil(sz * dpr / 20)));
    const hd = root.hdCanvas({ id: 'story-' + art, shapes, palette: PAL }, 20, false, k);
    if (!hd) return;
    canvas.width = sz * dpr; canvas.height = sz * dpr;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, sz, sz);
    const s = Math.min(sz / hd.width, sz / hd.height) * 0.92, w = hd.width * s, h = hd.height * s;
    g.imageSmoothingQuality = 'high';
    g.drawImage(hd, (sz - w) / 2, (sz - h) / 2, w, h);
  }

  root.Story = { BEATS, ART, T, draw, LAST_LV: 20 };
})(typeof window !== 'undefined' ? window : globalThis);
