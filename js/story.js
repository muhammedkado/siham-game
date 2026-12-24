/* سهام — القصة «قفل الأسهم»: الفصل الأول «المفتاح» (1–20) والثاني «الباب المخفي» (25–90)
 * هون: نبضات القصة (متى بتطلع)، نصوصها (عربي + إنجليزي؛ باقي اللغات بتاخد الإنجليزي لحد ما تتترجم)، ورسومات البطاقات.
 * الرسومات بنفس نظام أشكال pictures.js بس مو جوّا PICTURES: ما بتدخل بالمراحل ولا بالمعرض ولا بأي عدّاد.
 * الحالة كلها مفاتيح بـ S.seen (بتندمج بين الأجهزة لحالها): st_<id> = انشافت، stGap = فوزات من آخر نبضة،
 * stLetter / stNight = تاريخ آخر دليل بالفصل (الأول / الثاني): الباقي بيطلع من اليوم يلي بعده.
 * فصل جديد ما بيبلّش قبل ما ينقرا آخر دليل باليوم التالي من الفصل يلي قبله.
 */
(function (root) {
  'use strict';
  const { C, E, Rr, P, Ln, CUT } = root;
  const D = { sh: 'n' };
  const PAL = {
    y: '#ffe08a', a: '#d99a06', p: '#f8ecc9', q: '#dcc48f', k: '#4a3b34', t: '#14b8a6', l: '#8cf0e2', u: '#0d8a7c',
    m: '#1c2350', i: '#2f3b7c', j: '#e9782a', c: '#f3e2bd', o: '#fff1a8',
    w: '#ecd9b4', x: '#cdb284', d: '#a86a36', f: '#70431f', z: '#3a86ff', s: '#fff7df', h: '#ff5d8f',
  };
  const star4 = (x, y, R, c) => P([x, y - R, x + R * 0.28, y - R * 0.28, x + R, y, x + R * 0.28, y + R * 0.28, x, y + R, x - R * 0.28, y + R * 0.28, x - R, y, x - R * 0.28, y - R * 0.28], c, D);

  /** نقاط قوس دائرة/بيضوي لخط منحني */
  const arc = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); } return o; };
  /** سهم ذهبي واقف: x = محوره، y0 = راسه، y1 = آخر الريش */
  const goldUp = (x, y0, y1, k) => [
    Ln([x, y0 + 12 * k, x, y1 - 3 * k], 5 * k, 'a', D), Ln([x - 0.8 * k, y0 + 12 * k, x - 0.8 * k, y1 - 3 * k], 2.4 * k, 'Y', D),
    P([x, y1 - 16 * k, x + 8 * k, y1 - 8 * k, x + 8 * k, y1 + 2 * k, x, y1 - 6 * k, x - 8 * k, y1 + 2 * k, x - 8 * k, y1 - 8 * k], 'R', D),
    P([x, y0, x + 10 * k, y0 + 17 * k, x, y0 + 13 * k, x - 10 * k, y0 + 17 * k], 'a', D), P([x, y0 + 3 * k, x + 6 * k, y0 + 13.4 * k, x, y0 + 10.6 * k, x - 6 * k, y0 + 13.4 * k], 'Y', D),
  ];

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
    // ——— الفصل الثاني ———
    // لوحة عبث بها أحد: خدوش وفخ مزروع بالزاوية
    tamper: [
      Rr(6, 8, 80, 74, 5, 'N'), Rr(13, 15, 66, 60, 2, 'b', D),
      C(64, 28, 7, 'Y', D), P([13, 75, 13, 58, 33, 38, 50, 58, 60, 48, 79, 66, 79, 75], 'G', D), P([33, 38, 40, 46, 34, 50, 28, 43], 'W', D),
      Ln([26, 20, 42, 64], 2.6, 'k', D), Ln([36, 18, 52, 62], 2.6, 'k', D), Ln([46, 17, 61, 57], 2.6, 'k', D),
      Ln(arc(76, 58, 9, 12, 180, 300, 8), 2.6, 'd', D), star4(82, 45, 8, 'O'), star4(82, 45, 4, 'Y'),
      C(70, 78, 16, 'K'), Rr(63, 58, 11, 7, 2, 'e'), C(64, 72, 3.6, 'e', D),
    ],
    // السهم الذهبي جوّا القنديل
    gold: [
      C(50, 8, 6, 'a'), CUT(C(50, 8, 2.8)),
      P([38, 14, 62, 14, 73, 27, 27, 27], 'a'),
      P([27, 27, 73, 27, 79, 82, 21, 82], 'o', { g: 'gl' }),
      ...goldUp(50, 30, 78, 1.05),
      Ln([27, 27, 21, 82], 3, 'a', D), Ln([73, 27, 79, 82], 3, 'a', D),
      Rr(17, 81, 66, 9, 3, 'a'), Rr(28, 90, 44, 6, 2, 'a'),
      star4(33, 42, 5, 'W'), star4(66, 58, 6, 'W'), star4(75, 10, 6, 'Y'), star4(24, 13, 5, 'Y'),
    ],
    // الزبون الغريب: قبعة ومعطف ووجه بالظل… وطرف ذيل برتقالي
    visitor: [
      Ln(arc(68, 68, 19, 20, 95, -40, 12), 13, 'j', D), C(85, 53, 7.6, 'W', D), P([79, 50, 86, 36, 92, 52], 'W', D),
      P([28, 58, 40, 50, 60, 50, 72, 58, 80, 96, 20, 96], 'i', { g: 'ct' }),
      E(50, 37, 15, 18, 0, 'K', D),
      E(44, 38, 3, 2, 0, 'Y', D), E(56, 38, 3, 2, 0, 'Y', D), E(44, 38, 0.9, 1.8, 0, 'K', D), E(56, 38, 0.9, 1.8, 0, 'K', D),
      P([28, 58, 34, 41, 50, 62, 45, 74], 'm', D), P([72, 58, 66, 41, 50, 62, 55, 74], 'm', D),
      Ln([50, 66, 50, 96], 1.8, 'm', D), C(55, 76, 2, 'Y', D), C(55, 86, 2, 'Y', D),
      E(50, 28, 30, 6.5, 0, 'M', { g: 'ht' }), P([33, 27, 36, 8, 45, 5, 50, 8, 55, 5, 64, 8, 67, 27], 'M', { g: 'ht' }),
      Ln([34.5, 22.5, 50, 24.5, 65.5, 22.5], 4, 'R', D),
    ],
    // الباب انفتح: ضوء من الغرفة، والسهم الذهبي بمكان القفل
    room: [
      Rr(4, 5, 92, 90, 7, 'w'),
      Ln([4, 27, 24, 27], 1.6, 'x', D), Ln([4, 50, 24, 50], 1.6, 'x', D), Ln([4, 73, 24, 73], 1.6, 'x', D), Ln([14, 27, 14, 50], 1.6, 'x', D), Ln([14, 73, 14, 95], 1.6, 'x', D), Ln([14, 5, 14, 27], 1.6, 'x', D),
      E(44, 38, 21, 24, 0, 'f', D), Rr(23, 38, 42, 57, 0, 'f', D),
      E(44, 39, 17, 20, 0, 'o', D), Rr(27, 39, 34, 56, 0, 'o', D),
      P([27, 95, 37, 76, 51, 76, 61, 95], 'y', D), E(44, 50, 8, 11, 0, 's', D), Rr(36, 50, 16, 26, 0, 's', D),
      star4(37, 34, 4, 'W'), star4(52, 40, 3.4, 'W'),
      P([61, 24, 88, 14, 88, 98, 61, 95], 'd', { g: 'dr' }), Ln([70, 21, 70, 95.5], 1.4, 'f', D), Ln([79, 18, 79, 96.5], 1.4, 'f', D),
      Ln([92, 58, 72, 58], 4.6, 'a', D), Ln([92, 57.4, 72, 57.4], 2.2, 'Y', D), P([62, 58, 75, 50.5, 72, 58, 75, 65.5], 'Y', D),
      P([84, 58, 90, 51, 97, 51, 91, 58, 97, 65, 90, 65], 'R', D),
    ],
    // قوس صغير، معلّق فيه ورقة
    bow: [
      Ln([30, 9, 30, 91], 1.6, 'q', D),
      Ln(arc(28, 50, 40, 42, -84, 84, 22), 7.5, 'f', D), Ln(arc(28, 50, 40, 42, -80, 80, 22), 4.4, 'd', D),
      Ln(arc(28, 50, 40, 42, -15, 15, 6), 10, 'R', D), Ln(arc(28, 50, 40, 42, -9, -7, 2), 10, 'r', D), Ln(arc(28, 50, 40, 42, 7, 9, 2), 10, 'r', D),
      C(31, 8.5, 4, 'Y', D), C(31, 91.5, 4, 'Y', D),
      Ln([66, 66, 74, 72], 1.6, 'k', D), P([68, 71, 90, 66, 94, 84, 72, 89], 'p'), Ln([74, 76, 87, 73], 1.8, 'k', D), Ln([75.5, 82, 84, 80], 1.8, 'k', D),
      star4(82, 24, 7, 'Y'), star4(80, 46, 4, 'W'),
    ],
    // دفتر الزبائن: صفحة أسماء، وصفحة جوابها فاضي
    ledger: [
      P([4, 24, 50, 30, 96, 24, 96, 84, 50, 90, 4, 84], 'M'),
      P([8, 20, 30, 18, 50, 26, 50, 85, 30, 78, 8, 80], 'p', { g: 'l1' }), P([92, 20, 70, 18, 50, 26, 50, 85, 70, 78, 92, 80], 'p', { g: 'l2' }),
      Ln([50, 26, 50, 85], 1.8, 'q', D),
      ...[32, 42, 52, 62].flatMap((y, i) => [C(15, y, 2.4, ['R', 'z', 'G', 'O'][i], D), Ln([21, y, 40 - (i % 2) * 5, y + 1.6], 2.4, 'k', D), Ln([58, y + 2, 85, y], 1.3, 'x', D)]),
      Ln(arc(72, 40, 8, 8, 190, 400, 12).concat([72, 54]), 4.6, 'R', D), C(72, 63, 2.9, 'R', D),
      P([44, 24, 50, 26, 50, 97, 47, 92, 44, 96], 'R', D),
    ],
    // صورة قديمة: الجد وتلميذه، ووجه التلميذ مقصوص
    photo: [
      P([10, 12, 86, 6, 91, 88, 15, 94], 's'), P([17, 19, 80, 14, 84, 73, 21, 78], 'c', D),
      P([22, 77, 25, 58, 34, 52, 44, 51, 52, 57, 54, 75], 'f', D), C(38, 39, 11, 'n', D),
      P([28, 40, 48, 39, 45, 53, 38, 58, 31, 53], 'W', D), P([30, 32, 31.5, 21, 44, 20, 46.5, 31], 'r', D), Ln([44, 20.5, 49, 24], 1.4, 'k', D),
      C(34.5, 37, 1.5, 'K', D), C(42, 36.6, 1.5, 'K', D),
      P([56, 74.5, 57, 60, 63, 55, 73, 54, 79, 58, 82, 73], 'e', D),
      CUT(P([55, 40, 59, 31, 67, 27, 76, 31, 80, 41, 76, 51, 67, 55, 58, 50], 'W')),
      P([38, 2, 58, 0.5, 59, 10, 39, 11.5], 'y', D),
    ],
    // ليل، ولوحة فُتحت وطلاؤها ينقّط
    night: [
      Rr(4, 4, 92, 92, 8, 'm', { g: 'bg' }),
      C(76, 22, 11, 'o', D), C(70.5, 19, 9.5, 'm', D), star4(20, 16, 4, 'o'), star4(46, 12, 3, 'o'), star4(88, 44, 3, 'o'),
      Rr(15, 30, 58, 50, 4, 'N'), Rr(21, 36, 46, 38, 1.5, 'S', D),
      C(34, 47, 6, 'O', D), P([21, 74, 21, 64, 36, 54, 48, 64, 58, 52, 67, 62, 67, 74], 'P', D),
      Ln([29, 74, 29, 86], 4.4, 'P', D), Ln([42, 74, 42, 80], 4.4, 'P', D), Ln([57, 74, 57, 90], 4.4, 'P', D),
      Ln([84, 58, 84, 68], 2, 'o', D), C(84, 74, 0.1, 'm', D),
      Ln([82, 90, 82, 74], 5.4, 'a', D), E(82, 67, 3.6, 6, 0, 'O', D), E(82, 69, 1.7, 3, 0, 'o', D),
    ],
    // الأثر بعد ما جفّ الطلاء
    paw: [
      Rr(6, 6, 88, 88, 6, 'N'), Rr(14, 14, 72, 72, 2, 'S', D),
      E(50, 63, 15.5, 12.5, 0, 'j', D), C(41, 68, 7.5, 'j', D), C(59, 68, 7.5, 'j', D),
      E(28.5, 49, 6, 8.4, -22, 'j', D), E(42, 37, 6.4, 9, -6, 'j', D), E(58, 37, 6.4, 9, 6, 'j', D), E(71.5, 49, 6, 8.4, 22, 'j', D),
      P([22, 39, 25, 32, 28, 38], 'k', D), P([38.6, 26, 41, 19, 44, 26], 'k', D), P([56, 26, 59, 19, 61.4, 26], 'k', D), P([72, 38, 75, 32, 78, 39], 'k', D),
      C(22, 77, 2.6, 'j', D), C(78, 24, 2, 'j', D), C(80, 79, 1.8, 'j', D),
    ],
  };

  // ——— النبضات بالترتيب. lv: أول مرحلة ممكن تطلع بعدها (فوز بالرحلة). pre: قبل اللعب. next: باليوم التالي ———
  // ch: الفصل. next: بتطلع بالرئيسية من اليوم يلي بعد آخر دليل بفصلها (CH[ch].last)
  const BEATS = [
    { id: 'open', ch: 1, art: 'key', pre: 1 },
    { id: 'note', ch: 1, art: 'note', lv: 1, who: 'note' },
    { id: 'lamp', ch: 1, art: 'lamp', lv: 5 },
    { id: 'nashab', ch: 1, art: 'nashab', lv: 10, who: 'nashab' },
    { id: 'wall', ch: 1, art: 'wall', lv: 15, who: 'nashab' },
    { id: 'door', ch: 1, art: 'door', lv: 20, who: 'letter' },
    { id: 'rest', ch: 1, art: 'letter', next: 1, who: 'letter2' },
    { id: 'tamper', ch: 2, art: 'tamper', lv: 25, who: 'nashab' },
    { id: 'gold', ch: 2, art: 'gold', lv: 30 },
    { id: 'visitor', ch: 2, art: 'visitor', lv: 40, who: 'visitor' },
    { id: 'room', ch: 2, art: 'room', lv: 50 },
    { id: 'bow', ch: 2, art: 'bow', lv: 60 },
    { id: 'ledger', ch: 2, art: 'ledger', lv: 70, who: 'ledger' },
    { id: 'photo', ch: 2, art: 'photo', lv: 80 },
    { id: 'night', ch: 2, art: 'night', lv: 90 },
    { id: 'paw', ch: 2, art: 'paw', next: 1 },
  ];
  // آخر دليل بكل فصل (بيسجّل تاريخه)، وتتمته باليوم التالي
  const CH = { 1: { last: 'door', rest: 'rest', date: 'stLetter', icon: '✉️' }, 2: { last: 'night', rest: 'paw', date: 'stNight', icon: '🎨' } };

  const TXT = {
    ar: {
      chapter: { 1: 'الفصل الأول · المفتاح', 2: 'الفصل الثاني · الباب المخفي' }, tab: { 1: 'المفتاح', 2: 'الباب المخفي' }, clue: 'دليل جديد', go: 'تابع', start: 'افتح الدكّان',
      journal: 'دفتر الدكّان', question: 'ماذا خبّأ الجد، ولماذا أقفل عليه بالأسهم؟',
      who: { note: 'ورقة بخط الجد', nashab: 'نشّاب', letter: 'رسالة مختومة، نصفها ممزّق', letter2: 'بقية الرسالة', visitor: 'زبون غريب', ledger: 'دفتر زبائن الجد' },
      open: ['دكّان الجد سليم مغلق منذ سنة. اليوم وصل مفتاحه إلى حفيدته سهام.', 'لوحاته كلها مقفلة بالأسهم، ولا تُفتح إلا بالترتيب الصحيح.'],
      note: ['«من يفهم الترتيب… يفهمني.»', 'وُجدت داخل أول لوحة فُتحت.'],
      lamp: ['قنديل الدكّان أضاء وحده. كأنّ أحداً كان ينتظر.', 'ويبقى مضيئاً مع كل يوم عودة.'],
      nashab: ['«أخيراً! سنة كاملة وأنا معلّق هنا.»', 'نشّاب: أول سهم صنعه الجد… وأطولها لساناً.'],
      wall: ['«رسمة لجدار الدكّان… وفيها باب ليس عندنا!»', 'الجد لا يرسم شيئاً بلا سبب.'],
      door: ['«يا سهام، لا تفتحي الباب قبل أن…»', 'النصف الآخر أُرسل بالبريد. يصل غداً صباحاً.'],
      rest: ['«…تجدي السهم الذهبي. ولا تثقي بمن يسأل عنه.»', 'انتهى الفصل الأول… والثاني يبدأ خلف الجدار.'],
      tamper: ['«هذه اللوحة عبث بها أحد! من غيركِ معه مفتاح؟»', 'أقفال الجد لا تنفجر. هذا فخّ.'],
      gold: ['السهم الذهبي! كان داخل القنديل طوال الوقت.', 'لهذا أضاء وحده يوم عادت سهام.'],
      visitor: ['«أشتري الدكّان بكل ما فيه… والسهم الذهبي أولاً.»', 'لكنّ سهام لم تخبر أحداً عن السهم.'],
      room: ['السهم الذهبي هو مفتاح الباب!', 'وخلف الجدار غرفة لم يذكرها الجد قط.'],
      bow: ['في الغرفة قوس واحد… على مقاس يد طفلة.', 'ومعه ورقة بخط الجد: «ليس وقته بعد.»'],
      ledger: ['«من أرسلك؟» سؤال بلا جواب في كل صفحة.', 'كل يوم زبون جديد ولوحة جديدة. أهي صدفة؟'],
      photo: ['صورة قديمة: الجد ومعه تلميذ… ووجهه مقصوص.', 'سكت نشّاب فجأة. ونشّاب لا يسكت أبداً.'],
      night: ['لوحة فُتحت في الليل… وليست سهام من فتحها.', 'الطلاء ما زال رطباً. غداً صباحاً يجفّ ويظهر الأثر.'],
      paw: ['جفّ الطلاء… وظهر أثر مخلب.', 'نشّاب: «فتحها بالترتيب الصحيح! من علّمه؟»'],
      bolt: 'نشّاب: «هذا زنبرك جدّك. لا ينتظر إذناً.»', bomb: 'نشّاب: «هذه ليست من صنع جدّك. أحدٌ زرعها هنا!»',
      stNext: 'الدليل التالي في لوحة المرحلة {n}', stSoon: 'الدليل التالي في لوحة قريبة',
      stWait: { 1: 'بقية الرسالة تصل غداً صباحاً', 2: 'الطلاء يجفّ. الأثر يظهر غداً صباحاً' },
      stHere: { 1: 'وصلت بقية الرسالة! المسها لتقرأها', 2: 'جفّ الطلاء! المس اللوحة لترى الأثر' },
      stDone: 'انتهى الفصل الثاني. الفصل الثالث قريباً', stChDone: 'اكتمل هذا الفصل',
      stStart: 'ابدأ اللعب لتفتح الدكّان', locked: 'لم يُكتشف بعد',
    },
    en: {
      chapter: { 1: 'Chapter 1 · The Key', 2: 'Chapter 2 · The Hidden Door' }, tab: { 1: 'The Key', 2: 'The Hidden Door' }, clue: 'New clue', go: 'Continue', start: 'Open the shop',
      journal: 'Shop journal', question: 'What did Grandpa hide, and why lock it with arrows?',
      who: { note: 'A note in Grandpa’s hand', nashab: 'Nashab', letter: 'A sealed letter, torn in half', letter2: 'The rest of the letter', visitor: 'A strange customer', ledger: 'Grandpa’s customer book' },
      open: ['Grandpa Salim’s shop has been shut for a year. Today its key reached Siham.', 'His granddaughter finds every painting locked with arrows. They open only in the right order.'],
      note: ['“Whoever understands the order… understands me.”', 'Found inside the first painting she opened.'],
      lamp: ['The shop lantern lit by itself. As if someone had been waiting.', 'It stays lit every day you come back.'],
      nashab: ['“Finally! A whole year hanging on this wall.”', 'Nashab: the first arrow Grandpa ever made… and the cheekiest.'],
      wall: ['“A sketch of the shop wall… with a door we don’t have!”', 'Grandpa never drew anything without a reason.'],
      door: ['“Siham, do not open the door before you…”', 'The other half was sent by post. It arrives tomorrow morning.'],
      rest: ['“…find the golden arrow. And trust no one who asks about it.”', 'End of Chapter 1… Chapter 2 begins behind the wall.'],
      tamper: ['“Someone tampered with this painting! Who else has a key?”', 'Grandpa’s locks never explode. This is a trap.'],
      gold: ['The golden arrow! It was inside the lantern all along.', 'That is why it lit up the day Siham came back.'],
      visitor: ['“I’ll buy the shop and all in it… the golden arrow first.”', 'But Siham never told anyone about the arrow.'],
      room: ['The golden arrow is the key to the door!', 'Behind the wall: a room Grandpa never mentioned.'],
      bow: ['In the room, a single bow… made for a little girl’s hand.', 'With a note from Grandpa: “Not yet.”'],
      ledger: ['“Who sent you?” Left blank on every single page.', 'Every day a new customer, a new painting. By chance?'],
      photo: ['An old photo: Grandpa and an apprentice… his face cut out.', 'Nashab went quiet. And Nashab never goes quiet.'],
      night: ['A painting was opened at night… and not by Siham.', 'The paint is still wet. By tomorrow morning it will dry and show the mark.'],
      paw: ['The paint has dried… and there is a paw print.', 'Nashab: “It was opened in the right order! Who taught him?”'],
      bolt: 'Nashab: “That’s Grandpa’s spring. It never waits for permission.”', bomb: 'Nashab: “Grandpa never made this. Someone planted it here!”',
      stNext: 'Next clue: the painting of level {n}', stSoon: 'Next clue: a painting coming up',
      stWait: { 1: 'The rest of the letter arrives tomorrow morning', 2: 'The paint is drying. The mark will show tomorrow morning' },
      stHere: { 1: 'The rest of the letter is here! Tap to read', 2: 'The paint is dry! Tap the painting to see the mark' },
      stDone: 'End of Chapter 2. Chapter 3 is coming soon', stChDone: 'This chapter is complete',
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

  root.Story = { BEATS, CH, ART, T, draw };
})(typeof window !== 'undefined' ? window : globalThis);
