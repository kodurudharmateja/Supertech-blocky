/*
 * games.js - the Sketchpad, and the Ball and ImageSprite that move on it.
 *
 * It works like maps.js: runtime.js calls SupertechGames() and adds what it returns to its
 * own parts, and an app that uses these parts gets a copy of this function. So: do not use
 * anything from outside it.
 *
 * How it fits together:
 *   The paper is always 320 units wide, whatever its size on the screen. y goes down.
 *   A sprite is { kind, p, name, node, owner, fire }. p.x and p.y are where its middle
 *   (for a picture: its origin) is. Directions are degrees: 0 is right, 90 is up.
 *   Drawings are on a canvas. Sprites are elements above it, so moving one never
 *   spoils a drawing and animated GIFs keep playing.
 *   Every change to a sprite goes through changed(), which looks for edges and other sprites.
 */
function SupertechGames(tool) {
  var make = tool.make, str = tool.str, num = tool.num, RAD = Math.PI / 180, WIDE = 320;
  var known = {}; // part id -> sprite, for blocks that name another sprite

  var CSS =
    '.pt-pad{display:block;width:100%;border-radius:10px;border:1.5px solid #8b8ba7;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}' +
    '.pt-stage{position:relative;overflow:hidden;background-size:100% 100%}.pt-stage canvas{display:block;width:100%}' +
    '.pt-sprites{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;isolation:isolate}.pt-sprite{position:absolute;left:0;top:0}' +
    '.pt-sprite>*{display:block;width:100%;height:100%}.pt-sprite.pt-blank{border:1.5px dashed #8b8ba7;background:rgba(223,227,245,.7)}';

  function tidy(v) { return Math.round(v * 100) / 100 || 0; }
  function turned(v) { return ((num(v, 0) % 360) + 360) % 360; }
  function link(v) { v = str(v); return /^(https?:|data:image\/)/i.test(v) ? v : ''; }
  /* Load a picture. Ask for one whose colours we may read, and settle for one we may not. */
  function load(img, src, done) {
    var second = !/^http/i.test(src);
    img.onload = done;
    img.onerror = function () { if (second) return; second = true; img.removeAttribute('crossorigin'); img.src = src; };
    if (second) img.removeAttribute('crossorigin'); else img.crossOrigin = 'anonymous';
    if (src) img.src = src; else img.removeAttribute('src');
  }
  /* Points are [[x, y], …], or text with one "x, y" on each line. */
  function points(v) {
    if (typeof v === 'string') v = v.split(/[\n;]/);
    return (Array.isArray(v) ? v : []).map(function (a) {
      if (typeof a === 'string') a = a.split(/[\s,]+/).filter(Boolean);
      return Array.isArray(a) && a.length > 1 ? [num(a[0], 0), num(a[1], 0)] : null;
    }).filter(Boolean);
  }

  /* ---- shapes ---- */
  /* Where a sprite is: a circle { x, y, r }, or a turned box { x, y, w, h, a } with half sizes. */
  function shape(f) {
    var p = f.p, s = f.size();
    if (f.kind === 'Ball') {
      var by = p.origin === 'corner' ? s.w / 2 : 0;
      return { x: f.x + by, y: f.y + by, r: s.w / 2 };
    }
    var a = p.rotates ? -num(p.heading, 0) * RAD : 0, dx = (0.5 - num(p.originX, 0.5)) * s.w, dy = (0.5 - num(p.originY, 0.5)) * s.h;
    return { x: f.x + dx * Math.cos(a) - dy * Math.sin(a), y: f.y + dx * Math.sin(a) + dy * Math.cos(a), w: s.w / 2, h: s.h / 2, a: a };
  }
  function reach(s) { // how far it goes from its middle
    if (s.r !== undefined) return [s.r, s.r];
    var c = Math.abs(Math.cos(s.a)), n = Math.abs(Math.sin(s.a));
    return [s.w * c + s.h * n, s.w * n + s.h * c];
  }
  function near(s, x, y) { // the distance from a shape to a point, 0 inside
    var dx = x - s.x, dy = y - s.y;
    if (s.r !== undefined) return Math.max(0, Math.hypot(dx, dy) - s.r);
    var c = Math.cos(s.a), n = Math.sin(s.a), u = Math.abs(dx * c + dy * n) - s.w, v = Math.abs(dy * c - dx * n) - s.h;
    return Math.hypot(Math.max(0, u), Math.max(0, v));
  }
  function meets(a, b) {
    if (b.r !== undefined) return near(a, b.x, b.y) < b.r;
    if (a.r !== undefined) return near(b, a.x, a.y) < a.r;
    // Two turned boxes are apart if a line along one of their sides fits between them.
    return [a.a, a.a + Math.PI / 2, b.a, b.a + Math.PI / 2].every(function (t) {
      var c = Math.cos(t), n = Math.sin(t);
      var half = function (s) { return s.w * Math.abs(Math.cos(s.a - t)) + s.h * Math.abs(Math.sin(s.a - t)); };
      return Math.abs((b.x - a.x) * c + (b.y - a.y) * n) < half(a) + half(b);
    });
  }
  function live(f) { return !!f.p.visible && !!f.p.on; }

  /* ---- sprites ---- */
  /* Bring a sprite back onto the paper. Gives the side it had crossed, such as "top right". */
  function inside(f) {
    var high = f.owner.high(), s = shape(f), r = reach(s), dx = 0, dy = 0, sides = [];
    if (s.y - r[1] < -0.001) { dy = r[1] - s.y; sides.push('top'); }
    else if (s.y + r[1] > high + 0.001) { dy = r[1] * 2 > high ? r[1] - s.y : high - r[1] - s.y; if (Math.abs(dy) > 0.001) sides.push('bottom'); }
    if (s.x - r[0] < -0.001) { dx = r[0] - s.x; sides.push('left'); }
    else if (s.x + r[0] > WIDE + 0.001) { dx = r[0] * 2 > WIDE ? r[0] - s.x : WIDE - r[0] - s.x; if (Math.abs(dx) > 0.001) sides.push('right'); }
    if (dx || dy) put(f, f.x + dx, f.y + dy);
    return sides.join(' ');
  }
  function put(f, x, y) { f.x = x; f.y = y; f.p.x = tidy(x); f.p.y = tidy(y); f.place(); }
  function changed(f) {
    f.place();
    if (!f.owner || f.owner.design) return;
    var side = inside(f);
    if (f.busy) return; // a block inside "reaches an edge" moved it
    if (side) { f.p.edge = side; f.busy = true; f.fire('edge'); f.busy = false; }
    f.owner.meet();
  }

  function sprite(kind, p, emit, id) {
    var node = make('div', 'pt-sprite'), f = { kind: kind, p: p, id: id, name: '', node: node, owner: null, fire: emit, x: num(p.x, 0), y: num(p.y, 0), due: 0, busy: false };
    known[id] = f;
    f.shift = function (dx, dy) { put(f, f.x + dx, f.y + dy); };
    f.where = function () { return { x: Math.round(f.x), y: Math.round(f.y) }; };
    f.place = function () {
      var s = f.size(), ox = kind === 'Ball' ? (p.origin === 'corner' ? 0 : 0.5) : num(p.originX, 0.5), oy = kind === 'Ball' ? ox : num(p.originY, 0.5);
      node.style.width = s.w + 'px'; node.style.height = s.h + 'px';
      node.style.transformOrigin = ox * 100 + '% ' + oy * 100 + '%';
      node.style.transform = 'translate(' + (f.x - ox * s.w) + 'px,' + (f.y - oy * s.h) + 'px)' + (kind !== 'Ball' && p.rotates ? ' rotate(' + -num(p.heading, 0) + 'deg)' : '');
      node.style.zIndex = Math.round(num(p.z, 1)) + 1000;
      node.style.display = p.visible ? '' : f.owner && f.owner.design ? '' : 'none';
      node.style.opacity = p.visible ? '' : '.35';
    };
    function other(id) {
      if (!known[id]) throw new Error('A block points to a sprite that no longer exists.');
      return known[id];
    }
    function face(x, y) { if (x !== f.x || y !== f.y) { p.heading = tidy(turned(Math.atan2(f.y - y, x - f.x) / RAD)); changed(f); } }
    f.apply = function (k, v) {
      if (k === 'x') f.x = num(v, 0);
      if (k === 'y') f.y = num(v, 0);
      if (/^(x|y|z|visible|on|heading|radius|origin|originX|originY|spriteWidth|spriteHeight|rotates)$/.test(k)) changed(f);
    };
    f.call = {
      moveTo: function (x, y) { put(f, num(x, 0), num(y, 0)); changed(f); },
      moveToPoint: function (at) { at = points([at])[0]; if (!at) throw new Error('A point is a list with two numbers: x and y.'); put(f, at[0], at[1]); changed(f); },
      bounce: function (edge) {
        edge = edge === 'last' ? str(p.edge) : str(edge);
        var a = turned(p.heading), c = Math.cos(a * RAD), n = Math.sin(a * RAD);
        // Only turn round when it is still going towards that side, so two bounces cannot trap it.
        if ((/right/.test(edge) && c > 0) || (/left/.test(edge) && c < 0)) a = 180 - a;
        if ((/top/.test(edge) && n > 0) || (/bottom/.test(edge) && n < 0)) a = -a;
        if (num(p.speed, 0) < 0) { // it is going backwards
          a = turned(p.heading);
          if ((/right/.test(edge) && c < 0) || (/left/.test(edge) && c > 0)) a = 180 - a;
          if ((/top/.test(edge) && n < 0) || (/bottom/.test(edge) && n > 0)) a = -a;
        }
        p.heading = tidy(turned(a)); changed(f);
      },
      pointAt: function (x, y) { face(num(x, 0), num(y, 0)); },
      pointTo: function (id) { var o = other(id); face(o.x, o.y); },
      touching: function (id) { var o = other(id); return o !== f && !!f.owner && o.owner === f.owner && live(f) && live(o) && meets(shape(f), shape(o)); },
      into: function () { if (f.owner) inside(f); }
    };
    return f;
  }

  /* ---- the paper ---- */
  function pad(p, emit, host) {
    var design = host.design, el = make('div', 'pt-pad'), stage = make('div', 'pt-stage'), paper = make('canvas'), layer = make('div', 'pt-sprites');
    var g = paper.getContext('2d'), back = new Image(), list = [], pairs = {}, meeting = false, again = false, hand = null, chosen = !design, frame = 0, last = 0, tall = 0;
    paper.width = WIDE * 2; layer.style.width = WIDE + 'px';
    stage.append(paper, layer); el.append(stage);
    var me = { design: design, high: function () { return tall; } };

    var watch = new ResizeObserver(function () { layer.style.transform = 'scale(' + stage.clientWidth / WIDE + ')'; });
    watch.observe(stage);

    /* Tell sprites when they start and stop touching each other. */
    me.meet = function () {
      if (meeting) { again = true; return; }
      meeting = true;
      var rounds = 0;
      do {
        again = false;
        for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
          var a = list[i], b = list[j], key = i + ' ' + j, now = live(a) && live(b) && meets(shape(a), shape(b));
          if (now === !!pairs[key]) continue;
          pairs[key] = now;
          a.p.other = b.name; a.fire(now ? 'hit' : 'apart'); b.p.other = a.name; b.fire(now ? 'hit' : 'apart');
        }
      } while (again && ++rounds < 5);
      meeting = false;
    };

    function step(f, part) {
      var a = num(f.p.heading, 0) * RAD, d = num(f.p.speed, 0) * part;
      put(f, f.x + d * Math.cos(a), f.y - d * Math.sin(a)); changed(f);
    }
    function tick(now) {
      frame = requestAnimationFrame(tick);
      var gone = Math.min(250, now - last); last = now;
      if (!stage.clientWidth) return; // on a screen that is not open
      me.meet();
      list.forEach(function (f) {
        var every = Math.max(1, num(f.p.every, 0.02) * 1000), moving = function () { return live(f) && num(f.p.speed, 0) !== 0; };
        if (!moving()) { f.due = 0; return; }
        if (every < 50) { // too quick to see as steps, so glide, in pieces small enough not to jump over anything
          var part = gone / every, n = Math.min(200, Math.max(1, Math.ceil(Math.abs(num(f.p.speed, 0)) * part / 6)));
          for (var i = 0; i < n && moving(); i++) step(f, part / n);
          return;
        }
        for (f.due += gone; f.due >= every && moving(); f.due -= every) step(f, 1);
      });
    }
    if (!design) frame = requestAnimationFrame(function (now) { last = now; tick(now); });

    /* ---- fingers and mouse ---- */
    function at(e) {
      var r = paper.getBoundingClientRect();
      return { x: Math.round((e.clientX - r.left) * WIDE / r.width), y: Math.round((e.clientY - r.top) * tall / r.height) };
    }
    function top(a, slack) { // the sprite in front at this place
      var best = null;
      list.forEach(function (f) {
        if ((f.p.visible || design) && near(shape(f), a.x, a.y) <= slack && (!best || num(f.p.z, 1) >= num(best.p.z, 1))) best = f;
      });
      return best;
    }
    function both(event, set) { // the paper hears about every touch, and so does the sprite under it
      var f = hand.f;
      Object.assign(p, set); p.sprite = f ? f.name : ''; emit(event);
      if (f) { Object.assign(f.p, { touchX: p.x, touchY: p.y, lastX: p.lastX, lastY: p.lastY, startX: p.startX, startY: p.startY, flingSpeed: p.flingSpeed, flingHeading: p.flingHeading, flingX: p.flingX, flingY: p.flingY }); f.fire(event === 'touch' ? 'down' : event); }
    }
    stage.onpointerdown = function (e) {
      if ((hand && !design) || e.button) return;
      var a = at(e); hand = { id: e.pointerId, a: a, f: top(a, e.pointerType === 'mouse' ? 2 : 10), moved: false, trail: [[e.timeStamp, a.x, a.y]] };
      if (design && !(chosen && hand.f)) return;
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* not captured */ }
      if (!design) both('touch', { x: a.x, y: a.y, lastX: a.x, lastY: a.y, startX: a.x, startY: a.y });
    };
    stage.onpointermove = function (e) {
      if (!hand || e.pointerId !== hand.id) return;
      var a = at(e), f = hand.f, was = hand.was || hand.a;
      if (!hand.moved && Math.hypot(a.x - hand.a.x, a.y - hand.a.y) < Math.max(1, design ? 4 : num(p.wiggle, 4))) return;
      if (a.x === was.x && a.y === was.y) return;
      if (!design && !p.outside && (a.x < 0 || a.y < 0 || a.x > WIDE || a.y > tall)) return;
      hand.moved = true; hand.was = a;
      hand.trail.push([e.timeStamp, a.x, a.y]); if (hand.trail.length > 20) hand.trail.shift();
      if (design) { if (chosen && f) f.shift(a.x - was.x, a.y - was.y); return; }
      if (f && f.p.draggable) { f.shift(a.x - was.x, a.y - was.y); changed(f); }
      both('drag', { lastX: was.x, lastY: was.y, x: a.x, y: a.y });
    };
    function up(e) {
      if (!hand || e.pointerId !== hand.id) return;
      var h = hand, trail = h.trail.filter(function (t) { return e.timeStamp - t[0] < 120; }), first = trail[0], end = trail[trail.length - 1];
      if (design) { if (h.moved && chosen && h.f) design.moved(h.f.id, h.f.where()); return; } // click comes next
      both('up', {});
      if (e.type === 'pointerup' && !h.moved) both('tap', {});
      else if (e.type === 'pointerup' && trail.length > 1 && end[0] > first[0]) {
        var vx = (end[1] - first[1]) / (end[0] - first[0]), vy = (end[2] - first[2]) / (end[0] - first[0]), speed = Math.hypot(vx, vy);
        if (speed > 0.3) both('fling', { flingSpeed: tidy(speed), flingHeading: tidy(turned(Math.atan2(-vy, vx) / RAD)), flingX: tidy(vx), flingY: tidy(vy) });
      }
      hand = null;
    }
    stage.onpointerup = stage.onpointercancel = up;
    if (design) {
      stage.onpointerleave = stage.onpointercancel = function () { hand = null; };
      stage.onclick = function (e) {
        var h = hand; hand = null;
        if (h && (h.moved || h.f)) e.stopPropagation();
        if (h && h.f && !h.moved) design.pick(h.f.id);
      };
    }

    /* ---- pictures of the paper ---- */
    function compose(c, sprites) { // everything you can see, in paper units
      c.fillStyle = p.fill; c.fillRect(0, 0, WIDE, tall);
      if (link(p.image) && back.naturalWidth) c.drawImage(back, 0, 0, WIDE, tall);
      c.drawImage(paper, 0, 0, WIDE, tall);
      if (sprites) list.filter(function (f) { return f.p.visible; }).sort(function (a, b) { return num(a.p.z, 1) - num(b.p.z, 1); }).forEach(function (f) { c.save(); f.draw(c); c.restore(); });
    }
    function reading(fn) {
      try { return fn(); } catch (e) { throw new Error('The colours cannot be read, because a picture comes from a website that does not allow it. Use a picture from this device.'); }
    }
    function whole(type) {
      var c = make('canvas'), x = c.getContext('2d'); c.width = WIDE * 2; c.height = tall * 2; x.scale(2, 2); compose(x, true);
      return reading(function () { return c.toDataURL(type, 0.9); });
    }
    function ink(fill) { // draw the shape that has just been described
      if (fill === 'fill') { g.fillStyle = p.ink; g.fill('evenodd'); return; }
      g.strokeStyle = p.ink; g.lineWidth = Math.max(0.1, num(p.thickness, 6)); g.lineCap = g.lineJoin = 'round'; g.stroke();
    }

    return { el: el, box: {
      join: function (f) { f.owner = me; list.push(f); layer.append(f.node); f.place(); },
      clear: function () { list.forEach(function (f) { f.node.remove(); f.owner = null; }); list = []; },
      at: function (x, y) { return at({ clientX: x, clientY: y }); },
      choose: function (yes) { chosen = yes; el.style.touchAction = yes ? '' : 'auto'; }
    }, apply: function (k, v) {
      if (k === 'height') { // changing a canvas height wipes it, so keep the drawing
        var old = null;
        if (tall) { old = make('canvas'); old.width = paper.width; old.height = paper.height; old.getContext('2d').drawImage(paper, 0, 0); }
        tall = Math.min(4000, Math.max(40, num(v, 260)));
        paper.height = tall * 2; paper.style.aspectRatio = '320 / ' + tall; layer.style.height = tall + 'px';
        if (old) g.drawImage(old, 0, 0);
        g.setTransform(2, 0, 0, 2, 0, 0);
        if (!design) list.forEach(changed);
      }
      if (k === 'fill') stage.style.backgroundColor = v;
      if (k === 'image') {
        var src = link(v); load(back, src, function () {});
        stage.style.backgroundImage = src ? 'url("' + src.replace(/["\\\n\r]/g, encodeURIComponent) + '")' : '';
      }
    }, call: {
      line: function (x1, y1, x2, y2) { g.beginPath(); g.moveTo(num(x1, 0), num(y1, 0)); g.lineTo(num(x2, 0), num(y2, 0)); ink(); },
      dot: function (x, y, r) { g.beginPath(); g.arc(num(x, 0), num(y, 0), Math.max(0, num(r, 5)), 0, 7); ink('fill'); },
      circle: function (x, y, r, fill) { g.beginPath(); g.arc(num(x, 0), num(y, 0), Math.max(0, num(r, 5)), 0, 7); ink(fill); },
      arc: function (left, topY, right, bottom, start, sweep, middle, fill) {
        var cx = (num(left, 0) + num(right, 0)) / 2, cy = (num(topY, 0) + num(bottom, 0)) / 2, rx = Math.abs(num(right, 0) - num(left, 0)) / 2, ry = Math.abs(num(bottom, 0) - num(topY, 0)) / 2;
        var from = num(start, 0) * RAD, by = Math.max(-360, Math.min(360, num(sweep, 0))) * RAD;
        g.beginPath(); if (middle === 'yes') g.moveTo(cx, cy);
        g.ellipse(cx, cy, rx, ry, 0, from, from + by, by < 0);
        if (middle === 'yes') g.closePath();
        ink(fill);
      },
      shape: function (v, fill) { // a list of points, or a list of such lists, where the later ones are holes
        var many = Array.isArray(v) && Array.isArray(v[0]) && Array.isArray(v[0][0]) ? v.map(points) : [points(v)];
        g.beginPath();
        many.forEach(function (ring) { ring.forEach(function (a, i) { g[i ? 'lineTo' : 'moveTo'](a[0], a[1]); }); if (ring.length) g.closePath(); });
        ink(fill);
      },
      write: function (text, x, y, angle) {
        g.save(); g.translate(num(x, 0), num(y, 0)); g.rotate(-num(angle, 0) * RAD);
        g.fillStyle = p.ink; g.textAlign = p.textAlign; g.font = Math.max(1, num(p.letters, 18)) + 'px system-ui,sans-serif';
        str(text).split('\n').forEach(function (t, i) { g.fillText(t, 0, i * num(p.letters, 18) * 1.25); });
        g.restore();
      },
      pixel: function (what, x, y) {
        x = Math.floor(num(x, -1)); y = Math.floor(num(y, -1));
        if (x < 0 || y < 0 || x >= WIDE || y >= tall) return '';
        var c = make('canvas'), t = c.getContext('2d'); c.width = c.height = 1;
        t.setTransform(2, 0, 0, 2, -2 * x, -2 * y); compose(t, what === 'all');
        var d = reading(function () { return t.getImageData(0, 0, 1, 1).data; });
        return '#' + [d[0], d[1], d[2]].map(function (n) { return (n < 16 ? '0' : '') + n.toString(16); }).join('');
      },
      paint: function (x, y, colour) { g.fillStyle = p.ink; g.fillStyle = str(colour); g.fillRect(Math.floor(num(x, 0)), Math.floor(num(y, 0)), 1, 1); },
      picture: function () { return whole('image/png'); },
      save: function (name) {
        name = str(name).trim() || 'drawing.png'; if (!/\.(png|jpe?g)$/i.test(name)) name += '.png';
        var type = /png$/i.test(name) ? 'image/png' : 'image/jpeg', text = atob(whole(type).split(',')[1]), bytes = new Uint8Array(text.length);
        for (var i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
        host.file(name, bytes, type);
      },
      clear: function () { g.clearRect(0, 0, WIDE, tall); }
    }, stop: function () { cancelAnimationFrame(frame); watch.disconnect(); } };
  }

  var parts = {
    Sketchpad: pad,
    Ball: function (p, emit, host, id) {
      var f = sprite('Ball', p, emit, id), dot = make('div'); dot.style.borderRadius = '50%'; f.node.append(dot);
      f.size = function () { var d = Math.max(0, num(p.radius, 10)) * 2; return { w: d, h: d }; };
      f.draw = function (c) { var s = shape(f); c.fillStyle = p.color; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); };
      return { feature: f, call: f.call, apply: function (k, v) { if (k === 'color') dot.style.background = v; f.apply(k, v); } };
    },
    ImageSprite: function (p, emit, host, id) {
      var f = sprite('ImageSprite', p, emit, id), img = make('img'), still = null, turn = 0;
      img.alt = ''; img.draggable = false;
      f.size = function () { // 0 means "keep the shape of the picture"
        var w = Math.max(0, num(p.spriteWidth, 0)), h = Math.max(0, num(p.spriteHeight, 0)), nw = img.naturalWidth || 50, nh = img.naturalHeight || 50;
        return { w: w || (h ? h * nw / nh : nw), h: h || (w ? w * nh / nw : nh) };
      };
      function show() {
        var src = link(p.picture), ok = !!src && !!img.naturalWidth;
        f.node.classList.toggle('pt-blank', !ok); f.node.replaceChildren();
        if (!ok) { f.place(); return; }
        still = null;
        if (!p.animated) { // a canvas only shows the first frame of a GIF
          still = make('canvas'); still.width = img.naturalWidth; still.height = img.naturalHeight; still.getContext('2d').drawImage(img, 0, 0);
        }
        f.node.append(still || img); f.place();
      }
      function fetchPicture() {
        var src = link(p.picture);
        load(img, src && turn ? src.replace(/#.*$/, '') + '#' + turn : src, function () { show(); if (f.owner) changed(f); });
        if (!src) show();
      }
      f.draw = function (c) {
        if (!img.naturalWidth || !link(p.picture)) return;
        var s = f.size(); c.translate(f.x, f.y); if (p.rotates) c.rotate(-num(p.heading, 0) * RAD);
        c.drawImage(img, -num(p.originX, 0.5) * s.w, -num(p.originY, 0.5) * s.h, s.w, s.h);
      };
      f.call.restart = function () { turn++; fetchPicture(); };
      return { feature: f, call: f.call, apply: function (k, v) {
        if (k === 'picture') fetchPicture();
        if (k === 'animated') show();
        f.apply(k, v);
      } };
    }
  };
  return { parts: parts, css: CSS };
}
