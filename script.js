(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGsap = typeof window.gsap !== 'undefined';
  var hasST = hasGsap && typeof window.ScrollTrigger !== 'undefined';
  if (hasST) gsap.registerPlugin(ScrollTrigger);

  var clamp = function (x, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return Math.min(b, Math.max(a, x)); };
  var smooth = function (x) { return x * x * (3 - 2 * x); };
  var easeOut = function (x) { return 1 - Math.pow(1 - x, 3); };
  var back = function (x) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  var win = function (t, a, b) { return clamp((t - a) / (b - a)); };
  var bounce = function (x) { var n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
  // A single pizza makes a clear journey between the five scroll stages.
  // X values are percentages of the pizza's own width, creating visible travel
  // without changing the surrounding hero layout.
  var WP = { x: [0, -25, 15, -23, 7], y: [0, 4, -5, 5, -2], s: [1, 1.04, 1.08, 1.04, 1.08] };
  var catmull = function (a, t) {
    var i = Math.min(3, Math.floor(t)), f = t - i;
    var p0 = a[Math.max(i - 1, 0)], p1 = a[i], p2 = a[i + 1], p3 = a[Math.min(i + 2, 4)];
    return .5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
  };

  /* ---------- stages ---------- */
  var S = [
    { name: 'Dough',    bg: '#EFE4CC', fg: '#2E2013', accent: '#C8421F', h: 'Hand-stretched to perfection', p: 'Seventy-two hours of cold fermentation, then opened by hand until the middle is thin and the rim is full of air.' },
    { name: 'Sauce',    bg: '#A3201A', fg: '#FFF0DF', accent: '#FFC96B', h: 'Slow-simmered sauce', p: 'San Marzano tomatoes and a little salt, cooked low for four hours until it tastes like the tomato.' },
    { name: 'Cheese',   bg: '#F4B731', fg: '#2A1805', accent: '#A81F17', h: 'Melted into place', p: 'Fior di latte torn by hand and laid on while the sauce is still warm, so it melts and stretches.' },
    { name: 'Toppings', bg: '#2D5E3A', fg: '#FFF5E1', accent: '#FFD27A', h: 'Layered with flavour', p: 'Pepperoni that cups and crisps, black olives, and basil leaves picked this morning.' },
    { name: 'Bake',     bg: '#15100D', fg: '#FBEBD3', accent: '#FF7A1A', h: 'Fired to finish', p: 'Ninety seconds at 450°C in a wood-fired oven. Leopard-spotted crust, bubbling cheese.' }
  ];
  var hex = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
  S.forEach(function (s) { s.rgb = { bg: hex(s.bg), fg: hex(s.fg), accent: hex(s.accent) }; });
  var mixc = function (a, b, m) { return '#' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * m).toString(16).padStart(2, '0'); }).join(''); };

  /* ---------- procedural pizza ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  var seed = 11;
  var rand = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  var seed2 = 99;
  var rand2 = function () { seed2 = (seed2 * 1664525 + 1013904223) % 4294967296; return seed2 / 4294967296; };
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function blob(r, wob, n) {
    var pts = [], i;
    for (i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2, rr = r * (1 + (rand() - .5) * wob);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (i = 0; i < n; i++) {
      var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      d += 'C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' +
        p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d + 'Z';
  }
  function inDisc(maxR) { var a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * maxR; return [Math.cos(a) * r, Math.sin(a) * r]; }

  var gDough = $('#gDough'), gSauce = $('#gSauce'), gCheese = $('#gCheese'), gBake = $('#gBake'), gTops = $('#gTops');
  var i;

  // dough
  el('path', { d: blob(262, .022, 24), fill: 'url(#doughG)' }, gDough);
  el('circle', { r: 244, fill: 'none', stroke: '#FFF4D6', 'stroke-opacity': .5, 'stroke-width': 7 }, gDough);
  el('circle', { r: 231, fill: 'none', stroke: '#B07B3E', 'stroke-opacity': .38, 'stroke-width': 3 }, gDough);
  for (i = 0; i < 16; i++) {
    var ba = rand() * Math.PI * 2, br = 238 + rand() * 18;
    el('circle', { cx: Math.cos(ba) * br, cy: Math.sin(ba) * br, r: 4 + rand() * 5, fill: '#F8E6BA', opacity: .8 }, gDough);
  }
  for (i = 0; i < 80; i++) {
    var fp = inDisc(252);
    el('circle', { cx: fp[0], cy: fp[1], r: .8 + rand() * 2, fill: '#fff', opacity: .5 }, gDough);
  }

  // sauce
  el('path', { d: blob(226, .03, 26), fill: 'url(#sauceG)', stroke: '#8D140E', 'stroke-opacity': .5, 'stroke-width': 3 }, gSauce);
  var sp = '';
  for (var a = 0, k = 0; a < Math.PI * 6; a += .2, k++) {
    var sr = 18 + a * 10.5;
    sp += (k ? 'L' : 'M') + (Math.cos(a) * sr).toFixed(1) + ' ' + (Math.sin(a) * sr).toFixed(1);
  }
  el('path', { d: sp, fill: 'none', stroke: '#F27A5E', 'stroke-opacity': .32, 'stroke-width': 9, 'stroke-linecap': 'round' }, gSauce);
  for (i = 0; i < 7; i++) {
    var hp = inDisc(190);
    el('ellipse', { cx: hp[0], cy: hp[1], rx: 14 + rand() * 18, ry: 6 + rand() * 8, fill: '#FFA58C', opacity: .18, transform: 'rotate(' + (rand() * 180).toFixed(0) + ' ' + hp[0].toFixed(0) + ' ' + hp[1].toFixed(0) + ')' }, gSauce);
  }
  for (i = 0; i < 46; i++) {
    var ss = inDisc(215);
    el('circle', { cx: ss[0], cy: ss[1], r: 1.2 + rand() * 1.8, fill: '#6E0F0A', opacity: .5 }, gSauce);
  }

  // cheese
  var cheese = [], cheeseCols = ['#F4C542', '#F7D468', '#EDB92E', '#F9DB7A'];
  for (i = 0; i < 66; i++) {
    var cp = inDisc(212), cr = 20 + rand() * 18;
    var outer = el('g', { transform: 'translate(' + cp[0].toFixed(1) + ' ' + cp[1].toFixed(1) + ')' }, gCheese);
    var inner = el('g', { opacity: 0, transform: 'scale(0)' }, outer);
    el('path', { d: blob(cr, .34, 9), fill: cheeseCols[i % 4] }, inner);
    var hl = el('path', { d: blob(cr * .55, .3, 7), fill: '#FFEDB0', opacity: .55, transform: 'translate(' + (-cr * .14).toFixed(1) + ' ' + (-cr * .18).toFixed(1) + ')' }, inner);
    cheese.push({ g: inner, rank: rand(), sx: (rand2() - .3) * 520, sy: -(380 + rand2() * 320), r0: (rand2() - .5) * 540 });
  }

  // bake overlays (crust char, tint, cheese browning)
  var bakeCrust = el('g', { opacity: 0 }, gBake);
  el('circle', { r: 246, fill: 'none', stroke: '#C4701F', 'stroke-opacity': .5, 'stroke-width': 26 }, bakeCrust);
  for (i = 0; i < 40; i++) {
    var ca = rand() * Math.PI * 2, cr2 = 236 + rand() * 20, cx = Math.cos(ca) * cr2, cy = Math.sin(ca) * cr2;
    el('ellipse', { cx: cx.toFixed(1), cy: cy.toFixed(1), rx: 5 + rand() * 10, ry: 3 + rand() * 5, fill: '#4E260F', opacity: .62, transform: 'rotate(' + (ca * 180 / Math.PI + 90).toFixed(0) + ' ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')' }, bakeCrust);
  }
  var bakeCheese = el('g', { opacity: 0 }, gBake);
  for (i = 0; i < 24; i++) {
    var bp = inDisc(200);
    el('path', { d: blob(12 + rand() * 14, .4, 8), fill: '#D4801E', opacity: .5, transform: 'translate(' + bp[0].toFixed(1) + ' ' + bp[1].toFixed(1) + ')' }, bakeCheese);
  }
  for (i = 0; i < 16; i++) {
    var dp = inDisc(205);
    el('circle', { cx: dp[0].toFixed(1), cy: dp[1].toFixed(1), r: 3 + rand() * 5, fill: '#7B3F12', opacity: .55 }, bakeCheese);
  }

  // toppings
  var tops = [], placed = [], types = [];
  for (i = 0; i < 10; i++) types.push('pep');
  for (i = 0; i < 8; i++) types.push('basil');
  for (i = 0; i < 7; i++) types.push('olive');
  for (i = types.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), tmp = types[i]; types[i] = types[j]; types[j] = tmp; }
  var radii = { pep: 28, basil: 27, olive: 16 };
  types.forEach(function (type) {
    var r = radii[type], tries = 0, p;
    while (tries++ < 500) {
      p = inDisc(190);
      if (Math.hypot(p[0], p[1]) + r > 205) continue;
      var ok = true;
      for (var q = 0; q < placed.length; q++) {
        if (Math.hypot(p[0] - placed[q].x, p[1] - placed[q].y) < r + placed[q].r + 8) { ok = false; break; }
      }
      if (ok) break; p = null;
    }
    if (!p) return;
    placed.push({ x: p[0], y: p[1], r: r });
    var rot = (rand() * 360).toFixed(0);
    var outer = el('g', { transform: 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ') rotate(' + rot + ')' }, gTops);
    var inner = el('g', { opacity: 0 }, outer);
    el('circle', { cx: 3, cy: 5, r: r, fill: '#000', opacity: .2 }, inner);
    var item = { g: inner, rank: rand(), type: type, extra: [], rot: +rot, sx: (rand2() - .3) * 380, sy: -(520 + rand2() * 280), r0: (rand2() - .5) * 720 };
    if (type === 'pep') {
      el('circle', { r: 28, fill: '#B8281C', stroke: '#8B1B12', 'stroke-width': 2.5 }, inner);
      for (var s = 0; s < 6; s++) { var sp2 = inDisc(19); el('circle', { cx: sp2[0].toFixed(1), cy: sp2[1].toFixed(1), r: 2.5 + rand() * 2.5, fill: '#DE5A45', opacity: .7 }, inner); }
      el('path', { d: 'M-20 -12 A24 24 0 0 1 8 -23', fill: 'none', stroke: '#F08A72', 'stroke-opacity': .55, 'stroke-width': 3, 'stroke-linecap': 'round' }, inner);
      item.extra.push({ node: el('circle', { r: 28, fill: '#6E190C', opacity: 0 }, inner), max: .55 });
      item.extra.push({ node: el('circle', { cx: -7, cy: -6, r: 9, fill: '#FF9A4D', opacity: 0 }, inner), max: .4 });
    } else if (type === 'basil') {
      var leaf = 'M0 -28C20 -22 26 4 0 28C-26 4 -20 -22 0 -28Z';
      el('path', { d: leaf, fill: '#3F9142', stroke: '#2A6B2E', 'stroke-width': 1.5 }, inner);
      el('path', { d: 'M0 -24L0 24M0 -10L-11 -17M0 2L-14 -6M0 -10L11 -17M0 2L14 -6', fill: 'none', stroke: '#8FD08F', 'stroke-opacity': .75, 'stroke-width': 1.4, 'stroke-linecap': 'round' }, inner);
      item.extra.push({ node: el('path', { d: leaf, fill: '#1C3F1F', opacity: 0 }, inner), max: .5 });
    } else {
      el('circle', { r: 16, fill: '#2B2320', stroke: '#15100D', 'stroke-width': 2 }, inner);
      el('circle', { r: 6, fill: '#EFC24B' }, inner);
      el('path', { d: 'M-12 -6A13 13 0 0 1 -3 -12', fill: 'none', stroke: '#7A695E', 'stroke-width': 2, 'stroke-linecap': 'round' }, inner);
    }
    tops.push(item);
  });

  // embers that rise off the pizza during the bake
  var embers = [], gEmbers = $('#gEmbers');
  for (i = 0; i < 22; i++) {
    embers.push({ n: el('circle', { r: 1.8 + rand2() * 2.6, fill: '#FFB347', opacity: 0 }, gEmbers), x: 70 + rand2() * 460, v: .08 + rand2() * .1, ph: rand2() });
  }

  /* ---------- render ---------- */
  var root = document.documentElement;
  var track = $('#track'), stageEl = $('#stage'), pz = $('#pz'), glow = $('#glow');
  var pizzaSvg = $('#pizzaSvg'), pourG = $('#gPour'), pourLine = $('#pourLine'), pourHi = $('#pourHi');
  var copy = $('#copy'), hTitle = $('#hTitle'), hText = $('#hText');
  var dotsEl = $('#dots'), stageName = $('#stageName'), peek = $('#peek'), peekT = $('#peekT');
  var prevB = $('#prev'), nextB = $('#next'), nav = $('#nav');
  var lastCols = '';

  function render(t, spin, clock) {
    var i0 = Math.min(3, Math.floor(t)), m = smooth(clamp((t - i0 - .25) / .5));
    var A = S[i0].rgb, B = S[i0 + 1].rgb;
    var cols = mixc(A.bg, B.bg, m) + mixc(A.fg, B.fg, m) + mixc(A.accent, B.accent, m);
    if (cols !== lastCols) {
      lastCols = cols;
      root.style.setProperty('--h-bg', cols.slice(0, 7));
      root.style.setProperty('--h-fg', cols.slice(7, 14));
      root.style.setProperty('--h-accent', cols.slice(14, 21));
    }
    var ang = t * 24 + spin, fly = reduce ? 0 : 1;
    // a screen-space vector (falling from above) expressed inside the rotating pizza group
    function loc(vx, vy, extraDeg) {
      var th = (ang + (extraDeg || 0)) * Math.PI / 180, c = Math.cos(th), s2 = Math.sin(th);
      return [vx * c + vy * s2, -vx * s2 + vy * c];
    }
    var tr = function (v, rot, sc) { return 'translate(' + v[0].toFixed(1) + ' ' + v[1].toFixed(1) + ') rotate(' + rot.toFixed(1) + ') scale(' + sc.toFixed(3) + ')'; };

    // 1. sauce is poured onto the dough as the pizza arrives at the sauce stage
    var q = clamp((t - .82) / .68);
    var headY = -460 + 760 * clamp(q / .35), tailY = -460 + 760 * clamp((q - .42) / .38);
    var pouring = fly && q > 0 && q < .8 && tailY < headY - 1;
    pourG.setAttribute('opacity', pouring ? 1 : 0);
    if (pouring) {
      pourLine.setAttribute('d', 'M300 ' + tailY.toFixed(1) + 'L300 ' + headY.toFixed(1));
      pourHi.setAttribute('d', 'M294 ' + tailY.toFixed(1) + 'L294 ' + headY.toFixed(1));
    }
    var u = win(t, fly ? .9 : .82, fly ? 1.5 : 1.42), s = (fly ? .12 : .4) + (fly ? .88 : .6) * easeOut(u);
    gSauce.setAttribute('transform', 'rotate(' + ((1 - u) * -40).toFixed(1) + ') scale(' + s.toFixed(3) + ')');
    gSauce.setAttribute('opacity', Math.min(1, u * 5).toFixed(3));

    // 2. cheese rains in from above and to the right
    u = win(t, 1.75, 2.5);
    cheese.forEach(function (c) {
      var l = clamp(u * 1.6 - c.rank * .6), e = easeOut(l), v = loc(c.sx * (1 - e) * fly, c.sy * (1 - e) * fly, 0);
      c.g.setAttribute('transform', tr(v, c.r0 * (1 - e) * fly, fly ? 1 + .25 * (1 - e) : Math.max(0, back(l))));
      c.g.setAttribute('opacity', Math.min(1, l * 8).toFixed(3));
    });

    // 3. toppings drop from higher up and bounce as they land
    u = win(t, 2.7, 3.5);
    tops.forEach(function (c) {
      var l = clamp(u * 1.7 - c.rank * .7), ex = easeOut(l), ey = bounce(l), v = loc(c.sx * (1 - ex) * fly, c.sy * (1 - ey) * fly, c.rot);
      c.g.setAttribute('transform', tr(v, c.r0 * (1 - ex) * fly, fly ? 1 + .3 * (1 - ex) : 1.35 - .35 * easeOut(l)));
      c.g.setAttribute('opacity', Math.min(1, l * 10).toFixed(3));
    });

    // 4. bake: char, glow, rising embers
    u = win(t, 3.6, 4);
    bakeCrust.setAttribute('opacity', u.toFixed(3));
    bakeCheese.setAttribute('opacity', u.toFixed(3));
    glow.setAttribute('opacity', (u * .9).toFixed(3));
    tops.forEach(function (c) { c.extra.forEach(function (x) { x.node.setAttribute('opacity', (x.max * u).toFixed(3)); }); });
    embers.forEach(function (m) {
      var k = (clock * m.v + m.ph) % 1;
      m.n.setAttribute('cx', (m.x + Math.sin(clock * 1.5 + m.ph * 9) * 14).toFixed(1));
      m.n.setAttribute('cy', (560 - k * 520).toFixed(1));
      m.n.setAttribute('opacity', (u * fly * Math.sin(Math.PI * k) * .9).toFixed(3));
    });

    // the whole pizza travels across the hero as you scroll
    var mob = window.innerWidth <= 820;
    var px = catmull(WP.x, t) * (mob ? .58 : 1) * fly;
    var py = catmull(WP.y, t) * (mob ? .55 : 1) * fly + Math.sin(clock * 1.3) * .6 * fly;
    var ps = 1 + (catmull(WP.s, t) - 1) * (mob ? .75 : 1) * fly;
    pizzaSvg.style.transform = 'translate3d(' + px.toFixed(2) + '%, ' + py.toFixed(2) + '%, 0) scale(' + ps.toFixed(3) + ')';

    pz.setAttribute('transform', 'rotate(' + ang.toFixed(2) + ' 300 300)');
    setStage(Math.round(clamp(t, 0, 4)));
  }

  /* ---------- stage text, dots, peek ---------- */
  var stage = -1;
  S.forEach(function (s, idx) {
    var b = document.createElement('button');
    b.className = 'dot'; b.type = 'button'; b.setAttribute('aria-label', 'Show ' + s.name.toLowerCase());
    b.addEventListener('click', function () { goTo(idx); });
    dotsEl.appendChild(b);
  });
  function fill(i) { hTitle.textContent = S[i].h; hText.textContent = S[i].p; }
  function setStage(i) {
    if (i === stage) return;
    var first = stage === -1;
    stage = i;
    [].forEach.call(dotsEl.children, function (d, idx) {
      d.classList.toggle('on', idx === i);
      if (idx === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
    });
    stageName.textContent = S[i].name;
    prevB.disabled = i === 0;
    if (i < 4) {
      peekT.textContent = S[i + 1].h; peek.style.background = S[i + 1].bg; peek.style.color = S[i + 1].fg;
    } else {
      peekT.textContent = 'The menu'; peek.style.background = 'var(--surface)'; peek.style.color = 'var(--ink)';
    }
    if (first) return;
    if (hasGsap && !reduce) {
      gsap.killTweensOf(copy);
      gsap.timeline()
        .to(copy, { opacity: 0, y: -14, duration: .16, ease: 'power2.in', onComplete: function () { fill(stage); } })
        .to(copy, { opacity: 1, y: 0, duration: .34, ease: 'power2.out' });
    } else { fill(i); }
  }
  function goTo(i) {
    if (i > 4) { $('#menu').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); return; }
    i = clamp(i, 0, 4);
    var top = track.getBoundingClientRect().top + window.scrollY;
    var total = track.offsetHeight - stageEl.offsetHeight;
    window.scrollTo({ top: top + total * (i / 4), behavior: reduce ? 'auto' : 'smooth' });
  }
  prevB.addEventListener('click', function () { goTo(stage - 1); });
  nextB.addEventListener('click', function () { goTo(stage + 1); });
  peek.addEventListener('click', function () { goTo(stage + 1); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || !$('#overlay').hidden) return;
    var r = track.getBoundingClientRect();
    if (r.top > 0 || r.bottom < window.innerHeight * .5) return;
    e.preventDefault(); goTo(stage + (e.key === 'ArrowRight' ? 1 : -1));
  });

  /* ---------- scroll progress and loop ---------- */
  var target = 0, cur = 0, spin = 0, last = performance.now(), firstFrame = true;
  function measure() {
    var r = track.getBoundingClientRect(), total = r.height - stageEl.offsetHeight;
    return { r: r, p: total > 0 ? clamp(-r.top / total) : 0 };
  }
  if (hasST) {
    var st = ScrollTrigger.create({ trigger: track, start: 'top top', end: 'bottom bottom', onUpdate: function (self) { target = self.progress * 4; } });
    target = st.progress * 4;
  }
  cur = target;

  function frame(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    var m = measure();
    if (!hasST) target = m.p * 4;
    var visible = m.r.bottom > 0 && m.r.top < window.innerHeight;
    var moving = Math.abs(target - cur) > .0004;
    if (reduce) cur = target; else if (moving) cur += (target - cur) * (1 - Math.exp(-dt * 9)); else cur = target;
    if (!reduce) spin += dt * 2.2;
    if (visible || firstFrame) { render(cur, reduce ? 0 : spin, now / 1000); firstFrame = false; }
    var past = m.r.bottom < nav.offsetHeight + 4;
    nav.classList.toggle('solid', past);
    root.classList.toggle('past-hero', past);
    requestAnimationFrame(frame);
  }
  render(cur, 0, 0);
  requestAnimationFrame(frame);

  /* ---------- intro ---------- */
  if (hasGsap && !reduce) {
    gsap.from('#pizzaWrap', { scale: .9, opacity: 0, duration: 1, ease: 'power3.out' });
    gsap.from('#nav', { y: -20, opacity: 0, duration: .6, ease: 'power2.out' });
  }

  /* ---------- menu overlay ---------- */
  var overlay = $('#overlay'), menuBtn = $('#menuBtn'), closeBtn = $('#closeMenu');
  function openMenu() {
    overlay.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); root.style.overflow = 'hidden';
    if (hasGsap && !reduce) {
      gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: .25 });
      gsap.from('#overlay nav a', { y: 30, opacity: 0, duration: .45, stagger: .06, ease: 'power3.out', delay: .05 });
    }
    closeBtn.focus();
  }
  function closeMenu(restore) {
    var done = function () { overlay.hidden = true; root.style.overflow = ''; if (restore) menuBtn.focus(); };
    menuBtn.setAttribute('aria-expanded', 'false');
    if (hasGsap && !reduce) gsap.to(overlay, { opacity: 0, duration: .2, onComplete: done }); else done();
  }
  menuBtn.addEventListener('click', openMenu);
  closeBtn.addEventListener('click', function () { closeMenu(true); });
  overlay.addEventListener('click', function (e) { if (e.target.closest('nav a')) closeMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !overlay.hidden) closeMenu(true); });

  /* ---------- sign up form (UI only) ---------- */
  var form = $('#joinForm'), msg = $('#joinMsg'), email = $('#email');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      msg.className = 'err'; msg.textContent = 'Enter a valid email address, like you@example.com.'; email.focus(); return;
    }
    msg.className = ''; msg.textContent = 'Welcome to the club. Your first slice is on us.'; form.reset();
  });
})();
