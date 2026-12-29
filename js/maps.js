/*
 * maps.js - the Map part, the things that go on it, and Navigation.
 *
 * runtime.js calls SupertechMaps() and adds what it returns to its own parts. An app
 * that uses maps gets a copy of this function and of vendor/maplibre, which draws the
 * map. So: like runtime.js, do not use anything from outside this function, except
 * SupertechMapLibrary.
 *
 * How it fits together:
 *   A feature is one marker or shape: { kind, p, name, owner, fire, ... }.
 *   A group holds features. The Map is a group, and so is a FeatureCollection on it.
 *   A change to a feature calls owner.redraw(), which reaches the Map and draws once.
 * Places are always latitude first. GeoJSON has longitude first, so it is turned
 * around in fromGeo() and toGeo() and nowhere else.
 */
function SupertechMaps(tool) {
  var make = tool.make, str = tool.str, num = tool.num, RAD = Math.PI / 180;
  var ROADS = 'https://tiles.openfreemap.org/styles/liberty';
  var HILLS = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
  var SKY = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg';
  var known = {}; // part id -> feature, for "distance to" blocks

  var CSS =
    '.pt-map{position:relative;overflow:hidden;border-radius:10px;background:#dfe3f5;isolation:isolate}.pt-map>.pt-pane{position:absolute;inset:0;font:12px/1.4 system-ui,sans-serif}' +
    '.pt-map-note{position:absolute;left:8px;right:8px;top:8px;z-index:3;padding:8px 10px;border-radius:8px;background:#fff;color:#1b1b3a;font:14px/1.35 system-ui,sans-serif;pointer-events:none}.pt-map-note:empty{display:none}' +
    '.pt-map .maplibregl-ctrl-bottom-right{left:0;display:flex;justify-content:flex-end}.pt-map .maplibregl-ctrl-attrib{min-width:0;margin-left:10px;overflow-wrap:anywhere}' + // the credit must fit a narrow map
    '.pt-pin{cursor:pointer}.pt-pin>*{display:block;width:100%;height:100%;pointer-events:none}.pt-pin img{object-fit:contain}' +
    '.pt-me{width:18px;height:18px;border-radius:50%;background:#1565c0;border:3px solid #fff;box-shadow:0 0 0 1px #1565c0,0 1px 5px rgba(27,27,58,.5);pointer-events:none}' +
    '.pt-info{font:14px/1.4 system-ui,sans-serif;color:#1b1b3a;overflow-wrap:anywhere;white-space:pre-wrap;padding-right:12px}.pt-info strong{display:block;font-size:15px}';

  /* ---- places and distances ---- */
  function good(lat, lon) { return lat !== '' && lon !== '' && lat !== null && lon !== null && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lon)) <= 180; }
  function neat(v) { return Math.round(v * 1e6) / 1e6 || 0; } // about 10 cm on the ground
  function cents(v) { return Math.round(v * 100) / 100; }
  function round360(v) { return (v % 360 + 540) % 360 - 180; } // any longitude as -180 to 180

  /* Points come as text, one "latitude, longitude" on a line, or as a list of pairs. */
  function pairs(v) {
    if (typeof v === 'string') {
      if (/^\s*\[/.test(v)) { try { v = JSON.parse(v); } catch (e) { return []; } } else v = v.split(/[\n;]/);
    }
    if (!Array.isArray(v)) return [];
    return v.map(function (x) {
      if (typeof x === 'string') x = x.split(/[\s,]+/).filter(Boolean);
      return Array.isArray(x) && good(x[0], x[1]) ? [Number(x[0]), Number(x[1])] : null;
    }).filter(Boolean);
  }
  /* Holes are several lists of points. In text, an empty line starts the next hole. */
  function holes(v) {
    if (typeof v === 'string') {
      if (/^\s*\[/.test(v)) { try { v = JSON.parse(v); } catch (e) { return []; } } else v = v.split(/\n\s*\n/);
    } else if (Array.isArray(v) && v.length && !(Array.isArray(v[0]) && Array.isArray(v[0][0]))) v = [v]; // just one hole
    return Array.isArray(v) ? v.map(pairs).filter(function (h) { return h.length > 2; }) : [];
  }
  function lines(points) { return points.map(function (a) { return neat(a[0]) + ', ' + neat(a[1]); }).join('\n'); }

  function metres(a, b) {
    var s = Math.pow(Math.sin((b[0] - a[0]) * RAD / 2), 2) + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.pow(Math.sin((b[1] - a[1]) * RAD / 2), 2);
    return 12742000 * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  function bearing(a, b) { // 0 is north, 90 is east
    var d = (b[1] - a[1]) * RAD, y = Math.sin(d) * Math.cos(b[0] * RAD);
    var x = Math.cos(a[0] * RAD) * Math.sin(b[0] * RAD) - Math.sin(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.cos(d);
    return cents((Math.atan2(y, x) / RAD + 360) % 360);
  }
  /* A flat drawing of the ground around one place, in degrees of latitude. */
  function flat(at) {
    var k = Math.max(0.01, Math.cos(at[0] * RAD));
    return { to: function (a) { return [round360(a[1] - at[1]) * k, a[0] - at[0]]; }, from: function (q) { return [q[1] + at[0], q[0] / k + at[1]]; } };
  }
  function sides(f) { // every straight side, as pairs of places
    var out = [], closed = f.kind !== 'LineString';
    f.rings().forEach(function (r) { for (var i = closed ? 0 : 1; i < r.length; i++) out.push([r[(i || r.length) - 1], r[i]]); });
    return out;
  }
  function within(at, f) { // is this place inside a polygon or rectangle, and not in a hole?
    var yes = false, map = flat(at);
    sides(f).forEach(function (s) {
      var a = map.to(s[0]), b = map.to(s[1]);
      if ((a[1] > 0) !== (b[1] > 0) && 0 < (b[0] - a[0]) * -a[1] / (b[1] - a[1]) + a[0]) yes = !yes;
    });
    return yes;
  }
  /* Metres from a place to the nearest edge of a feature. Inside it counts as 0. */
  function reach(at, f) {
    if (f.kind === 'Marker') return metres(at, f.centre());
    if (f.kind === 'Circle') return Math.max(0, metres(at, f.centre()) - f.radius());
    if (f.kind !== 'LineString' && within(at, f)) return 0;
    var map = flat(at), best = Infinity, near = null, all = sides(f);
    if (!all.length) all = f.rings()[0].map(function (a) { return [a, a]; });
    all.forEach(function (s) {
      var a = map.to(s[0]), b = map.to(s[1]), x = b[0] - a[0], y = b[1] - a[1], long = x * x + y * y;
      var t = long ? Math.min(1, Math.max(0, -(a[0] * x + a[1] * y) / long)) : 0, q = [a[0] + t * x, a[1] + t * y], d = q[0] * q[0] + q[1] * q[1];
      if (d < best) { best = d; near = q; }
    });
    return near ? metres(at, map.from(near)) : 0;
  }
  function cross(s, t, map) {
    var a = map.to(s[0]), b = map.to(s[1]), c = map.to(t[0]), d = map.to(t[1]);
    var side = function (p, q, r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); };
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  }
  function between(f, g, how) {
    if (how === 'centre') return metres(f.centre(), g.centre());
    var round = function (x) { return x.kind === 'Marker' || x.kind === 'Circle'; };
    if (round(g)) return Math.max(0, reach(g.centre(), f) - g.radius());
    if (round(f)) return Math.max(0, reach(f.centre(), g) - f.radius());
    var a = sides(f), b = sides(g), map = flat(f.centre());
    if (a.some(function (s) { return b.some(function (t) { return cross(s, t, map); }); })) return 0;
    var least = function (x, y) { return x.rings().reduce(function (n, r) { return r.reduce(function (m, at) { return Math.min(m, reach(at, y)); }, n); }, Infinity); };
    return Math.min(least(f, g), least(g, f));
  }

  /* ---- one marker or shape ---- */
  var LOOK = {
    title: '', description: '', infobox: true, draggable: false, visible: true, fill: '#c2185b', fillOpacity: 100, stroke: '#4527a0', strokeOpacity: 100, strokeWidth: 3,
    latitude: 0, longitude: 0, radius: 100, points: '', holes: '', north: 0, south: 0, east: 0, west: 0,
    image: '', pinWidth: 30, pinHeight: 40, across: 'center', down: 'bottom'
  };
  function feature(kind, p, emit, id) {
    var last = {}, f = { kind: kind, p: p, id: id || null, name: '', owner: null };
    var spots = kind === 'Marker' || kind === 'Circle' ? ['latitude', 'longitude'] : kind === 'Rectangle' ? ['north', 'south', 'east', 'west'] : [];
    if (id) known[id] = f;
    f.radius = function () { return kind === 'Circle' ? Math.max(0, num(p.radius, 100)) : 0; };
    f.rings = function () {
      if (kind === 'Marker') return [[[p.latitude, p.longitude]]];
      if (kind === 'Rectangle') return [[[p.north, p.west], [p.north, p.east], [p.south, p.east], [p.south, p.west]]];
      if (kind === 'Polygon') return [p.points].concat(p.holes);
      if (kind === 'LineString') return [p.points];
      var out = [], d = f.radius() / 6371000, a = p.latitude * RAD, b = p.longitude * RAD; // a circle on the round Earth
      for (var i = 0; i < 72; i++) {
        var t = -i * 5 * RAD, y = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(t));
        out.push([y / RAD, (b + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(y))) / RAD]);
      }
      return [out];
    };
    f.empty = function () { return (kind === 'LineString' && p.points.length < 2) || (kind === 'Polygon' && p.points.length < 3); };
    f.centre = function () {
      if (spots.length === 2) return [p.latitude, p.longitude];
      if (kind === 'Rectangle') return [(p.north + p.south) / 2, (p.east + p.west) / 2];
      var list = p.points, map, i, sum = 0, x = 0, y = 0;
      if (!list.length) return [0, 0];
      map = flat(list[0]);
      if (kind === 'LineString') { // half way along
        var all = sides(f), long = all.map(function (s) { return metres(s[0], s[1]); }), half = long.reduce(function (n, d) { return n + d; }, 0) / 2;
        for (i = 0; i < all.length; i++) {
          if (half <= long[i] && long[i]) { var k = half / long[i], a = all[i]; return [a[0][0] + (a[1][0] - a[0][0]) * k, a[0][1] + (a[1][1] - a[0][1]) * k]; }
          half -= long[i];
        }
        return list[0].slice();
      }
      sides(f).slice(0, list.length).forEach(function (s) {
        var a = map.to(s[0]), b = map.to(s[1]), c = a[0] * b[1] - b[0] * a[1];
        sum += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c;
      });
      return sum ? map.from([x / sum / 3, y / sum / 3]) : list[0].slice();
    };
    f.shift = function (lat, lon) { // move the whole thing by some degrees
      var by = function (a) { return [a[0] + lat, a[1] + lon]; };
      if (f.rings().some(function (r) { return r.some(function (a) { return Math.abs(a[0] + lat) > 89; }); })) return;
      if (spots.length === 2) { p.latitude = neat(p.latitude + lat); p.longitude = neat(round360(p.longitude + lon)); }
      else if (kind === 'Rectangle') { p.north = neat(p.north + lat); p.south = neat(p.south + lat); p.east = neat(p.east + lon); p.west = neat(p.west + lon); }
      else { p.points = p.points.map(by); if (kind === 'Polygon') p.holes = p.holes.map(function (h) { return h.map(by); }); }
      changed();
    };
    f.moveTo = function (lat, lon) {
      if (!good(lat, lon)) { wrong(); return; }
      var c = f.centre(); f.shift(Number(lat) - c[0], Number(lon) - c[1]);
    };
    /* The settings that say where it is, in the form a project file keeps. */
    f.where = function () {
      var out = {};
      spots.forEach(function (k) { out[k] = p[k]; });
      if (kind === 'LineString' || kind === 'Polygon') out.points = lines(p.points);
      if (kind === 'Polygon') out.holes = p.holes.map(lines).join('\n\n');
      return out;
    };
    f.fire = function (event) { emit(event); for (var g = f.owner; g; g = g.owner) g.heard(f, event); };
    function wrong() { for (var g = f.owner; g; g = g.owner) if (g.wrong) g.wrong(); }
    function changed() {
      spots.forEach(function (k) { last[k] = p[k]; });
      if ('centreLatitude' in p) { var c = f.centre(); p.centreLatitude = neat(c[0]); p.centreLongitude = neat(c[1]); }
      if (f.owner) f.owner.redraw();
    }
    f.set = function (k) {
      if (spots.indexOf(k) >= 0) {
        var lat = k === 'latitude' || k === 'north' || k === 'south';
        if (good(lat ? p[k] : 0, lat ? 0 : p[k])) p[k] = Number(p[k]);
        else { p[k] = k in last ? last[k] : 0; wrong(); }
      }
      if (k === 'points') p.points = pairs(p.points);
      if (k === 'holes') p.holes = holes(p.holes);
      if (ready()) changed();
    };
    function ready() { return spots.every(function (k) { return typeof p[k] === 'number'; }) && (!('points' in p) || Array.isArray(p.points)) && (kind !== 'Polygon' || Array.isArray(p.holes)); }
    f.call = {
      moveTo: function (lat, lon) { f.moveTo(lat, lon); },
      distanceTo: function (lat, lon, how) { place(lat, lon); lat = [Number(lat), Number(lon)]; return cents(how === 'centre' ? metres(lat, f.centre()) : reach(lat, f)); },
      distanceToShape: function (other, how) { return cents(between(f, find(other), how)); },
      bearingTo: function (lat, lon) { place(lat, lon); return bearing(f.centre(), [Number(lat), Number(lon)]); },
      bearingToShape: function (other) { return bearing(f.centre(), find(other).centre()); },
      showInfo: function () { talk(true); }, hideInfo: function () { talk(false); }
    };
    function talk(on) { for (var g = f.owner; g; g = g.owner) if (g.talk) g.talk(f, on); }
    return f;
  }
  function find(id) { if (!known[id]) throw new Error('A block points to a part that no longer exists.'); return known[id]; }
  function place(lat, lon) { if (!good(lat, lon)) throw new Error('Latitude must be from -90 to 90, and longitude from -180 to 180.'); }

  /* The part for one marker or shape. */
  function shape(kind) {
    return function (p, emit, host, id) {
      var f = feature(kind, p, emit, id);
      return { feature: f, apply: f.set, call: f.call };
    };
  }
  /* A marker or shape that is not a part: it was loaded, or made by a block. */
  function extra(kind, props) {
    var p = Object.assign({}, LOOK, props), f = feature(kind, p, function () {});
    Object.keys(p).forEach(f.set);
    f.made = true;
    return f;
  }

  /* ---- GeoJSON ---- */
  function fromGeo(data) {
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { throw new Error('This is not GeoJSON.'); } }
    var out = [];
    var turn = function (list) { return (Array.isArray(list) ? list : []).filter(function (a) { return Array.isArray(a) && good(a[1], a[0]); }).map(function (a) { return [a[1], a[0]]; }); };
    var ring = function (list) { var r = turn(list), a = r[0], b = r[r.length - 1]; if (r.length > 1 && a[0] === b[0] && a[1] === b[1]) r.pop(); return r; };
    function look(q) {
      var o = {}, from = { title: q.title || q.name, description: q.description, stroke: q.stroke, fill: q['marker-color'] || q.fill, image: q.image };
      Object.keys(from).forEach(function (k) { if (from[k] !== undefined && from[k] !== null) o[k] = str(from[k]); });
      if (isFinite(q['stroke-width'])) o.strokeWidth = Number(q['stroke-width']);
      if (isFinite(q['stroke-opacity'])) o.strokeOpacity = q['stroke-opacity'] * 100;
      if (isFinite(q['fill-opacity'])) o.fillOpacity = q['fill-opacity'] * 100;
      ['infobox', 'draggable', 'visible'].forEach(function (k) { if (typeof q[k] === 'boolean') o[k] = q[k]; });
      return o;
    }
    function add(kind, q, props) {
      if (out.length >= 5000) throw new Error('This has more than 5000 shapes, which is too many.');
      var f = extra(kind, Object.assign(look(q), props));
      f.name = str(q.name || q.title) || kind; if (!f.empty()) out.push(f);
    }
    function shapeOf(g, q) {
      var c = g && g.coordinates;
      if (!g) return;
      if (g.type === 'GeometryCollection') (g.geometries || []).forEach(function (x) { shapeOf(x, q); });
      if (g.type === 'Point' || g.type === 'MultiPoint') turn(g.type === 'Point' ? [c] : c).forEach(function (a) {
        if (g.type === 'Point' && q.radius > 0) add('Circle', q, { latitude: a[0], longitude: a[1], radius: Number(q.radius) });
        else add('Marker', q, { latitude: a[0], longitude: a[1] });
      });
      if (g.type === 'LineString' || g.type === 'MultiLineString') (g.type === 'LineString' ? [c] : c).forEach(function (l) { add('LineString', q, { points: turn(l) }); });
      if (g.type === 'Polygon' || g.type === 'MultiPolygon') (g.type === 'Polygon' ? [c] : c).forEach(function (l) {
        add('Polygon', Object.assign({ 'fill-opacity': 0.4 }, q), { points: ring(l[0]), holes: l.slice(1).map(ring) });
      });
    }
    var list = data && data.type === 'FeatureCollection' ? data.features : data && data.type === 'Feature' ? [data] : data && data.type ? [{ geometry: data }] : null;
    if (!Array.isArray(list)) throw new Error('This is not GeoJSON.');
    list.forEach(function (x) { if (x) shapeOf(x.geometry, x.properties || {}); });
    return out;
  }
  function geometry(f) {
    var turn = function (a) { return [neat(a[1]), neat(a[0])]; };
    if (f.kind === 'Marker') return { type: 'Point', coordinates: turn(f.centre()) };
    if (f.kind === 'LineString') return { type: 'LineString', coordinates: f.p.points.map(turn) };
    return { type: 'Polygon', coordinates: f.rings().map(function (r) { return r.concat([r[0]]).map(turn); }) };
  }
  function toGeo(list) {
    return JSON.stringify({ type: 'FeatureCollection', features: list.map(function (f) {
      var p = f.p, q = { name: f.name, title: str(p.title), description: str(p.description), infobox: !!p.infobox, draggable: !!p.draggable, visible: !!p.visible,
        stroke: p.stroke, 'stroke-width': num(p.strokeWidth, 3), 'stroke-opacity': num(p.strokeOpacity, 100) / 100 };
      if (f.kind !== 'LineString') { q[f.kind === 'Marker' ? 'marker-color' : 'fill'] = p.fill; q['fill-opacity'] = num(p.fillOpacity, 100) / 100; }
      if (f.kind === 'Marker' && p.image) q.image = p.image;
      if (f.kind === 'Circle') q.radius = f.radius(); // GeoJSON has no circles, so it is a point with a radius
      return { type: 'Feature', properties: q, geometry: f.kind === 'Circle' ? { type: 'Point', coordinates: [neat(p.longitude), neat(p.latitude)] } : geometry(f) };
    }) });
  }

  /* ---- things that hold features ---- */
  function group(p, emit, id) {
    var parts = [], made = [], turn = 0; // parts are placed in the builder; made ones are loaded or added by blocks
    var g = { id: id || null, owner: null, p: p };
    g.redraw = function () { if (g.owner) g.owner.redraw(); };
    g.heard = function (f, event) {
      p.feature = f.name; p.featureTitle = str(f.p.title); p.featureKind = f.kind;
      emit('feature' + event);
    };
    g.join = function (x) { x.owner = g; parts.push(x); g.redraw(); };
    g.clear = function () { parts.forEach(function (x) { x.owner = null; }); parts = []; };
    g.add = function (list, instead) {
      if (instead) made = [];
      made = made.concat(list); list.forEach(function (f) { f.owner = g; }); g.redraw();
    };
    g.drop = function (f) { made = made.filter(function (x) { return x !== f; }); f.owner = null; g.redraw(); };
    /* Every feature, in drawing order. shown: leave out the hidden ones. */
    g.all = function (shown) {
      return parts.concat(made).reduce(function (out, x) {
        if (shown && !x.p.visible) return out;
        return out.concat(x.all ? x.all(shown) : [x]);
      }, []);
    };
    g.fail = function (words) { p.problem = words; emit('fail'); };
    g.take = function (text, instead) { // text or data in GeoJSON
      var list;
      try { list = fromGeo(text); } catch (e) { g.fail(e.message); return; }
      g.add(list, instead); p.loaded = list.length; p.problem = ''; emit('loaded');
    };
    g.load = function (url, instead) {
      var mine = ++turn;
      if (!/^https?:\/\//i.test(str(url))) { g.fail('A map file link must start with https://'); return; }
      fetch(str(url), { credentials: 'omit', signal: AbortSignal.timeout(20000) }).then(function (r) {
        if (!r.ok) throw new Error('The map file could not be opened. The website answered ' + r.status + '.');
        return r.text();
      }).then(function (text) { if (!instead || mine === turn) g.take(text, instead); }, function (e) {
        if (!instead || mine === turn) g.fail(/^The map file/.test(e.message) ? e.message : 'The map file could not be opened. The website may not allow it.');
      });
    };
    g.stop = function () { turn++; made = []; };
    return g;
  }

  function collection(p, emit, host, id) {
    var g = group(p, emit, id), timer = null, began = false;
    return { feature: g, box: g, apply: function (k) {
      if (k === 'visible') g.redraw();
      if (k !== 'source' && k !== 'geojson') return;
      clearTimeout(timer); // wait, so that "when it loads" blocks are ready, and typing is finished
      timer = setTimeout(function () {
        if (k === 'geojson' ? str(p.geojson).trim() : !str(p.source).trim() && str(p.geojson).trim()) g.take(p.geojson, true);
        else if (str(p.source).trim()) g.load(str(p.source).trim(), true);
        else if (began) g.add([], true);
        began = true;
      }, host.design ? 500 : 0);
    }, call: { load: function (url) { clearTimeout(timer); g.load(url, true); } }, stop: function () { clearTimeout(timer); g.stop(); } };
  }

  /* ---- the map ---- */
  var lib = null, styles = {};
  function library() {
    if (lib) return lib;
    lib = SupertechMapLibrary();
    var s = make('style'); s.textContent = lib.css; document.head.append(s);
    return lib;
  }
  function json(url) { // map styles, kept so that a second map does not ask again
    styles[url] = styles[url] || fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(20000) }).then(function (r) {
      if (!r.ok) throw new Error('no style');
      return r.json();
    });
    styles[url].catch(function () { delete styles[url]; });
    return styles[url];
  }
  function picture(url, credit, most, size) {
    return { version: 8, sources: { base: { type: 'raster', tiles: [url], tileSize: size || 256, maxzoom: most, attribution: credit } }, layers: [{ id: 'base', type: 'raster', source: 'base' }] };
  }
  function plain(text) { return str(text).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function hilly(style) {
    style = JSON.parse(JSON.stringify(style));
    style.sources['pt-hills'] = { type: 'raster-dem', tiles: [HILLS], encoding: 'terrarium', tileSize: 256, maxzoom: 14,
      attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank">Terrain: Mapzen and others</a>' };
    var i = style.layers.findIndex(function (l) { return /^(water|waterway|transportation|building)$/.test(l['source-layer']); });
    style.layers.splice(i < 0 ? style.layers.length : i, 0, { id: 'pt-hills', type: 'hillshade', source: 'pt-hills', paint: { 'hillshade-exaggeration': 0.7, 'hillshade-shadow-color': '#4a4a5a' } });
    return style;
  }

  function mapPart(p, emit, host, id) {
    var el = make('div', 'pt-map'), pane = make('div', 'pt-pane'), note = make('div', 'pt-map-note'), g = group(p, emit, id);
    var map = null, dead = false, open = false, ready = false, turn = 0, timer = null, keys = [], pins = [], controls = [], info = null, infoOf = null;
    var hand = null, me = null, noMe = null, was = '', design = host.design, chosen = !design, last = { latitude: 0, longitude: 0 };
    note.setAttribute('role', 'status'); el.append(pane, note);
    el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Map');
    g.redraw = function () { p.names = g.all().map(function (f) { return f.name; }); if (!timer) timer = setTimeout(draw, 0); };
    g.wrong = function () { p.problem = 'Latitude must be from -90 to 90, and longitude from -180 to 180.'; emit('invalid'); };

    /* p.zoom counts like App Inventor and most maps. MapLibre's count is one lower. */
    function view() { return { center: [p.longitude, p.latitude], zoom: Math.min(20, Math.max(1, num(p.zoom, 13))) - 1, bearing: num(p.turn, 0) }; }
    function look(slowly) {
      if (!map) return;
      var to = view(), keep = [p.latitude, p.longitude, p.zoom, p.turn]; // stopping an old move changes these
      if (slowly) map.easeTo(Object.assign({ duration: 500 }, to)); else map.jumpTo(to);
      if (slowly) { p.latitude = keep[0]; p.longitude = keep[1]; p.zoom = keep[2]; p.turn = keep[3]; }
    }
    function moved(e) {
      var c = map.getCenter().wrap(), b = map.getBounds(), z = cents(map.getZoom() + 1);
      p.latitude = last.latitude = neat(c.lat); p.longitude = last.longitude = neat(c.lng); p.turn = cents(map.getBearing());
      p.north = neat(b.getNorth()); p.south = neat(b.getSouth()); p.east = neat(round360(b.getEast())); p.west = neat(round360(b.getWest()));
      var zoomed = z !== p.seenZoom; p.zoom = p.seenZoom = z;
      var now = [p.latitude, p.longitude, z, p.turn, p.north, p.west].join();
      if (now === was) return;
      var first = !was; was = now;
      if (design) { if (e && e.originalEvent) design.moved(id, { latitude: p.latitude, longitude: p.longitude, zoom: z, turn: p.turn }); return; }
      if (first || !open) return;
      if (zoomed) emit('zoom');
      emit('move');
    }

    /* ---- drawing ---- */
    function data() {
      keys = [];
      return { type: 'FeatureCollection', features: g.all(true).filter(function (f) { return f.kind !== 'Marker' && !f.empty(); }).map(function (f) {
        var q = f.p, share = function (v) { return Math.min(100, Math.max(0, num(v, 100))) / 100; };
        return { type: 'Feature', geometry: geometry(f), properties: { key: keys.push(f) - 1, fill: str(q.fill), fillOpacity: share(q.fillOpacity),
          stroke: str(q.stroke), strokeOpacity: num(q.strokeWidth, 3) > 0 ? share(q.strokeOpacity) : 0, strokeWidth: Math.max(0, num(q.strokeWidth, 3)) } };
      }) };
    }
    /* A map style with our own shapes on top of it. */
    function dress(base) {
      var s = base || { version: 8, sources: {}, layers: [] }, get = function (k) { return ['get', k]; };
      return Object.assign({}, s, { sources: Object.assign({}, s.sources, { 'pt-shapes': { type: 'geojson', data: data(), tolerance: 0.1 } }),
        layers: s.layers.concat([
          { id: 'pt-fill', type: 'fill', source: 'pt-shapes', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['to-color', get('fill'), '#c2185b'], 'fill-opacity': get('fillOpacity'), 'fill-antialias': false } },
          { id: 'pt-line', type: 'line', source: 'pt-shapes', layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: { 'line-color': ['to-color', get('stroke'), '#4527a0'], 'line-opacity': get('strokeOpacity'), 'line-width': get('strokeWidth') } }]) });
    }
    function draw() {
      clearTimeout(timer); timer = null;
      var all = g.all(true), seen = [];
      if (!map) return;
      all.forEach(function (f) { if (f.kind === 'Marker') { pin(f); seen.push(f); } });
      pins = pins.filter(function (f) { if (seen.indexOf(f) >= 0) return true; f.pin.remove(); f.pin = null; return false; });
      var src = map.getSource('pt-shapes'); if (src) src.setData(data());
      if (infoOf && all.indexOf(infoOf) < 0) hideInfo(); else if (infoOf) info.setLngLat(infoOf.centre().slice().reverse());
      // A finger that drags must not scroll the page.
      map.getCanvasContainer().style.touchAction = all.some(canDrag) ? 'none' : '';
    }
    function pin(f) {
      var q = f.p, w = Math.max(4, num(q.pinWidth, 30)), t = Math.max(4, num(q.pinHeight, 40));
      var anchor = [q.down === 'center' ? '' : q.down, q.across === 'center' ? '' : q.across].filter(Boolean).join('-') || 'center';
      var form = JSON.stringify([w, t, anchor, q.image, q.fill, q.fillOpacity, q.stroke, q.strokeOpacity, q.strokeWidth]), at = [q.longitude, q.latitude];
      if (f.pin && f.pinOn !== map) f.pin = null;
      if (f.pin && f.form !== form) { f.pin.remove(); f.pin = null; }
      if (!f.pin) {
        var e = make('div', 'pt-pin'), src = str(q.image);
        e.style.width = w + 'px'; e.style.height = t + 'px'; e.tabIndex = design ? -1 : 0; e.setAttribute('role', 'button');
        if (/^(https?:|data:image\/)/i.test(src)) { var i = make('img'); i.src = src; i.alt = ''; i.draggable = false; e.append(i); }
        else e.append(drop(q));
        e.onkeydown = function (k) { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); k.stopPropagation(); tapped(f); } };
        e.feature = f; f.form = form; f.pinOn = map; f.hangs = { w: w, t: t, x: q.across === 'left' ? w / 2 : q.across === 'right' ? -w / 2 : 0, y: q.down === 'top' ? t / 2 : q.down === 'bottom' ? -t / 2 : 0 };
        f.pin = new lib.Marker({ element: e, anchor: anchor }).setLngLat(at).addTo(map);
      } else f.pin.setLngLat(at);
      if (pins.indexOf(f) < 0) pins.push(f);
      f.pin.getElement().setAttribute('aria-label', str(q.title) || f.name || 'Marker');
    }
    function drop(q) { // the usual map pin
      var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
      s.setAttribute('viewBox', '-1 -1 32 42'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true');
      [['path', { d: 'M15 39C12 31 2 24 2 14a13 13 0 0 1 26 0c0 10-10 17-13 25z', fill: q.fill, 'fill-opacity': num(q.fillOpacity, 100) / 100, stroke: q.stroke, 'stroke-opacity': num(q.strokeOpacity, 100) / 100, 'stroke-width': Math.max(0, num(q.strokeWidth, 2)) }],
        ['circle', { cx: 15, cy: 14, r: 5, fill: '#fff', 'fill-opacity': num(q.fillOpacity, 100) / 100 }]].forEach(function (x) {
        var e = document.createElementNS(ns, x[0]); Object.keys(x[1]).forEach(function (k) { e.setAttribute(k, x[1][k]); }); s.append(e);
      });
      return s;
    }
    function hideInfo() { var i = info; info = infoOf = null; if (i) i.remove(); }
    g.talk = function (f, on) {
      if (!on) { if (infoOf === f) hideInfo(); return; }
      if (timer) draw(); // it may have been added a moment ago
      if (!map || !f.p.visible || !(str(f.p.title) || str(f.p.description))) return;
      hideInfo();
      var box = make('div', 'pt-info'), t = make('strong'), d = make('span'), k = f.kind === 'Marker' && f.hangs, by = 0;
      t.textContent = str(f.p.title); d.textContent = str(f.p.description); box.append(t, d);
      if (k) by = { center: [k.x, k.y], top: [k.x, k.y + k.t / 2], bottom: [k.x, k.y - k.t / 2], left: [k.x + k.w / 2, k.y], right: [k.x - k.w / 2, k.y] };
      if (k) ['top', 'bottom'].forEach(function (v) { by[v + '-left'] = by[v + '-right'] = by[v]; });
      infoOf = f; info = new lib.Popup({ closeOnClick: false, maxWidth: '230px', offset: by, focusAfterOpen: false }).setLngLat(f.centre().slice().reverse()).setDOMContent(box).addTo(map);
      var mine = info; mine.on('close', function () { if (info === mine) info = infoOf = null; });
    };

    /* ---- fingers and mouse ---- */
    function canDrag(f) { return design ? chosen && !!f.id : !!f.p.draggable; }
    function spot(x, y) { var r = map.getCanvasContainer().getBoundingClientRect(); return map.unproject([x - r.left, y - r.top]).wrap(); }
    function hit(e) {
      var n = e.target.closest && e.target.closest('.pt-pin');
      if (n) return n.feature;
      if (!map.getLayer('pt-fill')) return null;
      var r = map.getCanvasContainer().getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, near = e.pointerType === 'mouse' ? 4 : 10;
      var got = map.queryRenderedFeatures([x, y], { layers: ['pt-line', 'pt-fill'] })[0] || map.queryRenderedFeatures([[x - near, y - near], [x + near, y + near]], { layers: ['pt-line'] })[0];
      return got ? keys[got.properties.key] || null : null;
    }
    function touched(at) { p.tapLatitude = neat(at.lat); p.tapLongitude = neat(at.lng); }
    function tapped(f, at) {
      if (design) return;
      if (!f) { hideInfo(); touched(at); emit('tap'); return; }
      if (f.p.infobox) g.talk(f, infoOf !== f); else hideInfo();
      f.fire('tap');
    }
    function down(e) {
      if (hand && !hand.up) letGo();
      if (e.button || !e.isPrimary) return;
      var f = hit(e), at = spot(e.clientX, e.clientY);
      hand = { f: f, x: e.clientX, y: e.clientY, at: at, id: e.pointerId, drag: !!f && canDrag(f) };
      if (hand.drag) map.dragPan.disable();
      if (!design) hand.wait = setTimeout(function () {
        if (!hand || hand.moved) return;
        hand.held = true;
        if (f) f.fire('hold'); else { touched(at); emit('longtap'); }
      }, 600);
    }
    function move(e) {
      if (!hand || hand.up || e.pointerId !== hand.id) return;
      if (!hand.moved && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 5) return;
      var first = !hand.moved, at;
      hand.moved = true; clearTimeout(hand.wait);
      if (!hand.drag) return;
      at = spot(e.clientX, e.clientY);
      if (first) hand.f.fire('start');
      if (!hand) return;
      hand.f.shift(at.lat - hand.at.lat, round360(at.lng - hand.at.lng)); hand.at = at;
      hand.f.fire('drag');
    }
    function up(e) { if (hand && !hand.up && e.pointerId === hand.id) letGo(); }
    function letGo() {
      var h = hand; h.up = true; clearTimeout(h.wait);
      if (!h.drag) return;
      hands();
      if (!h.moved) return;
      if (design) design.moved(h.f.id, h.f.where());
      h.f.fire('stop');
    }
    function click(e) {
      var h = hand; if (!h || h.moved || h.held) { if (design && h && h.moved) e.stopPropagation(); return; }
      if (design) { if (h.f) { e.stopPropagation(); design.pick(h.f.id || h.f.owner.id); } return; }
      tapped(h.f, h.at);
    }

    /* ---- settings ---- */
    function hands() { // what fingers may do
      if (!map) return;
      var on = function (what, yes) { what[yes ? 'enable' : 'disable'](); }, pan = chosen && (design || p.pan), zoom = chosen && (design || p.pinch), spin = chosen && p.spin;
      on(map.dragPan, pan); on(map.scrollZoom, zoom); on(map.doubleClickZoom, zoom); on(map.dragRotate, spin); on(map.keyboard, pan && zoom && !design);
      on(map.touchZoomRotate, zoom);
      if (spin) { map.touchZoomRotate.enableRotation(); map.keyboard.enableRotation(); } else { map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); }
    }
    function buttons() {
      if (!map) return;
      controls.forEach(function (c) { map.removeControl(c); }); controls = [];
      if (p.zoomButtons || p.compass) controls.push(new lib.NavigationControl({ showZoom: !!p.zoomButtons, showCompass: !!p.compass }));
      if (p.scale) controls.push(new lib.ScaleControl({ unit: p.units === 'imperial' ? 'imperial' : 'metric', maxWidth: 80 }));
      controls.forEach(function (c, i) { map.addControl(c, i || !(p.zoomButtons || p.compass) ? 'top-left' : 'top-right'); });
    }
    function broken(words) { note.textContent = words; p.problem = words; emit('fail'); }
    function began() { if (ready || dead) return; ready = true; moved(); open = true; emit('ready'); }
    function paint() { // choose the pictures under the shapes
      if (!map) return;
      var mine = ++turn, link = str(p.link).trim(), kind = p.kind, get;
      note.textContent = '';
      if (kind === 'aerial') get = Promise.resolve(picture(SKY, '<a href="https://s2maps.eu" target="_blank">Sentinel-2 cloudless</a> by <a href="https://eox.at" target="_blank">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017)', 14));
      else if (kind === 'custom' && !/^https:\/\//i.test(link)) get = Promise.reject(new Error('Add the link for your own map. It starts with https://'));
      else if (kind === 'custom' && /\{z\}/.test(link)) get = Promise.resolve(picture(link.replace('{s}', 'a'), plain(p.credit), 19));
      else get = json(kind === 'custom' ? link : ROADS).then(function (s) { if (!s || !Array.isArray(s.layers)) throw new Error('no style'); return kind === 'terrain' ? hilly(s) : s; });
      get.then(function (s) {
        if (dead || mine !== turn) return;
        map.setStyle(dress(s), { diff: false });
        map.once('idle', began); setTimeout(began, 4000); // a slow connection must not hold the app back
      }).catch(function (e) {
        if (dead || mine !== turn) return;
        broken(/^Add/.test(e.message) ? e.message : 'The map pictures could not be loaded. Check the internet connection.'); began();
      });
    }
    function person() { // the blue dot
      if (noMe) noMe(); noMe = null;
      if (me) me.remove(); me = null;
      if (!p.user || design || !map || !host.sense) return;
      noMe = host.sense('place', { follow: true }, function (d) {
        if (dead || !p.user) return;
        if (d.problem) { p.problem = d.problem; emit('fail'); return; }
        p.userLatitude = neat(d.latitude); p.userLongitude = neat(d.longitude);
        if (!me) { var e = make('div', 'pt-me'); e.setAttribute('aria-label', 'You are here'); me = new lib.Marker({ element: e }); }
        me.setLngLat([d.longitude, d.latitude]).addTo(map);
      });
    }

    function begin() {
      if (dead) return;
      if (typeof SupertechMapLibrary !== 'function') { // still on its way
        if (document.readyState === 'complete') broken('The map could not be loaded.'); else addEventListener('load', begin, { once: true });
        return;
      }
      try {
        library();
        map = new lib.Map(Object.assign({ container: pane, style: dress(null), attributionControl: false, maxPitch: 0, pitchWithRotate: false, boxZoom: false, minZoom: 0, maxZoom: 19, clickTolerance: 5 }, view()));
      } catch (e) { map = null; pane.textContent = ''; broken('This device cannot show maps. It needs WebGL.'); return; }
      map.on('error', function () { /* one missing picture is not worth stopping for */ });
      map.on('style.load', draw); map.on('moveend', moved);
      map.addControl(new lib.AttributionControl({ compact: true }), 'bottom-right');
      var c = map.getCanvasContainer();
      c.addEventListener('pointerdown', down, true); c.addEventListener('click', click);
      c.addEventListener('dblclick', function (e) { if (!design && hand && !hand.f) { touched(spot(e.clientX, e.clientY)); emit('doubletap'); } });
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
      hands(); buttons(); paint(); person(); draw();
    }
    var soon = setTimeout(begin, 0);

    g.at = function (x, y) { if (!map) return null; var a = spot(x, y); return { latitude: neat(a.lat), longitude: neat(a.lng) }; };
    g.choose = function (yes) { if (chosen !== yes) { chosen = yes; hands(); } };

    function named(name) {
      var all = g.all(), want = str(name), f = all.find(function (x) { return x.name === want; }) || all.find(function (x) { return str(x.p.title) === want; });
      if (!f) throw new Error('Nothing on the map is called “' + want + '”.');
      return f;
    }
    var calls = {
      panTo: function (lat, lon, zoom) {
        if (!good(lat, lon)) { g.wrong(); return; }
        p.latitude = Number(lat); p.longitude = Number(lon); p.zoom = num(zoom, p.zoom); look(true);
      },
      fit: function () {
        var all = g.all(true).filter(function (f) { return !f.empty(); });
        if (!map || !all.length) return;
        var b = new lib.LngLatBounds();
        all.forEach(function (f) { f.rings()[0].forEach(function (a) { b.extend([a[1], a[0]]); }); });
        map.fitBounds(b, { padding: { top: 50, bottom: 30, left: 30, right: 30 }, maxZoom: 15, duration: 500, bearing: num(p.turn, 0) });
      },
      addMarker: function (lat, lon, name) {
        if (!good(lat, lon)) { g.wrong(); return; }
        var f = extra('Marker', { latitude: lat, longitude: lon, title: str(name), strokeWidth: 2 }), base = str(name) || 'Marker', n = 2, names = g.all().map(function (x) { return x.name; });
        f.name = base; while (names.indexOf(f.name) >= 0) f.name = base + ' ' + n++;
        g.add([f]); p.feature = f.name;
      },
      change: function (name, key, value) { var f = named(name); f.p[key] = value; f.set(key); if (f.owner) g.redraw(); },
      read: function (name, key) { return named(name).p[key]; },
      forget: function (name) {
        var f = named(name);
        if (!f.made) throw new Error('“' + name + '” is a part. Set its “visible” to false instead.');
        f.owner.drop(f);
      },
      load: function (url) { g.load(url); },
      fromText: function (text) { g.take(text); },
      text: function () { return toGeo(g.all()); },
      save: function (name) { if (host.file) host.file((str(name).replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'map') + '.geojson', toGeo(g.all())); }
    };
    return { el: el, box: g, call: calls, apply: function (k, v) {
      if (k === 'height') el.style.height = Math.max(60, num(v, 300)) + 'px';
      if (k === 'latitude' || k === 'longitude') {
        if (good(k === 'latitude' ? v : 0, k === 'longitude' ? v : 0)) { p[k] = last[k] = Number(v); look(); } else { p[k] = last[k]; g.wrong(); }
      }
      if (k === 'zoom' || k === 'turn') look();
      if (k === 'kind' || k === 'link' || k === 'credit') { if (k === 'kind' || p.kind === 'custom') paint(); }
      if (k === 'pan' || k === 'pinch' || k === 'spin') hands();
      if (k === 'compass' || k === 'scale' || k === 'zoomButtons' || k === 'units') buttons();
      if (k === 'user') person();
    }, stop: function () {
      dead = true; clearTimeout(soon); clearTimeout(timer); g.stop();
      if (hand) clearTimeout(hand.wait); hand = null;
      if (noMe) noMe(); noMe = null;
      removeEventListener('load', begin); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      pins.forEach(function (f) { f.pin = null; }); if (map) map.remove(); map = null;
    } };
  }

  /* ---- directions ---- */
  function navigation(p, emit) {
    var turn = 0, ways = { walk: 'foot-walking', drive: 'driving-car', cycle: 'cycling-regular', wheelchair: 'wheelchair' };
    function go() {
      var mine = ++turn, key = str(p.key).trim(), way = ways[p.way] || (Object.keys(ways).some(function (k) { return ways[k] === p.way; }) ? p.way : 'foot-walking');
      function fail(words) { if (mine === turn) { p.problem = words; emit('fail'); } }
      if (!key) { tool.error('Directions need a key. Select the Navigation part and add one in its settings.'); return; }
      if (!good(p.startLatitude, p.startLongitude) || !good(p.endLatitude, p.endLongitude)) { fail('The start or the end is not a real place.'); return; }
      fetch('https://api.heigit.org/openrouteservice/v2/directions/' + way + '/geojson', {
        method: 'POST', credentials: 'omit', signal: AbortSignal.timeout(20000), headers: { Authorization: key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ coordinates: [[Number(p.startLongitude), Number(p.startLatitude)], [Number(p.endLongitude), Number(p.endLatitude)]], language: str(p.language) || 'en' })
      }).then(function (r) { return r.text().then(function (text) {
        if (mine !== turn) return;
        p.answer = text;
        if (r.status === 401 || r.status === 403) { fail('The key for directions did not work.'); return; }
        if (r.status === 429) { fail('The key has been used too many times. Try again later.'); return; }
        var all; try { all = JSON.parse(text); } catch (e) { all = {}; }
        var way = all.features && all.features[0], q = way && way.properties || {};
        if (!r.ok || !way) { fail(r.status === 404 || r.status === 400 ? 'No route was found between these places.' : 'The directions service did not answer.'); return; }
        p.points = way.geometry.coordinates.map(function (a) { return [a[1], a[0]]; });
        p.steps = (q.segments || []).reduce(function (out, s) { return out.concat((s.steps || []).map(function (x) { return str(x.instruction); })); }, []);
        p.distance = cents(num(q.summary && q.summary.distance, 0)); p.seconds = cents(num(q.summary && q.summary.duration, 0)); p.problem = '';
        emit('found');
      }); }).catch(function () { fail('The directions service did not answer.'); });
    }
    return { apply: function () {}, stop: function () { turn++; }, call: { go: go, route: function (a, b, c, d) {
      p.startLatitude = a; p.startLongitude = b; p.endLatitude = c; p.endLongitude = d; go();
    } } };
  }

  return { css: CSS, parts: {
    Map: mapPart, FeatureCollection: collection, Marker: shape('Marker'), Circle: shape('Circle'), LineString: shape('LineString'),
    Polygon: shape('Polygon'), Rectangle: shape('Rectangle'), Navigation: navigation
  } };
}
