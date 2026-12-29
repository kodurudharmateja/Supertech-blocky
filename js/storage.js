/*
 * storage.js - files, tables, web databases and Google Sheets.
 *
 * It works like charts.js: runtime.js calls SupertechStorage() and adds what it returns to its
 * own parts, and an app that uses these parts gets a copy of this function. So: do not use
 * anything from outside it.
 *
 * CloudDB and FirebaseDB are the same thing: a Firebase Realtime Database that belongs to the
 * app maker. It is used through its web address, with no extra library.
 *   Where      <database address>/<project name>/<tag>.json
 *   A value    is kept as JSON text, so words, numbers and records come back unchanged.
 *   A list     is kept with one child for each item. Firebase makes the names of the children, and
 *              they sort by time, so two phones can add to a list at the same moment.
 * With no address, Play keeps a practice database in the builder, and an exported app says what is missing.
 */
function SupertechStorage(tool) {
  var str = tool.str, num = tool.num, shelf = tool.shelf;
  var ITEM = /^-[\w-]{8,}$/, LOCK = '%lock'; // no tag can be called this, because % in a tag becomes %25

  function chain(over, problem) { // one thing at a time, so "save" then "get" gives what was saved
    var last = Promise.resolve();
    return function (job) { last = last.then(function () { return over() ? null : job(); }).catch(function (e) { if (!over()) problem(e); }); };
  }
  function late(ms) { return window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined; }
  function offline(e) { return e && (e.name === 'TypeError' || e.name === 'TimeoutError' || e.name === 'AbortError'); }
  function web(url) { return /^https?:\/\/[^\s/]/i.test(url); }
  function parse(text) { try { return JSON.parse(text); } catch (e) { return text; } }
  function json(v) { return JSON.stringify(v === undefined ? '' : v); }

  /* ---- a web database ---- */
  function firebase(p) {
    var bucket = function () { return encodeURIComponent(safe(str(p.bucket).trim() || 'app')); };
    // Firebase does not allow . $ # [ ] / in a name, so they become %2E and so on.
    function safe(name) { return name.replace(/[.$#[\]/%\x00-\x1f\x7f]/g, function (c) { return '%' + ('0' + c.charCodeAt(0).toString(16)).slice(-2).toUpperCase(); }); }
    function plain(name) { try { return decodeURIComponent(name); } catch (e) { return name; } }
    function link(rest, more) {
      var q = (str(p.token).trim() ? ['auth=' + encodeURIComponent(str(p.token).trim())] : []).concat(more || []);
      return str(p.url).trim().replace(/[?#].*$/, '').replace(/(\.json)?\/*$/, '') + '/' + bucket() + rest + '.json' + (q.length ? '?' + q.join('&') : '');
    }
    function at(tag) { tag = str(tag); if (!tag) throw new Error('A tag cannot be empty.'); return '/' + encodeURIComponent(safe(tag)); }
    function ask(how, rest, body, headers, more) {
      return fetch(link(rest, more), { method: how, body: body === undefined ? undefined : json(body), headers: headers || {}, signal: late(20000) }).then(function (r) {
        return r.text().then(function (text) {
          var got = parse(text);
          if (r.ok || r.status === 412) return { status: r.status, value: got === '' ? null : got };
          var why = str(got && got.error);
          if (r.status === 401 || r.status === 403) throw new Error('The database did not allow this. Check its rules in the Firebase console.' + (why ? ' It said: ' + why : ''));
          if (r.status === 404) throw new Error('There is no database at that address. Copy the address from the Firebase console.');
          throw new Error('The database answered with a problem: ' + (why || r.status));
        });
      });
    }
    function names(o) { return Object.keys(o).sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }); }
    function isList(raw) { return !!raw && typeof raw === 'object' && !Array.isArray(raw) && names(raw).length > 0 && names(raw).every(function (k) { return ITEM.test(k); }); }
    function read(raw) { // what a value in the database means. undefined when there is nothing
      if (raw === null || raw === undefined) return undefined;
      if (typeof raw === 'string') return parse(raw);
      return isList(raw) ? names(raw).map(function (k) { return read(raw[k]); }) : raw;
    }
    function write(v) {
      if (!Array.isArray(v) || !v.length) return json(v);
      var o = {}; v.forEach(function (x, i) { o['-0' + ('00000000' + i).slice(-9)] = json(x); }); // before every name that Firebase makes
      return o;
    }
    return {
      get: function (tag) { return ask('GET', at(tag)).then(function (r) { return read(r.value); }); },
      put: function (tag, v) { return ask('PUT', at(tag), write(v)); },
      remove: function (tag) { return ask('DELETE', at(tag)); },
      tags: function () { return ask('GET', '', undefined, null, ['shallow=true']).then(function (r) { return r.value && typeof r.value === 'object' ? names(r.value).filter(function (k) { return k !== LOCK; }).map(plain) : []; }); },
      append: function (tag, item) {
        var where = at(tag);
        return ask('GET', where).then(function (r) {
          var raw = r.value, v = read(raw);
          if (v !== undefined && !Array.isArray(v)) throw new Error('"' + str(tag) + '" is not a list, so nothing can be added to it.');
          if (raw !== null && !isList(raw) && v.length) return ask('PUT', where, write(v)); // a list that another program made
        }).then(function () { return ask('POST', where, json(item)); });
      },
      /*
       * Take the first item. A phone first writes a lock with the item's name, and Firebase lets only
       * one phone do that ("if-match: null_etag" means "only if nothing is there"). The others try the next item.
       */
      first: function (tag) {
        var where = at(tag), tries = 0, busy = {};
        return (function again() {
          return ask('GET', where).then(function (r) {
            var raw = r.value, v = read(raw);
            if (v === undefined) return undefined;
            if (!Array.isArray(v)) throw new Error('"' + str(tag) + '" is not a list.');
            if (!v.length) return undefined;
            if (!isList(raw)) return ask('PUT', where, write(v)).then(again); // a list that another program made
            var key = names(raw).find(function (k) { return !busy[k]; });
            if (!key || ++tries > 50) return undefined; // other phones are taking all that is left
            var lock = '/' + encodeURIComponent(LOCK) + where + '/' + key, child = where + '/' + key;
            return ask('PUT', lock, Date.now(), { 'if-match': 'null_etag' }).then(function (got) {
              if (got.status === 412) { busy[key] = true; return again(); }
              return ask('GET', child).then(function (one) { // it may be gone since the list was read
                return (one.value === null ? Promise.resolve() : ask('DELETE', child)).then(function () { return ask('DELETE', lock); })
                  .then(function () { return one.value === null ? again() : read(one.value); });
              });
            });
          });
        })();
      },
      /* Tells about every change: tell(tag, value), with undefined for a tag that is gone. */
      watch: function (tell, state) {
        var copy = null, es = new EventSource(link(''));
        function put(path, value) {
          var keys = path.split('/').filter(Boolean), was = copy || {}, now = JSON.parse(json(was));
          if (!keys.length) now = value && typeof value === 'object' ? value : {};
          else {
            var o = now;
            keys.slice(0, -1).forEach(function (k) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; });
            if (value === null) delete o[keys[keys.length - 1]]; else o[keys[keys.length - 1]] = value;
            if (now[keys[0]] && typeof now[keys[0]] === 'object' && !Object.keys(now[keys[0]]).length) delete now[keys[0]];
          }
          return [was, now];
        }
        function news(pair) {
          var first = copy === null; copy = pair[1]; if (first) return; // what was there already is not news
          names(Object.assign({}, pair[0], pair[1])).forEach(function (k) { if (k !== LOCK && json(pair[0][k]) !== json(pair[1][k])) tell(plain(k), read(pair[1][k])); });
        }
        es.addEventListener('put', function (e) { var d = JSON.parse(e.data); news(put(d.path, d.data)); });
        es.addEventListener('patch', function (e) {
          var d = JSON.parse(e.data); Object.keys(d.data || {}).forEach(function (k) { news(put(d.path + '/' + k, d.data[k])); });
        });
        es.onopen = function () { state(true); };
        es.onerror = function () { state(false, es.readyState === 2 ? 'The app cannot listen for changes. Check the database address and its rules.' : ''); };
        ['cancel', 'auth_revoked'].forEach(function (n) { es.addEventListener(n, function () { es.close(); state(false, 'The database stopped sending changes. Check its rules and the token.'); }); });
        return function () { es.close(); };
      }
    };
  }
  /* The same, kept in the builder, for trying an app before there is a database. */
  function practice(host, p) {
    var box = shelf(host, 'cloud', str(p.bucket)), heard = null;
    function set(tag, v) { tag = str(tag); if (!tag) throw new Error('A tag cannot be empty.'); if (v === undefined) box.remove(tag); else if (!box.set(tag, JSON.parse(json(v)))) throw new Error('The practice database is full.'); if (heard) heard(tag, v); }
    function listOf(tag) { var v = box.get(str(tag)); if (v === undefined) return []; if (!Array.isArray(v)) throw new Error('"' + str(tag) + '" is not a list.'); return v.slice(); }
    var soon = function (fn) { return function (a, b) { return Promise.resolve().then(function () { return fn(a, b); }); }; };
    return {
      get: soon(function (tag) { return box.get(str(tag)); }), put: soon(set), remove: soon(function (tag) { set(tag); }), tags: soon(box.names),
      append: soon(function (tag, item) { set(tag, listOf(tag).concat([item])); }),
      first: soon(function (tag) { var all = listOf(tag), one = all.shift(); if (one !== undefined) set(tag, all); return one; }),
      watch: function (tell, state) { heard = tell; state(true); return function () { heard = null; }; }
    };
  }
  function cloud(p, emit, host) {
    var live = !!host.file, over = false, base = null, unwatch = null, timer = null, told = '';
    var run = chain(function () { return over; }, function (e) { fail(offline(e) ? 'The database could not be reached. Check the internet and the address.' : e.message); });
    function fail(m) { p.problem = m; emit('fail'); }
    function db() { // the database, which starts to listen for changes the first time
      if (base) return base;
      var url = str(p.url).trim();
      if (!url || url === 'https://') { if (!host.practice) throw new Error('This app has no database address yet.'); base = practice(host, p); }
      else if (!web(url)) throw new Error('The database address must start with https://');
      else base = firebase(p);
      if (p.listen) unwatch = base.watch(function (tag, v) { if (over) return; p.tag = tag; p.value = v === undefined ? '' : v; emit('changed'); },
        function (on, problem) { if (over) return; p.connected = on; if (on) told = ''; else if (problem && told !== problem) { told = problem; fail(problem); } });
      return base;
    }
    function done(tag, what) { return function () { if (over) return; p.tag = str(tag); p.operation = what; p.problem = ''; emit('stored'); }; }
    return { apply: function (k) {
      if (!live || !/^(url|bucket|token|listen)$/.test(k)) return;
      if (unwatch) unwatch(); unwatch = base = null; p.connected = false;
      clearTimeout(timer); if (p.listen) timer = setTimeout(function () { try { db(); } catch (e) { fail(e.message); } }, 0);
    }, call: {
      store: function (tag, v) { run(function () { return db().put(tag, v).then(done(tag, 'store')); }); },
      get: function (tag, fallback) { run(function () { return db().get(tag).then(function (v) { if (over) return; p.tag = str(tag); p.value = v === undefined ? fallback : v; p.problem = ''; emit('value'); }); }); },
      append: function (tag, item) { run(function () { return db().append(tag, item).then(done(tag, 'add')); }); },
      first: function (tag) { run(function () { return db().first(tag).then(function (v) { if (over) return; p.tag = str(tag); p.value = v === undefined ? '' : v; p.problem = ''; emit('first'); }); }); },
      remove: function (tag) { run(function () { return db().remove(tag).then(done(tag, 'remove')); }); },
      tags: function () { run(function () { return db().tags().then(function (v) { if (over) return; p.names = v; p.problem = ''; emit('tags'); }); }); },
      online: function () { return navigator.onLine !== false; },
      peek: function (tag, use) { if (str(tag)) run(function () { return db().get(tag).then(use); }); } // for charts
    }, stop: function () { over = true; clearTimeout(timer); if (unwatch) unwatch(); } };
  }

  /* ---- Google Sheets ---- */
  function letters(n) { var s = ''; for (n = Math.max(1, Math.round(num(n, 1))); n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; }
  function columnNumber(v) { v = str(v).trim(); return /^\d+$/.test(v) ? Number(v) : /^[a-z]{1,3}$/i.test(v) ? v.toUpperCase().split('').reduce(function (n, c) { return n * 26 + c.charCodeAt(0) - 64; }, 0) : 0; }
  /* "B2:D5" becomes [row, column, last row, last column]. "A:C" and "2:5" have open ends. */
  function area(ref) {
    var m = /^\s*([a-z]{0,3})(\d*)(?::([a-z]{0,3})(\d*))?\s*$/i.exec(str(ref)), one = m && m[3] === undefined;
    if (!m || (one && !(m[1] && m[2])) || !(m[1] || m[2]) || (!one && !(m[3] || m[4]))) throw new Error('"' + str(ref) + '" is not a place in a sheet. Write it like B2 or B2:D5.');
    var r = [Number(m[2]) || 1, columnNumber(m[1]) || 1]; if (one) return r.concat(r);
    var r2 = Number(m[4]) || Infinity, c2 = columnNumber(m[3]) || Infinity;
    return [Math.min(r[0], r2), Math.min(r[1], c2), Math.max(r[0], r2), Math.max(r[1], c2)];
  }
  function sheets(p, emit, host) {
    var over = false, run = chain(function () { return over; }, function (e) { fail(offline(e) ? 'The sheet could not be reached. Check the internet, the link, and that the sheet is shared.' : e.message); });
    function fail(m) { p.problem = m; emit('fail'); }
    function script(act, o) {
      var url = str(p.script).trim();
      if (!web(url)) throw new Error('This needs the link of a sheet script. Select the Spreadsheet part to see how to make one.');
      // Sent as plain text, because Google's scripts do not answer the question a browser asks before sending JSON.
      return fetch(url, { method: 'POST', body: json(Object.assign({ act: act }, o)), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: late(40000) }).then(function (r) { return r.text(); }).then(function (text) {
        var got = parse(text);
        if (!got || typeof got !== 'object') throw new Error('The script did not give an answer. When you deploy it, choose “Anyone” for who has access.');
        if (got.problem) throw new Error(got.problem);
        return got.data;
      });
    }
    function csv(url) {
      // Google answers normal web pages only, and Play's locked frame is not one, so there the builder page asks for it.
      var ask = host.sheet ? new Promise(function (done, no) { host.sheet(url, function (d) { if (d.text === undefined) no(new TypeError('offline')); else done(d); }); })
        : fetch(url, { signal: late(20000) }).then(function (r) { return r.text().then(function (t) { return { ok: r.ok, text: t }; }); });
      return ask.then(function (r) {
        if (!r.ok || /^\s*<(!doctype|html)/i.test(r.text)) throw new Error('Google did not give the sheet. Share it with “Anyone with the link”.');
        var all = tool.csv(r.text), wide = 0; // Google adds empty columns at the end
        all.forEach(function (row) { row.forEach(function (v, i) { if (v !== '') wide = Math.max(wide, i + 1); }); });
        return all.map(function (row) { return row.slice(0, wide); });
      });
    }
    function rows(sheet) { // every row of one sheet
      sheet = str(sheet).trim();
      if (str(p.script).trim()) return script('read', { sheet: sheet });
      var link = str(p.link).trim(), id = (/\/d\/(?!e\/)([\w-]{20,})/.exec(link) || /^([\w-]{20,})$/.exec(link) || [])[1], gid = (/[#?&]gid=(\d+)/.exec(link) || [])[1];
      if (/\/d\/e\//.test(link)) return csv(link.replace(/\/pub(html)?\b.*$/, '/pub?output=csv' + (gid ? '&gid=' + gid : '')));
      if (!id) throw new Error('Paste the link of a Google Sheet into the Spreadsheet part first.');
      var base = 'https://docs.google.com/spreadsheets/d/' + id, named = base + '/gviz/tq?tqx=out:csv&headers=1' + (sheet ? '&sheet=' + encodeURIComponent(sheet) : gid ? '&gid=' + gid : '');
      if (sheet) return csv(named);
      // The export keeps every cell. The other link can leave cells empty when a column mixes words and numbers.
      return csv(base + '/export?format=csv' + (gid ? '&gid=' + gid : '')).catch(function (e) { if (offline(e)) return csv(named); throw e; });
    }
    function cut(all, a) {
      return all.slice(a[0] - 1, a[2]).map(function (r) { var out = r.slice(a[1] - 1, a[3]); while (isFinite(a[3]) && out.length <= a[3] - a[1]) out.push(''); return out; });
    }
    function got(v, where) { if (over) return; p.data = v; p.rowNumbers = where || []; p.problem = ''; emit('got'); }
    function reader(pick) { return function (sheet, a, b, c) { run(function () { return rows(sheet).then(function (all) { return pick(all, a, b, c); }); }); }; }
    function writer(act, shape) {
      return function (sheet, a, b) { run(function () { return script(act, Object.assign({ sheet: str(sheet).trim() }, shape(a, b))).then(function (n) { if (over) return; p.number = num(n, 0); p.problem = ''; emit('done'); }); }); };
    }
    function flat(v) { return (Array.isArray(v) ? v : [v]).map(function (x) { return x !== null && typeof x === 'object' ? json(x) : x; }); }
    function whole(n) { n = Math.round(num(n, 0)); if (n < 1) throw new Error('Rows are counted from 1.'); return n; }
    function col(v) { var n = columnNumber(v); if (!n) throw new Error('"' + str(v) + '" is not a column. Write a number, or letters such as B.'); return n; }
    return { apply: function () {}, call: {
      readCell: reader(function (all, ref) { var c = cut(all, area(ref))[0]; got(c && c[0] !== undefined ? c[0] : ''); }),
      readRow: reader(function (all, n) { got(all[whole(n) - 1] || []); }),
      readColumn: reader(function (all, c) { c = col(c); got(all.map(function (r) { return r[c - 1] === undefined ? '' : r[c - 1]; })); }),
      readRange: reader(function (all, ref) { got(cut(all, area(ref))); }),
      readSheet: reader(function (all) { got(all); }),
      find: reader(function (all, c, how, v) {
        c = col(c); v = str(v); var hit = [], out = [];
        all.forEach(function (r, i) { var cell = str(r[c - 1]); if (how === 'part' ? cell.toLowerCase().indexOf(v.toLowerCase()) >= 0 : cell === v) { out.push(r); hit.push(i + 1); } });
        got(out, hit);
      }),
      table: function (sheet, use) { run(function () { return rows(sheet).then(function (all) { if (!over) use(all); }); }); }, // for charts
      names: function () { run(function () { return script('names').then(function (v) { if (over) return; p.names = v; p.problem = ''; emit('names'); }); }); },
      writeCell: writer('write', function (ref, v) { var a = area(ref); return { row: a[0], column: a[1], values: [flat([v])] }; }),
      writeRow: writer('write', function (n, v) { return { row: whole(n), column: 1, values: [flat(v)] }; }),
      writeColumn: writer('write', function (c, v) { return { row: 1, column: col(c), values: flat(v).map(function (x) { return [x]; }) }; }),
      writeRange: writer('write', function (ref, v) {
        var a = area(ref), list = (Array.isArray(v) ? v : [v]).map(flat), wide = list.length ? list[0].length : 0;
        if (!wide || !list.every(function (r) { return r.length === wide; })) throw new Error('Every row must have the same number of values.');
        if ((isFinite(a[2]) && a[2] - a[0] + 1 !== list.length && a[2] !== a[0]) || (isFinite(a[3]) && a[3] - a[1] + 1 !== wide && a[3] !== a[1])) throw new Error('The list is not the same size as ' + str(ref) + '.');
        return { row: a[0], column: a[1], values: list };
      }),
      addRow: writer('addRow', function (v) { return { values: [flat(v)] }; }),
      addColumn: writer('addColumn', function (v) { return { values: flat(v).map(function (x) { return [x]; }) }; }),
      removeRow: writer('removeRow', function (n) { return { row: whole(n) }; }),
      removeColumn: writer('removeColumn', function (c) { return { column: col(c) }; }),
      wipe: writer('wipe', function (ref) { area(ref); return { ref: str(ref).trim() }; }),
      addSheet: writer('addSheet', function () { return {}; }), removeSheet: writer('removeSheet', function () { return {}; }),
      cell: function (r, c) { return letters(c) + Math.max(1, Math.round(num(r, 1))); },
      range: function (r, c, r2, c2) { return letters(c) + Math.max(1, Math.round(num(r, 1))) + ':' + letters(c2) + Math.max(1, Math.round(num(r2, 1))); }
    }, stop: function () { over = true; } };
  }

  /* ---- files the app keeps for itself ---- */
  function clean(name) { return str(name).split('/').map(function (s) { return s.trim(); }).filter(function (s) { return s && s !== '.' && s !== '..'; }).join('/'); }
  function files(p, emit, host) {
    var box = shelf(host, 'file', ''), over = false;
    function soon(fn) { setTimeout(function () { if (!over) fn(); }, 0); }
    function fail(m) { soon(function () { p.problem = m; emit('fail'); }); }
    function has(name) { return box.get(name) !== undefined; }
    function under(folder) { folder = folder ? folder + '/' : ''; return box.names().filter(function (n) { return n.indexOf(folder) === 0 && n !== folder; }); }
    function isFolder(name) { return name === '' || box.get(name + '/') !== undefined || under(name).length > 0; }
    function put(name, text) {
      if (!name) { fail('A file needs a name.'); return false; }
      if (isFolder(name)) { fail('"' + name + '" is a folder.'); return false; }
      if (!box.set(name, text)) { fail('There is no room left to save "' + name + '".'); return false; }
      return true;
    }
    function saved(name) { soon(function () { p.name = name; p.problem = ''; emit('saved'); }); }
    function copy(from, to, move) {
      from = clean(from); to = clean(to);
      if (!has(from)) { fail('There is no file called "' + from + '".'); return; }
      if (from !== to) { if (!put(to, box.get(from))) return; if (move) box.remove(from); }
      saved(to);
    }
    return { apply: function () {}, call: {
      save: function (text, name) { name = clean(name); if (put(name, text !== null && typeof text === 'object' ? json(text) : str(text))) saved(name); },
      append: function (text, name) { name = clean(name); if (put(name, str(box.get(name)) + str(text))) saved(name); },
      read: function (name) {
        name = clean(name); var text = box.get(name);
        if (text === undefined) { fail('There is no file called "' + name + '".'); return; }
        soon(function () { p.name = name; p.text = text; p.problem = ''; emit('got'); });
      },
      remove: function (name) { box.remove(clean(name)); },
      is: function (name, what) { name = clean(name); return what === 'folder' ? isFolder(name) : name !== '' && has(name); },
      list: function (folder) {
        folder = clean(folder); var seen = [];
        under(folder).forEach(function (n) { var rest = n.slice(folder ? folder.length + 1 : 0), top = rest.split('/')[0]; if (rest.indexOf('/') >= 0) top += '/'; if (seen.indexOf(top) < 0) seen.push(top); });
        return seen.sort();
      },
      copy: function (a, b) { copy(a, b); }, move: function (a, b) { copy(a, b, true); },
      makeFolder: function (name) { name = clean(name); if (!name) return; if (has(name)) { fail('There is already a file called "' + name + '".'); return; } if (!box.set(name + '/', '')) fail('There is no room left.'); },
      removeFolder: function (name, how) {
        name = clean(name); if (!name) { fail('Which folder? It needs a name.'); return; }
        if (how !== 'all' && under(name).length) { fail('The folder "' + name + '" is not empty.'); return; }
        under(name).concat(name + '/').forEach(box.remove);
      },
      give: function (name) {
        name = clean(name); if (!has(name)) { fail('There is no file called "' + name + '".'); return; }
        var kind = { csv: 'text/csv', json: 'application/json', html: 'text/html', xml: 'application/xml' }[(/\.(\w+)$/.exec(name) || [])[1]] || 'text/plain';
        host.file(name.split('/').pop(), box.get(name), kind);
      }
    }, stop: function () { over = true; } };
  }
  function dataFile(p, emit, host) {
    var live = !!host.file, over = false, turn = 0;
    function use(text) {
      var t = tool.table(text, p.header); p.names = t.names; p.rows = t.rows; p.problem = '';
      p.columns = t.names.map(function (n, i) { return t.rows.map(function (r) { return r[i] === undefined ? '' : r[i]; }); });
      if (!live) return;
      if (t.names.length) emit('loaded'); else fail('There is nothing to read in that file.');
    }
    function fail(m) { p.problem = m; emit('fail'); }
    function load(source) {
      var mine = ++turn, ok = function (fn) { return function (v) { if (!over && mine === turn) fn(v); }; };
      source = str(source).trim();
      if (!web(source)) {
        setTimeout(ok(function () { var text = shelf(host, 'file', '').get(clean(source)); if (text === undefined) fail('There is no file called "' + source + '".'); else use(text); }), 0);
        return;
      }
      fetch(source, { signal: late(20000) }).then(function (r) { if (!r.ok) throw new Error('The website answered with ' + r.status + '.'); return r.text(); })
        .then(ok(use), ok(function (e) { fail(offline(e) ? 'The file could not be reached, or its website does not allow other pages to use it.' : e.message); }));
    }
    return { apply: function (k, v) {
      if (k === 'text' || k === 'header') { if (str(p.text).trim()) { if (live) { var mine = ++turn; setTimeout(function () { if (!over && mine === turn) use(p.text); }, 0); } else use(p.text); } else if (!live) use(''); }
      if (k === 'source' && live && str(v).trim() && !(str(p.text).trim())) load(v);
    }, call: {
      read: load,
      column: function (name) { var i = (p.names || []).indexOf(str(name)); if (i < 0 && /^\d+$/.test(str(name))) i = Number(name) - 1; if (!p.columns || !p.columns[i]) throw new Error('There is no column called "' + str(name) + '".'); return p.columns[i]; }
    }, stop: function () { over = true; } };
  }

  function tinyWeb(p, emit, host) {
    var over = false, box = shelf(host, 'web', ''), run = chain(function () { return over; }, function (e) { p.problem = offline(e) ? 'The service could not be reached, or does not allow other pages to use it.' : e.message; emit('fail'); });
    function ask(what, tag, value) {
      tag = str(tag); var url = str(p.url).trim().replace(/\/+$/, ''), body = new URLSearchParams({ tag: tag, fmt: 'json' });
      if (!url || url === 'https:') {
        if (!host.practice) throw new Error('This app has no service link yet.');
        if (what === 'storeavalue') { if (!box.set(tag, value)) throw new Error('The practice service is full.'); return Promise.resolve(value); }
        var v = box.get(tag); return Promise.resolve(v === undefined ? '' : v);
      }
      if (!web(url)) throw new Error('The service link must start with https://');
      if (what === 'storeavalue') body.set('value', json(value));
      return fetch(url + '/' + what, { method: 'POST', body: body, signal: late(20000) }).then(function (r) {
        if (!r.ok) throw new Error('The service answered with ' + r.status + '.');
        return r.text();
      }).then(function (text) { // ["VALUE", tag, the value as JSON text]
        var got = parse(text); if (!Array.isArray(got) || got.length < 3) throw new Error('The service gave an answer that TinyWebDB does not understand.');
        return typeof got[2] === 'string' ? parse(got[2]) : got[2];
      });
    }
    return { apply: function () {}, call: {
      store: function (tag, v) { run(function () { return ask('storeavalue', tag, v).then(function () { if (over) return; p.tag = str(tag); p.problem = ''; emit('stored'); }); }); },
      get: function (tag) { run(function () { return ask('getvalue', tag).then(function (v) { if (over) return; p.tag = str(tag); p.value = v; p.problem = ''; emit('value'); }); }); },
      peek: function (tag, use) { run(function () { return ask('getvalue', tag).then(use); }); }
    }, stop: function () { over = true; } };
  }

  return { parts: { CloudDB: cloud, FirebaseDB: cloud, Spreadsheet: sheets, File: files, DataFile: dataFile, TinyWebDB: tinyWeb } };
}
