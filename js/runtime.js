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
    '.pt-field{display:grid;gap:4px}.pt-field span{font-weight:600;font-size:15px}' +
    '.pt-app button.pt-plain,.pt-dialog button.pt-plain,.pt-sheet button.pt-plain{background:none;color:inherit;border:1.5px solid currentColor}' +
    '.pt-wait{display:grid;place-items:center;padding:4px}.pt-wait div,.pt-ring{width:48px;height:48px;border:5px solid #d5d7e8;border-top-color:#c2185b;border-radius:50%;animation:pt-spin 1s linear infinite}.pt-ring{justify-self:center}' +
    '@keyframes pt-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.pt-wait div,.pt-ring{animation-duration:4s}}' +
    '.pt-web{display:grid;place-items:center;overflow:hidden;border:1.5px solid #8b8ba7;border-radius:10px;background:#fff;color:#5a5a78;text-align:center;overflow-wrap:anywhere}.pt-web iframe{width:100%;height:100%;border:0;display:block}' +
    '.pt-dialog{width:min(340px,calc(100% - 28px));box-sizing:border-box;border:0;border-radius:14px;padding:18px;background:var(--paper);color:var(--ink);font:16px/1.4 system-ui,sans-serif}.pt-dialog form{display:grid;gap:14px}.pt-dialog strong{font-size:19px}.pt-dialog *{box-sizing:border-box}' +
    '.pt-dialog::backdrop{background:rgba(27,27,58,.55)}.pt-dialog-row{display:flex;flex-wrap:wrap;gap:8px}.pt-dialog button,.pt-sheet .pt-btn{flex:1;min-height:46px;border:0;border-radius:10px;padding:8px 14px;font:600 16px system-ui,sans-serif;cursor:pointer;background:var(--ink);color:var(--paper);overflow-wrap:anywhere}' +
    '.pt-sheet{width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:14px;box-sizing:border-box;background:#eef0fa;color:#1b1b3a;font:16px/1.4 system-ui,sans-serif}.pt-sheet *{box-sizing:border-box}' +
    '.pt-sheet-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}.pt-sheet-top strong{font-size:20px;min-width:0;overflow-wrap:anywhere}.pt-sheet .pt-sheet-top button{flex:0 0 auto}' +
    '.pt-list{border:1.5px solid #8b8ba7;border-radius:10px;overflow:hidden;background:#fff}' +
    '.pt-list button{display:flex;align-items:center;gap:12px;width:100%;min-height:46px;padding:8px 14px;border:0;border-bottom:1px solid #d5d7e8;background:var(--back,#fff);color:var(--ink,#1b1b3a);font:16px system-ui,sans-serif;font-size:var(--size,16px);text-align:left;cursor:pointer;overflow-wrap:anywhere}' +
    '.pt-list button:last-child{border-bottom:0}.pt-list button[aria-pressed=true]{background:var(--pick,#dfe3f5);font-weight:600}' +
    '.pt-list button>span{min-width:0;flex:1}.pt-list small{display:block;font-size:.85em;font-weight:400;opacity:.8}.pt-list img{flex:none;width:44px;height:44px;border-radius:6px;object-fit:cover}.pt-list .pt-input{border-width:0 0 1.5px;border-radius:0}.pt-list p{margin:0;padding:12px 14px}' +
    '.pt-bar{height:18px;border-radius:9px;background:#d5d7e8;overflow:hidden}.pt-bar div{height:100%}' +
    '.pt-photo{display:grid;gap:8px}.pt-photo label{display:grid;place-items:center;min-height:46px;border:1.5px solid #1b1b3a;border-radius:10px;background:#fff;font-weight:600;cursor:pointer}' +
    '.pt-photo input{position:absolute;opacity:0;width:1px;height:1px}.pt-photo label:focus-within{outline:3px solid #c2185b}' +
    '.pt-video{display:block;width:100%;border-radius:10px;background:#1b1b3a;aspect-ratio:16/9}' +
    '.pt-stars button{border:0;background:none;font-size:36px;padding:0 4px;cursor:pointer}' +
    '.pt-title{position:sticky;top:0;z-index:5;flex:0 0 calc(100% + 28px);margin:-14px -14px 4px;padding:12px 16px;color:#fff;font-weight:600;font-size:19px;overflow-wrap:anywhere}' +
    '.pt-over{display:grid;place-items:center;align-content:center;gap:10px;min-height:100%;padding:24px;box-sizing:border-box;text-align:center;font:18px/1.4 system-ui,sans-serif;color:#1b1b3a}' +
    '.pt-people{display:flex;gap:8px}.pt-people .pt-input{flex:1;min-width:0}.pt-app .pt-people button{flex:0 0 46px;min-height:46px;border:1.5px solid #8b8ba7;border-radius:10px;background:#fff;color:#1b1b3a;font:20px/1 system-ui,sans-serif;cursor:pointer}' +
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
   *   box   { add, place } for layout boxes that hold other parts, { join } for maps and the Sketchpad
   *   feature   for a marker or shape on a map (maps.js), a sprite (games.js) or data on a chart (charts.js)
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
        if (k === 'text') { el.textContent = str(v); if (str(v)) el.removeAttribute('aria-label'); else el.setAttribute('aria-label', 'Button'); }
        if (k === 'fill' || k === 'image') {
          var src = p_src({ source: p.image });
          el.style.background = p.fill; el.style.minHeight = src ? '90px' : '';
          if (src) { el.style.backgroundImage = 'url("' + src.replace(/["\\\n\r]/g, encodeURIComponent) + '")'; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; }
        }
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
      var el = make(p.several ? 'textarea' : 'input', 'pt-input');
      if (p.several) el.rows = 4;
      el.oninput = function () { p.text = el.value; emit('change'); };
      return { el: el, apply: function (k, v) {
        if (k === 'locked') el.readOnly = !!v;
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
    List: function (p, emit) { return listing(p, function () { emit('choose'); }); },
    ListPicker: function (p, emit) { // a button that opens a List as big as the screen
      var el = make('button', 'pt-btn'), sheet = null;
      el.type = 'button'; el.onclick = open;
      function shut() { var s = sheet; sheet = null; if (s) { s.close(); s.remove(); } }
      function open() {
        shut(); emit('before');
        var q = { items: p.items, details: p.details, pictures: p.pictures, search: p.search, several: false, rowColor: p.rowColor, rowBack: p.rowBack, pickColor: '#dfe3f5', rowSize: 16 };
        var list = listing(q, function () { p.chosen = q.chosen; p.detail = q.detail; p.position = q.position; shut(); emit('choose'); });
        Object.keys(q).forEach(function (k) { list.apply(k, q[k]); });
        var head = make('div', 'pt-sheet-top'), title = make('strong'), no = make('button', 'pt-btn pt-plain');
        title.textContent = str(p.title) || str(p.text); no.type = 'button'; no.textContent = 'Cancel';
        sheet = make('dialog', 'pt-sheet'); sheet.setAttribute('aria-label', title.textContent);
        head.append(title, no); sheet.append(head, list.el); document.body.append(sheet);
        var mine = sheet, left = function () { if (sheet === mine) { shut(); emit('closed'); } };
        no.onclick = left; sheet.onclose = left; sheet.showModal();
      }
      return { el: el, apply: function (k, v) {
        if (k === 'text') el.textContent = str(v);
        if (k === 'fill') el.style.background = v;
        if (k === 'color') el.style.color = v;
        if (k === 'items') { p.chosen = p.detail = ''; p.position = 0; }
      }, call: { open: open, add: function (text, detail, picture) { addRow(p, 0, text, detail, picture); } }, stop: shut };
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
      f.addEventListener('cancel', function () { emit('closed'); });
      l.addEventListener('click', function (e) { if (e.target !== f) f.removeAttribute('capture'); }); // a tap on the button lets the person choose
      return { el: el, apply: function (k, v) { if (k === 'text') t.textContent = str(v); }, call: { open: function (how) {
        if (navigator.userActivation && !navigator.userActivation.isActive) { host_error('Browsers only open the camera just after a tap. Use this block when a button is tapped.'); return; }
        if (how === 'pick') f.removeAttribute('capture'); else f.setAttribute('capture', how === 'front' ? 'user' : 'environment');
        f.click();
      } } };
    },
    Video: function (p, emit) {
      var el = make('video', 'pt-video'); el.controls = true; el.playsInline = true;
      function when() { p.position = tidy(el.currentTime); p.playing = !el.paused && !el.ended; }
      function ready() { p.seconds = isFinite(el.duration) ? tidy(el.duration) : 0; emit('ready'); }
      ['timeupdate', 'play', 'pause', 'seeked'].forEach(function (n) { el.addEventListener(n, when); });
      el.onended = function () { when(); emit('finish'); };
      el.onloadedmetadata = function () {
        if (el.duration !== Infinity) { ready(); return; }
        // A fresh recording does not know its length. Going to the end finds it.
        el.ondurationchange = function () { if (!isFinite(el.duration)) return; el.ondurationchange = null; el.currentTime = 0; ready(); };
        el.currentTime = 1e7;
      };
      return { el: el, apply: function (k, v) {
        if (k === 'source') { el.ondurationchange = null; p.seconds = p.position = 0; if (media(v, 'video')) el.src = v; else el.removeAttribute('src'); }
        if (k === 'volume') el.volume = Math.min(1, Math.max(0, num(v, 100) / 100));
        if (k === 'loop') el.loop = !!v;
        if (k === 'controls') el.controls = !!v;
      }, call: {
        play: function () { start(el); }, pause: function () { el.pause(); },
        stop: function () { el.pause(); if (el.readyState) el.currentTime = 0; },
        seek: function (s) { if (el.readyState) el.currentTime = Math.max(0, num(s, 0)); },
        full: function () {
          var no = function () { host_error('This browser would not fill the screen. Use this block when a button is tapped.'); };
          if (el.requestFullscreen) el.requestFullscreen().catch(no); else if (el.webkitEnterFullscreen) el.webkitEnterFullscreen(); else no();
        }
      }, stop: function () { el.pause(); } };
    },
    Music: function (p, emit) {
      var a = new Audio(), again = false, me = { a: a, other: function () { emit('other'); } };
      a.onended = function () { p.playing = false; emit('finish'); };
      a.onpause = function () { p.playing = false; };
      a.onplay = function () { p.playing = true; players.forEach(function (o) { if (o !== me && o.a.currentTime > 0 && !o.a.ended) o.other(); }); };
      players.push(me);
      function halt() { again = false; a.pause(); if (a.readyState) a.currentTime = 0; }
      function seen() { // pause while the app is in the background, if asked to
        if (document.hidden) { again = !!p.front && !a.paused; if (again) a.pause(); } else if (again) { again = false; a.play().catch(function () {}); }
      }
      document.addEventListener('visibilitychange', seen);
      return { apply: function (k, v) {
        if (k === 'source') { if (media(v, 'audio')) a.src = v; else a.removeAttribute('src'); }
        if (k === 'volume') a.volume = Math.min(1, Math.max(0, num(v, 80) / 100));
        if (k === 'loop') a.loop = !!v;
      }, call: { play: function () { if (p.restart && a.readyState) a.currentTime = 0; start(a); }, pause: function () { a.pause(); }, stop: halt, vibrate: buzz },
      stop: function () { halt(); players.splice(players.indexOf(me), 1); document.removeEventListener('visibilitychange', seen); } };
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
    Web: function (p, emit, host) {
      var turn = 0, live = [], over = false;
      function fail(words, late) { p.status = 0; p.answer = p.type = ''; p.problem = words; if (!late || !emit('late')) emit('fail'); }
      function headers() { // from the lines in the settings
        var h = new Headers();
        str(p.headers).split('\n').forEach(function (line) {
          var i = line.indexOf(':'); if (!line.trim()) return;
          try { h.set(line.slice(0, i).trim(), line.slice(i + 1).trim()); } catch (e) { throw new Error('This header is not right: ' + line + '. Write it as Name: value'); }
        });
        return h;
      }
      function request(how, url, body, type) {
        url = str(url).trim();
        if (!/^https?:\/\//i.test(url)) { host_error('A web link must start with https://'); return; }
        var h = headers(), mine = how === 'GET' ? ++turn : 0, stop = new AbortController(), late = false;
        if (type && !h.has('Content-Type')) h.set('Content-Type', type);
        // Only the newest "ask" counts. Everything that was sent gets its answer.
        var old = function () { return over || (mine && mine !== turn); };
        var timer = setTimeout(function () { late = true; stop.abort(); }, Math.max(0.1, num(p.timeout, 15)) * 1000);
        live.push(stop);
        fetch(url, { method: how, headers: h, body: body, credentials: p.cookies ? 'include' : 'omit', signal: stop.signal }).then(function (r) {
          return r.arrayBuffer().then(function (data) {
            if (old()) return;
            var kind = str(r.headers.get('Content-Type'));
            p.status = r.status; p.type = kind.split(';')[0].trim(); p.link = url; p.problem = '';
            if (p.saving && r.ok) { save(url, data); p.answer = ''; emit('saved'); return; }
            var letters = str(p.encoding).trim() || (/charset="?([^;"\s]+)/i.exec(kind) || [])[1] || 'utf-8', reader;
            try { reader = new TextDecoder(letters); } catch (e) { reader = new TextDecoder(); }
            p.answer = reader.decode(data); emit('answer');
          });
        }).catch(function () {
          if (old()) return;
          p.link = url; fail(late ? 'The website took too long.' : 'The website did not answer, or does not allow other pages to use it.', late);
        }).finally(function () { clearTimeout(timer); live.splice(live.indexOf(stop), 1); });
      }
      function save(url, data) {
        var name = str(p.fileName).trim();
        if (!name) { try { name = decodeURIComponent(new URL(url).pathname.split('/').pop()); } catch (e) { /* an odd link */ } }
        host.file(name || 'answer.txt', new Uint8Array(data), p.type || 'application/octet-stream');
      }
      function form(record) { // a record, or a list of [name, value] pairs
        var out = new URLSearchParams();
        (Array.isArray(record) ? record : Object.entries(record && typeof record === 'object' ? record : {})).forEach(function (pair) {
          if (Array.isArray(pair)) out.append(str(pair[0]), typeof pair[1] === 'object' && pair[1] ? JSON.stringify(pair[1]) : str(pair[1]));
        });
        return out.toString();
      }
      // <a id="1"><b>x</b><b>y</b></a> becomes { a: { id: "1", b: ["x", "y"] } }
      function xml(text) {
        var doc = new DOMParser().parseFromString(str(text).trim(), 'text/xml'), out = {};
        if (doc.querySelector('parsererror')) return null;
        function value(e) {
          var o = Object.create(null), any = false;
          function put(k, v) { any = true; if (!(k in o)) o[k] = v; else if (Array.isArray(o[k])) o[k].push(v); else o[k] = [o[k], v]; }
          [].forEach.call(e.attributes, function (a) { put(a.name, a.value); });
          [].forEach.call(e.children, function (c) { put(c.nodeName, value(c)); });
          if (!any) return e.textContent;
          if (!e.children.length && e.textContent.trim()) put('content', e.textContent);
          return Object.assign({}, o);
        }
        out[doc.documentElement.nodeName] = value(doc.documentElement);
        return out;
      }
      return { apply: function () {}, call: {
        ask: function (url) { request('GET', url); },
        remove: function (url) { request('DELETE', url); },
        send: function (how, data, url) {
          var isData = data !== null && typeof data === 'object', type = p.format;
          var text = !isData ? str(data) : type === 'form' ? form(data) : JSON.stringify(data);
          if (type === 'auto') {
            type = 'text/plain';
            if (isData) type = 'application/json';
            else if (/^\s*[[{]/.test(text)) { try { JSON.parse(text); type = 'application/json'; } catch (e) { /* just text */ } }
          }
          request(how, url, text, type === 'form' ? 'application/x-www-form-urlencoded' : type);
        },
        sendFile: function (how, file, url) {
          var m = /^data:([^;,]*)([^,]*),([^]*)$/.exec(str(file));
          if (!m) { host_error('Choose a photo or file to send first.'); return; }
          var text = /;base64/i.test(m[2]) ? atob(m[3]) : unescape(m[3]), bytes = new Uint8Array(text.length);
          for (var i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
          var blob = new Blob([bytes], { type: m[1] || 'application/octet-stream' });
          if (p.format !== 'form') { request(how, url, blob, blob.type); return; }
          var body = new FormData(); // the browser writes the header for this one
          body.append('file', blob, 'file.' + (blob.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace(/\W.*/, ''));
          request(how, url, body);
        },
        header: function (name, value) { // an empty value takes the header away
          name = str(name).trim();
          var lines = str(p.headers).split('\n').filter(function (l) { return l.trim() && l.split(':')[0].trim().toLowerCase() !== name.toLowerCase(); });
          if (str(value) !== '') lines.push(name + ': ' + str(value).replace(/\s*\n\s*/g, ' '));
          p.headers = lines.join('\n');
        },
        // Reads inside a JSON or XML answer: "main.temp" or "items.1.name" (lists count from 1).
        pick: function (path) {
          var v, one = false; try { v = JSON.parse(p.answer); } catch (e) { v = xml(p.answer); one = true; }
          str(path).split('.').forEach(function (k) {
            if (one && k === '1' && v !== undefined && !Array.isArray(v)) return; // XML cannot say that one thing is a list
            if (v === null || typeof v !== 'object') { v = undefined; return; }
            if (Array.isArray(v)) v = v[Number(k) - 1];
            else v = Object.prototype.hasOwnProperty.call(v, k) ? v[k] : undefined;
          });
          return v === undefined || v === null ? '' : typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v;
        },
        // The words in every <h1>, or anything else CSS can name, such as ".price".
        every: function (tag) {
          var isXml = /xml/.test(p.type) && !/html/.test(p.type), found;
          try { found = new DOMParser().parseFromString(p.answer, isXml ? 'text/xml' : 'text/html').querySelectorAll(str(tag)); }
          catch (e) { throw new Error('"' + str(tag) + '" is not the name of a tag.'); }
          return [].map.call(found, function (e) { return e.textContent.trim(); });
        },
        readXml: function (text) { return xml(text) || {}; },
        readHtml: function (text) { return new DOMParser().parseFromString(str(text), 'text/html').body.textContent; },
        form: form,
        code: function (how, text) { try { return how === 'on' ? encodeURIComponent(str(text)) : decodeURIComponent(str(text).replace(/\+/g, ' ')); } catch (e) { return str(text); } }
      }, stop: function () { over = true; live.slice().forEach(function (c) { c.abort(); }); } };
    },
    BluetoothClient: function (p, emit, host) { return wire(p, emit, host, true); },
    Serial: function (p, emit, host) { return wire(p, emit, host, false); },
    BluetoothLE: function (p, emit, host) {
      var link = null, known = null;
      p.available = 'bluetooth' in navigator;
      function drop() { if (link) link.stop(); link = null; p.connected = false; }
      function send(act, service, characteristic, format, value) {
        if (!p.connected) { host_error('Connect to a Bluetooth device first.'); return; }
        link.send({ act: act, service: str(service), characteristic: str(characteristic), format: format, value: Array.isArray(value) ? value.map(str) : str(value) });
      }
      function full(id) { // 180F is short for 0000180f-0000-1000-8000-00805f9b34fb
        id = str(id).trim().toLowerCase();
        if (/^(0x)?[0-9a-f]{4}$/.test(id)) return '0000' + id.slice(-4) + '-0000-1000-8000-00805f9b34fb';
        ['getService', 'getCharacteristic'].forEach(function (f) { try { id = BluetoothUUID[f](id); } catch (e) { /* not that kind of name */ } });
        return id;
      }
      function chars(service) { var s = (known || []).find(function (x) { return x.id === full(service); }); return s ? s.characteristics : []; }
      return { apply: function () {}, call: {
        connect: function () {
          drop();
          link = host.link('ble', { name: str(p.name), services: str(p.services), timeout: num(p.timeout, 10), again: !!p.again }, function (d) {
            if (d.open) {
              known = d.services; p.found = (known || []).map(function (s) { return s.id; });
              p.connected = true; p.device = str(d.name); p.problem = ''; emit('connected');
            } else if (d.closed) { p.connected = false; emit('lost'); }
            else if (d.problem) { if (!d.still) p.connected = false; p.problem = d.problem; emit('fail'); }
            else {
              p.service = d.service; p.characteristic = d.characteristic;
              if (d.written) emit('written'); else { p.value = d.value; emit('value'); }
            }
          });
        },
        disconnect: drop,
        read: function (s, c, format) { send('read', s, c, format); },
        write: function (value, format, s, c) { send('write', s, c, format, value); },
        listen: function (s, c, format) { send('listen', s, c, format); },
        unlisten: function (s, c) { send('unlisten', s, c); },
        can: function (what, s, c) { return !known || chars(s).some(function (x) { return x.id === full(c) && x[what]; }); },
        inside: function (s) { return chars(s).map(function (x) { return x.id; }); }
      }, stop: drop };
    },
    ActivityStarter: function (p, emit, host) {
      var link = null, away = 0; // 1 after opening something, 2 when this page is hidden
      function seen() {
        if (document.hidden) { if (away) away = 2; } else if (away === 2) { away = 0; emit('back'); }
      }
      document.addEventListener('visibilitychange', seen);
      function go(url, android) {
        if (link) link.stop();
        away = 0;
        link = host.link('open', { url: url, android: android }, function (d) {
          if (d.problem) { p.problem = d.problem; emit('fail'); return; }
          p.problem = ''; away = document.hidden ? 2 : 1; emit('opened');
        });
      }
      return { apply: function () {}, call: {
        open: function (url) { p.uri = str(url); go(p.uri.trim(), false); },
        start: function () {
          var uri = str(p.uri).trim(), set = function (name, v) { v = str(v).trim(); return v ? name + '=' + encodeURIComponent(v).replace(/%2F/g, '/') + ';' : ''; };
          var pack = str(p.package).trim(), cls = str(p.activity).trim(), action = str(p.action).trim();
          var extras = str(p.extras).split('\n').map(function (l) { var i = l.indexOf('='); return i < 1 ? '' : set('S.' + encodeURIComponent(l.slice(0, i).trim()), l.slice(i + 1)); }).join('');
          if (uri && !pack && !cls && !extras && !str(p.type).trim() && (!action || action === 'android.intent.action.VIEW')) { go(uri, false); return; }
          if (!pack && !cls && !action) { host_error('Give the ActivityStarter a link, an app package or an action first.'); return; }
          // Chrome on Android turns an intent: link into a real Android intent.
          var m = /^([a-z][a-z0-9+.-]*):([^]*)$/i.exec(uri);
          go('intent:' + (m ? m[2] : uri) + '#Intent;' + set('scheme', m && m[1]) + set('action', action || 'android.intent.action.' + (uri ? 'VIEW' : 'MAIN')) + set('type', p.type) +
            set('package', pack) + (cls && pack ? set('component', pack + '/' + cls) : '') + extras + 'end', true);
        }
      }, stop: function () { document.removeEventListener('visibilitychange', seen); if (link) link.stop(); link = null; } };
    },
    ContactPicker: function (p, emit, host) { return contacts(p, emit, host, { need: '' }); },
    PhoneNumberPicker: function (p, emit, host) { return contacts(p, emit, host, { need: 'tel', one: true }); },
    EmailPicker: function (p, emit, host, id) {
      var el = make('div', 'pt-people'), i = make('input', 'pt-input'), pick = make('button'), list = make('datalist'), link = null;
      i.type = 'email'; i.autocomplete = 'email'; i.multiple = false; list.id = 'people-' + id; i.setAttribute('list', list.id);
      pick.type = 'button'; pick.textContent = '☺'; pick.setAttribute('aria-label', 'Choose from contacts');
      el.append(i, pick, list);
      function drop() { if (link) link.stop(); link = null; }
      function caret(n) { i.focus(); i.type = 'text'; n = Math.max(0, Math.min(i.value.length, n)); i.setSelectionRange(n, n); } // an email box does not let us move the cursor
      function write(v) { i.value = p.text = v; }
      i.oninput = function () { p.text = i.value; emit('change'); };
      i.onfocus = function () { emit('focus'); }; i.onblur = function () { i.type = 'email'; emit('leave'); };
      i.onkeydown = function (e) { if (e.key === 'Enter') emit('enter'); };
      function open() {
        drop(); if (!host.link) return;
        link = host.link('contact', { need: 'email' }, function (d) {
          drop();
          if (d.problem) { p.problem = d.problem; emit('fail'); return; }
          if (!d.emails || !d.emails.length) { if (d.name) { p.problem = d.name + ' has no email address.'; emit('fail'); } return; }
          p.person = str(d.name); write(d.emails[0]); emit('change');
        });
      }
      pick.onclick = open;
      return { el: el, apply: function (k, v) {
        if (k === 'text' && i.value !== str(v)) i.value = str(v);
        if (k === 'hint') { i.placeholder = str(v); i.setAttribute('aria-label', str(v) || 'Email'); }
        if (k === 'contacts') pick.style.display = v ? '' : 'none';
        if (k === 'people') list.replaceChildren.apply(list, rows(v).map(function (r) { // "Asha <asha@example.com>" or just the address
          var m = /^(.*?)[\s,<]*([^\s,<>]+@[^\s,<>]+)>?\s*$/.exec(r), o = make('option'); o.value = m ? m[2] : r.trim(); if (m && m[1].trim()) o.label = o.textContent = m[1].trim(); return o;
        }));
      }, call: { open: open, focus: function () { i.focus(); }, cursor: function (where) { caret(where === 'start' ? 0 : i.value.length); }, cursorAt: function (n) { caret(Math.round(num(n, 1)) - 1); } }, stop: drop };
    },
    PhoneCall: function (p, emit, host) { return away(p, emit, host, { call: function (go) { var n = dial(p.number); if (n) go('tel:' + encodeURIComponent(n).replace(/%2B/g, '+').replace(/%2C/g, ',')); } }); },
    Texting: function (p, emit, host) {
      return away(p, emit, host, { send: function (go) {
        var all = str(p.number).split(/[,;\n]/).filter(function (x) { return x.trim(); }).map(dial); if (!all.length) dial(''); if (!all.length || all.indexOf('') >= 0) return;
        var body = encodeURIComponent(str(p.message)), apple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
        // Apple and Android write this link in different ways.
        go(apple && all.length > 1 ? 'sms:/open?addresses=' + all.join(',') + '&body=' + body : 'sms:' + all.join(',') + (apple ? '&body=' : '?body=') + body);
      } });
    },
    Sharing: function (p, emit, host) {
      var link = null;
      function drop() { if (link) link.stop(); link = null; }
      function go(kind, options) {
        drop();
        link = host.link(kind, options, function (d) {
          drop();
          if (d.problem) { p.problem = d.problem; emit('fail'); return; }
          p.problem = ''; emit(d.copied ? 'copied' : d.shared ? 'shared' : 'closed');
        });
      }
      function file(v, text) { // a photo or recording, or the name of a file that a File part saved
        v = str(v); var name = str(p.name).trim();
        if (!/^data:/.test(v)) {
          var words = shelf(host, 'file', '').get(v.split('/').map(function (s) { return s.trim(); }).filter(Boolean).join('/'));
          if (words === undefined) { p.problem = 'There is no file called "' + v.slice(0, 80) + '".'; emit('fail'); return; }
          name = name || v; v = 'data:text/plain;base64,' + btoa(unescape(encodeURIComponent(str(words))));
        }
        go('share', { file: v, name: name, text: str(text) });
      }
      return { apply: function () {}, call: {
        message: function (text) { go('share', { text: str(text) }); }, file: function (v) { file(v, ''); }, both: file,
        copy: function (text) { go('copy', { text: str(text) }); }
      }, stop: drop };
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
      var usual = 9.8, smooth = 0, up = false, last = 0, row = 0, key = '\u0001steps of ' + id;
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
      var old = host.load && (host.load(key) || host.load('steps of ' + id)); // the second is where it was kept before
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
    Speaker: function (p, emit) {
      var turn = 0, on = window.speechSynthesis;
      function end(mine, ok) { if (mine !== turn) return; turn++; p.speaking = false; p.worked = ok; emit('after'); }
      return { apply: function () {}, call: {
        say: function (text) {
          var mine = ++turn; if (on) on.cancel();
          p.speaking = true; emit('before'); if (mine !== turn) return;
          if (!on) { end(mine, false); return; }
          var u = new SpeechSynthesisUtterance(str(text));
          u.lang = str(p.language); u.pitch = Math.min(2, Math.max(0, num(p.pitch, 1))); u.rate = Math.min(4, Math.max(0.1, num(p.speed, 1)));
          u.onend = function () { end(mine, true); }; u.onerror = function () { end(mine, false); };
          on.speak(u);
        },
        stop: function () { if (on) on.cancel(); if (p.speaking) end(turn, false); },
        languages: function () { var seen = {}; (on ? on.getVoices() : []).forEach(function (v) { seen[v.lang.replace('_', '-')] = 1; }); return Object.keys(seen).sort(); }
      }, stop: function () { turn++; if (on) on.cancel(); } };
    },
    Camcorder: function (p, emit, host) {
      var link = null;
      function drop() { if (link) link.stop(); link = null; }
      return { apply: function () {}, call: { record: function () {
        drop();
        link = host.link('video', { most: num(p.most, 60), front: p.camera === 'front', sound: !!p.sound }, function (d) {
          drop();
          if (d.problem) { p.problem = d.problem; emit('fail'); return; }
          if (d.closed) { emit('closed'); return; }
          p.problem = ''; p.clip = d.data; p.seconds = d.seconds; emit('recorded');
        });
      } }, stop: drop };
    },
    SoundRecorder: function (p, emit, host) {
      var link = null;
      function drop() { if (link) link.stop(); link = null; }
      function end() { if (p.recording) { p.recording = false; emit('stopped'); } }
      return { apply: function () {}, call: {
        start: function () {
          drop(); end();
          link = host.link('sound', { most: num(p.most, 0) }, function (d) {
            if (d.started) { p.problem = ''; p.recording = true; emit('started'); return; }
            drop(); end();
            if (d.problem) { p.problem = d.problem; emit('fail'); }
            if (d.data) { p.recorded = d.data; p.seconds = d.seconds; emit('recorded'); }
          });
        },
        stop: function () { if (link) link.send({ finish: true }); }
      }, stop: drop };
    },
    SpeechRecognizer: function (p, emit, host) {
      var link = null;
      function drop() { if (link) link.stop(); link = null; p.listening = false; }
      return { apply: function () {}, call: {
        listen: function () {
          drop(); emit('before');
          var mine = link = host.link('speech', { language: str(p.language).trim(), partial: !!p.partial }, function (d) {
            if (link !== mine) return;
            if (d.started) { p.listening = true; p.problem = ''; return; }
            if (d.problem || d.done || d.final) drop();
            if (d.problem) { p.problem = d.problem; emit('fail'); }
            if (d.text !== undefined) { p.result = d.text; emit(d.final ? 'text' : 'partial'); }
          });
        },
        stop: function () { if (link) link.send({ finish: true }); }
      }, stop: drop };
    },
    Translator: function (p, emit) {
      var turn = 0, stop = null;
      /* The service takes 500 bytes at a time, so cut long text where a sentence or word ends. */
      function pieces(text) {
        var out = [], size = function (t) { return new TextEncoder().encode(t).length; };
        (text.match(/[^.!?।。？！\n]*[.!?।。？！\n]*/g) || []).forEach(function add(t) {
          if (!t) return;
          var end = out.length - 1;
          if (end >= 0 && size(out[end] + t) <= 450) { out[end] += t; return; }
          if (size(t) <= 450) { out.push(t); return; }
          var letters = Array.from(t), half = Math.floor(letters.length / 2), space = letters.lastIndexOf(' ', half);
          if (space > 0) half = space + 1;
          add(letters.slice(0, half).join('')); add(letters.slice(half).join(''));
        });
        return out;
      }
      function go(text, to) {
        var mine = ++turn, from = str(p.from).trim(), out = [], list = pieces(str(text));
        to = str(to).trim(); if (stop) stop.abort(); stop = new AbortController(); var signal = stop.signal;
        function fail(words, status) { if (mine !== turn) return; p.status = status || 0; p.problem = words; p.result = ''; emit('fail'); }
        function next() {
          if (mine !== turn) return;
          var t = list.shift();
          if (t === undefined) { p.status = 200; p.problem = ''; p.result = out.join(''); emit('translated'); return; }
          if (!t.trim()) { out.push(t); next(); return; }
          var gap = /^(\s*)[^]*?(\s*)$/.exec(t); // the service forgets the spaces around the words
          fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(t.trim()) + '&langpair=' + encodeURIComponent((from || 'Autodetect') + '|' + to), { signal: signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
            .then(function (r) { return r.json().catch(function () { return { responseStatus: r.status }; }); }).then(function (d) {
              var status = num(d.responseStatus, 0), words = d.responseData && d.responseData.translatedText;
              if (status !== 200 || typeof words !== 'string') { fail(status === 429 ? 'Today’s free translations are used up. Try again tomorrow.' : 'The text could not be translated. Check the languages.', status); return; }
              var plain = new DOMParser().parseFromString(words, 'text/html').body.textContent; // it can hold things like &#39;
              out.push(gap[1] + plain + gap[2]); next();
            }).catch(function () { fail('The translation service did not answer.'); });
        }
        if (!to) { host_error('Choose a language to translate to.'); return; }
        next();
      }
      return { apply: function () {}, call: { translate: function (text) { go(text, p.to); }, translateTo: go }, stop: function () { turn++; if (stop) stop.abort(); } };
    },
    FilePicker: function (p, emit) {
      var el = make('button', 'pt-btn'), f = make('input'); el.type = 'button'; f.type = 'file';
      function open() {
        if (navigator.userActivation && !navigator.userActivation.isActive) { host_error('Browsers only open files just after a tap. Use this block when a button is tapped.'); return; }
        emit('before'); f.accept = p.accept === 'own' ? str(p.own) : p.accept; f.value = ''; f.click();
      }
      el.onclick = open; f.addEventListener('cancel', function () { emit('closed'); });
      f.onchange = function () {
        var got = f.files[0]; if (!got) return;
        if (got.size > Math.max(0.01, num(p.most, 10)) * 1e6) { p.problem = 'That file is bigger than ' + num(p.most, 10) + ' MB.'; emit('fail'); return; }
        var r = new FileReader(), words = /^text\/|json|xml|javascript|csv/.test(got.type) || /\.(txt|csv|json|md|xml|html?|js|css|geojson|tsv|log)$/i.test(got.name);
        r.onerror = function () { p.problem = 'That file could not be read.'; emit('fail'); };
        r.onload = function () {
          var pick = function (text) { p.problem = ''; p.file = r.result; p.name = got.name; p.type = got.type; p.size = got.size; p.content = text; emit('pick'); };
          if (words) got.text().then(pick, r.onerror); else pick('');
        };
        r.readAsDataURL(got);
      };
      return { el: el, call: { open: open }, apply: function (k, v) {
        if (k === 'text') el.textContent = str(v);
        if (k === 'fill') el.style.background = v;
        if (k === 'color') el.style.color = v;
      } };
    },
    CircularProgress: function () {
      var el = make('div', 'pt-wait'), ring = make('div');
      el.setAttribute('role', 'progressbar'); el.setAttribute('aria-label', 'Please wait'); el.append(ring);
      return { el: el, apply: function (k, v) {
        if (k === 'color') ring.style.borderTopColor = v;
        if (k === 'size') { var n = Math.max(10, num(v, 48)); ring.style.width = ring.style.height = n + 'px'; ring.style.borderWidth = Math.max(2, Math.round(n / 9)) + 'px'; }
      } };
    },
    WebViewer: function (p, emit, host) {
      var el = make('div', 'pt-web'), live = !!host.file, frame = null, past = [], at = -1, soon = null; // `live` is false in the design view
      function tell(message) { if (frame && frame.contentWindow) frame.contentWindow.postMessage(message, '*'); }
      // Pages written in the app get window.AppInventor, the same as in MIT App Inventor.
      function bridge() {
        return '<' + 'script>(function(){var s=' + JSON.stringify(str(p.string)).replace(/</g, '\\u003c') + ';window.AppInventor={getWebViewString:function(){return s},' +
          'setWebViewString:function(v){s=String(v);parent.postMessage({WebViewString:s},"*")}};addEventListener("message",function(e){if(e.source!==parent||!e.data)return;' +
          'if("WebViewString" in e.data)s=String(e.data.WebViewString);if("runJavaScript" in e.data)(0,eval)(String(e.data.runJavaScript))});' +
          'addEventListener("load",function(){parent.postMessage({WebViewTitle:document.title},"*")})})()</' + 'script>';
      }
      function load() { // a new frame each time, so old pages leave nothing behind
        var item = past[at]; clearTimeout(soon);
        if (frame) frame.remove(); frame = null; p.title = '';
        if (!item) { p.url = ''; el.textContent = ''; return; }
        p.url = item.url || ''; emit('begin');
        if (past[at] !== item) return; // a block went somewhere else
        el.textContent = '';
        var mine = frame = make('iframe'); frame.title = item.url || 'Page';
        frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-modals' + (item.url ? ' allow-same-origin allow-popups-to-escape-sandbox' : '')); // a page written here must not reach the app
        frame.allow = 'fullscreen' + (p.devices ? '; camera; microphone; geolocation; autoplay' : '');
        frame.onload = function () { if (frame !== mine) return; if (item.url) { tell({ WebViewString: str(p.string) }); emit('loaded'); } }; // a page written here says it itself, with its title
        if (item.url) frame.src = item.url; else frame.srcdoc = '<!DOCTYPE html>' + bridge() + item.html;
        el.append(frame);
      }
      function go(item) { past = past.slice(0, at + 1); past.push(item); at = past.length - 1; load(); }
      function home() {
        var url = str(p.home).trim();
        if (str(p.html).trim()) go({ html: str(p.html) });
        else if (web(url)) go({ url: url });
        else if (url && url !== 'https://') host_error('A web page link must start with https://');
      }
      function web(url) { return /^https?:\/\/[^\s]/i.test(url); }
      function hear(e) {
        if (!frame || e.source !== frame.contentWindow || !e.data || typeof e.data !== 'object') return;
        if ('WebViewTitle' in e.data && past[at] && !past[at].url) { p.title = str(e.data.WebViewTitle).slice(0, 500); emit('loaded'); }
        if ('WebViewString' in e.data) { p.string = str(e.data.WebViewString); emit('message'); }
      }
      if (live) addEventListener('message', hear);
      return { el: el, apply: function (k, v) {
        if (k === 'height') el.style.height = Math.max(40, num(v, 300)) + 'px';
        if (k === 'string') tell({ WebViewString: str(v) });
        if (k !== 'home' && k !== 'html') return;
        if (live) { clearTimeout(soon); soon = setTimeout(home, 0); return; }
        el.textContent = str(p.html).trim() ? 'Your own page shows here in Play' : web(str(p.home)) ? str(p.home) : 'No web page yet';
      }, call: {
        go: function (url) { url = str(url).trim(); if (!web(url)) { host_error('A web page link must start with https://'); return; } go({ url: url }); },
        home: home, reload: load,
        back: function () { if (at > 0) { at--; load(); } }, forward: function () { if (at < past.length - 1) { at++; load(); } },
        can: function (way) { return way === 'back' ? at > 0 : at < past.length - 1; },
        stop: function () { clearTimeout(soon); at = -1; past = []; load(); },
        run: function (js) {
          if (!past[at] || past[at].url) { host_error('Blocks can only run JavaScript in a page written in “Or write your own page”. Browsers do not allow it in other websites.'); return; }
          tell({ runJavaScript: str(js) });
        }
      }, stop: function () { clearTimeout(soon); removeEventListener('message', hear); if (frame) frame.remove(); } };
    },
    Notice: function (p, emit) {
      var box, t, open = null;
      function hide() { clearTimeout(t); if (box) box.remove(); box = null; }
      function shut() { var d = open; open = null; if (d) { d.close(); d.remove(); } }
      /* buttons are [words, function] pairs. left() runs if it is closed another way; without it, it stays open. */
      function dialog(text, title, buttons, left, input) {
        shut();
        var d = open = make('dialog', 'pt-dialog'), form = make('form'), row = make('div', 'pt-dialog-row');
        if (str(title)) { var h = make('strong'); h.textContent = str(title); form.append(h); d.setAttribute('aria-label', str(title)); }
        var words = make('div', 'pt-text'); words.textContent = str(text); form.append(words);
        if (input) { input.setAttribute('aria-label', str(text) || str(title) || 'Answer'); form.append(input); }
        buttons.forEach(function (b, i) {
          var e = make('button', 'pt-btn' + (b[2] ? ' pt-plain' : '')); e.type = input && !i ? 'submit' : 'button'; e.textContent = str(b[0]);
          if (e.type === 'button') e.onclick = function () { shut(); b[1](); };
          row.append(e);
        });
        form.onsubmit = function (e) { e.preventDefault(); if (input) { shut(); buttons[0][1](); } };
        d.oncancel = function (e) { if (!left) e.preventDefault(); };
        d.onclose = function () { if (open !== d) return; if (left) { shut(); left(); } else d.showModal(); };
        d.style.setProperty('--ink', p.color); d.style.setProperty('--paper', p.fill);
        if (buttons.length) form.append(row); else form.prepend(make('div', 'pt-ring'));
        d.append(form); document.body.append(d); d.showModal();
      }
      function ask(type) { return function (text, title, cancel) {
        var i = make('input', 'pt-input'), no = function () { emit('noreply'); }, yes = cancel === 'yes'; i.type = type; i.autocomplete = 'off';
        dialog(text, title, [['OK', function () { p.reply = i.value; emit('reply'); }]].concat(yes ? [['Cancel', no, true]] : []), yes ? no : null, i); i.focus();
      }; }
      return { apply: function () {}, call: {
        show: function (text) {
          hide(); box = make('div', 'pt-notice'); box.setAttribute('role', 'status');
          box.style.background = p.fill; box.style.color = p.color;
          box.textContent = str(text); document.body.append(box);
          t = setTimeout(hide, Math.max(0.5, num(p.seconds, 3)) * 1000);
        },
        message: function (text, title, button) { dialog(text, title, [[button || 'OK', function () { emit('read'); }]], function () { emit('read'); }); },
        choose: function (text, title, one, two, cancel) {
          var pick = function (v) { return [v, function () { p.choice = str(v); emit('chosen'); }]; }, no = function () { p.choice = 'Cancel'; emit('nochoice'); };
          dialog(text, title, [pick(one), pick(two)].concat(cancel === 'yes' ? [['Cancel', no, true]] : []), cancel === 'yes' ? no : null);
        },
        ask: ask('text'), password: ask('password'),
        busy: function (text, title) { dialog(text, title, [], null); }, ready: shut
      }, stop: function () { hide(); shut(); } };
    },
    Store: function (p, emit, host) {
      var box = function () { return shelf(host, 'store', str(p.space)); };
      return { apply: function () {}, call: {
        save: function (value, key) { if (!box().set(str(key), value)) host_error('There is no room left to save "' + str(key) + '".'); emit('saved'); },
        read: function (key, fallback) { var v = box().get(str(key)); return v === undefined ? fallback : v; },
        remove: function (key) { box().remove(str(key)); emit('saved'); }, // charts listen for "saved"
        clear: function () { var b = box(); b.names().forEach(b.remove); emit('saved'); },
        names: function () { return box().names(); },
        all: function () { var b = box(), out = {}; b.names().forEach(function (k) { Object.defineProperty(out, k, { value: b.get(k), enumerable: true, configurable: true, writable: true }); }); return out; }
      } };
    }
  };
  // The Sketchpad and its sprites are in games.js. An app without them does not have that file.
  if (typeof SupertechGames === 'function') {
    var games = SupertechGames({ make: make, str: str, num: num });
    Object.assign(parts, games.parts); CSS += games.css;
  }
  // Charts and sums are in charts.js, and files, tables and databases are in storage.js. The same goes for them.
  if (typeof SupertechCharts === 'function') {
    var charts = SupertechCharts({ make: make, str: str, num: num, table: tableOf, error: function (m) { host_error(m); } });
    Object.assign(parts, charts.parts); CSS += charts.css;
  }
  if (typeof SupertechStorage === 'function') Object.assign(parts, SupertechStorage({ str: str, num: num, table: tableOf, csv: csv, shelf: shelf }).parts);
  // The Map part and what goes on it are in maps.js. An app without maps does not have that file.
  if (typeof SupertechMaps === 'function') {
    var maps = SupertechMaps({ make: make, str: str, num: num, error: function (m) { host_error(m); } });
    Object.assign(parts, maps.parts); CSS += maps.css;
  }
  /* Part of the app's own memory. Store with no group uses plain names, as it always did. Everything else starts with \u0001. */
  function shelf(host, kind, group) {
    var start = kind === 'store' && !group ? '' : '\u0001' + kind + ':' + group + '\u0001';
    return {
      get: function (name) { var v = host.load ? host.load(start + name) : undefined; return v === null ? undefined : v; },
      set: function (name, v) { return !host.save || host.save(start + name, JSON.parse(JSON.stringify(v === undefined ? '' : v))) !== false; }, // a copy, so later changes to a list are not saved by accident
      remove: function (name) { if (host.forget) host.forget(start + name); },
      names: function () { return (host.keys ? host.keys() : []).filter(function (k) { return start ? k.indexOf(start) === 0 : k[0] !== '\u0001'; }).map(function (k) { return k.slice(start.length); }).sort(); }
    };
  }
  function cell(v) { return typeof v === 'string' && v !== '' && String(Number(v)) === v ? Number(v) : v; } // "5" becomes 5, and "007" stays
  /* CSV text as a list of rows. Commas, semicolons and tabs all work. */
  function csv(text) {
    text = str(text).replace(/^\uFEFF/, ''); if (!text.trim()) return [];
    var top = text.split(/\r?\n/)[0].replace(/"[^"]*"/g, ''), count = function (c) { return top.split(c).length; };
    var by = [',', ';', '\t'].reduce(function (a, b) { return count(b) > count(a) ? b : a; }), out = [], row = [], word = '', inside = false, quoted = false;
    function next() { row.push(quoted ? word : cell(word.trim())); word = ''; quoted = false; }
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inside) { if (c !== '"') word += c; else if (text[i + 1] === '"') { word += c; i++; } else inside = false; }
      else if (c === '"' && !word.trim()) { inside = quoted = true; word = ''; }
      else if (c === by) next();
      else if (c === '\n') { next(); out.push(row); row = []; }
      else if (c !== '\r' && !(quoted && c === ' ')) word += c;
    }
    if (word || row.length || quoted) { next(); out.push(row); }
    return out.map(function (r) { return r.map(cell); }).filter(function (r) { return r.length > 1 || r[0] !== ''; });
  }
  /* A table from CSV or JSON text, or from a list of rows: { names, rows }. */
  function tableOf(v, header) {
    if (typeof v === 'string' && /^\s*[[{]/.test(v)) { try { v = JSON.parse(v); } catch (e) { /* not JSON */ } }
    var names = [], rows;
    if (v && typeof v === 'object' && !Array.isArray(v)) { // { name: [values], … }
      names = Object.keys(v); var lists = names.map(function (k) { return Array.isArray(v[k]) ? v[k] : [v[k]]; }), most = lists.reduce(function (m, l) { return Math.max(m, l.length); }, 0);
      rows = []; for (var i = 0; i < most; i++) rows.push(lists.map(function (l) { return l[i] === undefined || l[i] === null ? '' : l[i]; }));
      return { names: names, rows: rows };
    }
    rows = Array.isArray(v) ? v : csv(v);
    if (rows.length && rows.every(function (r) { return r && typeof r === 'object' && !Array.isArray(r); })) { // [{ name: value }, …]
      rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (names.indexOf(k) < 0) names.push(k); }); });
      return { names: names, rows: rows.map(function (r) { return names.map(function (k) { return r[k] === undefined || r[k] === null ? '' : r[k]; }); }) };
    }
    rows = rows.map(function (r) { return Array.isArray(r) ? r : [r]; });
    var wide = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0), first = header && rows.length ? rows[0] : [];
    for (var n = 0; n < wide; n++) names.push(str(first[n]).trim() || 'Column ' + (n + 1));
    return { names: names, rows: header ? rows.slice(1) : rows };
  }
  /* BluetoothClient and Serial: bytes go both ways through host.link, see links.js. */
  function wire(p, emit, host, bluetooth) {
    var link = null, store = [], line = [], most = 65536, words = null;
    p.available = 'serial' in navigator;
    function drop() { if (link) link.stop(); link = null; p.connected = false; }
    function text(bytes) { return new TextDecoder().decode(new Uint8Array(bytes)); }
    function send(bytes) {
      if (!p.connected) { host_error('Connect to a device first.'); return; }
      link.send({ bytes: Array.from(bytes) });
    }
    function letters(v) { return new TextEncoder().encode(Array.isArray(v) ? v.join('\n') : str(v)); }
    function message(m) { p.message = m; emit('receive'); }
    function hear(bytes) {
      var end = num(p.ends, 10);
      store = store.concat(bytes).slice(-most); // for the "next" blocks; very old bytes are forgotten
      if (end < 0) { var part = words.decode(new Uint8Array(bytes), { stream: true }); if (part) message(part); return; }
      bytes.forEach(function (b) {
        if (b !== end) { if (line.length < most) line.push(b); return; }
        if (end === 10 && line[line.length - 1] === 13) line.pop(); // Arduino's println sends both
        var done = line; line = []; message(text(done));
      });
    }
    function take(count) { // -1 reads one whole message
      count = Math.round(num(count, 0));
      if (count > 0) return store.splice(0, count);
      if (count === 0) return store.splice(0);
      var i = store.indexOf(num(p.ends, 10)); if (i < 0) return num(p.ends, 10) < 0 ? store.splice(0) : [];
      var all = store.splice(0, i + 1).slice(0, -1);
      if (num(p.ends, 10) === 10 && all[all.length - 1] === 13) all.pop();
      return all;
    }
    return { apply: function () {}, call: {
      connect: function () {
        drop(); store = []; line = []; words = new TextDecoder();
        link = host.link('wire', { bluetooth: bluetooth, uuid: str(p.uuid), speed: num(p.speed, 9600), ends: num(p.ends, 10) }, function (d) {
          if (d.bytes) { hear(d.bytes); return; }
          p.connected = !!d.open; p.problem = str(d.problem);
          emit(d.open ? 'connected' : d.closed ? 'lost' : 'fail');
        });
      },
      disconnect: drop,
      sendLine: function (v) { send(letters(str(v) + '\n')); },
      sendText: function (v) { send(letters(v)); },
      sendNumber: function (n, size) {
        var bytes = [], count = num(str(size).slice(1), 1); n = Math.round(num(n, 0));
        for (var i = 0; i < count; i++) { bytes.push(((n % 256) + 256) % 256); n = Math.floor(n / 256); }
        send(p.highFirst ? bytes.reverse() : bytes);
      },
      sendBytes: function (list) { send((Array.isArray(list) ? list : str(list).split(/[\s,]+/).filter(Boolean)).map(function (n) { return Math.round(num(n, 0)) & 255; })); },
      waiting: function () { return store.length; },
      getText: function (count) { return text(take(count)); },
      getBytes: take,
      getNumber: function (size) { // empty when it has not all come yet
        var count = num(str(size).slice(1), 1), n = 0;
        if (store.length < count) return '';
        var bytes = take(count); if (!p.highFirst) bytes.reverse();
        bytes.forEach(function (b) { n = n * 256 + b; });
        return size[0] === 'i' && bytes[0] > 127 ? n - Math.pow(256, count) : n;
      }
    }, stop: drop };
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
  /* ContactPicker and PhoneNumberPicker: a button that opens the contacts. See social.js. */
  function contacts(p, emit, host, want) {
    var el = make('button', 'pt-btn'), link = null; el.type = 'button';
    function drop() { if (link) link.stop(); link = null; }
    function open() {
      drop(); emit('before');
      link = host.link('contact', want, function (d) {
        drop();
        if (d.problem) { p.problem = d.problem; emit('fail'); return; }
        if (d.closed) { emit('closed'); return; }
        if (want.need === 'tel' && !(d.phones || []).length) { p.problem = str(d.name) + ' has no phone number.'; emit('fail'); return; }
        p.problem = ''; p.name = str(d.name); p.phones = d.phones || []; p.emails = d.emails || []; p.picture = str(d.picture);
        p.phone = str(p.phones[0]); p.email = str(p.emails[0]); emit('pick');
      });
    }
    el.onclick = open;
    return { el: el, call: { open: open }, stop: drop, apply: function (k, v) {
      if (k === 'text') el.textContent = str(v);
      if (k === 'fill') el.style.background = v;
      if (k === 'color') el.style.color = v;
    } };
  }
  function dial(v) { // people write numbers with spaces, dashes and brackets
    var n = str(v).replace(/[\s().\-\u2010-\u2015]/g, '');
    if (/^\+?[0-9*#,;]*[0-9][0-9*#,;]*$/.test(n)) return n;
    host_error(n ? '"' + str(v) + '" is not a phone number.' : 'Give a phone number first.'); return '';
  }
  /* PhoneCall and Texting: open the phone's own app, and notice when the person comes back. */
  function away(p, emit, host, calls) {
    var link = null, gone = 0, out = {};
    function seen() { if (document.hidden) { if (gone) gone = 2; } else if (gone === 2) { gone = 0; emit('back'); } }
    document.addEventListener('visibilitychange', seen);
    function go(url) {
      if (link) link.stop(); gone = 0;
      link = host.link('open', { url: url }, function (d) {
        if (d.problem) { p.problem = d.problem; emit('fail'); return; }
        p.problem = ''; gone = document.hidden ? 2 : 1; emit('opened');
      });
    }
    Object.keys(calls).forEach(function (k) { out[k] = function () { calls[k](go); }; });
    return { apply: function () {}, call: out, stop: function () { document.removeEventListener('visibilitychange', seen); if (link) link.stop(); link = null; } };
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
  var players = []; // every Music part, so each can hear about the others
  function buzz(seconds) { if (navigator.vibrate) navigator.vibrate(Math.min(10, Math.max(0, num(seconds, 0.5))) * 1000); }
  function lines(v) { return (Array.isArray(v) ? v : str(v).split('\n')).map(str); }
  /* The rows of a list. A row's detail and picture are on the same line as its words. */
  function rowsOf(p) {
    var d = lines(p.details), i = lines(p.pictures);
    return lines(p.items).map(function (t, n) { return { text: t, detail: str(d[n]), picture: str(i[n]).trim() }; }).filter(function (r) { return r.text.trim() !== ''; });
  }
  function keepRows(p, all) {
    p.items = all.map(function (r) { return r.text; }); p.details = all.map(function (r) { return r.detail; }); p.pictures = all.map(function (r) { return r.picture; });
  }
  function addRow(p, at, text, detail, picture) { // 0 means at the end
    var all = rowsOf(p); at = Math.round(num(at, 0));
    all.splice(at > 0 ? at - 1 : all.length, 0, { text: str(text), detail: str(detail), picture: str(picture) }); keepRows(p, all);
  }
  /* Rows to tap, with a search box if wanted. Used by List and ListPicker. */
  function listing(p, done) {
    var el = make('div', 'pt-list'), find = make('input', 'pt-input'), box = make('div'), all = [], on = [];
    find.type = 'search'; find.placeholder = 'Search'; find.setAttribute('aria-label', 'Search the list'); find.oninput = draw; el.append(find, box);
    function choose(n) { // n counts from 0; -1 clears
      if (p.several && n >= 0) on = on.indexOf(n) < 0 ? on.concat(n).sort(function (a, b) { return a - b; }) : on.filter(function (x) { return x !== n; });
      else on = n < 0 ? [] : [n];
      var r = on.indexOf(n) < 0 ? {} : all[n];
      p.chosen = str(r.text); p.detail = str(r.detail); p.position = r.text === undefined ? 0 : n + 1;
      p.all = on.map(function (x) { return all[x].text; });
      [].forEach.call(box.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', on.indexOf(b.row) >= 0); });
    }
    function draw() {
      var want = p.search ? find.value.trim().toLowerCase() : ''; find.style.display = p.search ? '' : 'none';
      box.replaceChildren.apply(box, all.map(function (r, n) {
        if ((r.text + ' ' + r.detail).toLowerCase().indexOf(want) < 0) return null;
        var b = make('button'), t = make('span'); b.type = 'button'; b.row = n; t.textContent = r.text;
        if (p_src({ source: r.picture })) { var i = make('img'); i.alt = ''; i.src = r.picture; b.append(i); }
        if (r.detail) { var d = make('small'); d.textContent = r.detail; t.append(d); }
        b.append(t); b.onclick = function () { choose(n); done(); };
        if (on.length) b.setAttribute('aria-pressed', on.indexOf(n) >= 0);
        return b;
      }).filter(Boolean));
      if (want && !box.firstChild) { var none = make('p'); none.textContent = 'Nothing matches that.'; box.append(none); }
    }
    function fresh() { all = rowsOf(p); choose(-1); draw(); }
    return { el: el, apply: function (k, v) {
      if (/^(items|details|pictures)$/.test(k)) fresh();
      if (k === 'several') { choose(-1); draw(); }
      if (k === 'search') draw();
      if (k === 'rowColor') el.style.setProperty('--ink', v);
      if (k === 'rowBack') el.style.setProperty('--back', v);
      if (k === 'pickColor') el.style.setProperty('--pick', v);
      if (k === 'rowSize') el.style.setProperty('--size', Math.max(8, num(v, 16)) + 'px');
    }, call: {
      add: function (text, detail, picture) { addRow(p, 0, text, detail, picture); fresh(); },
      insert: function (at, text, detail, picture) { addRow(p, Math.max(1, num(at, 1)), text, detail, picture); fresh(); },
      remove: function (at) { at = Math.round(num(at, 0)); var r = rowsOf(p); if (at < 1 || at > r.length) return; r.splice(at - 1, 1); keepRows(p, r); fresh(); },
      choose: function (at) { at = Math.round(num(at, 0)); if (at < 1 || at > all.length) choose(-1); else if (on.indexOf(at - 1) < 0) choose(at - 1); },
      read: function (what, at) { var r = all[Math.round(num(at, 0)) - 1]; return r ? r[what] : ''; },
      count: function () { return all.length; }
    } };
  }
  /* Give an element the width its settings ask for. The builder uses this for its slots too. */
  function size(node, p) {
    node.classList.remove('pt-full', 'pt-half', 'pt-auto', 'pt-px');
    node.classList.add('pt-' + (/^(half|auto|px)$/.test(p.width) ? p.width : 'full'));
    if (p.width === 'px') node.style.setProperty('--wide', Math.max(1, num(p.wide, 120)) + 'px');
  }
  /* The coloured bar with the screen's title, if the app has one. */
  function title(project, screen) {
    if (!project.app || !project.app.bar) return null;
    var e = make('div', 'pt-title'), c = parseInt(str(project.app.barColor).slice(1), 16) || 0;
    e.textContent = str(screen.title) || screen.name; e.style.background = project.app.barColor;
    if ((c >> 16) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11 > 160) e.style.color = '#1b1b3a'; // dark words on a light bar
    return e;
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
      if (part.type === 'TextBox' && !props.several) on('keydown', function (e) { if (e.key === 'Enter' && emit) emit('enter'); });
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
    out = { type: part.type, el: view.el, props: props, set: set, call: view.call || {}, stop: view.stop || function () {}, box: view.box, feature: view.feature, parent: null };
    return out;
  }

  /* Run a whole project inside `mount`. */
  function run(project, code, mount, host) {
    var live = {}, handlers = {}, steps = 0, depth = 0, roots = {}, moved = false;
    var at = null, tell = host.error; // `at` is the block that is running now
    var kinds = {}, titles = {}, over = false, refused = '';
    var here = { id: project.screens[0].id, value: '' }, under = [], from = { name: '', value: '' }; // the open screen, and the ones it was opened from
    var sums = Object.create(Math); // blocks use this as Math, so "set random seed" changes nothing else
    var watching = {}; // charts hear about events in the part their data comes from
    var outer = host;
    function notice(kind, cb) { // tells the "when a permission is refused" block
      return function (d) {
        cb(d);
        if (!d || !(d.refused || / not allowed/.test(str(d.problem)))) return;
        refused = { place: 'location', scan: 'camera', video: 'camera', nfc: 'NFC', sound: 'microphone', speech: 'microphone', contact: 'contacts' }[kind] || (/^(wire|ble|open|share|copy)$/.test(kind) ? kind : 'sensors');
        fire('screen', 'denied');
      };
    }
    host = Object.assign({}, host, {
      error: function (m) { tell(m, at); },
      sense: host.sense && function (kind, options, cb) { return outer.sense(kind, options, notice(kind, cb)); },
      link: host.link && function (kind, options, cb) { return outer.link(kind, options, notice(kind, cb)); },
      part: function (id) { return live[id] || null; },
      watch: function (id, fn) { (watching[id] = watching[id] || []).push(fn); return function () { watching[id] = watching[id].filter(function (f) { return f !== fn; }); }; }
    });
    host_error = host.error;
    document.title = project.name;
    project.screens.forEach(function (s) {
      var r = roots[s.id] = make('div', 'pt-app');
      r.style.background = s.fill; r.style.display = 'none';
      if (titles[s.id] = title(project, s)) r.append(titles[s.id]);
      mount.append(r);
    });

    function fire(id, event) {
      if (over) return false;
      if (!depth) steps = 0;
      depth++;
      var list = handlers[id + '.' + event] || [], every = live[id] && kinds[live[id].type + '.' + event] || [];
      list.concat(every).forEach(function (fn) {
        try { fn(id, !list.length); } catch (err) { host.error(err.message); }
      });
      if (depth === 1) at = null;
      depth--;
      return list.length + every.length > 0;
    }
    function show(id, quiet) {
      if (!roots[id]) throw new Error('A block points to a screen that no longer exists.');
      if (depth > 20) throw new Error('Stopped: screens keep opening each other.');
      Object.keys(roots).forEach(function (k) { roots[k].style.display = k === id ? '' : 'none'; });
      moved = true; scrollTo(0, 0);
      if (!quiet) fire('screen:' + id, 'open');
    }
    /* Screens lie on top of each other, like cards. Going to one that is already underneath takes the others off. */
    function open(id, value) {
      if (!roots[id]) throw new Error('A block points to a screen that no longer exists.');
      var i = under.findIndex(function (s) { return s.id === id; });
      if (i >= 0) { here = under[i]; under.length = i; }
      else if (here.id !== id) { under.push(here); here = { id: id, value: '' }; }
      if (value !== undefined) here.value = copy(value);
      later(); show(id);
    }
    function copy(v) { return v !== null && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v; }
    function close(value) {
      if (!under.length) { quit(); return; }
      from = { name: screen(here.id).name, value: value === undefined ? '' : copy(value) };
      here = under.pop(); later();
      show(here.id, true); fire('screen:' + here.id, 'return');
    }
    function screen(id) { return project.screens.find(function (s) { return s.id === id; }); }
    function halt() { over = true; removeEventListener('popstate', popped); document.removeEventListener('click', later); Object.keys(live).forEach(function (id) { live[id].stop(); }); Object.keys(roots).forEach(function (id) { roots[id].remove(); }); }
    function quit() {
      if (over) return;
      halt(); document.querySelectorAll('dialog').forEach(function (d) { d.remove(); });
      if (host.quit) { host.quit(); return; }
      var end = make('div', 'pt-over'), words = make('div'), again = make('button', 'pt-input');
      words.textContent = project.name + ' is closed. You can close this page.'; again.type = 'button'; again.textContent = 'Open it again'; again.style.width = 'auto';
      again.onclick = function () { location.reload(); };
      end.append(words, again); mount.append(end);
      window.close(); // browsers only allow this for installed apps and pages that another page opened
    }
    function back() { // the phone's Back button
      if (over) return;
      if ((handlers['screen:' + here.id + '.back'] || []).length) fire('screen:' + here.id, 'back');
      else if (under.length) close();
      else if (host.quit) quit();
    }
    /*
     * In an exported app the Back button goes back in the browser's history. So keep one extra
     * step there for each screen underneath, and one if this screen has a "when Back is pressed" block.
     */
    var extra = 0, quiet = false, timer = null;
    function want() { return under.length + ((handlers['screen:' + here.id + '.back'] || []).length ? 1 : 0); }
    function later() { if (!host.back && !timer && !over) timer = setTimeout(level, 0); }
    function level() {
      timer = null;
      if (over || quiet) return;
      try {
        if (extra > want()) { quiet = true; var n = extra - want(); extra = want(); history.go(-n); }
        while (extra < want()) { history.pushState({ app: 1 }, ''); extra++; }
      } catch (e) { /* no history here */ }
    }
    function popped() {
      if (quiet) { quiet = false; later(); return; }
      if (!extra) return;
      extra--; back(); later();
    }
    function need(id) {
      if (!live[id]) throw new Error('A block points to a part that no longer exists.');
      return live[id];
    }
    project.parts.forEach(function (part) {
      live[part.id] = create(part, function (event) { (watching[part.id] || []).forEach(function (fn) { fn(event); }); return fire(part.id, event); }, host);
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
      any: function (type, event, fn) { (kinds[type + '.' + event] = kinds[type + '.' + event] || []).push(fn); },
      one: function (id, type) { // for blocks that work on any part of a type
        if (!live[id] || live[id].type !== type) throw new Error('This block needs a ' + type + '. Give it “the part ' + type + '1”, or an item from “list of every ' + type + '”.');
        return id;
      },
      every: function (type) { return project.parts.filter(function (p) { return p.type === type; }).map(function (p) { return p.id; }); },
      nameOf: function (id) { var p = project.parts.find(function (x) { return x.id === id; }); return p ? p.name : ''; },
      all: { all: 'every item' }, // the "every item" step of a path
      run: function (fn, list) { // a stored function
        if (typeof fn !== 'function') throw new Error('This block needs a stored function.');
        if (!Array.isArray(list)) throw new Error('The inputs of a stored function must be a list.');
        if (fn.length !== list.length) throw new Error('This function needs ' + fn.length + ' input(s), and it got ' + list.length + '.');
        app.step(); return fn.apply(null, list);
      },
      seed: function (n) { // the same seed always gives the same "random" numbers
        n = Math.floor(num(n, 0)) >>> 0;
        sums.random = function () {
          n = n + 0x6D2B79F5 >>> 0; var t = Math.imul(n ^ n >>> 15, 1 | n);
          t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
      },
      close: close, quit: quit,
      screen: function (what) {
        if (what === 'text') return new URLSearchParams(location.search).get('start') || '';
        return { start: here.value, result: from.value, closed: from.name, denied: refused, name: screen(here.id).name, version: project.app ? str(project.app.version) : '' }[what];
      },
      title: function (id, words) { if (titles[id]) titles[id].textContent = str(words); },
      set: function (id, key, value) { need(id).set(key, value); },
      call: function (id, method) { return need(id).call[method].apply(null, [].slice.call(arguments, 2)); },
      show: open,
      at: function (id) { at = id; },
      later: function (seconds, fn) {
        setTimeout(function () {
          if (over) return;
          steps = 0;
          try { fn(); } catch (err) { host.error(err.message); }
        }, Math.max(0, num(seconds, 1)) * 1000);
      },
      // Called inside every loop, so a loop that never ends cannot freeze the page.
      step: function () { if (++steps > 200000) throw new Error('Stopped: a loop ran too many times.'); }
    };
    try { new Function('app', 'Math', code)(app, sums); } catch (err) { host.error(err.message); }
    var first = project.screens[0].id;
    show(first, true);
    moved = false;
    fire('screen', 'start');
    if (!moved && !over) show(first);
    if (host.back) host.back(back);
    else { addEventListener('popstate', popped); document.addEventListener('click', later); later(); } // browsers only count steps made after a tap
    return { stop: halt };
  }

  return { css: CSS, create: create, run: run, size: size, title: title };
}

/*
 * Makes an exported app feel like an app: it can be put on the home screen with its own
 * icon, and it asks the person to turn the phone if it only fits one way. Copied into the app.
 */
function SupertechShell(o) {
  if (/^https?:$/.test(location.protocol)) {
    var link = document.createElement('link'), at = location.href.split(/[?#]/)[0]; link.rel = 'manifest';
    link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify({ name: o.name, short_name: o.name.slice(0, 20), id: at, start_url: at, scope: at, display: 'standalone', orientation: o.turn,
      background_color: '#ffffff', theme_color: o.color, icons: o.icon ? [{ src: o.icon, sizes: '192x192', type: 'image/png' }] : [] }));
    document.head.append(link);
  }
  var way = screen.orientation;
  if (o.turn === 'any' || !way || !way.type || !matchMedia('(pointer: coarse)').matches) return;
  var cover = document.createElement('div');
  cover.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:none;place-items:center;padding:24px;background:#1b1b3a;color:#fff;font:600 20px/1.4 system-ui,sans-serif;text-align:center';
  cover.textContent = o.turn === 'landscape' ? 'Please turn your phone sideways.' : 'Please turn your phone upright.'; cover.setAttribute('role', 'alert');
  function check() { cover.style.display = way.type.indexOf(o.turn) === 0 ? 'none' : 'grid'; }
  document.body.append(cover); check(); way.addEventListener('change', check);
  if (way.lock) way.lock(o.turn).catch(function () { /* only installed apps may do this */ });
}

/* Make a complete HTML page that runs a project. mode: 'preview' or 'export'. */
function SupertechPage(project, code, mode, saved) {
  // "<" is escaped so that text typed by a user can never close the script tag.
  var safe = function (v) { return JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' '); };
  var host = mode === 'preview'
    ? 'var mem=Object.assign(Object.create(null),' + safe(saved || {}) + '),used=JSON.stringify(mem).length;var host={practice:true,load:function(k){return mem[k]},' +
      // Saved values are kept with the project, so there is a limit of 2 MB.
      'save:function(k,v){var n=JSON.stringify(v).length-(k in mem?JSON.stringify(mem[k]).length:0);if(n>0&&used+n>2e6)return false;used+=n;mem[k]=v;parent.postMessage({Supertech:"save",key:k,value:v},"*");return true},' +
      'forget:function(k){if(!(k in mem))return;used-=JSON.stringify(mem[k]).length;delete mem[k];parent.postMessage({Supertech:"forget",key:k},"*")},keys:function(){return Object.keys(mem)},' +
      'file:function(name,text,type){parent.postMessage({Supertech:"file",name:name,text:text,type:type},"*")},' +
      'quit:function(){parent.postMessage({Supertech:"quit"},"*")},back:function(cb){addEventListener("message",function(e){if(e.source===parent&&e.data&&e.data.SupertechBack)cb()})},' +
      'error:function(m,b){parent.postMessage({Supertech:"error",message:m,block:b},"*")},' +
      // The builder page reads shared Google Sheets for us. See storage.js.
      'sheet:function(url,cb){var id=++asked;live[id]=function(d){delete live[id];cb(d)};parent.postMessage({Supertech:"sheet",id:id,url:url},"*")},' +
      // The builder page runs the sensors, camera and location for us. See sensors.js.
      'sense:function(kind,options,cb){var id=++asked;live[id]=cb;parent.postMessage({Supertech:"sense",id:id,kind:kind,options:options},"*");' +
      'return function(){delete live[id];parent.postMessage({Supertech:"unsense",id:id},"*")}},' +
      // Bluetooth, USB and other apps go through the builder page too. See links.js.
      'link:function(kind,options,cb){var id=++asked;live[id]=cb;parent.postMessage({Supertech:"link",id:id,kind:kind,options:options},"*");' +
      'return{send:function(m){parent.postMessage({Supertech:"linksend",id:id,data:m},"*")},stop:function(){delete live[id];parent.postMessage({Supertech:"unlink",id:id},"*")}}}};var asked=0,live={};' +
      'addEventListener("message",function(e){if(e.source!==parent||!e.data||!live[e.data.SupertechSense])return;' +
      'live[e.data.SupertechSense](e.data.data)});'
    : 'var pre=' + safe('Supertech-app:' + project.id + ':') + ';var host={' +
      'load:function(k){try{return JSON.parse(localStorage.getItem(pre+k))}catch(e){return null}},' +
      'save:function(k,v){try{localStorage.setItem(pre+k,JSON.stringify(v));return true}catch(e){return false}},' +
      'forget:function(k){try{localStorage.removeItem(pre+k)}catch(e){}},' +
      'keys:function(){try{return Object.keys(localStorage).filter(function(k){return k.indexOf(pre)===0}).map(function(k){return k.slice(pre.length)})}catch(e){return[]}},' +
      'error:function(m){console.error(m)},' +
      'file:function(name,text,type){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:type||"application/geo+json"}));a.download=name;a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},5000)},' +
      'sense:function(kind,options,cb){return sensors.start(kind,options,cb)},' +
      'link:function(kind,options,cb){return(/^(video|sound|speech)$/.test(kind)?media:/^(contact|share|copy)$/.test(kind)?social:links).start(kind,options,cb)}};var sensors=(' + SupertechSensors.toString() + ')(document.body);';
  if (mode === 'export' && project.parts.some(function (p) { return p.type === 'BarcodeScanner'; })) {
    host = '/* Barcode reader: @zxing/library, https://github.com/zxing-js/library, Apache License 2.0 */' + SupertechBarcodes.toString() + ';' + host;
  }
  var has = function (test) { return project.parts.some(function (p) { return PARTS[p.type] && test(p.type); }); };
  if (mode === 'export' && has(function (t) { return /^(BluetoothClient|BluetoothLE|Serial|ActivityStarter|PhoneCall|Texting)$/.test(t); })) {
    host += 'var links=(' + SupertechLinks.toString() + ')(document.body);';
  }
  if (mode === 'export' && has(function (t) { return /^(Camcorder|SoundRecorder|SpeechRecognizer)$/.test(t); })) {
    host += 'var media=(' + SupertechMedia.toString() + ')(document.body);';
  }
  if (mode === 'export' && has(function (t) { return /^(ContactPicker|PhoneNumberPicker|EmailPicker|Sharing)$/.test(t); })) {
    host += 'var social=(' + SupertechSocial.toString() + ')(document.body);';
  }
  var app = Object.assign({}, project.app), head = '', icon = /^data:image\/png;base64,[\w+/=]+$/.test(app.icon) ? app.icon : '', paint = /^#[0-9a-f]{6}$/i.test(app.barColor) ? app.barColor : '#c2185b';
  if (mode === 'export') {
    if (icon) head += '<link rel="icon" href="' + icon + '"><link rel="apple-touch-icon" href="' + icon + '">';
    if (app.bar) head += '<meta name="theme-color" content="' + paint + '">';
    host += '(' + SupertechShell.toString() + ')(' + safe({ name: project.name, icon: icon, turn: /^(portrait|landscape)$/.test(app.turn) ? app.turn : 'any', color: app.bar ? paint : '#ffffff' }) + ');';
  }
  if (has(function (t) { return /^(Sketchpad|Ball|ImageSprite)$/.test(t); })) host = SupertechGames.toString() + ';' + host;
  if (has(function (t) { return /^(Chart|ChartData2D|Trendline|Regression|AnomalyDetection)$/.test(t); })) host = SupertechCharts.toString() + ';' + host;
  if (has(function (t) { return /^(CloudDB|FirebaseDB|Spreadsheet|File|DataFile|TinyWebDB)$/.test(t); })) host = SupertechStorage.toString() + ';' + host;
  if (has(function (t) { return PARTS[t].group === 'Maps'; })) host = SupertechMaps.toString() + ';' + host;
  if (has(function (t) { return t === 'Map'; }) && typeof SupertechMapLibrary === 'function') {
    host = '/*! MapLibre GL JS, https://github.com/maplibre/maplibre-gl-js, 3-Clause BSD licence */' + SupertechMapLibrary.toString() + ';' + host;
  }
  var title = project.name.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title>' + head +
    '<style>html,body{margin:0;height:100%}' + SupertechRuntime().css + '</style></head><body><script>' +
    host + 'var rt=(' + SupertechRuntime.toString() + ')();' +
    'rt.run(' + safe(project) + ',' + safe(code) + ',document.body,host);' +
    '</' + 'script></body></html>';
}
