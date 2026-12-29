/*
 * charts.js - the Chart, the data and trend lines on it, Regression and AnomalyDetection.
 *
 * It works like maps.js: runtime.js calls SupertechCharts() and adds what it returns to its
 * own parts, and an app that uses these parts gets a copy of this function. So: do not use
 * anything from outside it.
 *
 * How it fits together:
 *   A ChartData2D is a feature { kind: 'data', p, all }. all is its list of { x, y, from, color }.
 *   A Trendline is a feature { kind: 'trend', p, curve }. curve() gives the line that fits its data.
 *   Both tell their Chart with owner.touch(), and the Chart draws everything again, once a frame.
 *   x can be words. Then, and in a bar chart, every different x gets its own place, side by side.
 *   `from` is true for points that came from the data's source, so a new answer replaces them.
 */
function SupertechCharts(tool) {
  var make = tool.make, str = tool.str, num = tool.num, SVG = 'http://www.w3.org/2000/svg', count = 0;
  var COLOURS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

  var CSS =
    '.pt-chart{position:relative;display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:10px;border:1.5px solid #d5d7e8;font:13px/1.3 system-ui,sans-serif}' +
    '.pt-chart strong{font-size:16px;overflow-wrap:anywhere}.pt-chart:focus-visible{outline:3px solid #c2185b}' +
    '.pt-plot{flex:1;min-height:0;position:relative}.pt-plot svg{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:manipulation}' +
    '.pt-legend{display:flex;flex-wrap:wrap;gap:2px 14px;max-height:40%;overflow:auto}.pt-legend span{display:flex;align-items:center;gap:6px;overflow-wrap:anywhere}.pt-legend i{flex:none;width:11px;height:11px;border-radius:3px}.pt-legend i.pt-dash{height:0;border-radius:0;width:16px;border-top:2px dashed}' +
    '.pt-tip{position:absolute;pointer-events:none;background:#1b1b3a;color:#fff;border-radius:6px;padding:5px 9px;max-width:80%;overflow-wrap:anywhere;z-index:1}' +
    '.pt-no-data{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#5a5a78}' +
    '.pt-chart table{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}';

  /* ---- numbers ---- */
  function tidy(v) { return Math.abs(v) < 1e15 && isFinite(v) ? Number(v.toPrecision(12)) : v; }
  function real(v) { return (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && isFinite(v); }
  function show(v, how) {
    if (typeof v !== 'number') return str(v);
    if (how === 'percent') return v.toLocaleString(undefined, { maximumFractionDigits: 1 }) + '%';
    var d = { whole: 0, one: 1, two: 2 }[how];
    return v.toLocaleString(undefined, d === undefined ? { maximumFractionDigits: Math.abs(v) < 1 ? 4 : 2 } : { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function onAxis(v, how) { return how === 'auto' && Math.abs(v) >= 10000 ? v.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 }) : show(v, how); }
  /* Round numbers for an axis, about `many` of them. */
  function ticks(a, b, many, step) {
    var raw = (b - a) / Math.max(1, many), ten = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / ten;
    step = step || (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * ten;
    var out = [];
    for (var i = Math.ceil(a / step - 1e-9); i * step <= b + step * 1e-9 && out.length < 50; i++) out.push(tidy(i * step));
    out.step = step;
    return out;
  }
  function numbers(v) { return (Array.isArray(v) ? v : str(v).split(/[\s,;]+/)).filter(function (x) { return x !== ''; }).map(Number); }
  function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
  /* One point: [x, y], or "x, y". x may be words, and y must be a number. */
  function point(a, i) {
    if (typeof a === 'string' && a.indexOf(',') >= 0) { var c = a.lastIndexOf(','); a = [a.slice(0, c), a.slice(c + 1)]; }
    if (!Array.isArray(a)) a = [i + 1, a];
    if (a.length < 2 || !real(a[1]) || str(a[0]).trim() === '') return null;
    return { x: real(a[0]) ? Number(a[0]) : str(a[0]).trim(), y: Number(a[1]) };
  }
  function points(v) { return (Array.isArray(v) ? v : str(v).split(/[\n;]/).filter(function (l) { return l.trim(); })).map(point).filter(Boolean); }
  /* Sums need numbers. If any x is words, use 1, 2, 3 and so on. */
  function pairs(all) {
    var words = all.some(function (e) { return typeof e.x !== 'number'; });
    return all.map(function (e, i) { return [words ? i + 1 : e.x, e.y]; });
  }

  /* ---- lines of best fit ---- */
  function line(xy) {
    var n = xy.length, mx = mean(xy.map(function (a) { return a[0]; })), my = mean(xy.map(function (a) { return a[1]; })), sxx = 0, sxy = 0, syy = 0;
    xy.forEach(function (a) { var dx = a[0] - mx, dy = a[1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; });
    if (n < 2 || !sxx) return null;
    var m = sxy / sxx, r = syy ? sxy / Math.sqrt(sxx * syy) : 0;
    return { m: m, c: my - m * mx, r: r, r2: syy ? r * r : 1 };
  }
  function parabola(xy) { // least squares, with x measured from its middle so big numbers stay exact
    var mx = mean(xy.map(function (a) { return a[0]; })), wide = Math.max.apply(null, xy.map(function (a) { return Math.abs(a[0] - mx); })) || 1, s = [0, 0, 0, 0, 0], t = [0, 0, 0];
    xy.forEach(function (a) { var u = (a[0] - mx) / wide, q = 1; for (var k = 0; k < 5; k++) { s[k] += q; if (k < 3) t[k] += q * a[1]; q *= u; } });
    var det = function (m) { return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]); };
    var M = [[s[0], s[1], s[2]], [s[1], s[2], s[3]], [s[2], s[3], s[4]]], d = det(M);
    if (Math.abs(d) < 1e-10) return null;
    var k = [0, 1, 2].map(function (j) { return det(M.map(function (row, i) { return row.map(function (v, col) { return col === j ? t[i] : v; }); })) / d; });
    var a = k[2] / wide / wide, b = k[1] / wide - 2 * a * mx;
    return { a: a, b: b, c: k[0] - k[1] / wide * mx + a * mx * mx };
  }
  var NOTHING = { ok: false, slope: 0, yCut: 0, xCuts: [], r: 0, r2: 0, square: 0, base: 0, times: 0, logTimes: 0, logPlus: 0, f: function () { return NaN; } };
  function fit(model, xy) {
    var out = Object.assign({}, NOTHING, { ok: true }), plain = line(xy), k, logs = function (list) { return list.filter(function (a) { return isFinite(a[0]) && isFinite(a[1]); }); };
    if (!plain) return NOTHING;
    out.r = plain.r;
    if (model === 'quadratic') {
      if (!(k = parabola(xy))) return NOTHING;
      out.square = k.a; out.slope = k.b; out.yCut = k.c;
      out.f = function (x) { return k.a * x * x + k.b * x + k.c; };
      var my = mean(xy.map(function (a) { return a[1]; })), off = 0, all = 0;
      xy.forEach(function (a) { off += Math.pow(a[1] - out.f(a[0]), 2); all += Math.pow(a[1] - my, 2); });
      out.r2 = all ? 1 - off / all : 1;
      var d = k.b * k.b - 4 * k.a * k.c;
      if (Math.abs(k.a) < 1e-12) out.xCuts = k.b ? [-k.c / k.b] : [];
      else if (d >= 0) out.xCuts = (d ? [-1, 1] : [0]).map(function (s) { return (-k.b + s * Math.sqrt(d)) / (2 * k.a); }).sort(function (a, b) { return a - b; });
    } else if (model === 'logarithmic') { // y = a + b ln(x)
      if (!(k = line(logs(xy.map(function (a) { return [Math.log(a[0]), a[1]]; }))))) return NOTHING;
      out.logTimes = k.m; out.logPlus = k.c; out.r2 = k.r2; if (k.m) out.xCuts = [Math.exp(-k.c / k.m)];
      out.f = function (x) { return k.c + k.m * Math.log(x); };
    } else if (model === 'exponential') { // y = a times b to the power x
      if (!(k = line(logs(xy.map(function (a) { return [a[0], Math.log(a[1])]; }))))) return NOTHING;
      out.times = out.yCut = Math.exp(k.c); out.base = Math.exp(k.m); out.r2 = k.r2;
      out.f = function (x) { return Math.exp(k.c + k.m * x); };
    } else {
      out.slope = plain.m; out.yCut = plain.c; out.r2 = plain.r2; if (plain.m) out.xCuts = [-plain.c / plain.m];
      out.f = function (x) { return plain.m * x + plain.c; };
    }
    ['slope', 'yCut', 'r', 'r2', 'square', 'base', 'times', 'logTimes', 'logPlus'].forEach(function (key) { out[key] = tidy(out[key]); });
    out.xCuts = out.xCuts.map(tidy);
    out.predictions = xy.map(function (a) { return tidy(out.f(a[0])); });
    return out;
  }

  /* ---- Regression and AnomalyDetection ---- */
  function best(xs, ys) {
    xs = numbers(xs); ys = numbers(ys);
    if (xs.length !== ys.length) throw new Error('The two lists must be the same length. One has ' + xs.length + ' and the other has ' + ys.length + '.');
    if (!xs.concat(ys).every(isFinite)) throw new Error('The lists must have only numbers in them.');
    var k = fit('linear', xs.map(function (x, i) { return [x, ys[i]]; }));
    if (!k.ok) throw new Error('A line of best fit needs at least two different x values.');
    return k;
  }
  function unusual(list, limit) { // [position, value] for each one that is far from the average
    if (list.length < 2) return [];
    var m = mean(list), sd = Math.sqrt(mean(list.map(function (v) { return (v - m) * (v - m); })));
    return list.map(function (v, i) { return [i + 1, v]; }).filter(function (a) { return sd && Math.abs(a[1] - m) / sd > num(limit, 2); });
  }

  /* ---- data ---- */
  // What to plot from a sensor or a device when no name is given
  var usual = { AccelerometerSensor: 'x', GyroscopeSensor: 'x', OrientationSensor: 'pitch', LightSensor: 'lux', MagneticFieldSensor: 'strength', Pedometer: 'steps', Location: 'altitude', BluetoothClient: 'message', Serial: 'message' };
  function data(p, emit, host) {
    var f = { kind: 'data', p: p, all: [], owner: null, name: '', fire: emit }, off = null, timer = null, seen = 0, over = false, marks = [];
    var part = host.part || (host.design && host.design.part) || function () { return null; };
    function touch() {
      f.all.forEach(function (e) { e.mark = ''; });
      marks.forEach(function (m) { f.all.forEach(function (e) { if (e.x === m.x && e.y === m.y) e.mark = m.color; }); });
      if (f.owner) f.owner.touch(f);
    }
    function column(t, name, first) { // by its name, or by its number from 1
      name = str(name).trim(); if (name === '') name = String(first);
      var i = t.names.indexOf(name); if (i < 0 && /^\d+$/.test(name)) i = Number(name) - 1;
      if (i < 0 || i >= t.names.length) throw new Error('There is no column called "' + name + '". The columns are: ' + t.names.join(', '));
      return i;
    }
    function fromTable(t, x, y) {
      if (!t || !t.names.length) return [];
      var alone = str(x).trim() === '' && (str(y).trim() !== '' || t.names.length === 1); // only y was given
      var a = alone ? -1 : column(t, x, 1), b = column(t, y, alone ? 1 : 2);
      return t.rows.map(function (r, i) { return point([alone ? i + 1 : r[a], r[b]], i); }).filter(Boolean);
    }
    /* Get the points of another part once, and give them to done. */
    function fetchFrom(from, key, x, y, done) {
      var use = function (value) { done(points(value === undefined || value === null ? [] : value)); }, table = function (t) { done(fromTable(t, x, y)); };
      if (from.type === 'DataFile') table({ names: from.props.names || [], rows: from.props.rows || [] });
      else if (from.type === 'Web') table(tool.table(from.props.answer, true));
      else if (from.type === 'Store') use(from.call.read(key));
      else if (from.type === 'Spreadsheet') from.call.table(key, function (rows) { table(tool.table(rows, true)); });
      else if (from.call.peek) from.call.peek(key, use);
    }
    function replace(list) {
      if (over) return;
      f.all = f.all.filter(function (e) { return !e.from; }).concat(list.map(function (e) { e.from = true; return e; })); touch();
    }
    function leave() { clearTimeout(timer); if (off) off(); off = null; }
    function follow() {
      leave(); var from = p.source && part(p.source); if (!from) return;
      var load = function () { try { fetchFrom(from, str(p.key), p.xColumn, p.yColumn, replace); } catch (e) { tool.error(e.message); } };
      if (usual[from.type]) {
        off = host.watch && host.watch(p.source, function (event) {
          var v = from.props[str(p.key).trim() || usual[from.type]];
          if (!/^(change|step|move|found|receive)$/.test(event) || !real(v)) return;
          f.all.push({ x: ++seen, y: Number(v), from: true }); if (f.all.length > 100) f.all.shift(); // the newest 100
          touch();
        });
        return;
      }
      if (from.type === 'DataFile' ? (from.props.names || []).length : from.type === 'Web' ? from.props.answer : true) load();
      if (host.watch) off = host.watch(p.source, function (event) {
        if (/^(loaded|answer|saved|done)$/.test(event) || (/^(changed|value)$/.test(event) && from.props.tag === str(p.key))) load();
      });
    }
    function again() { clearTimeout(timer); timer = setTimeout(follow, 0); } // when every part is there
    function same(x, y) { var e = point([x, y], 0); return function (o) { return !!e && o.x === e.x && o.y === e.y; }; }
    function list(all) { return all.map(function (e) { return [e.x, e.y]; }); }
    f.apply = function (k, v) {
      if (k === 'points') { f.all = p.source ? [] : points(v); touch(); }
      else if (/^(source|key|xColumn|yColumn)$/.test(k)) { if (k === 'source' && v) f.all = []; else if (k === 'source') f.apply('points', p.points); again(); }
      else touch();
    };
    f.call = {
      add: function (x, y) { var e = point([x, y], 0); if (!e) throw new Error('A point needs an x and a number for y.'); f.all.push(e); touch(); },
      remove: function (x, y) { var i = f.all.findIndex(same(x, y)); if (i >= 0) { f.all.splice(i, 1); touch(); } },
      clear: function () { f.all = []; marks = []; touch(); },
      has: function (x, y) { return f.all.some(same(x, y)); },
      all: function () { return list(f.all); },
      find: function (which, v) { v = real(v) ? Number(v) : str(v).trim(); return list(f.all.filter(function (e) { return e[which] === v; })); },
      fromList: function (v) { f.all = f.all.concat(points(v)); touch(); },
      fromPart: function (id, key, x, y) {
        var from = part(id); if (!from) throw new Error('Choose a part to get the data from.');
        fetchFrom(from, str(key), x, y, function (got) { if (!over) { f.all = f.all.concat(got); touch(); } });
      },
      connect: function (id, key) { leave(); p.source = id; p.key = str(key); f.all = f.all.filter(function (e) { return !e.from; }); follow(); touch(); },
      disconnect: function () { leave(); p.source = ''; f.all.forEach(function (e) { e.from = false; }); },
      highlight: function (v, color) { // AnomalyDetection gives [position, value], so both kinds of pair work
        marks = marks.concat(points(v).map(function (e) {
          var hit = f.all.some(same(e.x, e.y)) ? e : f.all[e.x - 1] && f.all[e.x - 1].y === e.y ? f.all[e.x - 1] : e;
          return { x: hit.x, y: hit.y, color: color };
        })); touch();
      },
      plain: function () { marks = []; touch(); }
    };
    return { feature: f, apply: f.apply, call: f.call, stop: function () { over = true; leave(); } };
  }

  /* ---- a trend line ---- */
  function trend(p, emit, host) {
    var f = { kind: 'trend', p: p, owner: null, name: '' }, done = null, timer = null, cut = false;
    f.source = function () { // the chosen data, or the first on the chart
      if (cut || !f.owner) return null;
      var all = f.owner.list().filter(function (o) { return o.kind === 'data'; });
      return p.data ? all.find(function (o) { return o.id === p.data; }) || null : all[0] || null;
    };
    f.curve = function () { if (!done) { var d = f.source(); done = d ? fit(p.model, pairs(d.all)) : NOTHING; } return done; };
    f.changed = function () { done = null; clearTimeout(timer); if (host.file) timer = setTimeout(function () { if (f.curve().ok) emit('updated'); }, 0); };
    function get(key, fn) { Object.defineProperty(p, key, { enumerable: true, configurable: true, get: fn, set: function () {} }); }
    ['slope', 'yCut', 'xCuts', 'r', 'r2', 'square', 'base', 'times', 'logTimes', 'logPlus'].forEach(function (key) { get(key, function () { return f.curve()[key]; }); });
    get('predictions', function () { return f.curve().predictions || []; });
    get('results', function () {
      var k = f.curve(), o = { 'correlation coefficient': k.r, 'r^2': k.r2, predictions: k.predictions || [], Xintercepts: k.xCuts };
      if (p.model === 'exponential') Object.assign(o, { a: k.times, b: k.base, Yintercept: k.yCut });
      else if (p.model === 'logarithmic') Object.assign(o, { a: k.logPlus, b: k.logTimes });
      else { o.slope = k.slope; o.Yintercept = k.yCut; if (p.model === 'quadratic') o['x^2'] = k.square; }
      return o;
    });
    return { feature: f, apply: function (k) {
      if (k === 'data') cut = false;
      if (k === 'data' || k === 'model') f.changed();
      if (f.owner && /^(data|model|color|size|dash|extend|visible)$/.test(k)) f.owner.touch();
    }, call: {
      at: function (x) { var v = f.curve().f(num(x, 0)); return isFinite(v) ? tidy(v) : ''; },
      disconnect: function () { cut = true; f.changed(); if (f.owner) f.owner.touch(); }
    }, stop: function () { clearTimeout(timer); } };
  }

  /* ---- the chart ---- */
  function chart(p, emit, host) {
    var live = !!host.file, id = 'pt-clip-' + (++count) + '-' + Math.random().toString(36).slice(2, 7), list = [], hits = [], frame = 0, at = -1, over = false;
    var el = make('div', 'pt-chart'), title = make('strong'), plot = make('div', 'pt-plot'), svg = document.createElementNS(SVG, 'svg'), none = make('div', 'pt-no-data'), legend = make('div', 'pt-legend'), tip = make('div', 'pt-tip'), table = make('table');
    var fixed = { x: null, y: null }, more = { x: [], y: [] };
    svg.setAttribute('role', 'img'); tip.hidden = true; if (live) { el.tabIndex = 0; el.setAttribute('role', 'group'); }
    plot.append(svg, none, tip); el.append(title, plot, legend, table);

    function touch(who) {
      list.forEach(function (f) { if (f.kind === 'trend' && who && f.source() === who) f.changed(); });
      if (!frame && !over) frame = requestAnimationFrame(function () { frame = 0; draw(); });
    }
    function add(parent, tag, set) { var e = document.createElementNS(SVG, tag); Object.keys(set).forEach(function (k) { e.setAttribute(k, set[k]); }); parent.append(e); return e; }
    function words(x, y, text, anchor, color, more) { var t = add(svg, 'text', Object.assign({ x: x, y: y, 'text-anchor': anchor, fill: color || p.axisColor, 'font-size': 12 }, more)); t.textContent = text; return t; }
    function wideOf(text) { return str(text).length * 6.7; }
    function short(text, room) { text = str(text); var n = Math.max(2, Math.floor(room / 6.7)); return text.length > n ? text.slice(0, n - 1) + '…' : text; }
    function colourOf(f, i) { var c = (Array.isArray(f.p.colors) ? f.p.colors : str(f.p.colors).split(/[\n,;]+/)).map(function (s) { return str(s).trim(); }).filter(Boolean); return c.length ? c[i % c.length] : ''; }
    function labels() { return (Array.isArray(p.labels) ? p.labels : str(p.labels).split('\n')).map(str); }
    function key(color, text, dash) {
      var s = make('span'), i = make('i', dash ? 'pt-dash' : ''); if (dash) i.style.borderTopColor = color; else i.style.background = color;
      s.append(i, text); legend.append(s);
    }

    function draw() {
      var series = list.filter(function (f) { return f.kind === 'data' && f.p.visible && f.all.length; }), trends = list.filter(function (f) { return f.kind === 'trend' && f.p.visible; });
      var pie = p.kind === 'pie';
      hits = []; at = -1; tip.hidden = true;
      title.textContent = str(p.title); title.style.display = str(p.title) ? '' : 'none'; title.style.color = legend.style.color = p.axisColor;
      // The legend comes first, because its height changes the room for the plot.
      legend.textContent = '';
      if (p.legend && pie) { var named = {}; series.forEach(function (f) { f.all.forEach(function (e, i) { if (e.y > 0 && !named[e.x]) { named[e.x] = true; key(e.mark || slice(f, i), str(e.x)); } }); }); }
      else if (p.legend) {
        if (series.length > 1 || series.some(function (f) { return str(f.p.label); })) series.forEach(function (f) { key(colourOf(f, 0) || f.p.color, str(f.p.label) || f.name || 'Data'); });
        if (legend.firstChild) trends.forEach(function (f) { if (f.curve().ok) key(f.p.color, f.name || 'Trend', true); });
      }
      legend.style.display = legend.firstChild ? '' : 'none';
      none.textContent = series.length ? '' : list.some(function (f) { return f.kind === 'data'; }) ? 'No data yet' : live ? '' : 'Add a ChartData2D to show data here';
      none.style.display = series.length ? 'none' : '';
      svg.replaceChildren();
      var W = plot.clientWidth, H = plot.clientHeight;
      if (W < 20 || H < 20) return; // on a screen that is closed. It is drawn when it opens
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      if (series.length) { if (pie) drawPie(series, W, H); else drawAxes(series, trends, W, H); }
      svg.setAttribute('aria-label', (str(p.title) || 'Chart') + '. ' + { line: 'Line', area: 'Area', scatter: 'Scatter', bar: 'Bar', pie: 'Pie' }[p.kind] + ' chart of ' + hits.length + ' points.');
      drawTable(series);
    }
    function drawTable(series) { // the same numbers for people who cannot see the chart
      var rows = [];
      series.forEach(function (f) { f.all.slice(0, 100).forEach(function (e) { rows.push([str(f.p.label) || f.name, show(e.x, 'auto'), show(e.y, p.format)]); }); });
      table.replaceChildren.apply(table, rows.map(function (r) { var tr = make('tr'); r.forEach(function (c) { var td = make('td'); td.textContent = c; tr.append(td); }); return tr; }));
    }
    function slice(f, i) { return colourOf(f, i) || COLOURS[i % COLOURS.length]; }

    function drawPie(series, W, H) { // more than one set of data makes rings
      var R = Math.min(W, H) / 2 - 4, hole = R * (1 - Math.min(100, Math.max(5, num(p.pieRadius, 100))) / 100), each = (R - hole) / series.length, cx = W / 2, cy = H / 2;
      series.forEach(function (f, s) {
        var total = f.all.reduce(function (n, e) { return n + Math.max(0, e.y); }, 0), from = -Math.PI / 2, r2 = R - s * each, r1 = Math.max(0, r2 - each + (s < series.length - 1 ? 2 : 0));
        if (!total) return;
        f.all.forEach(function (e, i) {
          if (e.y <= 0) return;
          var share = e.y / total, to = from + share * Math.PI * 2, mid = (from + to) / 2, big = share > 0.5 ? 1 : 0, d;
          var xy = function (r, a) { return (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2); };
          if (share > 0.9999) { // an arc cannot go all the way round, so use two halves
            var ring = function (r) { return 'M' + (cx - r) + ' ' + cy + 'a' + r + ' ' + r + ' 0 1 1 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 1 ' + -2 * r + ' 0Z'; };
            d = ring(r2) + (r1 ? ring(r1) : '');
          } else d = 'M' + xy(r2, from) + 'A' + r2 + ' ' + r2 + ' 0 ' + big + ' 1 ' + xy(r2, to) + (r1 ? 'L' + xy(r1, to) + 'A' + r1 + ' ' + r1 + ' 0 ' + big + ' 0 ' + xy(r1, from) : 'L' + cx + ' ' + cy) + 'Z';
          add(svg, 'path', { d: d, fill: e.mark || slice(f, i), 'fill-rule': 'evenodd', stroke: p.fill, 'stroke-width': share > 0.9999 ? 0 : 2 });
          var rm = share > 0.9999 && !r1 ? 0 : (r1 + r2) / 2 + (r1 ? 0 : r2 * 0.12), x = cx + rm * Math.cos(mid), y = cy + rm * Math.sin(mid), text = show(e.y, p.format);
          if (f.p.values && share * Math.PI * 2 * rm > wideOf(text) + 6 && r2 - r1 > 18) tag(x, y + 4, text, f);
          hits.push({ f: f, e: e, x: x, y: y, a: from, b: to, r1: r1, r2: r2, extra: ' (' + Math.round(share * 1000) / 10 + '%)' });
          from = to;
        });
      });
    }
    function tag(x, y, text, f) { // a value, with an edge in the chart's colour so it can be read on anything
      words(x, y, text, 'middle', f.p.valueColor, { 'paint-order': 'stroke', stroke: p.fill, 'stroke-width': 3, 'stroke-linejoin': 'round', 'font-weight': 600 });
    }

    function drawAxes(series, trends, W, H) {
      var bar = p.kind === 'bar', all = [], names = labels(), hasNames = names.some(Boolean);
      series.forEach(function (f) { all = all.concat(f.all); });
      var worded = all.some(function (e) { return typeof e.x !== 'number'; }), places = null;
      if (bar || worded) {
        places = []; all.forEach(function (e) { if (places.indexOf(e.x) < 0) places.push(e.x); });
        if (!worded) places.sort(function (a, b) { return a - b; });
        if (fixed.x) places = places.filter(function (x, i) { var v = worded ? i + 1 : x; return v >= fixed.x[0] && v <= fixed.x[1]; });
      }
      var range = function (values, zero, axis) {
        if (fixed[axis]) return fixed[axis].slice();
        values = values.concat(more[axis], zero ? [0] : []).filter(isFinite);
        var a = values.reduce(function (m, v) { return Math.min(m, v); }, Infinity), b = values.reduce(function (m, v) { return Math.max(m, v); }, -Infinity);
        if (a > b) return [0, 1];
        return a === b ? (zero && a ? [Math.min(0, a), Math.max(0, a)] : [a - 1, b + 1]) : [a, b];
      };
      var yr = range(all.map(function (e) { return e.y; }), p.yZero || bar || p.kind === 'area', 'y'), yt = ticks(yr[0], yr[1], H / 45);
      if (!fixed.y) { yr = [Math.floor(yr[0] / yt.step + 1e-9) * yt.step, Math.ceil(yr[1] / yt.step - 1e-9) * yt.step]; yt = ticks(yr[0], yr[1], 0, yt.step); }
      var xr = places ? null : range(all.map(function (e) { return e.x; }), p.xZero, 'x');
      var L = Math.ceil(yt.reduce(function (m, v) { return Math.max(m, wideOf(onAxis(v, p.format))); }, 10)) + 8, T = 10, B = H - 22, R = W - 10, band = places ? (R - L) / Math.max(1, places.length) : 0;
      var Y = function (v) { return B - (v - yr[0]) / (yr[1] - yr[0]) * (B - T); };
      var X = function (v) {
        if (!places) return L + 6 + (v - xr[0]) / (xr[1] - xr[0]) * (R - L - 12);
        var i = places.indexOf(v); return i < 0 ? NaN : L + band * (i + 0.5);
      };
      var between = function (v) { // for trend lines: where a number falls among the places
        if (!places) return X(v);
        if (worded) return L + band * (v - 0.5);
        if (places.length < 2) return X(places[0]);
        var i = 0; while (i < places.length - 2 && v > places[i + 1]) i++;
        return L + band * (i + 0.5 + (v - places[i]) / (places[i + 1] - places[i]));
      };
      var ink = { stroke: p.axisColor, 'stroke-width': 1 };
      yt.forEach(function (v) {
        if (p.grid) add(svg, 'line', Object.assign({ x1: L, x2: R, y1: Y(v), y2: Y(v), opacity: 0.15 }, ink));
        words(L - 6, Y(v) + 4, onAxis(v, p.format), 'end');
      });
      var spots;
      if (places) spots = places.map(function (x, i) { return [X(x), names[i] || (typeof x === 'number' ? onAxis(x, 'auto') : x)]; });
      else if (hasNames) { spots = []; for (var n = 0, first = Math.ceil(xr[0]); n < names.length; n++) if (first + n <= xr[1] && names[n]) spots.push([X(first + n), names[n]]); }
      else {
        var widest = Math.max(wideOf(onAxis(xr[0], 'auto')), wideOf(onAxis(xr[1], 'auto')), 24) + 16;
        spots = ticks(xr[0], xr[1], Math.min(8, (R - L) / widest)).map(function (v) { return [X(v), onAxis(v, 'auto')]; });
        if (p.grid) spots.forEach(function (s) { add(svg, 'line', Object.assign({ x1: s[0], x2: s[0], y1: T, y2: B, opacity: 0.15 }, ink)); });
      }
      // When there is not enough room, write every second label, or every third, and so on.
      var gap = spots.length > 1 ? spots[1][0] - spots[0][0] : R - L, need = Math.min(90, spots.reduce(function (m, s) { return Math.max(m, wideOf(s[1])); }, 0) + 8), every = Math.max(1, Math.ceil(need / Math.max(1, gap)));
      spots.forEach(function (s, i) {
        if (i % every) return;
        var text = short(s[1], gap * every - 4), half = wideOf(text) / 2;
        words(Math.max(half, Math.min(W - half, s[0])), H - 6, text, 'middle');
      });
      var zero = Math.max(yr[0], Math.min(yr[1], 0));
      add(svg, 'line', Object.assign({ x1: L, x2: R, y1: Y(bar || p.kind === 'area' ? zero : yr[0]), y2: Y(bar || p.kind === 'area' ? zero : yr[0]), opacity: 0.5 }, ink));

      var clip = add(svg, 'clipPath', { id: id }); add(clip, 'rect', { x: L, y: T - 7, width: R - L + 7, height: B - T + 14 });
      var g = add(svg, 'g', { 'clip-path': 'url(#' + id + ')' }), tags = [];
      var thick = bar ? Math.max(1, Math.min(24, (band * 0.8 - 2 * (series.length - 1)) / series.length)) : 0;
      series.forEach(function (f, s) {
        var color = f.p.color, dots = [];
        f.all.forEach(function (e, i) {
          var x = X(e.x), y = Y(e.y); if (!isFinite(x)) return;
          if (bar) x += (s - (series.length - 1) / 2) * (thick + 2);
          dots.push({ x: x, y: y, e: e, i: i, c: e.mark || colourOf(f, i) || color });
        });
        if (p.kind === 'line' || p.kind === 'area') {
          if (!worded) dots.sort(function (a, b) { return a.e.x - b.e.x; }); else dots.sort(function (a, b) { return a.x - b.x; });
          var d = path(dots, f.p.line), one = colourOf(f, 0) || color;
          if (p.kind === 'area' && dots.length > 1) add(g, 'path', { d: d + 'L' + dots[dots.length - 1].x + ' ' + Y(zero) + 'L' + dots[0].x + ' ' + Y(zero) + 'Z', fill: one, opacity: 0.18 });
          add(g, 'path', { d: d, fill: 'none', stroke: one, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
        }
        dots.forEach(function (o) {
          if (bar) {
            var a = Y(zero), h = Math.abs(o.y - a), r = Math.min(4, thick / 2, h), up = o.y < a ? 1 : -1, x1 = o.x - thick / 2, x2 = o.x + thick / 2; // round at the end, square at zero
            add(g, 'path', { fill: o.c, d: 'M' + x1 + ' ' + a + 'V' + (o.y + up * r) + 'Q' + x1 + ' ' + o.y + ' ' + (x1 + r) + ' ' + o.y + 'H' + (x2 - r) + 'Q' + x2 + ' ' + o.y + ' ' + x2 + ' ' + (o.y + up * r) + 'V' + a + 'Z' });
          } else if (p.kind === 'scatter' || dots.length <= 40 || o.e.mark) shape(g, f.p.shape, o.x, o.y, o.c);
          var seen = o.x >= L - 1 && o.x <= R + 1 && (bar || (o.y >= T - 1 && o.y <= B + 1));
          if (!seen) return;
          hits.push({ f: f, e: o.e, x: o.x, y: Math.max(T, Math.min(B, o.y)), foot: bar ? Y(zero) : null, half: thick / 2 });
          if (f.p.values) tags.push([o.x, bar && o.e.y < 0 ? o.y + 14 : o.y - 8, show(o.e.y, p.format), f]);
        });
      });
      trends.forEach(function (f) {
        var k = f.curve(), src = f.source(); if (!k.ok || !src || series.indexOf(src) < 0) return;
        var xs = pairs(src.all).map(function (a) { return a[0]; }), a = Math.min.apply(null, xs), b = Math.max.apply(null, xs), d = '';
        if (f.p.extend) { if (places) { var step = worded ? 0.5 : (b - a) / Math.max(1, places.length - 1) / 2; a -= step; b += step; } else { a = Math.min(a, xr[0]); b = Math.max(b, xr[1]); } }
        for (var i = 0; i <= 80; i++) { var v = a + (b - a) * i / 80, x = between(v), y = Y(k.f(v)); if (isFinite(x) && isFinite(y)) d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + Math.max(-1e4, Math.min(1e4, y)).toFixed(1); }
        var w = Math.max(0.5, num(f.p.size, 2));
        if (d) add(g, 'path', { d: d, fill: 'none', stroke: f.p.color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-dasharray': f.p.dash === 'dashed' ? w * 3 + ' ' + w * 3 : f.p.dash === 'dotted' ? '0.1 ' + w * 2.5 : 'none' });
      });
      var last = {};
      tags.forEach(function (t) { // leave out a value that would cover the one before it
        var name = t[3].name, w = wideOf(t[2]) + 4; if (last[name] !== undefined && Math.abs(t[0] - last[name]) < w) return;
        last[name] = t[0]; tag(Math.max(L + w / 2, Math.min(W - w / 2, t[0])), Math.max(11, t[1]), t[2], t[3]);
      });
    }
    function path(dots, how) {
      var d = '';
      dots.forEach(function (o, i) {
        var was = dots[i - 1], x = o.x.toFixed(1), y = o.y.toFixed(1);
        if (!i) d = 'M' + x + ' ' + y;
        else if (how === 'stepped') d += 'H' + x + 'V' + y;
        else if (how === 'curved') { var m = ((was.x + o.x) / 2).toFixed(1); d += 'C' + m + ' ' + was.y.toFixed(1) + ' ' + m + ' ' + y + ' ' + x + ' ' + y; }
        else d += 'L' + x + ' ' + y;
      });
      return d;
    }
    function shape(g, kind, x, y, color) {
      var edge = { fill: color, stroke: p.fill, 'stroke-width': 1.5 }, s = 4.5;
      if (kind === 'square') add(g, 'rect', Object.assign({ x: x - s, y: y - s, width: 2 * s, height: 2 * s }, edge));
      else if (kind === 'triangle') add(g, 'path', Object.assign({ d: 'M' + x + ' ' + (y - 6) + 'L' + (x + 5.5) + ' ' + (y + 4) + 'H' + (x - 5.5) + 'Z' }, edge));
      else if (kind === 'cross' || kind === 'x') add(g, 'path', { d: kind === 'x' ? 'M' + (x - s) + ' ' + (y - s) + 'l9 9m0 -9l-9 9' : 'M' + (x - 5.5) + ' ' + y + 'h11m-5.5 -5.5v11', stroke: color, 'stroke-width': 2.5, fill: 'none' });
      else add(g, 'circle', Object.assign({ cx: x, cy: y, r: 5 }, edge));
    }

    /* ---- touching ---- */
    function nearest(ev, far) {
      var b = svg.getBoundingClientRect(), k = plot.clientWidth / (b.width || 1), x = (ev.clientX - b.left) * k, y = (ev.clientY - b.top) * k, found = -1, least = far;
      if (p.kind === 'pie') {
        var cx = plot.clientWidth / 2, cy = plot.clientHeight / 2, r = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx); if (a < -Math.PI / 2) a += Math.PI * 2;
        return hits.findIndex(function (h) { return r >= h.r1 && r <= h.r2 && a >= h.a && a < h.b; });
      }
      hits.forEach(function (h, i) {
        var dx = Math.abs(h.x - x), dy = Math.abs(h.y - y);
        if (h.foot !== null) { dx = Math.max(0, dx - h.half); if (y >= Math.min(h.y, h.foot) && y <= Math.max(h.y, h.foot)) dy = 0; }
        var d = Math.hypot(dx, dy); if (d < least) { least = d; found = i; }
      });
      return found;
    }
    function point(i) {
      at = i; tip.hidden = i < 0; if (i < 0) return;
      var h = hits[i], name = str(h.f.p.label) || (list.filter(function (f) { return f.kind === 'data'; }).length > 1 ? h.f.name : '');
      tip.textContent = (name ? name + ': ' : '') + show(h.e.x, 'auto') + (typeof h.e.x === 'number' && p.kind !== 'pie' ? ', ' : ': ') + show(h.e.y, p.format) + (h.extra || '');
      var w = tip.offsetWidth, t = tip.offsetHeight;
      tip.style.left = Math.max(0, Math.min(plot.clientWidth - w, h.x - w / 2)) + 'px'; tip.style.top = (h.y - t - 10 < 0 ? Math.min(plot.clientHeight - t, h.y + 12) : h.y - t - 10) + 'px';
    }
    function tap(i) {
      if (i < 0) return;
      var h = hits[i]; point(i);
      p.series = str(h.f.p.label) || h.f.name; p.x = h.f.p.x = h.e.x; p.y = h.f.p.y = h.e.y;
      h.f.fire('tap'); emit('tap');
    }
    if (live) {
      svg.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') point(nearest(e, 40)); });
      svg.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') point(-1); });
      svg.addEventListener('click', function (e) { var i = nearest(e, 32); point(i); tap(i); });
      el.addEventListener('keydown', function (e) {
        if (!hits.length) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); point((at + (e.key === 'ArrowRight' ? 1 : at < 0 ? 0 : -1) + hits.length) % hits.length); }
        if (e.key === 'Enter') tap(at);
      });
      tip.setAttribute('role', 'status');
    }
    var sizes = window.ResizeObserver ? new ResizeObserver(function () { touch(); }) : null; if (sizes) sizes.observe(plot);
    function limits(axis) { return function (a, b) { a = num(a, 0); b = num(b, 0); if (a === b) throw new Error('The smallest and the largest number must be different.'); fixed[axis] = [Math.min(a, b), Math.max(a, b)]; touch(); }; }
    function stretch(axis) { return function (v) { v = num(v, 0); if (fixed[axis]) fixed[axis] = [Math.min(fixed[axis][0], v), Math.max(fixed[axis][1], v)]; else more[axis].push(v); touch(); }; }
    return {
      el: el,
      box: {
        join: function (f) { list.push(f); f.owner = { touch: touch, list: function () { return list; } }; list.forEach(function (o) { if (o.kind === 'trend') o.changed(); }); touch(); },
        clear: function () { list = []; touch(); }, choose: function () {}, at: function () { return null; }
      },
      apply: function (k, v) {
        if (k === 'height') el.style.height = Math.max(80, num(v, 260)) + 'px';
        if (k === 'fill') el.style.background = v;
        touch();
      },
      call: { setX: limits('x'), setY: limits('y'), extendX: stretch('x'), extendY: stretch('y'), reset: function () { fixed = { x: null, y: null }; more = { x: [], y: [] }; touch(); } },
      stop: function () { over = true; cancelAnimationFrame(frame); if (sizes) sizes.disconnect(); }
    };
  }

  return { css: CSS, colours: COLOURS, parts: {
    Chart: chart,
    ChartData2D: function (p, emit, host, id) { var v = data(p, emit, host); v.feature.id = id; return v; },
    Trendline: function (p, emit, host, id) { var v = trend(p, emit, host); v.feature.id = id; return v; },
    Regression: function () {
      return { apply: function () {}, call: {
        find: function (what, xs, ys) {
          var k = best(xs, ys);
          if (what === 'all') return { slope: k.slope, Yintercept: k.yCut, 'correlation coefficient': k.r, predictions: k.predictions };
          return k[what];
        },
        predict: function (x, xs, ys) { return tidy(best(xs, ys).f(num(x, 0))); }
      } };
    },
    AnomalyDetection: function (p, emit, host) {
      return { apply: function () {}, call: {
        find: function (list, limit) { list = numbers(list); if (!list.every(isFinite)) throw new Error('The list must have only numbers in it.'); return unusual(list, limit); },
        inChart: function (id, limit) {
          var d = host.part && host.part(id); if (!d) throw new Error('Choose a ChartData2D to look in.');
          return unusual(d.call.all().map(function (a) { return a[1]; }), limit);
        },
        clean: function (one, xs, ys) { // one is [position, value], the way "find" gives it
          one = numbers(one); xs = Array.isArray(xs) ? xs.slice() : str(xs).split(/[,;\n]+/).map(function (s) { return s.trim(); }); ys = numbers(ys);
          if (xs.length !== ys.length) throw new Error('The two lists must be the same length.');
          var i = one[0] - 1; if (ys[i] === one[1]) { xs.splice(i, 1); ys.splice(i, 1); }
          return xs.map(function (x, n) { return [real(x) ? Number(x) : x, ys[n]]; });
        }
      } };
    }
  } };
}
