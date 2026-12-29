/*
 * runtime.js - draws a Supertech app and runs it.
 *
 * Everything lives inside ONE self-contained function on purpose: the builder
 * uses it for the design preview, and "Export app" copies its source text into
 * the exported HTML file. So: do not use anything from outside this function.
 */
function SupertechRuntime() {
  var CSS =
    '.pt-app{display:flex;flex-wrap:wrap;align-content:flex-start;gap:10px;padding:14px;min-height:100%;box-sizing:border-box;font:16px/1.4 system-ui,sans-serif;color:#1b1b3a}' +
    '.pt-app *{box-sizing:border-box}' +
    '.pt-full{flex:0 0 100%}.pt-half{flex:0 0 calc(50% - 5px)}.pt-full,.pt-half{min-width:0}' +
    '.pt-auto,.pt-px{flex:0 0 auto;min-width:0;max-width:100%}.pt-app .pt-auto{width:auto!important}.pt-app .pt-px{width:var(--wide)!important}' +
    // Layout boxes. Their direct children are parts (or, in the builder, slots around parts).
    '.pt-box{display:flex;gap:var(--gap);background-size:cover;background-position:center}.pt-box>*{min-width:0}' +
    '.pt-horizontal>.pt-full{flex:1 1 0}.pt-horizontal>.pt-half{flex:0 1 calc(50% - var(--gap)/2)}.pt-horizontal>.pt-auto{flex:0 1 auto}' +
    '.pt-scroll-x{overflow-x:auto}.pt-app .pt-scroll-x>.pt-full{flex:0 0 auto;width:auto!important}.pt-scroll-x>.pt-half,.pt-scroll-x>.pt-auto{flex-shrink:0}.pt-scroll-x>*{max-width:none}' +
    '.pt-vertical{flex-direction:column}.pt-vertical>*{flex:0 0 auto}.pt-scroll-y{overflow-y:auto}' +
    '.pt-table{display:grid}.pt-table>*{align-self:center}.pt-table>.pt-auto,.pt-table>.pt-px{justify-self:start}' +
    '.pt-app .pt-vertical>.pt-full,.pt-app .pt-table>.pt-full{width:100%!important}.pt-app .pt-vertical>.pt-half,.pt-app .pt-table>.pt-half{width:50%!important}' +
    '.pt-absolute{position:relative}.pt-absolute>*{position:absolute}.pt-app .pt-absolute>.pt-full{width:calc(100% - var(--left,0px))!important}.pt-app .pt-absolute>.pt-half{width:50%!important}' +
    '.pt-bar.pt-auto{min-width:120px}.pt-noimg{padding:0 12px}' +
    '.pt-app button.pt-btn{width:100%;min-height:46px;border:0;border-radius:10px;font:600 17px system-ui,sans-serif;padding:8px 12px;cursor:pointer;overflow-wrap:anywhere}' +
    '.pt-app button.pt-btn:active{transform:translateY(1px);filter:brightness(.92)}' +
    '.pt-text{white-space:pre-wrap;overflow-wrap:anywhere;min-height:1.4em}' +
    '.pt-input{width:100%;min-height:46px;border:1.5px solid #8b8ba7;border-radius:10px;padding:8px 12px;font:16px system-ui,sans-serif;background:#fff;color:#1b1b3a}' +
    '.pt-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:46px}' +
    '.pt-row input{width:24px;height:24px}' +
    '.pt-range{width:100%;height:36px}' +
    '.pt-img{display:block;width:100%;border-radius:10px;object-fit:cover}' +
    '.pt-noimg{display:grid;place-items:center;height:110px;border:1.5px dashed #8b8ba7;border-radius:10px;color:#5a5a78}' +
    '.pt-pad{display:block;width:100%;border-radius:10px;border:1.5px solid #8b8ba7;touch-action:none}' +
    '.pt-field{display:grid;gap:4px}.pt-field span{font-weight:600;font-size:15px}' +
    '.pt-list{border:1.5px solid #8b8ba7;border-radius:10px;overflow:hidden;background:#fff}' +
    '.pt-list button{display:block;width:100%;min-height:46px;padding:8px 14px;border:0;border-bottom:1px solid #d5d7e8;background:#fff;color:#1b1b3a;font:16px system-ui,sans-serif;text-align:left;cursor:pointer;overflow-wrap:anywhere}' +
    '.pt-list button:last-child{border-bottom:0}.pt-list button[aria-pressed=true]{background:#dfe3f5;font-weight:600}' +
    '.pt-bar{height:18px;border-radius:9px;background:#d5d7e8;overflow:hidden}.pt-bar div{height:100%}' +
    '.pt-photo{display:grid;gap:8px}.pt-photo label{display:grid;place-items:center;min-height:46px;border:1.5px solid #1b1b3a;border-radius:10px;background:#fff;font-weight:600;cursor:pointer}' +
    '.pt-photo input{position:absolute;opacity:0;width:1px;height:1px}.pt-photo label:focus-within{outline:3px solid #c2185b}' +
    '.pt-video{display:block;width:100%;border-radius:10px;background:#1b1b3a;aspect-ratio:16/9}' +
    '.pt-stars button{border:0;background:none;font-size:36px;padding:0 4px;cursor:pointer}' +
    '.pt-notice{position:fixed;left:14px;right:14px;bottom:18px;background:#1b1b3a;color:#fff;border-radius:10px;padding:12px 14px;font:15px/1.4 system-ui,sans-serif;overflow-wrap:anywhere}';

  function str(v) { return v === undefined || v === null ? '' : String(v); }
  function num(v, fallback) { var n = Number(v); return isFinite(n) ? n : fallback; }
  function make(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  /*
   * One function per part. Each receives (props, emit, host, part id) and returns:
   *   el    the element to show (leave out for invisible parts)
   *   apply (key, value) called when a property changes
   *   call  { methodName: function }  for action blocks
   *   stop  clean-up
   *   box   { add, place } for layout boxes that hold other parts, { join } for maps
   *   feature   for a marker or shape on a map, see maps.js
   */
  var parts = {
    HorizontalArrangement: function (p) { return box('horizontal', p); },
    VerticalArrangement: function (p) { return box('vertical', p); },
    HorizontalScrollArrangement: function (p) { return box('horizontal pt-scroll-x', p); },
    VerticalScrollArrangement: function (p) { return box('vertical pt-scroll-y', p); },
    TableArrangement: function (p) { return box('table', p); },
    AbsoluteArrangement: function (p) { return box('absolute', p); },
    Button: function (p, emit) {
      var el = make('button', 'pt-btn');
      el.type = 'button';
      el.onclick = function () { emit('tap'); };
      return { el: el, apply: function (k, v) {
        if (k === 'text') el.textContent = str(v);
        if (k === 'fill') el.style.background = v;
        if (k === 'color') el.style.color = v;
      } };
    },
    Label: function () {
      var el = make('div', 'pt-text');
      return { el: el, apply: function (k, v) {
        if (k === 'text') el.textContent = str(v);
        if (k === 'size') el.style.fontSize = Math.max(8, num(v, 18)) + 'px';
        if (k === 'color') el.style.color = v;
        if (k === 'align') el.style.textAlign = v;
      } };
    },
    TextBox: function (p, emit) {
      var el = make('input', 'pt-input');
      el.oninput = function () { p.text = el.value; emit('change'); };
      return { el: el, apply: function (k, v) {
        if (k === 'text' && el.value !== str(v)) el.value = str(v);
        if (k === 'hint') { el.placeholder = str(v); el.setAttribute('aria-label', str(v) || 'Text'); }
      } };
    },
    Switch: function (p, emit) {
      var el = make('label', 'pt-row'), t = make('span'), c = make('input');
      c.type = 'checkbox'; el.append(t, c);
      c.onchange = function () { p.on = c.checked; emit('flip'); };
      return { el: el, apply: function (k, v) {
        if (k === 'text') t.textContent = str(v);
        if (k === 'on') c.checked = !!v;
      } };
    },
    Slider: function (p, emit) {
      var el = make('input', 'pt-range');
      el.type = 'range'; el.setAttribute('aria-label', 'Slider');
      el.oninput = function () { p.value = Number(el.value); emit('move'); };
      return { el: el, apply: function () {
        el.min = num(p.min, 0); el.max = num(p.max, 100); el.value = num(p.value, 0);
      } };
    },
    Picture: function () {
      var el = make('div');
      return { el: el, apply: function () {
        el.textContent = '';
        if (!p_src(this.props)) { var n = make('div', 'pt-noimg'); n.textContent = 'No picture yet'; el.append(n); return; }
        var i = make('img', 'pt-img');
        i.src = p_src(this.props); i.alt = str(this.props.alt);
        i.style.height = Math.max(20, num(this.props.height, 160)) + 'px';
        el.append(i);
      } };
    },
    Sketchpad: function (p, emit) {
      var el = make('canvas', 'pt-pad'), g = el.getContext('2d'), down = false;
      el.width = 640;
      function at(e) {
        var r = el.getBoundingClientRect();
        p.lastX = p.x; p.lastY = p.y;
        p.x = Math.round((e.clientX - r.left) * 320 / r.width);
        p.y = Math.round((e.clientY - r.top) * num(p.height, 260) / r.height);
      }
      el.onpointerdown = function (e) {
        down = true; try { el.setPointerCapture(e.pointerId); } catch (err) { /* not captured */ }
        at(e); p.lastX = p.x; p.lastY = p.y; emit('touch');
      };
      el.onpointermove = function (e) { if (down) { at(e); emit('drag'); } };
      el.onpointerup = el.onpointercancel = function () { down = false; };
      return { el: el, apply: function (k, v) {
        // Changing a canvas height also wipes it, so only do that for height.
        if (k === 'height') {
          var h = Math.max(40, num(v, 260));
          el.height = h * 2; el.style.aspectRatio = '320 / ' + h; g.setTransform(2, 0, 0, 2, 0, 0);
        }
        if (k === 'fill') el.style.background = v;
      }, call: {
        line: function (x1, y1, x2, y2) {
          g.strokeStyle = p.ink; g.lineWidth = num(p.thickness, 6); g.lineCap = 'round';
          g.beginPath(); g.moveTo(num(x1, 0), num(y1, 0)); g.lineTo(num(x2, 0), num(y2, 0)); g.stroke();
        },
        dot: function (x, y, r) {
          g.fillStyle = p.ink; g.beginPath(); g.arc(num(x, 0), num(y, 0), Math.max(0, num(r, 5)), 0, 7); g.fill();
        },
        clear: function () { g.clearRect(0, 0, el.width, el.height); }
      } };
    },
    Stars: function (p, emit) {
      var el = make('div', 'pt-stars');
      [1, 2, 3, 4, 5].forEach(function (n) {
        var b = make('button');
        b.type = 'button';
        b.setAttribute('aria-label', n + ' stars');
        b.onclick = function () { p.value = n; draw(); emit('rate'); };
        el.append(b);
      });
      function draw() {
        [].forEach.call(el.children, function (b, i) {
          b.textContent = i < num(p.value, 0) ? '★' : '☆';
          b.style.color = p.color;
        });
      }
      return { el: el, apply: draw };
    },
    Checkbox: function (p, emit) { return parts.Switch(p, function () { emit('change'); }); },
    Dropdown: function (p, emit) {
      var el = make('label', 'pt-field'), t = make('span'), s = make('select', 'pt-input');
      el.append(t, s);
      s.onchange = function () { p.position = s.selectedIndex; p.chosen = p.position ? s.value : ''; emit('choose'); };
      return { el: el, apply: function (k, v) {
        if (k === 'label') t.textContent = str(v);
        if (k === 'items') {
          p.chosen = ''; p.position = 0;
          s.replaceChildren.apply(s, ['Choose…'].concat(rows(v)).map(function (x) { var o = make('option'); o.textContent = o.value = x; return o; }));
        }
      } };
    },
    List: function (p, emit) {
      var el = make('div', 'pt-list');
      return { el: el, apply: function (k, v) {
        if (k !== 'items') return;
        p.chosen = ''; p.position = 0;
        el.replaceChildren.apply(el, rows(v).map(function (x, i) {
          var b = make('button'); b.type = 'button'; b.textContent = x;
          b.onclick = function () {
            p.chosen = x; p.position = i + 1;
            [].forEach.call(el.children, function (c) { c.setAttribute('aria-pressed', c === b); });
            emit('choose');
          };
          return b;
        }));
      } };
    },
    DateBox: function (p, emit) { return picker('date', p, emit); },
    TimeBox: function (p, emit) { return picker('time', p, emit); },
    Progress: function () {
      var el = make('div', 'pt-bar'), fill = make('div');
      el.setAttribute('role', 'progressbar'); el.append(fill);
      return { el: el, apply: function (k, v) {
        if (k === 'value') { var n = Math.min(100, Math.max(0, num(v, 0))); fill.style.width = n + '%'; el.setAttribute('aria-valuenow', n); }
        if (k === 'color') fill.style.background = v;
      } };
    },
    Photo: function (p, emit) {
      var el = make('div', 'pt-photo'), l = make('label'), t = make('span'), f = make('input'), img = make('img', 'pt-img');
      f.type = 'file'; f.accept = 'image/*'; img.alt = 'Your photo'; img.hidden = true;
      l.append(t, f); el.append(l, img);
      f.onchange = function () {
        if (!f.files[0]) return;
        var url = URL.createObjectURL(f.files[0]), big = new Image();
        big.onload = function () { // shrink it, because phone photos are huge
          var k = Math.min(1, 800 / Math.max(big.width, big.height)), c = make('canvas');
          c.width = Math.round(big.width * k); c.height = Math.round(big.height * k);
          c.getContext('2d').drawImage(big, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url); f.value = '';
          p.picture = c.toDataURL('image/jpeg', 0.8); img.src = p.picture; img.hidden = false; emit('take');
        };
        big.onerror = function () { URL.revokeObjectURL(url); host_error('That file is not a picture.'); };
        big.src = url;
      };
      return { el: el, apply: function (k, v) { if (k === 'text') t.textContent = str(v); } };
    },
    Video: function (p, emit) {
      var el = make('video', 'pt-video'); el.controls = true; el.playsInline = true;
      el.onended = function () { emit('finish'); };
      return { el: el, apply: function (k, v) {
        if (k === 'source') { if (media(v, 'video')) el.src = v; else el.removeAttribute('src'); }
      }, call: { play: function () { start(el); }, pause: function () { el.pause(); } }, stop: function () { el.pause(); } };
    },
    Music: function (p, emit) {
      var a = new Audio(); a.onended = function () { emit('finish'); };
      function halt() { a.pause(); if (a.readyState) a.currentTime = 0; }
      return { apply: function (k, v) {
        if (k === 'source') { if (media(v, 'audio')) a.src = v; else a.removeAttribute('src'); }
        if (k === 'volume') a.volume = Math.min(1, Math.max(0, num(v, 80) / 100));
        if (k === 'loop') a.loop = !!v;
      }, call: { play: function () { start(a); }, pause: function () { a.pause(); }, stop: halt }, stop: halt };
    },
    Beeper: function () {
      var ctx = null;
      return { apply: function () {}, call: { play: function (pitch, seconds) {
        ctx = ctx || new AudioContext(); ctx.resume();
        var o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
        var len = Math.min(10, Math.max(0.05, num(seconds, 0.4)));
        o.type = 'triangle'; o.frequency.value = Math.min(8000, Math.max(30, num(pitch, 440)));
        g.gain.setValueAtTime(0.3, now); g.gain.exponentialRampToValueAtTime(0.001, now + len);
        o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now + len);
      } }, stop: function () { if (ctx) ctx.close(); ctx = null; } };
    },
    Web: function (p, emit) {
      var turn = 0;
      return { apply: function () {}, call: {
        ask: function (url) {
          var mine = ++turn; // only the newest question counts
          if (!/^https?:\/\//i.test(str(url))) { host_error('A web link must start with https://'); return; }
          fetch(str(url), { credentials: 'omit', signal: AbortSignal.timeout(15000) }).then(function (r) {
            return r.text().then(function (text) {
              if (mine !== turn) return;
              p.status = r.status; p.answer = text; emit('answer');
            });
          }).catch(function () { if (mine === turn) { p.status = 0; p.answer = ''; emit('fail'); } });
        },
        // Reads inside a JSON answer: "main.temp" or "items.1.name" (lists count from 1).
        pick: function (path) {
          var v; try { v = JSON.parse(p.answer); } catch (e) { return ''; }
          str(path).split('.').forEach(function (k) {
            if (v === null || typeof v !== 'object') { v = undefined; return; }
            if (Array.isArray(v)) v = v[Number(k) - 1];
            else v = Object.prototype.hasOwnProperty.call(v, k) ? v[k] : undefined;
          });
          return v === undefined || v === null ? '' : typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v;
        }
      }, stop: function () { turn++; } };
    },
    AccelerometerSensor: function (p, emit, host) {
      var usual = null, last = 0, beat = pace(p, emit);
      return sensor(p, emit, host, 'motion', function (d) {
        var now = Date.now(), limit = { gentle: 5, hard: 20 }[p.force] || 13;
        p.x = tidy(d.x); p.y = tidy(d.y); p.z = tidy(d.z);
        // A shake is a reading far away from the usual one.
        usual = usual || { x: d.x, y: d.y, z: d.z };
        var far = Math.max(Math.abs(d.x - usual.x), Math.abs(d.y - usual.y), Math.abs(d.z - usual.z));
        ['x', 'y', 'z'].forEach(function (k) { usual[k] += (d[k] - usual[k]) * 0.1; });
        beat();
        if (far > limit && now - last >= num(p.rest, 0.4) * 1000) { last = now; emit('shake'); }
      }, beat);
    },
    GyroscopeSensor: function (p, emit, host) {
      var beat = pace(p, emit);
      return sensor(p, emit, host, 'turn', function (d) { p.x = tidy(d.x); p.y = tidy(d.y); p.z = tidy(d.z); beat(); }, beat);
    },
    OrientationSensor: function (p, emit, host) {
      var beat = pace(p, emit), rad = Math.PI / 180;
      return sensor(p, emit, host, 'tilt', function (d) {
        p.pitch = tidy(d.pitch); p.roll = tidy(d.roll); p.hasCompass = d.compass !== null;
        if (p.hasCompass) p.compass = tidy(d.compass);
        p.angle = d.pitch || d.roll ? tidy(Math.atan2(d.pitch, -d.roll) / rad) : 0; // the way a ball would roll
        p.amount = tidy(1 - Math.cos(Math.min(90, Math.abs(d.pitch)) * rad) * Math.cos(Math.min(90, Math.abs(d.roll)) * rad));
        beat();
      }, beat);
    },
    MagneticFieldSensor: function (p, emit, host) {
      var beat = pace(p, emit);
      return sensor(p, emit, host, 'magnet', function (d) {
        p.x = tidy(d.x); p.y = tidy(d.y); p.z = tidy(d.z); p.strength = tidy(Math.hypot(d.x, d.y, d.z));
        beat();
      }, beat);
    },
    LightSensor: function (p, emit, host) {
      var beat = pace(p, emit), last = [];
      return sensor(p, emit, host, 'light', function (d) {
        p.lux = d.lux; last.push(d.lux); if (last.length > 10) last.shift();
        p.average = tidy(last.reduce(function (a, b) { return a + b; }, 0) / last.length);
        beat();
      }, beat);
    },
    Pedometer: function (p, emit, host, id) {
      var usual = 9.8, smooth = 0, up = false, last = 0, row = 0, key = 'steps of ' + id;
      var view = sensor(p, emit, host, 'motion', function (d) {
        // Each step is one bump in the size of the force, after taking gravity away.
        var size = Math.hypot(d.x, d.y, d.z), now = Date.now();
        usual += (size - usual) * 0.02; smooth += (size - usual - smooth) * 0.3;
        if (smooth < 0.3) up = false;
        if (up || smooth < 1 || now - last < 250) return;
        up = true;
        var gap = (now - last) / 1000; last = now;
        if (gap <= Math.max(0.3, num(p.timeout, 2))) { p.seconds = tidy(p.seconds + gap); row++; } else row = 1;
        p.steps++; p.distance = tidy(p.distance + num(p.stride, 0.73));
        emit('step');
        if (row >= 4) { p.walkSteps += row === 4 ? 4 : 1; emit('walk'); } // a few in a row means walking
      });
      var old = host.load && host.load(key);
      if (old) ['steps', 'walkSteps', 'distance', 'seconds'].forEach(function (k) { p[k] = num(old[k], 0); });
      view.call = {
        start: function () { p.on = true; view.apply('on'); }, stop: function () { p.on = false; view.apply('on'); },
        reset: function () { p.steps = p.walkSteps = p.distance = p.seconds = row = 0; },
        save: function () { host.save(key, { steps: p.steps, walkSteps: p.walkSteps, distance: p.distance, seconds: p.seconds }); }
      };
      return view;
    },
    BarcodeScanner: function (p, emit, host) {
      var stop = null;
      function halt() { if (stop) stop(); stop = null; }
      return { apply: function () {}, call: { scan: function () {
        halt();
        stop = host.sense('scan', {}, function (d) {
          stop = null;
          if (d.text === undefined) { emit('closed'); return; }
          p.result = d.text; p.kind = d.kind; emit('scanned');
        });
      } }, stop: halt };
    },
    NearField: function (p, emit, host) {
      var reading = null, writing = null;
      function end(f) { if (f) f(); return null; }
      function bad(d) { if (d.problem) { p.problem = d.problem; emit('fail'); } return !!d.problem; }
      function halt() { reading = end(reading); writing = end(writing); }
      return { apply: function () {}, call: {
        start: function () {
          end(reading);
          reading = host.sense('nfc', {}, function (d) { if (!bad(d)) { p.text = d.text; emit('tag'); } });
        },
        write: function (text) {
          end(writing);
          writing = host.sense('nfc', { write: str(text) }, function (d) { writing = null; if (!bad(d)) emit('written'); });
        }, stop: halt
      }, stop: halt };
    },
    Location: function (p, emit, host) {
      var watch = null, once = null, turn = 0, was = null, at = 0, newest = null;
      function take(d) {
        if (d.problem) { p.problem = d.problem; emit('fail'); return false; }
        p.latitude = d.latitude; p.longitude = d.longitude; p.accuracy = num(d.accuracy, 0); p.speed = num(d.speed, 0);
        p.hasAltitude = typeof d.altitude === 'number'; p.altitude = p.hasAltitude ? d.altitude : 0;
        return true;
      }
      function metres(a, b) { // distance over the round Earth
        var r = Math.PI / 180, s = Math.pow(Math.sin((b.latitude - a.latitude) * r / 2), 2) +
          Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.pow(Math.sin((b.longitude - a.longitude) * r / 2), 2);
        return 12742000 * Math.asin(Math.min(1, Math.sqrt(s)));
      }
      function halt() { if (watch) watch(); watch = was = newest = null; }
      function lookup(path, use) {
        var mine = ++turn; // only the newest question counts
        function fail(words) { if (mine === turn) { p.problem = words; emit('fail'); } }
        if (!str(p.key).trim()) { host_error('Addresses need a key. Select the Location part and add one in its settings.'); return; }
        fetch('https://api.geoapify.com/v1/geocode/' + path + '&format=json&limit=1&apiKey=' + encodeURIComponent(str(p.key).trim()), { credentials: 'omit', signal: AbortSignal.timeout(15000) })
          .then(function (r) {
            if (r.status === 401 || r.status === 403) { fail('The key for addresses did not work.'); return; }
            if (!r.ok) throw new Error('no answer');
            return r.json().then(function (all) {
              if (mine !== turn) return;
              var hit = all.results && all.results[0];
              if (hit) use(hit); else fail('No address was found.');
            });
          }).catch(function () { fail('The address service did not answer.'); });
      }
      function name(lat, lon) {
        lookup('reverse?lat=' + num(lat, 0) + '&lon=' + num(lon, 0), function (hit) { p.address = str(hit.formatted); emit('address'); });
      }
      return { apply: function (k) {
        if (k !== 'follow') return;
        halt();
        if (p.follow && host.sense) watch = host.sense('place', { follow: true }, function (d) {
          if (d.problem) { take(d); return; }
          var now = Date.now(); newest = d;
          if (was && (now - at < num(p.every, 1) * 1000 || metres(was, d) < num(p.metres, 5))) return;
          was = d; at = now;
          if (take(d)) emit('move');
        });
      }, call: {
        find: function () {
          if (once) once();
          var got = function (d) { once = null; if (take(d)) emit('found'); };
          if (newest) { // already following, so the place is known
            var t = setTimeout(got, 0, newest); once = function () { clearTimeout(t); };
          } else once = host.sense('place', {}, got);
        },
        here: function () { name(p.latitude, p.longitude); },
        addressOf: name,
        spot: function (text) {
          lookup('search?text=' + encodeURIComponent(str(text)), function (hit) {
            p.address = str(hit.formatted); p.foundLatitude = num(hit.lat, 0); p.foundLongitude = num(hit.lon, 0); emit('spot');
          });
        }
      }, stop: function () { turn++; halt(); if (once) once(); once = null; } };
    },
    Timer: function (p, emit) {
      var id = null;
      function stop() { clearInterval(id); id = null; }
      return { apply: function (k) {
        if (k !== 'running' && k !== 'every') return;
        stop();
        if (p.running) id = setInterval(function () { emit('tick'); }, Math.max(20, num(p.every, 1) * 1000));
      }, stop: stop };
    },
    Speaker: function (p) {
      return { apply: function () {}, call: { say: function (text) {
        if (!window.speechSynthesis) return;
        speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(str(text));
        u.lang = p.language; speechSynthesis.speak(u);
      } }, stop: function () { if (window.speechSynthesis) speechSynthesis.cancel(); } };
    },
    Notice: function (p) {
      var box, t;
      function hide() { clearTimeout(t); if (box) box.remove(); box = null; }
      return { apply: function () {}, call: { show: function (text) {
        hide(); box = make('div', 'pt-notice'); box.setAttribute('role', 'status');
        box.textContent = str(text); document.body.append(box);
        t = setTimeout(hide, Math.max(0.5, num(p.seconds, 3)) * 1000);
      } }, stop: hide };
    },
    Store: function (p, emit, host) {
      return { apply: function () {}, call: {
        save: function (value, key) { host.save(str(key), value); },
        read: function (key, fallback) { var v = host.load(str(key)); return v === undefined || v === null ? fallback : v; }
      } };
    }
  };
  // The Map part and what goes on it are in maps.js. An app without maps does not have that file.
  if (typeof SupertechMaps === 'function') {
    var maps = SupertechMaps({ make: make, str: str, num: num, error: function (m) { host_error(m); } });
    Object.assign(parts, maps.parts); CSS += maps.css;
  }
  function tidy(v) { return Math.round(v * 100) / 100 || 0; } // two decimals, and never -0
  /* A sensor with an `on` setting. host.sense starts it and gives back a way to stop it. */
  function sensor(p, emit, host, kind, use, beat) {
    var stop = null;
    function halt() { if (stop) stop(); stop = null; if (beat) beat.stop(); }
    return { apply: function (k) {
      if (k !== 'on') return;
      halt();
      if (p.on && host.sense) stop = host.sense(kind, {}, function (d) {
        p.available = !d.problem;
        if (d.problem) { p.problem = d.problem; emit('fail'); } else use(d);
      });
      if (!stop) p.available = false;
    }, stop: halt };
  }
  /* Sends "change" at most once in every p.every seconds. The last reading is never lost. */
  function pace(p, emit) {
    var last = 0, timer = null;
    function send() { timer = null; last = Date.now(); emit('change'); }
    var beat = function () {
      if (timer) return;
      var wait = last + Math.max(0.02, num(p.every, 0.1)) * 1000 - Date.now();
      if (wait > 0) timer = setTimeout(send, wait); else send();
    };
    beat.stop = function () { clearTimeout(timer); timer = null; };
    return beat;
  }
  function count(v) { return Math.min(50, Math.max(1, Math.round(num(v, 1)))); }
  function box(kind, p) {
    var el = make('div', 'pt-box pt-' + kind), kids = [], table = kind === 'table', absolute = kind === 'absolute';
    var down = /^vertical/.test(kind), scroll = /scroll/.test(kind);
    function grid() { // a part outside the grid makes the grid bigger, so it is never lost
      var most = function (key, n) { return kids.reduce(function (m, k) { return Math.max(m, count(k[key])); }, count(n)); };
      el.style.gridTemplateColumns = 'repeat(' + most('column', p.columns) + ',minmax(0,1fr))';
      el.style.gridTemplateRows = 'repeat(' + most('row', p.rows) + ',auto)';
    }
    function place(node, q) { // put one child where its settings say
      if (table) { node.style.gridColumn = count(q.column); node.style.gridRow = count(q.row); grid(); }
      if (absolute) {
        node.style.left = num(q.left, 0) + 'px'; node.style.top = num(q.top, 0) + 'px';
        node.style.setProperty('--left', num(q.left, 0) + 'px');
      }
    }
    return { el: el, box: { place: place, add: function (node, q) { kids.push(q); el.append(node); place(node, q); } },
      apply: function (k, v) {
        if (k === 'height') {
          var tall = num(v, 0) > 0 ? num(v, 0) : absolute ? 240 : 0;
          el.style.height = tall ? tall + 'px' : '';
          if (!scroll) el.style.overflow = tall ? 'hidden' : '';
        }
        if (k === 'gap') el.style.setProperty('--gap', Math.max(0, num(v, 10)) + 'px');
        // "safe" keeps the first parts reachable when the box is too small
        if (k === 'alignX') el.style[down ? 'alignItems' : 'justifyContent'] = 'safe ' + (v === 'center' ? v : 'flex-' + v);
        if (k === 'alignY') el.style[down ? 'justifyContent' : 'alignItems'] = 'safe ' + (v === 'center' ? v : 'flex-' + v);
        if (k === 'image' || k === 'filled' || k === 'back') { // a new colour clears the picture, so set it again
          var src = p_src({ source: p.image });
          el.style.backgroundImage = src ? 'url("' + src.replace(/["\\\n\r]/g, encodeURIComponent) + '")' : '';
          el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center';
        }
        if (table && (k === 'columns' || k === 'rows')) grid();
      } };
  }
  /* Give an element the width its settings ask for. The builder uses this for its slots too. */
  function size(node, p) {
    node.classList.remove('pt-full', 'pt-half', 'pt-auto', 'pt-px');
    node.classList.add('pt-' + (/^(half|auto|px)$/.test(p.width) ? p.width : 'full'));
    if (p.width === 'px') node.style.setProperty('--wide', Math.max(1, num(p.wide, 120)) + 'px');
  }
  function p_src(p) {
    var s = str(p.source);
    return /^(https?:|data:image\/)/i.test(s) ? s : '';
  }

  function media(v, kind) { return new RegExp('^(https?:|data:' + kind + '/)', 'i').test(str(v)); }
  function rows(v) {
    return (Array.isArray(v) ? v : str(v).split('\n')).map(str).filter(function (x) { return x.trim() !== ''; });
  }
  var host_error = function () {}; // run() points this at the real error display
  function start(m) {
    if (!m.getAttribute('src')) { host_error('Choose a file or link to play first.'); return; }
    m.play().catch(function () { host_error('The browser could not play that file.'); });
  }
  function picker(type, p, emit) {
    var el = make('label', 'pt-field'), t = make('span'), i = make('input', 'pt-input');
    i.type = type; el.append(t, i);
    i.onchange = function () { p.value = i.value; emit('change'); };
    return { el: el, apply: function (k, v) {
      if (k === 'label') t.textContent = str(v);
      if (k === 'value') i.value = str(v);
    } };
  }

  /* Build one part. Used by the design preview and by run(). */
  function create(part, emit, host) {
    var props = Object.assign({}, part.props);
    var view = parts[part.type](props, emit || function () {}, host || {}, part.id);
    view.props = props;
    if (view.feature) view.feature.name = part.name;
    var ready = false, out;
    if (view.el) size(view.el, props);
        // Extra settings and events from options.js
    if (view.el) {
      var hold, on = function (name, fn) { view.el.addEventListener(name, fn); };
      on('pointerdown', function () { emit && emit('press'); hold = setTimeout(function () { emit && emit('hold'); }, 1000); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { on(n, function () { clearTimeout(hold); }); });
      on('pointerup', function () { emit && emit('release'); });
      on('dblclick', function () { emit && emit('double'); });
      on('focus', function () { emit && emit('focus'); });
      on('blur', function () { emit && emit('leave'); });
      if (part.type === 'TextBox') on('keydown', function (e) { if (e.key === 'Enter' && emit) emit('enter'); });
      if (part.type === 'Label' || part.type === 'Picture') on('click', function () { emit && emit('tap'); });
    }
    function restyle(k, v) {
      var s = view.el.style;
      if (k === 'enabled') { view.el.inert = !v; s.filter = v ? '' : 'grayscale(1) opacity(.5)'; }
      if (k === 'opacity') s.opacity = Math.min(100, Math.max(0, num(v, 100))) / 100;
      if (k === 'corner') s.borderRadius = Math.max(0, num(v, 10)) + 'px';
      if (k === 'border' || k === 'borderColor') s.border = num(props.border, 0) > 0 ? props.border + 'px solid ' + props.borderColor : '';
      if (k === 'above') s.marginTop = num(v, 0) > 0 ? v + 'px' : '';
      if (k === 'inside') s.padding = num(v, 0) > 0 ? v + 'px' : '';
      if (k === 'tilt') s.transform = num(v, 0) ? 'rotate(' + num(v, 0) + 'deg)' : '';
      if (k === 'shadow') s.boxShadow = v ? '0 4px 12px rgba(27,27,58,.35)' : '';
      if (k === 'textSize') s.fontSize = Math.max(8, num(v, 16)) + 'px';
      if (k === 'bold') s.fontWeight = v ? '800' : '';
      if (k === 'italic') s.fontStyle = v ? 'italic' : '';
      if (k === 'underline') s.textDecoration = v ? 'underline' : '';
      if (k === 'font') s.fontFamily = v;
      if (k === 'lineGap') s.lineHeight = Math.max(0.8, num(v, 1.4));
      if (k === 'filled' || k === 'back') s.background = props.filled ? props.back : '';
      if (k === 'typing') view.el.type = v;
      if (k === 'most') view.el.maxLength = Math.max(1, num(v, 200));
      if (k === 'step') view.el.step = num(v, 1) > 0 ? num(v, 1) : 1;
    }
    function set(k, v) {
      props[k] = v;
      if (k === 'wide' && ready) props.width = 'px'; // a block asked for an exact width
      if (view.el) restyle(k, v);
      if (ready && view.el && k === 'wide') size(view.el, props);
      if (ready && out.parent && (k === 'left' || k === 'top')) out.parent.place(view.el, props);
      if (k === 'visible' && view.el) view.el.style.display = v ? '' : 'none';
      view.apply(k, v);
    }
    Object.keys(props).forEach(function (k) { set(k, props[k]); });
    ready = true;
    out = { el: view.el, props: props, set: set, call: view.call || {}, stop: view.stop || function () {}, box: view.box, feature: view.feature, parent: null };
    return out;
  }

  /* Run a whole project inside `mount`. */
  function run(project, code, mount, host) {
    var live = {}, handlers = {}, steps = 0, depth = 0, roots = {}, moved = false;
    var at = null, tell = host.error; // `at` is the block that is running now
    host = Object.assign({}, host, { error: function (m) { tell(m, at); } });
    host_error = host.error;
    document.title = project.name;
    project.screens.forEach(function (s) {
      var r = roots[s.id] = make('div', 'pt-app');
      r.style.background = s.fill; r.style.display = 'none';
      mount.append(r);
    });

    function fire(id, event) {
      if (!depth) steps = 0;
      depth++;
      (handlers[id + '.' + event] || []).forEach(function (fn) {
        try { fn(); } catch (err) { host.error(err.message); }
      });
      if (depth === 1) at = null;
      depth--;
    }
    function show(id, quiet) {
      if (!roots[id]) throw new Error('A block points to a screen that no longer exists.');
      if (depth > 20) throw new Error('Stopped: screens keep opening each other.');
      Object.keys(roots).forEach(function (k) { roots[k].style.display = k === id ? '' : 'none'; });
      moved = true; scrollTo(0, 0);
      if (!quiet) fire('screen:' + id, 'open');
    }
    function need(id) {
      if (!live[id]) throw new Error('A block points to a part that no longer exists.');
      return live[id];
    }
    project.parts.forEach(function (part) {
      live[part.id] = create(part, function (event) { fire(part.id, event); }, host);
    });
    // A second pass, because a box can come after the parts inside it.
    project.parts.forEach(function (part) {
      var me = live[part.id], up = part.parent && live[part.parent];
      if (me.feature && up && up.box && up.box.join) up.box.join(me.feature);
      if (!me.el) return;
      if (up && up.box) { me.parent = up.box; up.box.add(me.el, me.props); }
      else (roots[part.screen] || roots[project.screens[0].id]).append(me.el);
    });

    // This object is what generated block code talks to.
    var app = {
      on: function (id, event, fn) { (handlers[id + '.' + event] = handlers[id + '.' + event] || []).push(fn); },
      // Text that is really a number ("5") is handed over as a number, so + adds.
      get: function (id, key) {
        var v = need(id).props[key];
        return typeof v === 'string' && v !== '' && String(Number(v)) === v ? Number(v) : v;
      },
      set: function (id, key, value) { need(id).set(key, value); },
      call: function (id, method) { return need(id).call[method].apply(null, [].slice.call(arguments, 2)); },
      show: function (id) { show(id); },
      at: function (id) { at = id; },
      later: function (seconds, fn) {
        setTimeout(function () {
          steps = 0;
          try { fn(); } catch (err) { host.error(err.message); }
        }, Math.max(0, num(seconds, 1)) * 1000);
      },
      // Called inside every loop, so a loop that never ends cannot freeze the page.
      step: function () { if (++steps > 200000) throw new Error('Stopped: a loop ran too many times.'); }
    };
    try { new Function('app', code)(app); } catch (err) { host.error(err.message); }
    var first = project.screens[0].id;
    show(first, true);
    moved = false;
    fire('screen', 'start');
    if (!moved) show(first);
    return { stop: function () { Object.keys(live).forEach(function (id) { live[id].stop(); }); Object.keys(roots).forEach(function (id) { roots[id].remove(); }); } };
  }

  return { css: CSS, create: create, run: run, size: size };
}

/* Make a complete HTML page that runs a project. mode: 'preview' or 'export'. */
function SupertechPage(project, code, mode, saved) {
  // "<" is escaped so that text typed by a user can never close the script tag.
  var safe = function (v) { return JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' '); };
  var host = mode === 'preview'
    ? 'var mem=' + safe(saved || {}) + ';var host={load:function(k){return mem[k]},' +
      'save:function(k,v){mem[k]=v;parent.postMessage({Supertech:"save",key:k,value:v},"*")},' +
      'file:function(name,text){parent.postMessage({Supertech:"file",name:name,text:text},"*")},' +
      'error:function(m,b){parent.postMessage({Supertech:"error",message:m,block:b},"*")},' +
      // The builder page runs the sensors, camera and location for us. See sensors.js.
      'sense:function(kind,options,cb){var id=++asked;live[id]=cb;parent.postMessage({Supertech:"sense",id:id,kind:kind,options:options},"*");' +
      'return function(){delete live[id];parent.postMessage({Supertech:"unsense",id:id},"*")}}};var asked=0,live={};' +
      'addEventListener("message",function(e){if(e.source!==parent||!e.data||!live[e.data.SupertechSense])return;' +
      'live[e.data.SupertechSense](e.data.data)});'
    : 'var pre=' + safe('Supertech-app:' + project.id + ':') + ';var host={' +
      'load:function(k){try{return JSON.parse(localStorage.getItem(pre+k))}catch(e){return null}},' +
      'save:function(k,v){try{localStorage.setItem(pre+k,JSON.stringify(v))}catch(e){}},' +
      'error:function(m){console.error(m)},' +
      'file:function(name,text){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"application/geo+json"}));a.download=name;a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},5000)},' +
      'sense:function(kind,options,cb){return sensors.start(kind,options,cb)}};var sensors=(' + SupertechSensors.toString() + ')(document.body);';
  if (mode === 'export' && project.parts.some(function (p) { return p.type === 'BarcodeScanner'; })) {
    host = '/* Barcode reader: @zxing/library, https://github.com/zxing-js/library, Apache License 2.0 */' + SupertechBarcodes.toString() + ';' + host;
  }
  var has = function (test) { return project.parts.some(function (p) { return PARTS[p.type] && test(p.type); }); };
  if (has(function (t) { return PARTS[t].group === 'Maps'; })) host = SupertechMaps.toString() + ';' + host;
  if (has(function (t) { return t === 'Map'; }) && typeof SupertechMapLibrary === 'function') {
    host = '/*! MapLibre GL JS, https://github.com/maplibre/maplibre-gl-js, 3-Clause BSD licence */' + SupertechMapLibrary.toString() + ';' + host;
  }
  var title = project.name.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title>' +
    '<style>html,body{margin:0;height:100%}' + SupertechRuntime().css + '</style></head><body><script>' +
    host + 'var rt=(' + SupertechRuntime.toString() + ')();' +
    'rt.run(' + safe(project) + ',' + safe(code) + ',document.body,host);' +
    '</' + 'script></body></html>';
}
