(function () {
  var root = document.documentElement;
  var header = document.getElementById('site-header');
  var langToggle = document.getElementById('lang-toggle');
  var chapters = Array.from(document.querySelectorAll('.chapter'));
  var navItems = Array.from(document.querySelectorAll('.chapter-nav-item'));
  var tagsWrap = document.getElementById('galaxy-tags');
  if (tagsWrap) tagsWrap.classList.add('is-ready');
  var tagGroups = tagsWrap ? Array.from(tagsWrap.querySelectorAll('.chapter-tags')) : [];
  var nodeLabels = document.getElementById('node-labels');
  var heroScrollHint = document.getElementById('hero-scroll-hint');
  var tunnelChapter = document.getElementById('chapter-4');
  var tunnelStage = document.getElementById('tunnel-stage');
  var tunnelCards = tunnelStage ? Array.from(tunnelStage.querySelectorAll('.tunnel-card')).map(function (el) {
    return {
      el: el,
      x: parseFloat(el.getAttribute('data-x')),
      y: parseFloat(el.getAttribute('data-y')),
      z: parseFloat(el.getAttribute('data-z')),
      ry: parseFloat(el.getAttribute('data-ry')),
      rz: parseFloat(el.getAttribute('data-rz')),
      appearStart: parseFloat(el.getAttribute('data-appear-start')) || 0,
      appearEnd: parseFloat(el.getAttribute('data-appear-end')) || 1
    };
  }) : [];
  var tunnelGalaxy = document.getElementById('tunnel-galaxy');
  var tgCtx = null, tgStars = [], tgField = [], tgW = 0, tgH = 0, tgDpr = 1;
  var meteorCanvas = document.getElementById('meteor-canvas');
  var mtCtx = null, mtW = 0, mtH = 0, mtDpr = 1, meteors = [], nextMeteorAt = 0;
  var filmStage = document.getElementById('film-stage');
  var filmOrbit = document.getElementById('film-orbit');
  var filmPosters = filmOrbit ? Array.from(filmOrbit.querySelectorAll('.film-poster')) : [];
  var filmYear = 'all';
  var filmIndex = 4, filmSmooth = 4, filmWheelAcc = 0, filmWheelAt = 0;
  var filmDrag = null;
  var filmFilters = document.getElementById('film-filters');
  var filmCount = document.getElementById('film-count');
  var bookChapter = document.getElementById('chapter-9');
  var bookDrag = null, bookRunning = false, bookDir = 1, bookStart = 0, bookWheelAt = 0;
  var storageKey = 'quiet-lang';
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var DICT = {
    zh: {
      'nav.home': '首页', 'nav.origin': '初衷', 'nav.sight': '所见', 'nav.chain': '思绪链',
      'nav.light': '光影', 'nav.music': '音乐', 'nav.film': '影视记录', 'nav.archive': '归档', 'nav.cta': '开始阅读 →',
      'footer.tagline': '记录与分享',
      'ch0.eyebrow': '是非共勉 · 记录与分享',
      'ch0.line1': '记录所见', 'ch0.line2': '留住所想',
      'ch0.sub': '把路过的、捡到的、想到的，安静地留在这里。',
      'ch0.btn1': '开始阅读 →', 'ch0.btn2': '看看这里写什么',
      'ch1.eyebrow': '01 · 建站初衷', 'ch1.line1': '我为什么', 'ch1.line2': '建这个博客',
      'ch1.sub': '不是为了被谁看见，只是想给散落的念头一个落脚处。\n等很多年以后回头翻，还能认出当时那个自己。',
      'ch2.eyebrow': '02 · 一句话开始', 'ch2.line1': '从这里，', 'ch2.line2': '写下一句话',
      'ch2.sub': '不必想好整篇，一个念头、一束光、半句没说完的话，都够开始。',
      'ch3.eyebrow': '03 · 思绪链', 'ch3.line1': '一个念头，', 'ch3.line2': '连成一整条路',
      'ch3.sub': '所见、所闻、所想，沿着一条弯弯曲曲的线慢慢连起来。\n每个节点都是当时停下来看了一眼的地方。',
      'ch4.eyebrow': '04 · 光影', 'ch4.line1': '穿过片段，', 'ch4.line2': '回到那一刻',
      'ch4.sub': '一张照片就是一段可以走进去的纵深。\n往下滚，像被时间轻轻吸进去。',
      'ch5.eyebrow': '05 · 音乐 / MUSIC', 'ch5.line1': '写字的时候，', 'ch5.line2': '总有一段声音',
      'ch5.sub': '不挑风格，只挑能让人安静下来的频率。\n像夜里的唱片，转着转着，句子就自己来了。',
      'ch6.eyebrow': '06 · 所闻', 'ch6.line1': '耳朵留下的', 'ch6.line2': '一点证据',
      'ch6.sub': '一段对话、一场雨的声音、某句听完就再也忘不掉的话。\n声音比影像更容易消失，所以更值得记一笔。',
      'ch7.eyebrow': '07 · 影视记录', 'ch7.line1': '看过的光，', 'ch7.line2': '留在另一面墙上',
      'ch7.sub': '灯暗下来之后，有些画面会跟着回家。\n按年份翻开这些片段，像把散落的胶片重新卷好。',
      'ch7.btn1': '翻翻文章 →', 'ch7.btn2': '查看归档',
      'ch8.eyebrow': '08 · 归档', 'ch8.line1': '按时间', 'ch8.line2': '慢慢收拢', 'ch8.btn': '全部归档 →',
      'ch9.eyebrow': '09 · 阅读', 'ch9.line1': '书与影的', 'ch9.line2': '漫长回响',
      'ch9.sub': '合上书、灯暗下来之后，仍留在脑子里不肯走的那部分。\n把读过的和看过的摞在一起，算是另一条来路。',
      'ch10.eyebrow': '10 · 关于 / 联系', 'ch10.line1': '过去 · 现在 · 未来',
      'ch10.line2': '借鉴过去，活在当下，准备未来。',
      'ch10.sub': '如果某一段文字刚好替你说出了什么，那这页纸就没有白写。\n慢一点走，下次再会。',
      'ch10.btn1': '回到开头 ↑', 'ch10.btn2': '看看归档',
      'ui.recent': '最近文章', 'ui.postsCount': ' 篇', 'ui.scroll': '向下滚动', 'ui.skipEnd': '跳至结尾 ↓',
      'ui.promptChip': '✦ 选分类栏目', 'ui.promptText': '帮我记下今天看到的一片海',
      'ui.memory': '回忆片段', 'ui.track': '深夜漫游 · Night Drift', 'ui.artist': '正在听的一张唱片 · Now playing',
      'ui.yearAll': '全部年份', 'ui.filmCount': '共 9 部 · 点击年份筛选',
      'ui.filmHint': '左右拖动 / 横向滚轮切换作品',
      'ui.bookHint': '← 左右拖动 / 横向滚轮翻页 →',
      'ui.musicHint': '左右滑动选片 · 拖拽/点击唱片放入唱盘',
      'ui.dropHint': '拖入唱片 / 点击唱片试听',
      'rec.0': '深夜漫游', 'rec.1': '雨夜电台', 'rec.2': '慢速星轨', 'rec.3': '午后留白',
      'cn.0': '首页', 'cn.1': '初衷', 'cn.2': '所见', 'cn.3': '思绪链', 'cn.4': '光影', 'cn.5': '音乐',
      'cn.6': '所闻', 'cn.7': '影视记录', 'cn.8': '归档', 'cn.9': '阅读', 'cn.10': '关于',
      'tag.begin': '开始', 'tag.origin': '初衷', 'tag.page': '一页纸',
      'tag.thinking': '思考', 'tag.question': '追问', 'tag.idea': '念头',
      'tag.dialogue': '对话', 'tag.voice': '声音', 'tag.fragment': '片段',
      'tag.books': '读书', 'tag.film': '电影', 'tag.notes': '摘抄'
    },
    en: {
      'nav.home': 'Home', 'nav.origin': 'Origin', 'nav.sight': 'Sight', 'nav.chain': 'Thread',
      'nav.light': 'Light', 'nav.music': 'Music', 'nav.film': 'Film & TV', 'nav.archive': 'Archive', 'nav.cta': 'Start reading →',
      'footer.tagline': 'Notes & Reflections',
      'ch0.eyebrow': 'SHIFEI GONGMIAN · NOTES & REFLECTIONS',
      'ch0.line1': 'What I see', 'ch0.line2': 'What I keep',
      'ch0.sub': 'A quiet place for the things I pass, the things I find, and the things I think.',
      'ch0.btn1': 'Start reading →', 'ch0.btn2': 'What is this place',
      'ch1.eyebrow': '01 · WHY THIS BLOG', 'ch1.line1': 'A home for', 'ch1.line2': 'scattered thoughts',
      'ch1.sub': 'Not to be seen, but to give wandering ideas somewhere to land.\nSo years later I can still recognize who I was.',
      'ch2.eyebrow': '02 · ONE LINE TO BEGIN', 'ch2.line1': 'Start here,', 'ch2.line2': 'with one line',
      'ch2.sub': 'No need for a whole essay — one thought, one beam of light, half a sentence is enough.',
      'ch3.eyebrow': '03 · A THREAD OF THOUGHT', 'ch3.line1': 'One thought', 'ch3.line2': 'becomes a path',
      'ch3.sub': 'What I see, hear and think slowly connect along a winding line.\nEvery node is a place where I once stopped to look.',
      'ch4.eyebrow': '04 · LIGHT & FRAGMENTS', 'ch4.line1': 'Through fragments,', 'ch4.line2': 'back to that moment',
      'ch4.sub': 'A photograph is a depth you can walk into.\nKeep scrolling, as if time gently pulls you in.',
      'ch5.eyebrow': '05 · MUSIC', 'ch5.line1': 'While writing,', 'ch5.line2': 'there is always sound',
      'ch5.sub': 'Not a genre, only a frequency that makes things quiet.\nLike a record at night — it turns, and sentences arrive on their own.',
      'ch6.eyebrow': '06 · SOUND', 'ch6.line1': 'What the ears', 'ch6.line2': 'still remember',
      'ch6.sub': 'A conversation, the sound of rain, a sentence impossible to forget.\nSounds vanish faster than images, which is why they deserve a line.',
      'ch7.eyebrow': '07 · FILM & TV', 'ch7.line1': 'Light I watched,', 'ch7.line2': 'kept on another wall',
      'ch7.sub': 'After the lights go down, some frames follow me home.\nOpen these scenes by year, like winding scattered film back onto a reel.',
      'ch7.btn1': 'Browse posts →', 'ch7.btn2': 'View archive',
      'ch8.eyebrow': '08 · ARCHIVE', 'ch8.line1': 'Gathered', 'ch8.line2': 'slowly by time', 'ch8.btn': 'All archives →',
      'ch9.eyebrow': '09 · READING', 'ch9.line1': 'The long echo', 'ch9.line2': 'of books & films',
      'ch9.sub': 'What stays in the mind after the book is closed and the lights go down.\nStacking what I have read and watched becomes another way here.',
      'ch10.eyebrow': '10 · ABOUT / CONTACT', 'ch10.line1': 'Past · Present · Future',
      'ch10.line2': 'Learn from the past, live in the present, prepare for the future.',
      'ch10.sub': 'If a line here happens to say something for you, these pages were not written in vain.\nWalk slowly, and see you next time.',
      'ch10.btn1': 'Back to start ↑', 'ch10.btn2': 'See the archive',
      'ui.recent': 'Recent posts', 'ui.postsCount': ' posts', 'ui.scroll': 'Scroll down', 'ui.skipEnd': 'Skip to end ↓',
      'ui.promptChip': '✦ Select category', 'ui.promptText': 'Help me remember the sea I saw today',
      'ui.memory': 'A moment', 'ui.track': 'Night Drift', 'ui.artist': 'A record on repeat · Now playing',
      'ui.yearAll': 'All years', 'ui.filmCount': '9 titles · Filter by year',
      'ui.filmHint': 'Drag sideways / scroll horizontally to browse',
      'ui.bookHint': '← Drag sideways or scroll horizontally to turn pages →',
      'ui.musicHint': 'Slide to browse · Drag or click a record onto the platter',
      'ui.dropHint': 'Drop a record here / click a sleeve',
      'rec.0': 'Night Drift', 'rec.1': 'Rainy Radio', 'rec.2': 'Slow Orbit', 'rec.3': 'Quiet Noon',
      'cn.0': 'Home', 'cn.1': 'Origin', 'cn.2': 'Sight', 'cn.3': 'Thread', 'cn.4': 'Light', 'cn.5': 'Music',
      'cn.6': 'Sound', 'cn.7': 'Film & TV', 'cn.8': 'Archive', 'cn.9': 'Reading', 'cn.10': 'About',
      'tag.begin': 'Begin', 'tag.origin': 'Origin', 'tag.page': 'One page',
      'tag.thinking': 'Thinking', 'tag.question': 'Questions', 'tag.idea': 'Ideas',
      'tag.dialogue': 'Dialogue', 'tag.voice': 'Sound', 'tag.fragment': 'Fragment',
      'tag.books': 'Books', 'tag.film': 'Film', 'tag.notes': 'Notes'
    }
  };

  var TAG_MAP_EN = {
    '随笔': 'Essay', '所见': 'Sight', '所闻': 'Sound', '所想': 'Thought',
    '2026': '2026', '记录': 'Journal', '阅读': 'Reading', '思考': 'Thinking',
    '光影': 'Light', '日常': 'Daily', '片段': 'Fragment', '笔记': 'Notes',
    '对话': 'Dialogue', '书影': 'Books & Film', '音乐': 'Music',
    '模糊': 'Blurred', '接住': 'Caught', '一面墙': 'A Wall', '痕迹': 'Traces',
    '现在': 'Now', '以后': 'Later', '开始': 'Begin', '初衷': 'Origin', '一页纸': 'One Page',
    '一句话': 'One Line', '念头': 'An Idea', '一束光': 'A Beam of Light',
    '半句话': 'Half a Sentence', '起点': 'Starting Point', '空白': 'Blank Space',
    '落笔': 'First Stroke', '此刻': 'This Moment', '随手': 'Casually',
    '海边的傍晚': 'Evening by the Sea', '雨后的窗': 'Window After Rain',
    '旧胶片': 'Old Film', '夜行车灯': 'Night Headlights', '一束侧光': 'Side Light',
    '路过的云': 'Passing Clouds', '黄昏': 'Dusk', '倒影': 'Reflection',
    '慢门': 'Long Exposure', '回忆片段': 'A Moment',
    '环境音': 'Ambient', '钢琴': 'Piano', '合成器': 'Synth', '黑胶': 'Vinyl',
    '深夜': 'Late Night', '缓慢': 'Slow', '留白': 'Space', '回响': 'Echo',
    '雨声': 'Rain', '低音': 'Bass',
    '脚步': 'Footsteps', '晚风': 'Evening Wind', '方言': 'Dialect',
    '沉默': 'Silence', '远处的车': 'Distant Traffic', '回声': 'Echo',
    '今天': 'Today', '一天': 'One Day', '慢下来': 'Slow Down',
    '手记': 'Field Notes', '日期': 'Date', '认真': 'Carefully', '生活': 'Life',
    '片刻': 'A Moment', '归档': 'Archive', '按时间': 'By Time', '文章': 'Posts',
    '读书': 'Books', '电影': 'Film', '摘抄': 'Quotes', '长夜': 'Long Night',
    '纸页': 'Pages', '台词': 'Lines', '重读': 'Reread', '余味': 'Aftertaste',
    '安静': 'Quiet', '是非共勉': 'SHIFEI GONGMIAN', '慢一点': 'Walk Slowly',
    '下次再会': 'See You', '路过': 'Passing By', '写信': 'A Letter',
    '留给以后': 'For Later', '谢谢': 'Thank You', '再会': 'Farewell',
    '追问': 'Questions', '声音': 'Sound',
    '起点': 'Beginnings', '初衷': 'Origin', '一页纸': 'One Page', '念头': 'An Idea',
    '落笔': 'First Stroke', '此刻': 'This Moment', '留白': 'Space', '以后': 'Later'
  };
  var NODE_MAP_EN = {
    '所见': 'Sight', '所闻': 'Sound', '所想': 'Thought', '记录': 'Journal',
    '随笔': 'Essay', '阅读': 'Reading', '光影': 'Light'
  };
  var POSTER_MAP_EN = {
    '星际回响': 'Echoes of Orbit', '夜行列车': 'Night Train', '海边的慢镜头': 'Slow Sea',
    '城市的呼吸': 'City Breath', '最后一场雪': 'Last Snow', '无声的夏天': 'Silent Summer',
    '旧胶片手记': 'Celluloid Notes', '月亮与电台': 'Moon & Radio', '远方的灯': 'Distant Light'
  };

  function applyText(el, text) {
    var lines = String(text).split(/\r?\n|\\n/);
    el.textContent = '';
    for (var i = 0; i < lines.length; i++) {
      if (i > 0) el.appendChild(document.createElement('br'));
      el.appendChild(document.createTextNode(lines[i]));
    }
  }

  /* Centered capsule: clickable category selector */
  var PROMPT_CATEGORIES = [
    { zh: '所见', en: 'Seen', pzh: '帮我记下今天看到的一片海', pen: 'Help me remember the sea I saw today' },
    { zh: '所闻', en: 'Heard', pzh: '帮我留住今天听过的一段声音', pen: 'Help me keep a sound I heard today' },
    { zh: '所想', en: 'Thought', pzh: '帮我写下半路冒出来的一个念头', pen: 'Help me write down a passing thought' },
    { zh: '随笔', en: 'Essay', pzh: '帮我起一段今晚的随笔', pen: 'Help me start a short essay tonight' }
  ];
  var promptCat = 0;
  var promptChip = document.getElementById('prompt-chip');
  var promptChipCat = document.getElementById('prompt-chip-cat');
  var promptText = document.getElementById('prompt-text');
  function updatePromptCategory() {
    var c = PROMPT_CATEGORIES[promptCat];
    var en = root.dataset.lang === 'en';
    if (promptChipCat) promptChipCat.textContent = en ? c.en : c.zh;
    if (promptText) promptText.textContent = en ? c.pen : c.pzh;
  }

  function applyLanguage(lang, persist) {
    var dict = DICT[lang] || DICT.zh;
    root.lang = lang === 'en' ? 'en' : 'zh-CN';
    root.dataset.lang = lang === 'en' ? 'en' : 'zh';

    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
      var key = el.getAttribute('data-i18n');
      if (Object.prototype.hasOwnProperty.call(dict, key)) applyText(el, dict[key]);
    });

    var postCount = document.querySelector('[data-i18n-count="postsCount"]');
    if (postCount) {
      var n = postCount.getAttribute('data-count') || postCount.textContent.replace(/\D/g, '');
      postCount.textContent = n + dict['ui.postsCount'];
    }

    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-tag]'), function (el) {
      var source = el.getAttribute('data-i18n-tag');
      el.textContent = lang === 'en' ? (TAG_MAP_EN[source] || source) : source;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-node]'), function (el) {
      var source = el.getAttribute('data-i18n-node');
      el.textContent = lang === 'en' ? (NODE_MAP_EN[source] || source) : source;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-poster]'), function (el) {
      var source = el.getAttribute('data-i18n-poster');
      el.textContent = lang === 'en' ? (POSTER_MAP_EN[source] || source) : source;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-note]'), function (el) {
      var source = el.getAttribute('data-i18n-note');
      el.textContent = lang === 'en'
        ? (el.closest('.film-poster')?.getAttribute('data-note-en') || source)
        : source;
    });

    if (langToggle) {
      langToggle.setAttribute('aria-label', lang === 'en' ? 'Switch to Chinese' : 'Switch to English');
      Array.prototype.forEach.call(langToggle.querySelectorAll('[data-lang-opt]'), function (opt) {
        opt.classList.toggle('is-active', opt.getAttribute('data-lang-opt') === (lang === 'en' ? 'en' : 'zh'));
      });
    }
    updatePromptCategory();
    if (window.__refreshMusicBar) window.__refreshMusicBar();
    if (persist) { try { localStorage.setItem(storageKey, lang); } catch (e) {} }
  }

  var savedLang = 'zh';
  try { savedLang = localStorage.getItem(storageKey) || 'zh'; } catch (e) {}
  applyLanguage(savedLang, false);
  if (promptChip) {
    promptChip.addEventListener('click', function () {
      promptCat = (promptCat + 1) % PROMPT_CATEGORIES.length;
      updatePromptCategory();
      promptChip.classList.remove('is-pulsed');
      void promptChip.offsetWidth;
      promptChip.classList.add('is-pulsed');
    });
  }
  if (langToggle) {
    langToggle.addEventListener('click', function () {
      applyLanguage(root.dataset.lang === 'en' ? 'zh' : 'en', true);
    });
  }

  /* Closing particle typography + all Chinese copy react to hover / proximity */
  window.__closingHover = 0;
  window.__closingZone = 0;
  var closingEls = Array.from(
    document.querySelectorAll('.closing-text-slot, .closing-zh, .closing-quote, .closing-sub')
  );
  function updateClosingHover(x, y) {
    if (!closingEls.length) return;
    var best = 0, zone = 0;
    for (var i = 0; i < closingEls.length; i++) {
      var r = closingEls[i].getBoundingClientRect();
      if (r.bottom < -140 || r.top > window.innerHeight + 140) continue;
      var dx = Math.max(r.left - x, 0, x - r.right);
      var dy = Math.max(r.top - y, 0, y - r.bottom);
      var s = clamp(1 - Math.hypot(dx, dy) / 135, 0, 1);
      if (s > best) { best = s; zone = i + 1; }
    }
    window.__closingHover = best;
    window.__closingZone = zone;
  }

  /* ---------- Shared full-screen galaxy tunnel starfield (fixed canvas) ----------
     Crisp small stars scattered across the whole viewport + a structured
     blue-violet galaxy band + a soft dark central depth aperture. Opacity is
     driven by scroll progress so it fades smoothly across chapter boundaries
     with no section-level seam. No fog, straight speed lines or radial rays. */
  function initTunnelGalaxy() {
    if (!tunnelGalaxy) return;
    tgDpr = Math.min(window.devicePixelRatio || 1, 2);
    tgW = Math.max(1, window.innerWidth);
    tgH = Math.max(1, window.innerHeight);
    tunnelGalaxy.width = Math.round(tgW * tgDpr);
    tunnelGalaxy.height = Math.round(tgH * tgDpr);
    tgCtx = tunnelGalaxy.getContext('2d');
    tgCtx.setTransform(tgDpr, 0, 0, tgDpr, 0, 0);
    /* Reference 创意工厂: thousands of crisp stars flying toward the lens in
       depth layers — continuous forward travel, no straight speed lines. */
    var count = tgW < 768 ? 1200 : 2600;
    tgStars = [];
    for (var i = 0; i < count; i++) {
      var band = i % 5 < 2;
      tgStars.push({
        z: Math.random(),
        a: Math.random() * Math.PI * 2,
        r: band ? 0.52 + Math.random() * 0.72 : 0.32 + Math.random() * 1.12,
        arm: i % 3,
        s: 0.34 + Math.pow(Math.random(), 2.0) * 1.25,
        warm: Math.random() < 0.14,
        deep: Math.random() < 0.28,
        tw: Math.random() * Math.PI * 2
      });
    }
    /* Uniform crisp star field including fine sub-pixel points */
    tgField = [];
    var fieldCount = tgW < 768 ? 900 : 3200;
    for (var f = 0; f < fieldCount; f++) {
      tgField.push({
        x: Math.random(), y: Math.random(),
        r: 0.34 + Math.pow(Math.random(), 2.4) * 1.25,
        a: 0.28 + Math.random() * 0.62,
        warm: Math.random() < 0.16,
        tw: Math.random() * Math.PI * 2
      });
    }
  }
  function drawTunnelGalaxy(now, p, local) {
    if (!tgCtx || !tunnelGalaxy) return;
    if (tgW !== window.innerWidth || tgH !== window.innerHeight) initTunnelGalaxy();
    /* Smooth ramp across chapter 3->4 and 4->5: never a hard on/off boundary */
    var vis = clamp((p - 3.42) / 0.55, 0, 1) * clamp((5.42 - p) / 0.55, 0, 1);
    tunnelGalaxy.style.opacity = vis.toFixed(3);
    if (vis < 0.01) { tgCtx.clearRect(0, 0, tgW, tgH); return; }
    tgCtx.clearRect(0, 0, tgW, tgH);
    var cx = tgW * 0.62 + px * 22, cy = tgH * 0.50 + py * 16;
    var maxR = Math.max(tgW, tgH) * 0.92;
    /* Scroll + time both drive forward travel: static dwell still flies through */
    var flow = local * 2.10 + now * 0.000085;

    /* Thin, structured galaxy band: restrained dark-blue / pale-cyan dust,
       never a large blurry fog blob. */
    tgCtx.save();
    tgCtx.translate(cx, cy);
    tgCtx.rotate(-0.36 + local * 0.22);
    var bandGrad = tgCtx.createRadialGradient(0, 0, maxR * 0.14, 0, 0, maxR * 0.86);
    bandGrad.addColorStop(0, 'rgba(20, 48, 118, 0)');
    bandGrad.addColorStop(0.30, 'rgba(42, 84, 178, ' + (0.048 * vis).toFixed(3) + ')');
    bandGrad.addColorStop(0.54, 'rgba(66, 116, 206, ' + (0.040 * vis).toFixed(3) + ')');
    bandGrad.addColorStop(0.80, 'rgba(28, 60, 138, ' + (0.022 * vis).toFixed(3) + ')');
    bandGrad.addColorStop(1, 'rgba(12, 24, 62, 0)');
    tgCtx.scale(1, 0.60);
    tgCtx.fillStyle = bandGrad;
    tgCtx.beginPath(); tgCtx.arc(0, 0, maxR * 0.86, 0, Math.PI * 2); tgCtx.fill();
    tgCtx.restore();

    /* Soft dark depth aperture in the centre (no hard black hole) */
    var voidGrad = tgCtx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.16);
    voidGrad.addColorStop(0, 'rgba(0, 1, 7, ' + (0.82 * vis).toFixed(3) + ')');
    voidGrad.addColorStop(0.42, 'rgba(1, 4, 14, ' + (0.58 * vis).toFixed(3) + ')');
    voidGrad.addColorStop(0.76, 'rgba(8, 20, 48, ' + (0.20 * vis).toFixed(3) + ')');
    voidGrad.addColorStop(1, 'rgba(8, 20, 48, 0)');
    tgCtx.fillStyle = voidGrad;
    tgCtx.beginPath(); tgCtx.arc(cx, cy, maxR * 0.16, 0, Math.PI * 2); tgCtx.fill();

    tgCtx.globalCompositeOperation = 'lighter';
    /* Full-screen crisp star points with layered sizes and restrained twinkle */
    for (var f = 0; f < tgField.length; f++) {
      var q = tgField[f];
      var fx = q.x * tgW + px * 10, fy = q.y * tgH + py * 8;
      var fa = q.a * (0.68 + 0.32 * Math.sin(now * 0.0016 + q.tw)) * vis;
      tgCtx.fillStyle = 'rgba(' + (q.warm ? '255, 232, 186' : '198, 232, 255') + ', ' + fa.toFixed(3) + ')';
      tgCtx.beginPath(); tgCtx.arc(fx, fy, q.r, 0, Math.PI * 2); tgCtx.fill();
    }
    /* Perspective starfield: every star travels from the dark aperture out
       toward the viewer, growing and brightening with proximity. */
    for (var i = 0; i < tgStars.length; i++) {
      var s = tgStars[i];
      var near = (s.z + flow) % 1;
      var rad = 8 + Math.pow(near, 1.85) * maxR * s.r;
      var ang = s.a + (1 - near) * 0.45 + local * 0.25;
      var x = cx + Math.cos(ang) * rad;
      var y = cy + Math.sin(ang) * rad * 0.78;
      if (x < -8 || x > tgW + 8 || y < -8 || y > tgH + 8) continue;
      var tw = 0.65 + 0.35 * Math.sin(now * 0.0020 + s.tw);
      var alpha = (0.18 + 0.72 * near) * tw * vis;
      var size = 0.34 + Math.pow(near, 1.2) * 1.35 * s.s;
      var core = s.warm ? '255, 228, 178' : (s.deep ? '120, 178, 255' : '198, 234, 255');
      if (near > 0.74) {
        var halo = tgCtx.createRadialGradient(x, y, 0, x, y, size * 2.8);
        halo.addColorStop(0, 'rgba(' + core + ', ' + (alpha * 0.28).toFixed(3) + ')');
        halo.addColorStop(1, 'rgba(' + core + ', 0)');
        tgCtx.fillStyle = halo;
        tgCtx.beginPath(); tgCtx.arc(x, y, size * 2.8, 0, Math.PI * 2); tgCtx.fill();
      }
      tgCtx.fillStyle = 'rgba(' + core + ', ' + alpha.toFixed(3) + ')';
      tgCtx.beginPath(); tgCtx.arc(x, y, size, 0, Math.PI * 2); tgCtx.fill();
    }
    tgCtx.globalCompositeOperation = 'source-over';
  }

  /* ---------- 所闻: periodic diagonal meteors with particle trails ---------- */
  function initMeteors() {
    if (!meteorCanvas) return;
    mtDpr = Math.min(window.devicePixelRatio || 1, 2);
    mtW = Math.max(1, window.innerWidth);
    mtH = Math.max(1, window.innerHeight);
    meteorCanvas.width = Math.round(mtW * mtDpr);
    meteorCanvas.height = Math.round(mtH * mtDpr);
    mtCtx = meteorCanvas.getContext('2d');
    mtCtx.setTransform(mtDpr, 0, 0, mtDpr, 0, 0);
    meteors = [];
    nextMeteorAt = performance.now() + 900;
  }
  var lastMeteorAt = 0;
  function drawMeteors(now, p) {
    if (!mtCtx || !meteorCanvas) return;
    if (mtW !== window.innerWidth || mtH !== window.innerHeight) initMeteors();
    var vis = clamp(1 - Math.abs(p - 6) / 0.72, 0, 1);
    meteorCanvas.style.opacity = vis.toFixed(3);
    mtCtx.clearRect(0, 0, mtW, mtH);
    if (vis < 0.01) { lastMeteorAt = now; return; }
    var dtMs = lastMeteorAt ? Math.min(48, Math.max(8, now - lastMeteorAt)) : 16;
    lastMeteorAt = now;
    if (now > nextMeteorAt && meteors.length < 2) {
      meteors.push({
        x: mtW * (0.42 + Math.random() * 0.58),
        y: mtH * (0.12 + Math.random() * 0.32),
        vx: -(320 + Math.random() * 240),
        vy: 130 + Math.random() * 110,
        life: 0, dur: 1050 + Math.random() * 480,
        warm: Math.random() < 0.36,
        seed: Math.random() * 100
      });
      nextMeteorAt = now + 1800 + Math.random() * 2100;
    }
    mtCtx.globalCompositeOperation = 'lighter';
    for (var m = meteors.length - 1; m >= 0; m--) {
      var o = meteors[m];
      o.life += dtMs;
      var t = o.life / o.dur;
      if (t >= 1) { meteors.splice(m, 1); continue; }
      var fade = Math.pow(Math.sin(t * Math.PI), 0.65) * vis;
      var hx = o.x + o.vx * (o.life / 1000);
      var hy = o.y + o.vy * (o.life / 1000);
      var len = Math.hypot(o.vx, o.vy);
      var ux = o.vx / len, uy = o.vy / len;
      var tail = 110 + 60 * Math.sin(t * Math.PI);
      var tx = hx - ux * tail, ty = hy - uy * tail;
      var grad = mtCtx.createLinearGradient(tx, ty, hx, hy);
      var core = o.warm ? '255, 232, 186' : '198, 240, 255';
      grad.addColorStop(0, 'rgba(' + core + ', 0)');
      grad.addColorStop(0.65, 'rgba(' + core + ', ' + (fade * 0.22).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(' + core + ', ' + (fade * 0.82).toFixed(3) + ')');
      mtCtx.strokeStyle = grad;
      mtCtx.lineWidth = 1.5;
      mtCtx.beginPath(); mtCtx.moveTo(tx, ty); mtCtx.lineTo(hx, hy); mtCtx.stroke();
      for (var k = 0; k < 22; k++) {
        var f = k / 22;
        var jitter = Math.sin(o.seed + k * 4.7 + now * 0.004) * (3 + f * 6);
        var px2 = hx - ux * tail * f - uy * jitter;
        var py2 = hy - uy * tail * f + ux * jitter;
        mtCtx.fillStyle = 'rgba(' + core + ', ' + (fade * (1 - f) * 0.58).toFixed(3) + ')';
        mtCtx.beginPath(); mtCtx.arc(px2, py2, (0.45 + (1 - f) * 1.25), 0, Math.PI * 2); mtCtx.fill();
      }
      var halo = mtCtx.createRadialGradient(hx, hy, 0, hx, hy, 13);
      halo.addColorStop(0, 'rgba(' + core + ', ' + (fade * 0.95).toFixed(3) + ')');
      halo.addColorStop(0.28, 'rgba(' + core + ', ' + (fade * 0.34).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(' + core + ', 0)');
      mtCtx.fillStyle = halo;
      mtCtx.beginPath(); mtCtx.arc(hx, hy, 13, 0, Math.PI * 2); mtCtx.fill();
    }
    mtCtx.globalCompositeOperation = 'source-over';
  }
  initTunnelGalaxy();
  initMeteors();

  /* ---------- Chapter progress, right-nav highlight, independent of 3D ---------- */
  function updateHeader() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
  }

  function updateChapterState() {
    if (!chapters.length) return;
    var viewportCenter = window.innerHeight / 2;
    var active = 0, progress = 0;
    var lastRect = chapters[chapters.length - 1].getBoundingClientRect();

    if (viewportCenter >= lastRect.bottom) {
      active = chapters.length - 1;
      progress = active;
    } else {
      for (var i = 0; i < chapters.length; i++) {
        var rect = chapters[i].getBoundingClientRect();
        if (viewportCenter >= rect.top && viewportCenter < rect.bottom) {
          active = i;
          /* Hold the chapter sculpture, then morph smoothly near its end */
          var local = clamp((viewportCenter - rect.top) / Math.max(1, rect.height), 0, 1);
          var t = clamp((local - 0.68) / 0.32, 0, 1);
          progress = i + t * t * (3 - 2 * t);
          break;
        }
        if (viewportCenter < rect.top) {
          active = Math.max(0, i - 1);
          progress = active;
          break;
        }
      }
    }

    window.__quietProgress = progress;
    /* Stage isolation: right-hand 58% for copy-left chapters, full width only
       for the centered compositions (capsule / sound / reading). */
    var stageLeft = (active === 2 || active === 6 || active === 9 || active === 10) ? '0%'
                  : (active === 3 ? '40%' : '42%');
    root.style.setProperty('--stage-left', stageLeft);
    active = Math.max(0, Math.min(navItems.length - 1, active));
    navItems.forEach(function (item, i) {
      item.classList.toggle('is-active', i === active);
      if (i === active) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
    if (nodeLabels) nodeLabels.classList.toggle('is-visible', Math.abs(progress - 3) < 0.62);
    /* Scroll hint belongs to Hero only: fade once past 60-100px / 15% */
    if (heroScrollHint && chapters.length) {
      var heroRect = chapters[0].getBoundingClientRect();
      var heroProgress = clamp(-heroRect.top / Math.max(1, heroRect.height), 0, 1);
      heroScrollHint.classList.toggle('is-hidden', window.scrollY > 90 || heroProgress > 0.15 || heroRect.bottom <= 0);
    }
  }

  /* Floating category capsules are clickable: smooth scroll to their chapter */
  if (tagsWrap) {
    tagsWrap.addEventListener('click', function (e) {
      var tag = e.target.closest('.galaxy-tag');
      if (!tag) return;
      var target = parseInt(tag.getAttribute('data-tag-target'), 10);
      var section = document.getElementById('chapter-' + target);
      if (!section) return;
      e.preventDefault();
      section.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* Interactive watchlist year filter for the 3D poster wall */
  if (filmFilters) {
    filmFilters.addEventListener('click', function (e) {
      var btn = e.target.closest('.film-year');
      if (!btn) return;
      filmYear = btn.getAttribute('data-year') || 'all';
      Array.prototype.forEach.call(filmFilters.querySelectorAll('.film-year'), function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      var shown = 0;
      filmPosters.forEach(function (p) {
        var match = filmYear === 'all' || p.getAttribute('data-year') === filmYear;
        p.classList.toggle('is-filtered', !match);
        if (match) shown++;
      });
      if (filmCount) {
        var raw = root.dataset.lang === 'en' ? ' titles · Filter by year' : ' 部 · 点击年份筛选';
        filmCount.textContent = (root.dataset.lang === 'en' ? 'Shown ' : '当前 ') + shown + raw;
      }
      filmIndex = Math.floor(shown / 2); filmSmooth = filmIndex;
    });
  }

  /* ---------- Music: turntable with draggable / clickable record rack ---------- */
  var RECORDS = [
    { zh: '深夜漫游 · Night Drift', en: 'Night Drift', subZh: '正在听的一张唱片 · Now playing', subEn: 'Now spinning · Side A', label: 'NIGHT DRIFT', time: '03:48' },
    { zh: '雨夜电台 · Rainy Radio', en: 'Rainy Radio', subZh: '黑胶已放上唱盘 · Now playing', subEn: 'Vinyl on the platter · Side A', label: 'RAINY RADIO', time: '04:12' },
    { zh: '慢速星轨 · Slow Orbit', en: 'Slow Orbit', subZh: '唱针落下，慢慢转 · Now playing', subEn: 'Needle down, turning slowly', label: 'SLOW ORBIT', time: '05:06' },
    { zh: '午后留白 · Quiet Noon', en: 'Quiet Noon', subZh: '正在听的一张唱片 · Now playing', subEn: 'Now spinning · Side B', label: 'QUIET NOON', time: '03:22' }
  ];
  var musicStage = document.getElementById('music-stage');
  var turntableEl = document.getElementById('turntable');
  var platterEl = document.getElementById('tt-platter');
  var recordRack = document.getElementById('record-rack');
  var vinylFly = document.getElementById('vinyl-fly');
  var sleeves = recordRack ? Array.from(recordRack.querySelectorAll('.record-sleeve')) : [];
  var musicBarTitle = document.querySelector('.music-bar-title');
  var musicBarSub = document.querySelector('.music-bar-sub');
  var musicBarTime = document.querySelector('.music-bar-time');
  var musicBarEq = document.querySelector('.music-bar-eq');
  var ttLabelText = document.getElementById('tt-label-text');
  var musicPick = 0, musicPickSmooth = 0, musicLoaded = -1;
  var musicDrag = null, musicWheelAt = 0, musicSuppressClick = false;
  var musicFlyAnim = null;

  function pickRecord(idx) {
    musicPick = (idx + sleeves.length) % Math.max(1, sleeves.length);
    sleeves.forEach(function (s, i) { s.classList.toggle('is-picked', i === musicPick); });
  }
  function updateMusicCard(r, en) {
    if (musicBarTitle) musicBarTitle.textContent = en ? r.en : r.zh;
    if (musicBarSub) musicBarSub.textContent = en ? r.subEn : r.subZh;
    if (musicBarTime) musicBarTime.textContent = '00:00 / ' + r.time;
    if (ttLabelText) ttLabelText.textContent = r.label;
    if (musicBarEq) musicBarEq.style.setProperty('--eq-speed', (1.55 + musicLoaded * 0.22).toFixed(2) + 's');
    sleeves.forEach(function (s, i) { s.classList.toggle('is-loaded', i === musicLoaded); });
  }
  function loadRecord(idx) {
    if (!RECORDS[idx]) return;
    pickRecord(idx);
    if (turntableEl) turntableEl.classList.remove('is-playing');
    if (musicFlyAnim) { musicFlyAnim.cancel(); musicFlyAnim = null; }
    var fromEl = sleeves[idx] || sleeves[0];
    var stageRect = musicStage ? musicStage.getBoundingClientRect() : null;
    if (vinylFly && fromEl && platterEl && stageRect && !reducedMotion
        && typeof vinylFly.animate === 'function') {
      var fr = fromEl.getBoundingClientRect();
      var pr = platterEl.getBoundingClientRect();
      var sx = fr.left + fr.width / 2 - stageRect.left;
      var sy = fr.top + fr.height / 2 - stageRect.top;
      var ex = pr.left + pr.width / 2 - stageRect.left;
      var ey = pr.top + pr.height / 2 - stageRect.top;
      vinylFly.style.background = getComputedStyle(fromEl).backgroundImage;
      vinylFly.style.opacity = '1';
      musicFlyAnim = vinylFly.animate([
        { transform: 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0) scale(0.44) rotate(0deg)', opacity: 0.15, offset: 0 },
        { transform: 'translate3d(' + ((sx + ex) / 2).toFixed(1) + 'px,' + ((sy + ey) / 2 - 46).toFixed(1) + 'px,40px) scale(0.95) rotate(190deg)', opacity: 1, offset: 0.52 },
        { transform: 'translate3d(' + ex.toFixed(1) + 'px,' + ey.toFixed(1) + 'px,0) scale(1) rotate(360deg)', opacity: 0.92, offset: 1 }
      ], { duration: 680, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
      musicFlyAnim.onfinish = function () {
        vinylFly.style.opacity = '0';
        if (musicFlyAnim) { musicFlyAnim.cancel(); musicFlyAnim = null; }
        if (turntableEl) turntableEl.classList.add('is-playing');
      };
    } else if (turntableEl) {
      turntableEl.classList.add('is-playing');
    }
    musicLoaded = idx;
    updateMusicCard(RECORDS[idx], root.dataset.lang === 'en');
  }
  function refreshMusicBar() {
    if (musicLoaded >= 0 && RECORDS[musicLoaded]) {
      updateMusicCard(RECORDS[musicLoaded], root.dataset.lang === 'en');
    }
  }
  window.__refreshMusicBar = refreshMusicBar;
  function isOverTurntable(x, y) {
    if (!turntableEl) return false;
    var r = turntableEl.getBoundingClientRect();
    return x >= r.left - 18 && x <= r.right + 18 && y >= r.top - 18 && y <= r.bottom + 18;
  }
  if (musicStage && sleeves.length) {
    sleeves.forEach(function (s) {
      var idx = parseInt(s.getAttribute('data-record'), 10) || 0;
      s.addEventListener('click', function () {
        if (musicSuppressClick) return;
        loadRecord(idx);
      });
      s.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        pickRecord(idx);
        musicDrag = { idx: idx, x: e.clientX, y: e.clientY, moved: 0, picked: idx };
        musicStage.classList.add('is-dragging');
      });
    });
    window.addEventListener('pointermove', function (e) {
      if (!musicDrag) return;
      var dx = e.clientX - musicDrag.x;
      musicDrag.moved = Math.max(musicDrag.moved, Math.hypot(dx, e.clientY - musicDrag.y));
      if (Math.abs(dx) > 34) {
        var step = Math.round(-dx / 62);
        pickRecord(musicDrag.picked + step);
      }
      if (turntableEl) turntableEl.classList.toggle('is-target', musicDrag.moved > 18 && isOverTurntable(e.clientX, e.clientY));
    });
    var endMusicDrag = function (e) {
      if (!musicDrag) return;
      if (musicDrag.moved > 22 && isOverTurntable(e.clientX, e.clientY)) {
        loadRecord(musicDrag.idx);
        musicSuppressClick = true;
        setTimeout(function () { musicSuppressClick = false; }, 150);
      } else if (musicDrag.moved > 40 && Math.abs(e.clientX - musicDrag.x) > 40) {
        /* Horizontal slide across the floating rack selects and plays */
        loadRecord(musicPick);
        musicSuppressClick = true;
        setTimeout(function () { musicSuppressClick = false; }, 150);
      }
      if (turntableEl) turntableEl.classList.remove('is-target');
      musicStage.classList.remove('is-dragging');
      musicDrag = null;
    };
    window.addEventListener('pointerup', endMusicDrag);
    window.addEventListener('pointercancel', endMusicDrag);
    musicStage.addEventListener('wheel', function (e) {
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      var now = performance.now();
      if (Math.abs(d) < 6 || now - musicWheelAt < 260) return;
      e.preventDefault(); e.stopPropagation();
      musicWheelAt = now;
      loadRecord((musicPick + (d > 0 ? 1 : sleeves.length - 1)) % sleeves.length);
    }, { passive: false });
  }
  musicLoaded = 0;
  updateMusicCard(RECORDS[0], root.dataset.lang === 'en');
  if (turntableEl) turntableEl.classList.add('is-playing');

  /* ---------- 3D curved poster wall: horizontal drag / wheel / click ---------- */
  function visiblePosters() {
    return filmPosters.filter(function (p) { return !p.classList.contains('is-filtered'); });
  }
  function stepFilm(dir) {
    var vis = visiblePosters();
    if (!vis.length) return;
    filmIndex = Math.max(0, Math.min(vis.length - 1, filmIndex + dir));
  }
  function selectPoster(el) {
    var vis = visiblePosters();
    var slot = vis.indexOf(el);
    if (slot >= 0) filmIndex = slot;
  }
  if (filmStage && filmPosters.length) {
    filmStage.addEventListener('wheel', function (e) {
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      var now = performance.now();
      if (Math.abs(d) < 2 || now - filmWheelAt > 200) filmWheelAcc = 0;
      e.preventDefault();
      e.stopPropagation();
      filmWheelAt = now;
      filmWheelAcc += d;
      if (Math.abs(filmWheelAcc) >= 42) {
        stepFilm(filmWheelAcc > 0 ? 1 : -1);
        filmWheelAcc = 0;
      }
    }, { passive: false });
    var filmSuppressClick = false;
    filmStage.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      filmDrag = { x: e.clientX, y: e.clientY, dx: 0, moved: 0 };
      filmStage.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!filmDrag) return;
      var dx = e.clientX - filmDrag.x;
      filmDrag.dx = dx;
      filmDrag.moved = Math.max(filmDrag.moved, Math.abs(dx));
      var vis = visiblePosters();
      if (vis.length) filmSmooth = Math.max(0, Math.min(vis.length - 1, filmIndex - dx / 120));
    });
    var endFilmDrag = function () {
      if (!filmDrag) return;
      if (filmDrag.moved > 45) {
        stepFilm(filmDrag.dx < 0 ? 1 : -1);
        filmSuppressClick = true;
        setTimeout(function () { filmSuppressClick = false; }, 90);
      }
      filmStage.classList.remove('is-dragging');
      filmDrag = null;
    };
    window.addEventListener('pointerup', endFilmDrag);
    window.addEventListener('pointercancel', endFilmDrag);
    window.addEventListener('mouseup', endFilmDrag);
    filmPosters.forEach(function (p) {
      p.addEventListener('click', function (e) {
        if (filmSuppressClick) return;
        selectPoster(p);
      });
      p.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectPoster(p); }
      });
      p.addEventListener('mouseenter', function () { p.classList.add('is-hover'); });
      p.addEventListener('mouseleave', function () { p.classList.remove('is-hover'); });
    });
  }

  /* ---------- Interactive 3D particle book: sideways drag / wheel flips ---------- */
  function triggerBookFlip(dir) {
    bookDir = dir;
    bookStart = performance.now();
    bookRunning = true;
  }
  if (bookChapter) {
    bookChapter.addEventListener('wheel', function (e) {
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      var now = performance.now();
      if (Math.abs(d) < 6 || now - bookWheelAt < 780) return;
      e.preventDefault();
      bookWheelAt = now;
      triggerBookFlip(d > 0 ? 1 : -1);
    }, { passive: false });
    bookChapter.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      bookRunning = false;
      bookDrag = { x: e.clientX, dx: 0 };
      bookChapter.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!bookDrag) return;
      bookDrag.dx = e.clientX - bookDrag.x;
      window.__quietBookFlip = clamp(-bookDrag.dx / 210, -0.92, 0.92);
      window.__quietBookScatter = Math.abs(window.__quietBookFlip) * 0.75;
    });
    var endBookDrag = function () {
      if (!bookDrag) return;
      var dx = bookDrag.dx;
      bookDrag = null;
      bookChapter.classList.remove('is-dragging');
      if (Math.abs(dx) > 40) triggerBookFlip(dx < 0 ? 1 : -1);
      else { window.__quietBookFlip = 0; window.__quietBookScatter = 0; }
    };
    window.addEventListener('pointerup', endBookDrag);
    window.addEventListener('pointercancel', endBookDrag);
    window.addEventListener('mouseup', endBookDrag);
  }

  updateHeader();
  updateChapterState();
  window.addEventListener('scroll', function () {
    updateHeader(); updateChapterState();
    if (reducedMotion) frame();
  }, { passive: true });
  window.addEventListener('resize', function () {
    updateChapterState();
    if (reducedMotion) frame();
  }, { passive: true });

  /* ---------- Lerp-driven DOM overlays: node parallax + tunnel fly-through ---------- */
  var targetX = 0, targetY = 0, px = 0, py = 0;
  var tunnelP = 0;
  window.addEventListener('pointermove', function (e) {
    targetX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    targetY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  }, { passive: true });

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* Mirrors hero-3d.js capsule orbits for reduced-motion / no-WebGL fallback */
  var TAG_ORBIT = [
    [70, 50, 23, 40, -0.35], [70, 50, 27, 42, -0.45], [50, 56, 33, 31, -0.2],
    [50, 50, 32, 30, 0.0], [69, 50, 18, 30, 0.6], [70, 50, 19, 30, -0.5],
    [50, 60, 33, 26, 0.4], [30, 50, 19, 29, -0.8], [50, 50, 35, 31, 0.2],
    [50, 50, 33, 30, -0.3], [70, 50, 19, 30, 0.5]
  ];
  function tagPosition(chapter, index) {
    if (typeof window.__quietTagPosition === 'function') return window.__quietTagPosition(chapter, index);
    var o = TAG_ORBIT[chapter % TAG_ORBIT.length];
    if (chapter === 0 || chapter === 1) {
      var n = chapter === 0 ? 9 : 8;
      var a2 = o[4] + (index / n) * Math.PI * 2;
      var rx = chapter === 0 ? 21 : 24;
      var ry = chapter === 0 ? 37 : 39;
      return [Math.max(48, Math.min(90, o[0] + Math.cos(a2) * rx)),
              Math.max(12, Math.min(88, o[1] + Math.sin(a2) * ry))];
    }
    var ang = o[4] + index * 2.39996323 + chapter * 0.37;
    var rad = 0.84 + (index % 3) * 0.11;
    return [Math.max(11, Math.min(84, o[0] + Math.cos(ang) * o[2] * rad)),
            Math.max(13, Math.min(87, o[1] + Math.sin(ang) * o[3] * rad))];
  }
  function updateTagGroups(progress) {
    if (!tagGroups.length) return;
    var is3d = tagsWrap && tagsWrap.classList.contains('is-3d');
    var p = typeof window.__quietProgress === 'number' ? window.__quietProgress : progress;
    for (var g = 0; g < tagGroups.length; g++) {
      var group = tagGroups[g], ci = parseInt(group.getAttribute('data-chapter-tags'), 10) || 0;
      /* Strict non-overlapping handoff, hidden from chapter 2 onward */
      var weight = ci === 0 ? Math.max(0, Math.min(1, (0.62 - p) / 0.22))
                 : ci === 1 ? Math.max(0, Math.min(1, (p - 0.62) / 0.20, (1.82 - p) / 0.28))
                 : 0;
      group.style.opacity = weight.toFixed(3);
      group.style.visibility = weight < 0.01 ? 'hidden' : 'visible';
      group.style.pointerEvents = weight < 0.35 ? 'none' : '';
      if (weight < 0.01 || is3d) continue;
      var els = group.children;
      for (var k = 0; k < els.length; k++) {
        var pos = tagPosition(ci, k);
        var scale = (0.88 + (k % 4) * 0.045).toFixed(2);
        els[k].style.setProperty('--tag-scale', scale);
        els[k].style.transform = 'translate3d(' + (pos[0] / 100 * window.innerWidth).toFixed(1) + 'px,'
          + (pos[1] / 100 * window.innerHeight).toFixed(1) + 'px,0) translate(-50%,-50%) scale(calc(var(--tag-scale, 1) * var(--tag-hover, 1))) translateY(var(--tag-lift, 0px))';
      }
    }
  }

  /* Live-projected 3D node positions: capsules alternate along the curve
     normal so they sit outside the rings and never cover the luminous line. */
  var nodeLabelEls = nodeLabels ? Array.from(nodeLabels.querySelectorAll('.node-label')) : [];
  function updateNodeLabels(px, py) {
    if (!nodeLabels || !nodeLabelEls.length) return;
    var positions = typeof window.__quietNodePositions === 'function'
      ? window.__quietNodePositions() : null;
    if (positions && positions.length === 7) {
      for (var k = 0; k < nodeLabelEls.length; k++) {
        var a = positions[Math.max(0, k - 1)];
        var b = positions[Math.min(6, k + 1)];
        var tx = b.x - a.x, ty = b.y - a.y;
        var len = Math.max(1, Math.hypot(tx, ty));
        var sign = k % 2 === 0 ? -1 : 1;
        var nx = -ty / len * sign, ny = tx / len * sign;
        var x = clamp(positions[k].x + nx * 56, window.innerWidth * 0.46, window.innerWidth * 0.95);
        var y = clamp(positions[k].y + ny * 56, 72, window.innerHeight - 72);
        nodeLabelEls[k].style.left = (x / window.innerWidth * 100).toFixed(2) + '%';
        nodeLabelEls[k].style.top = (y / window.innerHeight * 100).toFixed(2) + '%';
      }
      nodeLabels.style.setProperty('--par-x', '0px');
      nodeLabels.style.setProperty('--par-y', '0px');
      return;
    }
    var viewH = 2 * 6 * Math.tan(45 * Math.PI / 360);
    var viewW = viewH * (window.innerWidth / Math.max(1, window.innerHeight));
    for (var f = 0; f < nodeLabelEls.length; f++) {
      var fx = -1.85 + f * (3.70 / 6) * 0.72;
      var fy = Math.sin((-1.85 + f * (3.70 / 6)) * 1.35) * 0.58 * 0.72;
      var x2 = 50 + (1.60 + fx) / viewW * 100;
      var y2 = 52 - fy / viewH * 100 + (f % 2 === 0 ? -9.5 : 9.5);
      nodeLabelEls[f].style.left = x2.toFixed(2) + '%';
      nodeLabelEls[f].style.top = y2.toFixed(2) + '%';
    }
    nodeLabels.style.setProperty('--par-x', (px * 10).toFixed(1) + 'px');
    nodeLabels.style.setProperty('--par-y', (py * 8).toFixed(1) + 'px');
  }

  var lastFrameAt = 0;
  function frame() {
    var now = performance.now();
    var dt = lastFrameAt ? Math.min((now - lastFrameAt) / 16.667, 16) : 1;
    lastFrameAt = now;
    px += (targetX - px) * (reducedMotion ? 1 : 1 - Math.pow(0.94, dt));
    py += (targetY - py) * (reducedMotion ? 1 : 1 - Math.pow(0.94, dt));
    updateTagGroups(clamp(typeof window.__quietProgress === 'number' ? window.__quietProgress : 0, 0, TAG_ORBIT.length - 1));

    updateNodeLabels(px, py);
    updateClosingHover((targetX * 0.5 + 0.5) * window.innerWidth,
                       (targetY * 0.5 + 0.5) * window.innerHeight);

    /* Floating vinyl carousel: circular records arranged along a shallow 3D
       arc, selected one raised forward; turntable follows mouse tilt softly. */
    if (sleeves.length && musicStage) {
      var nS = sleeves.length;
      var dPick = musicPick - musicPickSmooth;
      while (dPick > nS / 2) { musicPickSmooth += nS; dPick -= nS; }
      while (dPick < -nS / 2) { musicPickSmooth -= nS; dPick += nS; }
      musicPickSmooth += dPick * (reducedMotion ? 1 : 1 - Math.pow(0.80, dt));
      for (var mi = 0; mi < nS; mi++) {
        var rel = mi - musicPickSmooth;
        var arcX = rel * 86;
        var arcY = Math.abs(rel) * 9 - (Math.abs(rel) < 0.5 ? 14 : 0);
        var arcZ = -Math.abs(rel) * 44 + (Math.abs(rel) < 0.5 ? 34 : 0);
        var sc = clamp(1.08 - Math.abs(rel) * 0.14, 0.70, 1.08);
        sleeves[mi].style.transform = 'translate3d(' + arcX.toFixed(1) + 'px,' + arcY.toFixed(1) + 'px,'
          + arcZ.toFixed(1) + 'px) rotateY(' + (-rel * 20).toFixed(1) + 'deg) rotateZ('
          + (rel * 5).toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
        sleeves[mi].style.opacity = clamp(1.08 - Math.abs(rel) * 0.26, 0.34, 1).toFixed(3);
        sleeves[mi].style.zIndex = String(Math.round(50 - Math.abs(rel) * 10));
      }
      musicStage.style.setProperty('--tt-mx', (-py * 4).toFixed(2) + 'deg');
      musicStage.style.setProperty('--tt-my', (px * 5).toFixed(2) + 'deg');
    }

    if (tunnelCards.length && tunnelChapter) {
      /* Sticky progress 0 -> 1 across the 390vh chapter drives the fly-through.
         Nine independent depth windows: far/dim at the dark vortex -> bright
         and large -> sweeping past the lens. */
      var rect = tunnelChapter.getBoundingClientRect();
      var travel = Math.max(1, rect.height - window.innerHeight);
      var local = clamp(-rect.top / travel, 0, 1);
      window.__quietTunnelProgress = local;
      tunnelP += (local - tunnelP) * (reducedMotion ? 1 : 1 - Math.pow(0.78, dt));
      if (tunnelStage) {
        tunnelStage.style.setProperty('--tun-x', (px * 22).toFixed(1) + 'px');
        tunnelStage.style.setProperty('--tun-y', (py * 16).toFixed(1) + 'px');
      }
      drawTunnelGalaxy(now, typeof window.__quietProgress === 'number' ? window.__quietProgress : 0, tunnelP);
      for (var i = 0; i < tunnelCards.length; i++) {
        var c = tunnelCards[i];
        var active = tunnelP >= c.appearStart && tunnelP <= c.appearEnd;
        if (!active) {
          c.el.style.visibility = 'hidden';
          c.el.style.opacity = '0';
          continue;
        }
        var span = Math.max(0.01, c.appearEnd - c.appearStart);
        var t = clamp((tunnelP - c.appearStart) / span, 0, 1);
        /* Far & tiny inside the suction core -> close, large, spiral slide-by */
        var z = -2400 + t * 3320;
        var ang = i * 2.39996 + t * 1.75 + 0.42;
        var radius = 30 + Math.pow(t, 1.62) * (440 + (i % 3) * 70);
        var x = Math.cos(ang) * radius + Math.sin(t * 3.2 + i) * 36 + px * (8 + 16 * t);
        var y = Math.sin(ang) * radius * 0.62 + Math.cos(t * 2.6 + i) * 26 + py * (6 + 11 * t);
        var ry = c.ry * (1 - t * 0.68) + px * 9;
        var rz = c.rz * (1 - t * 0.48) + (i % 2 ? 1 : -1) * t * 12;
        var sc = 0.86 + t * 0.38;
        c.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1)
          + 'px) rotateY(' + ry.toFixed(1) + 'deg) rotateZ(' + rz.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
        var fadeIn = clamp((t - 0.02) / 0.16, 0, 1);
        var fadeOut = clamp((1.0 - t) / 0.18, 0, 1);
        var depthLight = 0.40 + 0.60 * clamp(t / 0.58, 0, 1);
        c.el.style.opacity = (fadeIn * fadeOut * depthLight).toFixed(3);
        c.el.style.filter = 'brightness(' + (0.52 + 0.58 * t).toFixed(2)
          + ') blur(' + (Math.max(0, 1 - t) * 2.4).toFixed(2) + 'px)';
        c.el.style.visibility = 'visible';
        c.el.style.zIndex = String(Math.round(1000 + z));
      }
    } else if (tunnelGalaxy) {
      tgCtx && tgCtx.clearRect(0, 0, tgW, tgH);
    }

    drawMeteors(now, typeof window.__quietProgress === 'number' ? window.__quietProgress : 0);
    window.__meteorDebug = { count: meteors.length, opacity: meteorCanvas ? meteorCanvas.style.opacity : '0' };

    /* Turn the particle book page along the spine, then re-converge */
    if (bookRunning) {
      var bp = clamp((now - bookStart) / 760, 0, 1);
      var be = bp * bp * (3 - 2 * bp);
      window.__quietBookFlip = bookDir * be;
      window.__quietBookScatter = Math.sin(bp * Math.PI);
      if (bp >= 1) {
        bookRunning = false;
        window.__quietBookFlip = 0;
        window.__quietBookScatter = 0;
      }
      window.__bookDebug = { running: bookRunning, dir: bookDir, progress: bp };
    }

    /* Apple TV style 3D floating poster Coverflow — DOM/CSS3D, never obscured */
    if (filmPosters.length && filmStage) {
      var filmChapter = document.getElementById('chapter-7');
      var filmRect = filmChapter ? filmChapter.getBoundingClientRect() : { top: 9999, bottom: 9999 };
      var filmCenter = (filmRect.top + filmRect.bottom) / 2;
      var filmVis = clamp(1 - Math.abs(filmCenter - window.innerHeight / 2) / (window.innerHeight * 0.95), 0, 1);
      filmStage.style.setProperty('--film-x', (px * 14).toFixed(1) + 'px');
      filmStage.style.setProperty('--film-y', (py * 10).toFixed(1) + 'px');
      filmOrbit.style.opacity = filmVis.toFixed(3);
      var visible = visiblePosters();
      if (visible.length) {
        filmIndex = Math.max(0, Math.min(visible.length - 1, filmIndex));
        if (!filmDrag) {
          var lf = reducedMotion ? 1 : (1 - Math.pow(0.80, dt));
          filmSmooth += (filmIndex - filmSmooth) * lf;
          if (Math.abs(filmIndex - filmSmooth) < 0.012) filmSmooth = filmIndex;
        }
      } else filmSmooth = 0;
      window.__filmDebug = { index: filmIndex, smooth: filmSmooth };
      var Rbase = Math.min(300, window.innerWidth * 0.21);
      var step = visible.length <= 3 ? 0.66 : 0.46;
      for (var f = 0; f < filmPosters.length; f++) {
        var el = filmPosters[f];
        var slot = visible.indexOf(el);
        if (slot < 0) {
          el.style.opacity = '0'; el.style.visibility = 'hidden';
          el.style.pointerEvents = 'none'; el.classList.remove('is-selected');
          continue;
        }
        var rel = slot - filmSmooth;
        /* Cylindrical poster wall: cards wrap around a 3D curve, selected floats forward */
        var ang = rel * step;
        var depth = Math.cos(ang);
        var selected = Math.abs(rel) < 0.48;
        var hovered = el.classList.contains('is-hover');
        var fx = Math.sin(ang) * Rbase;
        var fz = (depth - 1) * Rbase * 0.92 + (selected ? 130 : 0) + (hovered && !selected ? 34 : 0);
        var fy = Math.sin(now * 0.0010 + f * 1.3) * 4 + py * 7
               + (selected ? -18 : 0) + (hovered && !selected ? -12 : 0);
        var sc = (0.82 + Math.max(0, depth) * 0.18) * (selected ? 1.18 : 1) * (hovered && !selected ? 1.05 : 1);
        el.style.transform = 'translate3d(' + fx.toFixed(1) + 'px,' + fy.toFixed(1) + 'px,' + fz.toFixed(1)
          + 'px) rotateY(' + (-ang * 44).toFixed(1) + 'deg) rotateX(' + (-py * 3).toFixed(1)
          + 'deg) scale(' + sc.toFixed(3) + ')';
        el.style.zIndex = String(Math.round(10 + Math.max(0, depth) * 20 + (selected ? 50 : 0)));
        el.style.visibility = 'visible';
        el.style.pointerEvents = 'auto';
        el.style.opacity = selected ? '1' : (0.20 + Math.max(0, depth) * 0.52).toFixed(3);
        el.style.filter = selected ? 'none'
          : 'brightness(' + (0.44 + Math.max(0, depth) * 0.40).toFixed(2) + ') blur(' + ((1 - Math.max(0, depth)) * 1.3).toFixed(2) + 'px)';
        el.classList.toggle('is-selected', selected);
      }
    }
    if (!reducedMotion) requestAnimationFrame(frame);
  }

  /* ---------- Appearance dock: dual theme + light tone / temperature ---------- */
  function initAppearance() {
    var themeToggle = document.getElementById('theme-toggle');
    var toneToggle = document.getElementById('tone-toggle');
    var panel = document.getElementById('dock-panel');
    var nameEl = document.getElementById('theme-name');
    var rLight = document.getElementById('range-light');
    var rWarmth = document.getElementById('range-warmth');
    var rBloom = document.getElementById('range-bloom');
    var rDensity = document.getElementById('range-density');
    var vLight = document.getElementById('val-light');
    var vWarmth = document.getElementById('val-warmth');
    var vBloom = document.getElementById('val-bloom');
    var vDensity = document.getElementById('val-density');
    var resetBtn = document.getElementById('dock-reset');
    if (!themeToggle || !panel) return;

    var key = 'quiet-appearance';
    var state = { theme: 'galaxy', light: 1.0, warmth: 0.0, bloom: 1.0, density: 1.0 };
    try {
      var saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && typeof saved === 'object') {
        if (saved.theme === 'amber' || saved.theme === 'galaxy') state.theme = saved.theme;
        if (typeof saved.light === 'number') state.light = clamp(saved.light, 0.60, 1.50);
        if (typeof saved.warmth === 'number') state.warmth = clamp(saved.warmth, -1, 1);
        if (typeof saved.bloom === 'number') state.bloom = clamp(saved.bloom, 0.30, 1.60);
        if (typeof saved.density === 'number') state.density = clamp(saved.density, 0.40, 1.40);
      }
    } catch (e) {}

    function apply() {
      root.dataset.theme = state.theme;
      if (nameEl) nameEl.textContent = state.theme === 'amber' ? '暖金星云' : '深空银河';
      window.__quietAppearance = {
        theme: state.theme, light: state.light, warmth: state.warmth,
        bloom: state.bloom, density: state.density
      };
      if (rLight) rLight.value = state.light.toFixed(2);
      if (rWarmth) rWarmth.value = state.warmth.toFixed(2);
      if (rBloom) rBloom.value = state.bloom.toFixed(2);
      if (rDensity) rDensity.value = state.density.toFixed(2);
      if (vLight) vLight.textContent = Math.round(state.light * 100) + '%';
      if (vWarmth) vWarmth.textContent = state.warmth > 0.02 ? '+' + Math.round(state.warmth * 100)
                                      : state.warmth < -0.02 ? String(Math.round(state.warmth * 100)) : '0';
      if (vBloom) vBloom.textContent = Math.round(state.bloom * 100) + '%';
      if (vDensity) vDensity.textContent = Math.round(state.density * 100) + '%';
      try { localStorage.setItem(key, JSON.stringify(state)); } catch (e) {}
    }
    function bind(input, prop) {
      if (!input) return;
      input.addEventListener('input', function () {
        state[prop] = parseFloat(input.value);
        apply();
      });
    }
    bind(rLight, 'light'); bind(rWarmth, 'warmth'); bind(rBloom, 'bloom'); bind(rDensity, 'density');
    themeToggle.addEventListener('click', function () {
      state.theme = state.theme === 'galaxy' ? 'amber' : 'galaxy';
      state.warmth = state.theme === 'amber' ? 0.45 : 0.0;
      apply();
    });
    toneToggle.addEventListener('click', function () {
      var open = panel.classList.toggle('is-open');
      toneToggle.classList.toggle('is-active', open);
      var spinPanel = document.getElementById('spin-panel');
      var spinToggle = document.getElementById('spin-toggle');
      if (open && spinPanel && spinToggle) {
        spinPanel.classList.remove('is-open');
        spinToggle.classList.remove('is-active');
      }
    });
    if (resetBtn) resetBtn.addEventListener('click', function () {
      state = { theme: 'galaxy', light: 1.0, warmth: 0.0, bloom: 1.0, density: 1.0 };
      apply();
    });
    document.addEventListener('click', function (e) {
      if (!panel.classList.contains('is-open')) return;
      var dock = document.getElementById('appearance-dock');
      if (dock && !dock.contains(e.target)) {
        panel.classList.remove('is-open');
        toneToggle.classList.remove('is-active');
      }
    });
    apply();
  }
  initAppearance();

  /* ---------- Self-rotation speed control (bottom-left dock) ---------- */
  function initSpin() {
    var toggle = document.getElementById('spin-toggle');
    var panel = document.getElementById('spin-panel');
    var range = document.getElementById('range-spin');
    var val = document.getElementById('val-spin');
    var pillVal = document.getElementById('spin-pill-val');
    var resetBtn = document.getElementById('spin-reset');
    var presets = Array.prototype.slice.call(document.querySelectorAll('.spin-preset'));
    if (!toggle || !panel) return;

    var key = 'quiet-spin';
    var rate = 1.0;
    try {
      var saved = parseFloat(localStorage.getItem(key));
      if (!isNaN(saved)) rate = clamp(saved, 0, 2);
    } catch (e) {}

    function apply() {
      window.__quietSpinRate = rate;
      var text = rate.toFixed(1) + '×';
      if (range) range.value = rate.toFixed(1);
      if (val) val.textContent = text;
      if (pillVal) pillVal.textContent = text;
      presets.forEach(function (b) {
        b.classList.toggle('is-active', Math.abs(parseFloat(b.dataset.spin) - rate) < 0.05);
      });
      try { localStorage.setItem(key, String(rate)); } catch (e) {}
    }
    if (range) range.addEventListener('input', function () { rate = parseFloat(range.value); apply(); });
    presets.forEach(function (b) {
      b.addEventListener('click', function () { rate = parseFloat(b.dataset.spin); apply(); });
    });
    if (resetBtn) resetBtn.addEventListener('click', function () { rate = 1.0; apply(); });
    toggle.addEventListener('click', function () {
      var open = panel.classList.toggle('is-open');
      toggle.classList.toggle('is-active', open);
      var tonePanel = document.getElementById('dock-panel');
      var toneToggle = document.getElementById('tone-toggle');
      if (open && tonePanel && toneToggle) {
        tonePanel.classList.remove('is-open');
        toneToggle.classList.remove('is-active');
      }
    });
    document.addEventListener('click', function (e) {
      if (!panel.classList.contains('is-open')) return;
      var dock = document.getElementById('appearance-dock');
      if (dock && !dock.contains(e.target)) {
        panel.classList.remove('is-open');
        toggle.classList.remove('is-active');
      }
    });
    apply();
  }
  initSpin();
  initBrandLogo();

  function initBrandLogo() {
    var brand = document.querySelector('.brand');
    var emblem = brand && brand.querySelector('.brand-emblem');
    var svg = emblem && emblem.querySelector('.brand-logo');
    if (!brand || !emblem || !svg) return;
    var spec = svg.querySelector('#lgSpec');
    var sparks = emblem.querySelector('.brand-sparks');
    var clamp = function (v) { return Math.max(-1, Math.min(1, v)); };

    if (!reducedMotion) {
      brand.addEventListener('pointermove', function (e) {
        var r = emblem.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var nx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2);
        var ny = clamp(((e.clientY - r.top) / r.height - 0.5) * 2);
        emblem.style.setProperty('--fx', (nx * 3.2).toFixed(2) + 'px');
        emblem.style.setProperty('--fy', (ny * 2.4).toFixed(2) + 'px');
        emblem.style.setProperty('--ty', (nx * 7).toFixed(2) + 'deg');
        emblem.style.setProperty('--tx', (-ny * 7).toFixed(2) + 'deg');
        if (spec) {
          spec.setAttribute('cx', (32 + nx * 15).toFixed(1));
          spec.setAttribute('cy', (32 + ny * 15).toFixed(1));
        }
      });
      brand.addEventListener('pointerleave', function () {
        emblem.style.setProperty('--fx', '0px');
        emblem.style.setProperty('--fy', '0px');
        emblem.style.setProperty('--tx', '0deg');
        emblem.style.setProperty('--ty', '0deg');
        if (spec) { spec.setAttribute('cx', '32'); spec.setAttribute('cy', '32'); }
      });
    }

    brand.addEventListener('click', function (e) {
      if (reducedMotion) return;
      var onHome = location.pathname === '/' || location.pathname === '/index.html';
      if (onHome) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      emblem.classList.remove('is-pulsing');
      void emblem.offsetWidth;
      emblem.classList.add('is-pulsing');
      if (!sparks) return;
      for (var i = 0; i < 12; i++) {
        var s = document.createElement('span');
        var a = (i / 12) * Math.PI * 2 + Math.random() * 0.35;
        var d = 24 + Math.random() * 20;
        s.className = 'brand-spark';
        s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
        s.style.setProperty('--dy', (Math.sin(a) * d).toFixed(1) + 'px');
        s.style.animationDelay = (Math.random() * 0.08).toFixed(2) + 's';
        sparks.appendChild(s);
        (function (el) {
          setTimeout(function () {
            if (el.parentNode) el.parentNode.removeChild(el);
          }, 1150);
        })(s);
      }
    });
  }

  if (reducedMotion) frame();
  else requestAnimationFrame(frame);
})();
