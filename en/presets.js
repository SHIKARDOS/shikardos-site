/* SHIKARDOS AUDIO — «Пресеты под наушники».
 *
 * Расчёт здесь — ОДИН В ОДИН с 04_Испытания/AutoEq/свой_расчёт/7_пять_характеров.py
 * (те же формулы RBJ, что стоят в нашем движке, тот же пре-гейн, тот же текст файла).
 * Сверка JS ↔ Python: 04_Испытания/AutoEq/свой_расчёт/9_сверка_страницы.py.
 * Если меняешь характеры или формулы — меняй в ОБОИХ местах и запускай сверку.
 *
 * Как это работает и почему честно. Кривая AutoEq — это разница между целью автора
 * и тем, что он намерил. Поэтому наш характер считается так, без гаданий про чужие
 * наушники:
 *
 *     наша_коррекция = коррекция_автора + (наша_цель − цель_автора)
 *
 * Вторая скобка — «дельта характера»: две-три мягких фильтра (Q ≤ 2, ±1…4 дБ).
 *
 * Данные: presets-data.json — {v, models:[{n: модель, a: чей замер, r: стенд,
 * t: in-ear | over-ear | earbud, f: [[тип, Гц, дБ, Q], …]}]}. Собирает
 * 04_Испытания/AutoEq/свой_расчёт/8_собрать_индекс_сайта.py.
 *
 * Подключение: <script src="presets.js" defer data-root=""></script>
 * data-root — путь до корня сайта ("" на русских страницах, "../" на /en/).
 */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- расчёт

  var RATE = 48000;     // как в Python и в плане пре-гейна плеера
  var ZAPAS_DB = 0.5;   // тот же запас, что у AutoEq и у нас в плеере
  var TOCHEK = 512;     // точек для поиска пика суммарной кривой

  // Каждый характер — фильтры, которые ДОБАВЛЯЮТСЯ к кривой автора.
  // NATURAL — наша цель, а не чужая (слово Юрия 21.09.2026).
  var CHARACTERS = [
    { id: 'NATURAL', ru: "Natural", en: 'Natural',
      ruNote: "our target: balanced, but not dry", enNote: 'our target: even, but not dry',
      delta: [['LSC', 105, -1.5, 0.70], ['PK', 3000, -1.5, 1.20], ['HSC', 10000, 1.0, 0.70]] },
    { id: 'WARM', ru: "Warm", en: 'Warm',
      ruNote: "fuller bass, softer highs", enNote: 'fuller lows, softer highs',
      delta: [['LSC', 120, 3.0, 0.70], ['HSC', 8000, -1.5, 0.70]] },
    { id: 'AIR', ru: "Air", en: 'Air',
      ruNote: "open up the highs, add space", enNote: 'open up the top, add space',
      delta: [['HSC', 9000, 2.5, 0.70], ['PK', 3500, -1.0, 1.50]] },
    { id: 'DRIVE', ru: "Drive", en: 'Drive',
      ruNote: "bring bass and impact forward", enNote: 'bass and punch forward',
      delta: [['LSC', 80, 4.0, 0.70], ['PK', 2500, 1.5, 1.20]] },
    { id: 'VOICE', ru: "Voice", en: 'Voice',
      ruNote: "bring the mids forward, for vocals and live recordings",
      enNote: 'mids forward, for vocals and live recordings',
      delta: [['PK', 1800, 2.5, 1.00], ['LSC', 100, -2.0, 0.70]] }
  ];

  /** Суммарное усиление набора фильтров на частоте hz, дБ (RBJ, как в движке). */
  function responseDb(filters, hz) {
    var w = 2.0 * Math.PI * hz / RATE;
    var total = 1.0;
    for (var i = 0; i < filters.length; i++) {
      var tip = filters[i][0], fc = filters[i][1], gain = filters[i][2], q = filters[i][3];
      var a = Math.pow(10.0, gain / 40.0);
      var w0 = 2.0 * Math.PI * fc / RATE;
      var cw = Math.cos(w0), sw = Math.sin(w0);
      var alpha = sw / (2.0 * q);
      var b0, b1, b2, a0, a1, a2, sq;
      if (tip === 'PK') {
        b0 = 1 + alpha * a; b1 = -2 * cw; b2 = 1 - alpha * a;
        a0 = 1 + alpha / a; a1 = -2 * cw; a2 = 1 - alpha / a;
      } else if (tip === 'LSC' || tip === 'LS') {
        sq = 2.0 * Math.sqrt(a) * alpha;
        b0 = a * ((a + 1) - (a - 1) * cw + sq);
        b1 = 2 * a * ((a - 1) - (a + 1) * cw);
        b2 = a * ((a + 1) - (a - 1) * cw - sq);
        a0 = (a + 1) + (a - 1) * cw + sq;
        a1 = -2 * ((a - 1) + (a + 1) * cw);
        a2 = (a + 1) + (a - 1) * cw - sq;
      } else if (tip === 'HSC' || tip === 'HS') {
        sq = 2.0 * Math.sqrt(a) * alpha;
        b0 = a * ((a + 1) + (a - 1) * cw + sq);
        b1 = -2 * a * ((a - 1) + (a + 1) * cw);
        b2 = a * ((a + 1) + (a - 1) * cw - sq);
        a0 = (a + 1) - (a - 1) * cw + sq;
        a1 = 2 * ((a - 1) - (a + 1) * cw);
        a2 = (a + 1) - (a - 1) * cw - sq;
      } else {
        continue;
      }
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
      var c1 = Math.cos(w), s1 = Math.sin(w);
      var c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
      var chre = b0 + b1 * c1 + b2 * c2;
      var chim = -(b1 * s1 + b2 * s2);
      var znre = 1 + a1 * c1 + a2 * c2;
      var znim = -(a1 * s1 + a2 * s2);
      var zn = znre * znre + znim * znim;
      var re = (chre * znre + chim * znim) / zn;
      var im = (chim * znre - chre * znim) / zn;
      total *= Math.sqrt(re * re + im * im);
    }
    return 20.0 * Math.log10(Math.max(total, 1e-12));
  }

  /** Пре-гейн: минус самый высокий подъём суммарной кривой, плюс запас. */
  function preampFor(filters) {
    var peak = 0.0;
    for (var i = 0; i < TOCHEK; i++) {
      var hz = 20.0 * Math.pow(20000.0 / 20.0, i / (TOCHEK - 1.0));
      var v = responseDb(filters, hz);
      if (v > peak) peak = v;
    }
    return peak <= 0 ? 0.0 : -(peak + ZAPAS_DB);
  }

  /** Фильтры автора + дельта характера. */
  function withCharacter(base, ch) {
    return base.concat(ch.delta);
  }

  /** Файл в формате AutoEq — тот самый, что читает импорт плеера. RU — эталон сверки. */
  function fileText(name, author, ch, lang, filters, pre) {
    var ru = lang !== 'en';
    var lines = [
      '# ' + name + ' — ' + ch.id + ' (' + (ru ? ch.ru : ch.en) + ') (' + (ru ? ch.ruNote : ch.enNote) + ')',
      ru ? "# Measurement: " + (author || "not specified") + ". Calculation: SHIKARDOS STYLE."
         : '# Measurement: ' + (author || 'not specified') + '. Calculation: SHIKARDOS STYLE.',
      '# shikardos.net',
      'Preamp: ' + pre.toFixed(1) + ' dB'
    ];
    for (var i = 0; i < filters.length; i++) {
      var f = filters[i];
      var g = f[2].toFixed(1);
      if (g === '-0.0') g = '0.0';   // «минус ноль» в файле не нужен — как в Python
      lines.push('Filter ' + (i + 1) + ': ON ' + f[0] + ' Fc ' + Math.round(f[1]) + ' Hz Gain ' +
                 g + ' dB Q ' + f[3].toFixed(2));
    }
    return lines.join('\n') + '\n';
  }

  // ---------------------------------------------------------------- поиск

  /** Строчные буквы и цифры без пробелов и знаков: «WH-1000XM4» = «wh 1000 xm4». */
  function norm(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9а-яё]+/g, '');
  }

  /** Где в нормализованном ключе начинается каждое слово названия. */
  function wordStarts(name) {
    var starts = Object.create(null), pos = 0;
    name.toLowerCase().split(/[^a-z0-9а-яё]+/).forEach(function (w) {
      if (w) { starts[pos] = true; pos += w.length; }
    });
    return starts;
  }

  /** Модели одного названия (разные замеры) сводятся в одну строку списка. */
  function groupModels(models) {
    var byName = Object.create(null);
    var list = [];
    for (var i = 0; i < models.length; i++) {
      var m = models[i];
      var g = byName[m.n];
      if (!g) {
        g = byName[m.n] = { name: m.n, type: m.t, key: norm(m.n), starts: wordStarts(m.n), entries: [] };
        list.push(g);
      }
      g.entries.push(m);
    }
    list.sort(function (x, y) { return x.name < y.name ? -1 : x.name > y.name ? 1 : 0; });
    return list;
  }

  /** Совпадения по запросу: все слова запроса внутри названия; начало названия выше. */
  function search(groups, query, type, limit) {
    var tokens = String(query).toLowerCase().split(/\s+/).map(norm).filter(Boolean);
    var out = [];
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (type && type !== 'all' && g.type !== type) continue;
      var ok = true, score = 2;
      for (var t = 0; t < tokens.length; t++) {
        if (g.key.indexOf(tokens[t]) < 0) { ok = false; break; }
      }
      if (!ok) continue;
      if (tokens.length) {
        // 0 — название начинается с запроса; 1 — запрос начинается с границы слова
        // (в том числе «hd600» = «HD 600»); 2 — просто где-то внутри.
        var first = tokens[0], at = g.key.indexOf(first);
        if (at === 0) score = 0;
        else {
          for (var p = at; p >= 0; p = g.key.indexOf(first, p + 1)) {
            if (g.starts[p]) { score = 1; break; }
          }
        }
      }
      out.push({ g: g, score: score });
    }
    out.sort(function (x, y) {
      return x.score - y.score || x.g.name.length - y.g.name.length ||
             (x.g.name < y.g.name ? -1 : 1);
    });
    var total = out.length;
    return { total: total, items: out.slice(0, limit).map(function (o) { return o.g; }) };
  }

  var api = {
    CHARACTERS: CHARACTERS, responseDb: responseDb, preampFor: preampFor,
    withCharacter: withCharacter, fileText: fileText, norm: norm,
    groupModels: groupModels, search: search
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ShikPresets = api;

  if (typeof document === 'undefined' || !document.getElementById('presets-app')) return;

  // ---------------------------------------------------------------- страница

  var script = document.currentScript;
  var siteRoot = (script && script.getAttribute('data-root')) || '';
  var lang = (document.documentElement.lang || 'ru').slice(0, 2) === 'en' ? 'en' : 'ru';

  var TXT = {
    ru: {
      loading: "Loading the database…",
      loadFail: "Could not load the database. Refresh the page.",
      models: function (n) { return "Database contains " + n.toLocaleString("en-US") + " models."; },
      found: function (shown, total) {
        return total > shown ? "Found " + total + ", showing the first " + shown + " — refine the name."
                             : "Found: " + total + '.';
      },
      none: "We could not find that model. Check the spelling, or send its name in the 4PDA thread so we can make a preset.",
      types: { 'in-ear': "in-ear", 'over-ear': "on-ear and over-ear", earbud: 'earbud' },
      variants: function (n) {
        var m10 = n % 10, m100 = n % 100;
        return n + ' ' + (m10 === 1 && m100 !== 11 ? "measurement"
          : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? "measurements" : "measurements");
      },
      byWho: "Measurement", stand: "test rig",
      preamp: "pre-gain", db: "dB",
      added: "Added to the author’s correction:",
      kinds: { PK: "bell", LSC: "low shelf", LS: "low shelf", HSC: "high shelf", HS: "high shelf" },
      hz: "Hz", khz: "kHz",
      dlBtn: "Download .txt",
      dlNote: function (ch) { return ch.id + ' · ' + ch.ru; },
      graphAria: "Correction curve graph",
      legendBase: "author's correction", legendChar: "with character",
      play: "Play", pause: "Pause",
      songs: "Song",
      withoutCurve: "Without curve", withCurve: "With curve",
      lineageBase: function (a, r) {
        return "Based on a ready-made correction for this model: measurement “" + (a || "not specified") + '»' +
               (r ? ", test rig " + r : '') + '.';
      }
    },
    en: {
      loading: 'Loading the database…',
      loadFail: 'Could not load the database. Please refresh the page.',
      models: function (n, v) { return n.toLocaleString('en-US') + ' models and ' + (v || 0).toLocaleString('en-US') + ' ready-made presets.'; },
      found: function (shown, total) {
        return total > shown ? total + ' found, showing the first ' + shown + ' — narrow the name.'
                             : 'Found: ' + total + '.';
      },
      none: 'We couldn’t find this model. Check the spelling — or send the name to shikardos@shikardos.net and we’ll make a preset.',
      types: { 'in-ear': 'in-ear', 'over-ear': 'over-ear and on-ear', earbud: 'earbud' },
      variants: function (n) { return n + ' measurements'; },
      byWho: 'Measurement', stand: 'rig',
      preamp: 'preamp', db: 'dB',
      added: 'Added on top of the author’s correction',
      kinds: { PK: 'bell', LSC: 'low shelf', LS: 'low shelf', HSC: 'high shelf', HS: 'high shelf' },
      hz: 'Hz', khz: 'kHz',
      dlBtn: 'Download .txt',
      dlNote: function (ch) { return ch.id + ' · ' + ch.en; },
      graphAria: 'Correction curve graph',
      legendBase: 'author’s correction', legendChar: 'with character',
      play: 'Play', pause: 'Pause',
      songs: 'Song',
      withoutCurve: 'Without curve', withCurve: 'With curve',
      lineageBase: function (a, r) {
        return 'The base is a ready-made correction for this model: measured by “' + (a || 'not specified') + '”' +
               (r ? ', rig ' + r : '') + '.';
      }
    }
  }[lang];

  // ОДНА эталонная песня для всех проб (слово Юрия 21.09.2026): на одной и той же
  // записи разница между характерами слышна от кривой, а не от смены песни.
  // Остальные песни Юрия живут на странице «Юрий» (yuri.html), сюда не подключены.
  var SONG = ['kod-bez-oshibok', "Code Without Errors — ELIAR"];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(x, digits) {          // «−5,5» по-русски, «-5.5» по-английски
    var s = x.toFixed(digits === undefined ? 1 : digits);
    if (lang === 'ru') s = s.replace('.', ',');
    return s.replace('-', '−');
  }
  function hzText(hz) {
    return hz >= 1000 ? num(hz / 1000, hz % 1000 ? 1 : 0) + ' ' + TXT.khz : Math.round(hz) + ' ' + TXT.hz;
  }
  function signed(x) { return (x > 0 ? '+' : '') + num(x); }

  var state = { groups: [], type: 'all', query: '', group: null, variant: 0, charIdx: 0, shown: [] };

  // ---- график ----

  var FREQ_MARKS = [[20, '20'], [30, '30'], [50, '50'], [80, '80'], [100, '100'], [200, '200'],
                    [300, '300'], [500, '500'], [800, '800'], [1000, '1k'], [2000, '2k'],
                    [3000, '3k'], [5000, '5k'], [8000, '8k'], [10000, '10k'], [15000, '15k'],
                    [20000, '20k']];

  // Полосы слуха простыми словами (Юрий, 22.09.2026: «насыщенный график приятен глазу») —
  // границы округлены до общепринятых, подписи — обычные слова, не термины.
  // 2–6 кГц объединены в одну «Присутствие» — на карте 760px две узкие подписи рядом
  // налезали друг на друга (проверено глазами, 22.09.2026).
  var BANDS = [
    [20, 60, "Sub-bass", 'Sub-bass'], [60, 250, "Bass", 'Bass'],
    [250, 500, "Lower mids", 'Low mids'], [500, 2000, "Midrange", 'Mids'],
    [2000, 6000, "Presence", 'Presence'], [6000, 20000, "Air", 'Air']
  ];

  function sampleCurve(filters, n) {
    var ys = [];
    for (var i = 0; i < n; i++) ys.push(responseDb(filters, 20 * Math.pow(1000, i / (n - 1))));
    return ys;
  }

  function graphSvg(baseYs, charYs, activeIdx) {
    // mb выше прежнего (28→46) — под шкалой Гц нужна вторая строка, полосы слуха простыми
    // словами (Юрий, 22.09.2026: «насыщенный график приятен глазу», ссылался на squig.link).
    var W = 760, H = 320, ml = 44, mr = 12, mt = 12, mb = 46;
    var pw = W - ml - mr, ph = H - mt - mb, n = baseYs.length;
    var empty = !baseYs.length;
    var lo = empty ? -5 : 0, hi = empty ? 5 : 0, all = [baseYs].concat(charYs);
    all.forEach(function (ys) { ys.forEach(function (v) { if (v < lo) lo = v; if (v > hi) hi = v; }); });
    // Шаг вдвое чаще прежнего — больше полосок по высоте, график не выглядит пустым.
    var span = hi - lo, step = span > 30 ? 5 : span > 14 ? 2 : 1;
    var ymin = Math.floor((lo - 0.5) / step) * step, ymax = Math.ceil((hi + 0.5) / step) * step;
    function X(hz) { return ml + Math.log(hz / 20) / Math.log(1000) * pw; }
    function Y(db) { return mt + (ymax - db) / (ymax - ymin) * ph; }
    function path(ys) {
      var d = '';
      for (var i = 0; i < n; i++) {
        d += (i ? 'L' : 'M') + X(20 * Math.pow(1000, i / (n - 1))).toFixed(1) + ',' + Y(ys[i]).toFixed(1);
      }
      return d;
    }
    var g = '';
    FREQ_MARKS.forEach(function (m) {
      g += '<line class="gr" x1="' + X(m[0]).toFixed(1) + '" x2="' + X(m[0]).toFixed(1) + '" y1="' + mt + '" y2="' + (mt + ph) + '"/>' +
           '<text class="tx" x="' + X(m[0]).toFixed(1) + '" y="' + (mt + ph + 14) + '" text-anchor="middle">' + m[1] + '</text>';
    });
    for (var v = ymin; v <= ymax; v += step) {
      g += '<line class="' + (v === 0 ? 'gr zero' : 'gr') + '" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/>' +
           '<text class="tx" x="' + (ml - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end">' + (v > 0 ? '+' : '') + String(v).replace('-', '−') + '</text>';
    }
    // ПОЛОСЫ СЛУХА ПРОСТЫМИ СЛОВАМИ — вторая строка под шкалой Гц (см. mb выше).
    var bandY = H - 6, bandNameIdx = lang === 'en' ? 3 : 2;
    BANDS.forEach(function (b, i) {
      var x0 = X(Math.max(b[0], 20)), x1 = X(Math.min(b[1], 20000));
      if (i > 0) g += '<line class="gr band" x1="' + x0.toFixed(1) + '" x2="' + x0.toFixed(1) + '" y1="' + (mt + ph + 20) + '" y2="' + (bandY - 10) + '"/>';
      g += '<text class="tx band" x="' + ((x0 + x1) / 2).toFixed(1) + '" y="' + bandY + '" text-anchor="middle">' + esc(b[bandNameIdx]) + '</text>';
    });
    // ПОДПИСЬ НА ФОНЕ (идея Юрия, 22.09.2026: как у людей адрес сайта и знак): феникс и адрес слева
    // внизу, под кривыми, слабо — чтобы скриншот графика всегда нёс имя источника. Обложку эталонной
    // песни сюда в угол не ставим (Юрий, 22.09.2026: «некрасиво смотрится фотография») — она крупно
    // стоит в блоке «Послушать на странице» ниже.
    var pH = 150, pW = Math.round(pH * 1.29);
    g += '<image href="' + siteRoot + 'img/phoenix-mark.webp" x="' + (ml + 16) + '" y="' + (mt + ph - pH - 10) + '" width="' + pW + '" height="' + pH + '" opacity=".2"/>' +
         '<text class="wm" x="' + (ml + 16 + pW + 12) + '" y="' + (mt + ph - 48) + '" font-size="50">shikardos.net</text>' +
         '<text class="wm wm2" x="' + (ml + 16 + pW + 14) + '" y="' + (mt + ph - 22) + '" font-size="13">SHIKARDOS AUDIO</text>';
    // СУРГУЧНАЯ ПЕЧАТЬ В УГЛУ (Юрий, 22.09.2026: пустой угол тоже плохо, нужна логика) — та же
    // золотая эмблема «S», что в шапке сайта, круглым вырезом, как оттиск на пергаменте.
    var sealR = 27, sealCx = W - mr - sealR - 6, sealCy = mt + sealR + 6;
    g += '<defs><clipPath id="seal"><circle cx="' + sealCx + '" cy="' + sealCy + '" r="' + sealR + '"/></clipPath></defs>' +
         '<circle cx="' + sealCx + '" cy="' + sealCy + '" r="' + (sealR + 2) + '" fill="none" stroke="rgba(110,75,40,.45)" stroke-width="1.5"/>' +
         '<image href="' + siteRoot + 'img/brand-emblem.webp" x="' + (sealCx - sealR) + '" y="' + (sealCy - sealR) + '" width="' + (sealR * 2) + '" height="' + (sealR * 2) + '" clip-path="url(#seal)" opacity=".9"/>';
    charYs.forEach(function (ys, i) {
      if (i !== activeIdx) g += '<path class="ln dim" d="' + path(ys) + '"/>';
    });
    if (!empty) {
      g += '<path class="ln base" d="' + path(baseYs) + '"/>';
      g += '<path class="ln act" d="' + path(charYs[activeIdx]) + '"/>';
    }
    g += '<text class="tx" x="' + (ml + 2) + '" y="' + (mt + 10) + '">' + TXT.db + '</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(empty ? "Equalizer scale from 20 Hz to 20 kHz. Select headphones to see the preset curves." : TXT.graphAria) + '">' + g + '</svg>';
  }

  // ---- звук на странице (Web Audio) ----

  var snd = { ctx: null, el: null, pre: null, pool: [], withCurve: true, filters: null, preDb: 0 };
  api._sound = function () { return snd; };   // для проверок в браузере

  function sndEnsure() {
    if (snd.ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    snd.ctx = new AC();
    snd.el = new Audio();
    snd.el.preload = 'none';
    snd.src = snd.ctx.createMediaElementSource(snd.el);
    snd.pre = snd.ctx.createGain();
    snd.last = snd.pre;
    snd.src.connect(snd.pre);
    snd.last.connect(snd.ctx.destination);
    return true;
  }

  function sndPool(n) {
    while (snd.pool.length < n) {
      var f = snd.ctx.createBiquadFilter();
      f.type = 'peaking'; f.gain.value = 0;
      snd.last.disconnect();
      snd.last.connect(f);
      f.connect(snd.ctx.destination);
      snd.last = f;
      snd.pool.push(f);
    }
  }

  function sndApply() {
    if (!snd.ctx || !snd.filters) return;
    sndPool(snd.filters.length);
    var t = snd.ctx.currentTime;
    var type = { PK: 'peaking', LSC: 'lowshelf', LS: 'lowshelf', HSC: 'highshelf', HS: 'highshelf' };
    snd.pool.forEach(function (node, i) {
      var f = snd.filters[i];
      if (f && snd.withCurve) {
        node.type = type[f[0]] || 'peaking';
        node.frequency.setTargetAtTime(f[1], t, 0.01);
        node.Q.setTargetAtTime(f[3], t, 0.01);
        node.gain.setTargetAtTime(f[2], t, 0.015);
      } else {
        node.gain.setTargetAtTime(0, t, 0.015);
      }
    });
    snd.pre.gain.setTargetAtTime(snd.withCurve ? Math.pow(10, snd.preDb / 20) : 1, t, 0.015);
  }

  // ---- выбор и отрисовка ----

  function currentEntry() { return state.group.entries[state.variant]; }

  function currentFilters() {
    return withCharacter(currentEntry().f, CHARACTERS[state.charIdx]);
  }

  function hashSet() {
    if (!state.group) return;
    var e = currentEntry();
    var p = 'm=' + encodeURIComponent(state.group.name) +
            (state.group.entries.length > 1 ? '&v=' + state.variant : '') +
            '&c=' + CHARACTERS[state.charIdx].id;
    try { history.replaceState(null, '', '#' + p); } catch (err) { /* не критично */ }
  }

  function renderDetail() {
    var grp = state.group, e = currentEntry(), ch = CHARACTERS[state.charIdx];
    $('pr-detail').hidden = false;
    $('pr-detail').classList.remove('pr-awaiting');
    $('pr-name').textContent = grp.name;
    $('pr-meta').textContent = (TXT.types[grp.type] || grp.type);

    var vw = $('pr-variant-wrap');
    if (grp.entries.length > 1) {
      vw.hidden = false;
      $('pr-variant').innerHTML = grp.entries.map(function (x, i) {
        return '<option value="' + i + '"' + (i === state.variant ? ' selected' : '') + '>' +
               esc(kratkijZamer(x.a)) +
               (x.r && !(x.r === 'META' && /^SHIKARDOS META/.test(x.a || ''))
                 ? ' · ' + esc(x.r) : '') + '</option>';
      }).join('');
    } else vw.hidden = true;

    var base = e.f;
    var baseYs = sampleCurve(base, 160);
    var charYs = [], pres = [];
    CHARACTERS.forEach(function (c) {
      var fl = withCharacter(base, c);
      charYs.push(sampleCurve(fl, 160));
      pres.push(preampFor(fl));
    });

    $('pr-chars').innerHTML = CHARACTERS.map(function (c, i) {
      return '<button type="button" class="pr-char" data-i="' + i + '" aria-pressed="' + (i === state.charIdx) + '">' +
             '<b>' + c.id + '</b><span>' + esc(lang === 'ru' ? c.ru : c.en) + '</span>' +
             '<small>' + TXT.preamp + ' ' + num(pres[i]) + ' ' + TXT.db + '</small></button>';
    }).join('');

    var added = ch.delta.map(function (f) {
      return TXT.kinds[f[0]] + ' ' + hzText(f[1]) + ' ' + signed(f[2]) + ' ' + TXT.db + (f[0] === 'PK' ? ', Q ' + num(f[3], 1) : '');
    }).join(' · ');
    $('pr-note').innerHTML = '<b>' + ch.id + '</b> — ' + esc(lang === 'ru' ? ch.ruNote : ch.enNote) +
                             '.<br><span class="pr-added">' + TXT.added + ': ' + esc(added) + '.</span>';

    $('pr-graph').innerHTML = graphSvg(baseYs, charYs, state.charIdx);
    // Read-only view contract: the instrument never changes filters or export.
    $('pr-graph').dataset.presetViewState = JSON.stringify({model:grp.name,character:ch.id,origin:e.a,base:baseYs,total:charYs[state.charIdx],preamp:pres[state.charIdx]});
    document.dispatchEvent(new CustomEvent('preset-view-change'));

    $('pr-dl-note').textContent = TXT.dlNote(ch) + ' · ' + TXT.preamp + ' ' + num(pres[state.charIdx]) + ' ' + TXT.db;
    $('pr-lineage-base').textContent = TXT.lineageBase(e.a, e.r);

    snd.filters = withCharacter(base, ch);
    snd.preDb = pres[state.charIdx];
    sndApply();
    hashSet();
  }

  // СВОД — КОРОТКО, ИМЕНА — НИЖЕ (Юрий, 23.09.2026: «пляшет весь интерфейс»).
  //
  // Подпись свода перечисляет всех, кто мерил: у Moondrop Aria это 206 знаков,
  // а в базе есть и 347. Браузер меряет ширину <select> по самой длинной
  // опции, и вся правая колонка раздувалась под неё — появлялась поперечная
  // прокрутка, график срезался. В списке теперь счёт замеров, а полный
  // перечень авторов человек читает в родословной под графиком.
  function kratkijZamer(a) {
    var m = /^SHIKARDOS META · (.+)$/.exec(a || '');
    if (!m) return a || '—';
    var skolko = m[1].split(',').length;
    return 'SHIKARDOS META · ' + TXT.variants(skolko);
  }

  function selectGroup(grp, variant, charIdx, scroll) {
    state.group = grp;
    state.variant = variant || 0;
    state.charIdx = charIdx || 0;
    renderList(state.shown);
    renderDetail();
    if (scroll) $('pr-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderList(items) {
    $('pr-list').innerHTML = items.map(function (g, i) {
      var sel = state.group === g;
      return '<li><button type="button" class="pr-item" data-i="' + i + '"' + (sel ? ' aria-current="true"' : '') + '>' +
             '<span>' + esc(g.name) + '</span>' +
             '<small>' + esc(TXT.types[g.type] || g.type) + (g.entries.length > 1 ? ' · ' + TXT.variants(g.entries.length) : '') + '</small></button></li>';
    }).join('');
  }

  function runSearch() {
    var r = search(state.groups, state.query, state.type, 60);
    state.shown = r.items;
    renderList(r.items);
    $('pr-status').textContent = !state.query && state.type === 'all' ? TXT.models(state.groups.length, state.vsego)
      : r.total ? TXT.found(r.items.length, r.total) : TXT.none;
  }

  // ---- скачивание ----

  function safeName(s) { return String(s).replace(/[\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(); }

  function download() {
    var e = currentEntry(), ch = CHARACTERS[state.charIdx];
    var fl = currentFilters();
    var text = fileText(state.group.name, e.a, ch, lang, fl, preampFor(fl));
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = safeName(state.group.name) + ' - ' + ch.id + '.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  // ---- привязки ----

  function timeText(s) {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function bind() {
    $('pr-q').addEventListener('input', function () { state.query = this.value; runSearch(); });
    $('pr-types').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-type]');
      if (!b) return;
      state.type = b.getAttribute('data-type');
      [].forEach.call($('pr-types').querySelectorAll('button'), function (x) {
        x.setAttribute('aria-pressed', String(x === b));
      });
      runSearch();
    });
    $('pr-examples').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-q]');
      if (!b) return;
      // A named example chooses a model, so a previous type filter must not hide it.
      state.type = 'all';
      [].forEach.call($('pr-types').querySelectorAll('button'), function (x) {
        x.setAttribute('aria-pressed', String(x.getAttribute('data-type') === 'all'));
      });
      $('pr-q').value = b.getAttribute('data-q');
      state.query = $('pr-q').value;
      runSearch();
      if (state.shown.length) selectGroup(state.shown[0], 0, state.charIdx, true);
    });
    $('pr-list').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-i]');
      if (b) selectGroup(state.shown[+b.getAttribute('data-i')], 0, state.charIdx, true);
    });
    $('pr-variant').addEventListener('change', function () {
      state.variant = +this.value;
      renderDetail();
    });
    $('pr-chars').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-i]');
      if (!b) return;
      state.charIdx = +b.getAttribute('data-i');
      renderDetail();
    });
    $('pr-download').addEventListener('click', download);

    // проба звука (Юрий, 22.09.2026: «эталон» смотрится некрасиво — само
    // название песни и пояснение ниже уже всё говорят, повторять незачем)
    $('pr-song-name').textContent = SONG[1];
    var play = $('pr-play'), seek = $('pr-seek');
    function setPlayLabel(on) { play.textContent = on ? TXT.pause : TXT.play; play.setAttribute('aria-pressed', String(on)); }
    function loadSong() {
      if (!sndEnsure()) return false;
      var want = siteRoot + 'pesni/' + SONG[0] + '.mp3';
      if (snd.el.getAttribute('data-s') !== want) {
        snd.el.setAttribute('data-s', want);
        snd.el.src = want;
      }
      return true;
    }
    play.addEventListener('click', function () {
      if (!loadSong()) return;
      snd.ctx.resume();
      if (snd.el.paused) {
        snd.el.play().catch(function () { setPlayLabel(false); });
        setPlayLabel(true);
        sndApply();
      } else {
        snd.el.pause();
        setPlayLabel(false);
      }
    });
    [].forEach.call($('pr-ab').querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        snd.withCurve = b.getAttribute('data-ab') === 'on';
        [].forEach.call($('pr-ab').querySelectorAll('button'), function (x) {
          x.setAttribute('aria-pressed', String(x === b));
        });
        sndApply();
      });
    });
    seek.addEventListener('input', function () {
      if (snd.el && snd.el.duration) snd.el.currentTime = snd.el.duration * seek.value / 1000;
    });
    setInterval(function () {
      if (!snd.el || !snd.el.duration) return;
      if (document.activeElement !== seek) seek.value = String(Math.round(snd.el.currentTime / snd.el.duration * 1000));
      $('pr-time').textContent = timeText(snd.el.currentTime) + ' / ' + timeText(snd.el.duration);
      if (snd.el.ended) setPlayLabel(false);
    }, 500);
  }

  function readHash() {
    var p = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
    });
    return p;
  }

  /** Ссылка вида #m=Модель&v=замер&c=ХАРАКТЕР открывает нужную карточку. */
  function applyHash() {
    var h = readHash();
    if (!h.m) return;
    var grp = state.groups.filter(function (g) { return g.name === h.m; })[0];
    if (!grp) return;
    var ci = CHARACTERS.map(function (c) { return c.id; }).indexOf(h.c);
    var vi = Math.min(Math.max(parseInt(h.v || '0', 10) || 0, 0), grp.entries.length - 1);
    $('pr-q').value = grp.name;
    state.query = grp.name;
    runSearch();
    selectGroup(grp, vi, ci < 0 ? 0 : ci, false);
  }

  function start(data) {
    state.vsego = data.models.length;
    state.groups = groupModels(data.models);
    bind();
    runSearch();
    applyHash();
    // Ссылку вставили в ту же вкладку — страница не перезагружается, хэш меняется.
    window.addEventListener('hashchange', applyHash);
  }

  $('pr-status').textContent = TXT.loading;
  fetch(siteRoot + 'presets-data.json')
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(start)
    .catch(function () { $('pr-status').textContent = TXT.loadFail; });

})(typeof window !== 'undefined' ? window : globalThis);
