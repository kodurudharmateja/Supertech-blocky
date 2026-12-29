/* builder.js - the app builder: parts, inspector, blocks, play, save and export. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'Supertech-projects';
  var rt = SupertechRuntime(), ws, project, selected = 'screen', current, running = false, saveTimer;
  document.head.appendChild(document.createElement('style')).textContent = rt.css;

  function h(tag, props, kids) {
    var e = Object.assign(document.createElement(tag), props);
    (kids || []).forEach(function (k) { e.append(k); });
    return e;
  }
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var partById = function (id) { return project.parts.find(function (p) { return p.id === id; }); };

  /* ---- storage: one entry per project ---- */
  function all() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function store(map) {
    try { localStorage.setItem(KEY, JSON.stringify(map)); return true; } catch (e) { return false; }
  }
  function saveNow() {
    clearTimeout(saveTimer);
    if (!project) return;
    project.blocks = Blockly.serialization.workspaces.save(ws);
    if (window.onBuilderSave) onBuilderSave(project);
    project.edited = Date.now();
    var map = all(); map[project.id] = project;
    $('saved').textContent = store(map) ? 'Saved' : 'Not saved. Use Save file.';
  }
  function changed() { $('saved').textContent = 'Saving…'; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
  addEventListener('pagehide', saveNow);

  /* ---- opening projects ---- */
  function blank() {
    return { name: 'My app', screens: [{ id: 'home', name: 'Home', fill: '#ffffff' }], parts: [], blocks: {} };
  }
  /* Files come from other people, so keep only what we recognise. */
  function clean(raw) {
    if (!raw || !Array.isArray(raw.parts)) throw new Error('not a project');
    raw = upgradeProject(raw);
    var seen = {}, known = {};
    var out = { id: uid(), name: String(raw.name || 'My app').slice(0, 60), blocks: raw.blocks || {}, memory: {} };
    out.app = { icon: /^data:image\/png;base64,[\w+/=]+$/.test(raw.app.icon) ? raw.app.icon : '', version: String(raw.app.version).slice(0, 20), turn: /^(portrait|landscape)$/.test(raw.app.turn) ? raw.app.turn : 'any', bar: !!raw.app.bar, barColor: colour(raw.app.barColor, APP_SETTINGS.barColor) };
    out.screens = (Array.isArray(raw.screens) ? raw.screens : []).filter(function (s) {
      var ok = s && /^[\w-]+$/.test(s.id) && !known[s.id];
      if (ok) known[s.id] = true;
      return ok;
    }).map(function (s) { return { id: s.id, name: String(s.name || 'Screen').slice(0, 30), fill: colour(s.fill, '#ffffff'), title: String(s.title || '').slice(0, 60) }; });
    if (!out.screens.length) throw new Error('no screens');
    out.parts = raw.parts.filter(function (p) {
      var ok = p && Object.prototype.hasOwnProperty.call(PARTS, p.type) && /^[\w-]+$/.test(p.id) && p.id !== 'screen' && !seen[p.id];
      if (ok) seen[p.id] = true;
      return ok;
    }).map(function (p) {
      var part = newPart(p.type, p.id, String(p.name || p.type).slice(0, 40));
      part.screen = known[p.screen] ? p.screen : out.screens[0].id;
      if (typeof p.parent === 'string') part.parent = p.parent;
      PARTS[p.type].props.forEach(function (d) {
        var v = p.props && p.props[d.key];
        if (v === undefined) return;
        if (d.kind === 'number') { if (isFinite(v)) part.props[d.key] = Number(v); }
        else if (d.kind === 'bool') part.props[d.key] = !!v;
        else if (d.kind === 'color') part.props[d.key] = colour(v, d.value);
        else if (d.kind === 'choice') { if (d.options.some(function (o) { return o[1] === v; })) part.props[d.key] = v; }
        else if (d.kind === 'part') { if (raw.parts.some(function (o) { return o && o.id === v && d.of.indexOf(o.type) >= 0; })) part.props[d.key] = v; }
        else if (d.kind !== 'hidden') part.props[d.key] = String(v);
      });
      return part;
    });
    fixParents(out.parts);
    return out;
  }
  function colour(v, fallback) { return /^#[0-9a-f]{6}$/i.test(v) ? v : fallback; }

  function open(p) {
    stop();
    project = upgradeProject(p); selected = 'screen'; current = project.screens[0].id;
    SupertechBlocks.use(project);
    loadBlocks(project.blocks);
    ws.clearUndo();
    $('project-name').value = project.name;
    try { history.replaceState(null, '', '?project=' + project.id); } catch (e) { /* some browsers block this for local files */ }
    refresh(); saveNow();
  }
  function loadBlocks(state) {
    Blockly.Events.disable();
    try { ws.clear(); Blockly.serialization.workspaces.load(state || {}, ws); }
    catch (e) { showError('Some blocks could not be opened.'); }
    finally { Blockly.Events.enable(); }
  }
  /* Redraw the parts everywhere after they are added, renamed or removed. */
  function refresh() {
    ws.updateToolbox(SupertechBlocks.toolbox());
    drawPhone(); drawInspector();
  }

  /* ---- phone: design view ---- */
  function drawPhone() {
    $('phone-name').textContent = project.name;
    drawScreens();
    if (running) return;
    // Redrawing must not jump a scrolling box back to its start.
    var was = {};
    $('phone-screen').querySelectorAll('.slot.holds').forEach(function (s) { was[s.dataset.id] = [s.firstChild.scrollLeft, s.firstChild.scrollTop]; });
    var root = h('div', { className: 'pt-app design' });
    root.style.background = screenById(current).fill;
    root.onclick = function () { select('screen'); };
    var bar = rt.title(project, screenById(current)); if (bar) root.append(bar);
    $('hidden-parts').replaceChildren();
    var views = {}, slots = {}, kids = {};
    project.parts.forEach(function (part) {
      var pick = function (e) { e.stopPropagation(); select(part.id); };
      if (PARTS[part.type].invisible || PARTS[part.type].within) { // things on a map are easy to miss, so they get a chip too
        if (PARTS[part.type].within) { if (part.screen !== current) return; views[part.id] = keep(part); }
        var chip = h('button', { className: 'chip', textContent: PARTS[part.type].icon + ' ' + part.name, onclick: pick });
        chip.setAttribute('aria-pressed', selected === part.id);
        $('hidden-parts').append(chip); return;
      }
      if (part.screen !== current) return;
      var view = views[part.id] = PARTS[part.type].carries ? keep(part) : rt.create(part), isBox = !!view.box, up = partById(part.parent);
      view.el.inert = !isBox; view.el.style.display = '';
      var slot = slots[part.id] = h('div', { className: 'slot' + (isBox ? ' holds' : '') + (selected === part.id ? ' on' : '') + (part.props.visible ? '' : ' ghost'), tabIndex: 0, draggable: true, onclick: pick }, [view.el]);
      rt.size(slot, part.props);
      if (PARTS[part.type].carries) { // when it is selected, dragging moves the map or the sprites, and not the part
        var busy = !!family(part.id)[selected];
        slot.draggable = !busy; view.box.choose(busy);
      }
      slot.setAttribute('role', isBox ? 'group' : 'button'); slot.setAttribute('aria-label', part.name + ', ' + part.type);
      slot.onkeydown = function (e) {
        if (e.target !== slot) return; // a part inside this box handles its own keys
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); }
        if (e.key === 'Delete') remove(part.id);
      };
      slot.ondragstart = function (e) {
        e.stopPropagation();
        var r = slot.getBoundingClientRect(); grab = { x: e.clientX - r.left, y: e.clientY - r.top };
        e.dataTransfer.setData('text/plain', 'part:' + part.id);
      };
      var before = function (e) { drop(e, part.parent, part.id); };
      if (isBox) {
        // The top edge of a box means "before the box". The rest means "inside it".
        var edge = function (e) { return (!up || !fixed(up)) && e.clientY - slot.getBoundingClientRect().top < 8; };
        dropZone(slot, function (e) { return edge(e) ? 'drop-before' : 'drop-in'; }, function (e) {
          if (edge(e)) before(e); else drop(e, part.id, null, spot(part, view.el, e));
        });
      } else if (!up || up.type !== 'AbsoluteArrangement') dropZone(slot, up && fixed(up) ? 'drop-in' : 'drop-before', before);
    });
    Object.keys(kept).forEach(function (id) { if (!views[id]) { kept[id].view.stop(); delete kept[id]; } });
    project.parts.forEach(function (part) { if (kept[part.id] && views[part.id].box) views[part.id].box.clear(); });
    project.parts.forEach(function (part) { // put the slots inside their boxes, and the shapes on their maps
      if (views[part.id] && views[part.id].feature && views[part.parent]) views[part.parent].box.join(views[part.id].feature);
      if (!slots[part.id]) return;
      if (views[part.parent]) { views[part.parent].box.add(slots[part.id], part.props); kids[part.parent] = true; }
      else root.append(slots[part.id]);
    });
    project.parts.forEach(function (part) {
      var view = views[part.id];
      if (!view || !view.box || !view.box.add || view.box.join) return;
      if (part.type === 'TableArrangement') freeCells(part).forEach(function (c) {
        var cell = h('div', { className: 'cell' });
        dropZone(cell, 'drop-in', function (e) { drop(e, part.id, null, c); });
        view.el.append(cell); cell.style.gridColumn = c.column; cell.style.gridRow = c.row;
      });
      else if (!kids[part.id]) view.el.append(h('p', { className: 'empty-box', textContent: 'Drop parts here' }));
    });
    if (root.children.length === (bar ? 1 : 0)) root.append(h('p', { className: 'empty', textContent: 'Your screen is empty. Click a part to add it here.' }));
    dropZone(root, '', function (e) { drop(e, null, null); });
    Object.keys(slots).forEach(function (id) { slots[id].dataset.id = id; });
    $('phone-screen').replaceChildren(root);
    Object.keys(was).forEach(function (id) { if (views[id]) { views[id].el.scrollLeft = was[id][0]; views[id].el.scrollTop = was[id][1]; } });
  }

  /*
   * Maps are slow to start, so the design view keeps them, and what is on them, between
   * redraws. Only the settings that are different are sent to the map again.
   */
  var kept = {};
  function keep(part) {
    var k = kept[part.id];
    if (k) Object.keys(part.props).forEach(function (key) {
      if (k.was[key] !== part.props[key]) k.view.set(key, part.props[key]);
    });
    else k = kept[part.id] = { view: rt.create(part, null, { design: designMap }) };
    k.was = Object.assign({}, part.props);
    if (part.type === 'ChartData2D' && part.props.source) k.view.set('key', part.props.key); // the other part may have new data
    if (k.view.feature) k.view.feature.name = part.name;
    if (k.view.el) rt.size(k.view.el, part.props);
    return k.view;
  }
  var designMap = {
    part: function (id) { // for a chart that shows the data of another part
      var part = partById(id); if (!part) return null;
      return kept[id] ? kept[id].view : PARTS[part.type].invisible ? rt.create(part) : null;
    },
    pick: function (id) { select(id); },
    moved: function (id, props) { // a map or a marker was dragged on the phone
      var part = partById(id);
      if (!part || !kept[id]) return;
      Object.assign(part.props, props); Object.assign(kept[id].was, props);
      if (!PARTS[part.type].carries) select(id); else if (selected === id) drawInspector();
      changed();
    }
  };

  /* ---- layout boxes ---- */
  var grab = null; // where on a part the drag began
  function clearMarks() { document.querySelectorAll('.drop-in, .drop-before').forEach(function (n) { n.classList.remove('drop-in', 'drop-before'); }); }
  addEventListener('dragend', function () { clearMarks(); grab = null; });
  function dropZone(node, mark, fn) {
    node.ondragover = function (e) {
      e.preventDefault(); e.stopPropagation(); clearMarks();
      var m = typeof mark === 'function' ? mark(e) : mark;
      if (m) node.classList.add(m);
    };
    node.ondrop = function (e) { e.preventDefault(); e.stopPropagation(); clearMarks(); fn(e); grab = null; };
  }
  /* In these boxes a part's place comes from its settings, not from its order. */
  function fixed(box) { return box.type === 'TableArrangement' || box.type === 'AbsoluteArrangement'; }
  function inside(id) { return project.parts.filter(function (p) { return p.parent === id; }); }
  /* A part and everything inside it, as { id: true }. */
  function family(id, out) {
    out = out || {}; out[id] = true;
    inside(id).forEach(function (p) { family(p.id, out); });
    return out;
  }
  function cellsOf(n) { return Math.min(50, Math.max(1, Math.round(Number(n) || 1))); }
  function freeCells(table, ignore) {
    var used = {}, cols = cellsOf(table.props.columns), rows = cellsOf(table.props.rows), out = [];
    inside(table.id).forEach(function (p) {
      if (p === ignore) return;
      used[cellsOf(p.props.row) + ',' + cellsOf(p.props.column)] = true;
    });
    for (var r = 1; r <= rows; r++) for (var c = 1; c <= cols; c++) if (!used[r + ',' + c]) out.push({ row: r, column: c });
    return out;
  }
  /* Where in an absolute box the pointer let go. */
  function spot(box, el, e) {
    if (PARTS[box.type].carries) return kept[box.id].view.box.at(e.clientX, e.clientY);
    if (box.type !== 'AbsoluteArrangement') return null;
    var r = el.getBoundingClientRect(), g = grab || { x: 0, y: 0 };
    var fit = function (n, most) { return Math.round(Math.max(0, Math.min(most - 20, n))); };
    return { left: fit(e.clientX - r.left - el.clientLeft - g.x, el.clientWidth), top: fit(e.clientY - r.top - el.clientTop - g.y, el.clientHeight) };
  }
  /* The nearest box, from this one outwards, that a part may go in. */
  function boxFor(type, id) {
    var box = partById(id);
    while (box && !canHold(box.type, type)) box = partById(box.parent);
    if (!box && PARTS[type].within) box = project.parts.find(function (p) { return p.screen === current && p.type === PARTS[type].within[0]; });
    return box ? box.id : null;
  }
  /* Put a part into a box (or straight on the screen when there is no box). */
  function settle(part, boxId, where) {
    var box = partById(boxId), same = box && part.parent === box.id;
    if (box) part.parent = box.id; else delete part.parent;
    if (!box) return;
    if (box.type === 'TableArrangement') {
      if (!where && same) return;
      if (!where) where = freeCells(box, part)[0];
      if (!where) { // the table is full, so give it one more row
        box.props.rows = inside(box.id).reduce(function (n, p) { return p === part ? n : Math.max(n, cellsOf(p.props.row)); }, cellsOf(box.props.rows)) + 1;
        where = { row: box.props.rows, column: 1 };
      }
    }
    if (box.type === 'AbsoluteArrangement' && !same) {
      if (!where) { var n = inside(box.id).filter(function (p) { return p !== part; }).length % 8 * 20; where = { left: n, top: n }; }
      if (part.props.width === 'full') part.props.width = 'auto'; // a full row would cover its neighbours
    }
    Object.assign(part.props, where);
  }
  function screenById(id) { return project.screens.find(function (s) { return s.id === id; }); }
  function drawScreens() {
    $('screens').hidden = running;
    $('screens').replaceChildren.apply($('screens'), project.screens.map(function (s) {
      var b = h('button', { textContent: s.name, onclick: function () { current = s.id; select('screen'); } });
      b.setAttribute('aria-pressed', s.id === current);
      return b;
    }).concat(h('button', { className: 'add', textContent: '+ Screen', onclick: function () {
      var n = project.screens.length + 1;
      while (project.screens.some(function (s) { return s.name === 'Screen' + n; })) n++;
      current = uid(); selected = 'screen';
      project.screens.push({ id: current, name: 'Screen' + n, fill: '#ffffff' });
      refresh(); changed();
    } })));
  }
  function dropBlocks(test) {
    ws.getAllBlocks(false).filter(test).forEach(function (b) { if (!b.disposed) b.dispose(true); });
    ws.clearUndo(); // undo must not bring back blocks for something that is gone
  }
  function removeScreen() {
    var ids = {}, id = current;
    project.parts.forEach(function (p) { if (p.screen === id) ids[p.id] = true; });
    var test = function (b) { return b.getFieldValue('SCREEN') === id || ids[b.getFieldValue('PART')] || ids[b.getFieldValue('SHAPE')]; };
    if (!confirm('Remove the screen ' + screenById(id).name + ', its ' + Object.keys(ids).length + ' part(s) and the blocks that use them?')) return;
    dropBlocks(test);
    project.parts = project.parts.filter(function (p) { return !ids[p.id]; });
    project.screens = project.screens.filter(function (s) { return s.id !== id; });
    current = project.screens[0].id; selected = 'screen';
    refresh(); changed();
  }
  function drop(e, boxId, beforeId, where) {
    var d = e.dataTransfer.getData('text/plain').split(':'), part = partById(d[1]), next = partById(beforeId), box = partById(boxId);
    var type = d[0] === 'new' ? d[1] : part && part.type;
    if (!Object.prototype.hasOwnProperty.call(PARTS, type)) return;
    if (box && !canHold(box.type, type) && !PARTS[type].invisible) { // a button dropped on a map goes in front of the map
      where = null; next = box; boxId = boxFor(type, box.id); beforeId = next.id; box = partById(boxId);
      while (next && next.parent !== (boxId || undefined)) next = partById(next.parent);
      beforeId = next ? next.id : null;
    }
    if (d[0] === 'new') add(type, beforeId, boxId || null, where);
    if (d[0] !== 'part' || !part || part === next) return;
    if (box && family(part.id)[box.id]) return; // a box cannot go inside itself
    if (next && box && box.type === 'TableArrangement' && part.parent === box.id) { // swap two cells
      var old = { row: part.props.row, column: part.props.column };
      Object.assign(part.props, { row: next.props.row, column: next.props.column }); Object.assign(next.props, old);
    } else {
      settle(part, boxId, where);
      project.parts.splice(project.parts.indexOf(part), 1);
      project.parts.splice(next ? project.parts.indexOf(next) : project.parts.length, 0, part);
    }
    select(part.id); changed();
  }
  function select(id) { selected = id; drawPhone(); drawInspector(); }

  /* With no box given, use the selected box, or the box around the selected part. */
  function add(type, beforeId, boxId, where) {
    stop();
    if (PARTS[type].within && !boxFor(type)) add(PARTS[type].within[0]); // it needs a map or a Sketchpad to go on
    var n = 1;
    while (project.parts.some(function (p) { return p.name === type + n; })) n++;
    var part = newPart(type, uid(), type + n);
    part.screen = current;
    var near = partById(selected);
    if (boxId === undefined && near && near.screen === current) boxId = near.id;
    boxId = boxFor(type, boxId);
    if (boxId && partById(boxId).type === 'Sketchpad' && PARTS[type].within) {
      var many = inside(boxId).length % 6 * 25; // beside the last one, not on top of it
      where = where || { x: 60 + many, y: 60 + many };
    } else if (type === 'ChartData2D') {
      var others = inside(boxId).filter(function (p) { return p.type === type; }).length; // each one gets its own colour
      where = { color: CHART_COLOURS[others % CHART_COLOURS.length] };
      if (others) where.points = '1, 2\n2, 3\n3, 6\n4, 5'; // so it does not hide the first one
    } else if (PARTS[type].group === 'Maps' && PARTS[type].within) {
      var map = partById(boxId); if (map.type !== 'Map') map = partById(map.parent);
      where = newShape(type, where ? where.latitude : map.props.latitude, where ? where.longitude : map.props.longitude, map.props.zoom);
    }
    if (!PARTS[type].invisible) settle(part, boxId, where);
    if (part.props.bucket === '') part.props.bucket = 'app-' + uid(); // so two apps never share a place in a database
    project.parts.splice(beforeId ? project.parts.indexOf(partById(beforeId)) : project.parts.length, 0, part);
    selected = part.id; refresh(); changed();
  }
  function remove(id) {
    var ids = family(id), more = Object.keys(ids).length - 1;
    var uses = function (b) { return !!(ids[b.getFieldValue('PART')] || ids[b.getFieldValue('SHAPE')]); };
    var used = ws.getAllBlocks(false).filter(uses).length;
    var also = [more ? 'the ' + more + ' part(s) inside it' : '', used ? 'the ' + used + ' block(s) that use ' + (more ? 'them' : 'it') : ''].filter(Boolean);
    if (also.length && !confirm('Remove ' + partById(id).name + ' and ' + also.join(' and ') + '?')) return;
    dropBlocks(uses);
    project.parts = project.parts.filter(function (p) { return !ids[p.id]; });
    selected = 'screen'; refresh(); changed();
  }
  function move(id, by) {
    var part = partById(id), i = project.parts.indexOf(part), j = i + by;
    var skip = function (p) { return p.screen !== part.screen || p.parent !== part.parent || PARTS[p.type].invisible; };
    while (project.parts[j] && skip(project.parts[j])) j += by;
    if (!project.parts[j]) return;
    project.parts.splice(j, 0, project.parts.splice(i, 1)[0]);
    drawPhone(); changed();
  }

  /* ---- inspector ---- */
  function field(def, value, onchange) {
    var input;
    if (def.kind === 'part') {
      var parts = project.parts.filter(function (p) { return def.of.indexOf(p.type) >= 0; });
      input = h('select', {}, [['', def.none || 'Nothing']].concat(parts.map(function (p) { return [p.id, p.name]; })).map(function (o) { return h('option', { textContent: o[1], value: o[0] }); }));
      input.value = partById(value) ? value : ''; input.onchange = function () { onchange(input.value); };
    } else if (def.kind === 'choice') {
      input = h('select', {}, def.options.map(function (o) { return h('option', { textContent: o[0], value: o[1] }); }));
      input.value = value; input.onchange = function () { onchange(input.value); };
    } else if (def.kind === 'bool') {
      input = h('input', { type: 'checkbox', checked: value });
      input.onchange = function () { onchange(input.checked); };
    } else if (def.kind === 'long') {
      input = h('textarea', { value: value, rows: 3 });
      input.oninput = function () { onchange(input.value); };
      if (def.accept) { // a small file can be put inside the app
        var pick = h('input', { type: 'file', accept: def.accept });
        pick.setAttribute('aria-label', 'Choose a file for ' + def.label);
        pick.onchange = function () {
          var f = pick.files[0]; if (!f) return;
          if (f.size > 500000) { alert('Please choose a file smaller than 500 KB.'); pick.value = ''; return; }
          f.text().then(function (text) { input.value = text; onchange(text); });
        };
        return h('div', { className: 'field wide' }, [h('label', {}, [h('span', { textContent: def.label }), input]), pick]);
      }
    } else if (def.kind === 'image' || def.kind === 'audio') {
      var most = def.kind === 'image' ? 700 : 1500, what = def.kind === 'image' ? 'picture' : 'sound';
      input = h('input', { type: 'url', value: /^data:/.test(value) ? '' : value, placeholder: 'https:// link to a ' + what });
      input.oninput = function () { onchange(input.value); };
      var file = h('input', { type: 'file', accept: def.kind + '/*' });
      file.setAttribute('aria-label', 'Choose a ' + what + ' from this device');
      file.onchange = function () {
        var f = file.files[0]; if (!f) return;
        if (f.size > most * 1000) { alert('Please choose a ' + what + ' smaller than ' + most + ' KB.'); file.value = ''; return; }
        var r = new FileReader(); r.onload = function () { input.value = ''; onchange(r.result); }; r.readAsDataURL(f);
      };
      return h('div', { className: 'field wide' }, [h('label', {}, [h('span', { textContent: def.label }), input]), file]);
    } else {
      input = h('input', { type: def.kind === 'color' ? 'color' : /^(number|date|time)$/.test(def.kind) ? def.kind : 'text', value: value, step: 'any' });
      input.oninput = function () { onchange(def.kind === 'number' ? Number(input.value) : input.value); };
    }
    var row = h('label', { className: 'field' + (/text|long/.test(def.kind) ? ' wide' : '') }, [h('span', { textContent: def.label }), input]);
    if (def.key) row.dataset.key = def.key;
    return row;
  }
  /* A name box for a part or a screen. Names must be different from each other. */
  function nameField(thing, all, max) {
    var box = field({ label: 'Name', kind: 'text' }, thing.name, function () {});
    var input = box.querySelector('input'); input.maxLength = max; input.oninput = null;
    input.onchange = function () {
      var v = input.value.trim();
      if (!v || all.some(function (o) { return o !== thing && o.name === v; })) { input.value = thing.name; return; }
      thing.name = v;
      loadBlocks(Blockly.serialization.workspaces.save(ws)); // redraw blocks with the new name
      ws.updateToolbox(SupertechBlocks.toolbox()); drawPhone(); changed();
    };
    return box;
  }
  /* How to set up something outside Supertech, with text to copy. */
  function steps(def) {
    var copy = h('button', { className: 'btn', textContent: def.button, onclick: function () {
      var done = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = def.button; }, 2000); };
      var byHand = function () { text.hidden = false; text.select(); };
      if (navigator.clipboard) navigator.clipboard.writeText(def.copy).then(done, byHand); else byHand();
    } }), text = h('textarea', { value: def.copy, rows: 6, readOnly: true, hidden: true });
    text.setAttribute('aria-label', 'Text to copy');
    return h('details', { className: 'steps' }, [h('summary', { textContent: def.title }), h('ol', {}, def.list.map(function (t) { return h('li', { textContent: t }); })), copy, text]);
  }
  /* Settings for the whole app. The icon and the way it turns only show in an exported app. */
  function appFields() {
    var app = project.app, set = function (key) { return function (v) { app[key] = v; drawPhone(); changed(); }; };
    var redraw = function (key) { return function (v) { app[key] = v; drawPhone(); drawInspector(); changed(); }; };
    var file = h('input', { type: 'file', accept: 'image/*' }), show = app.icon ? [h('img', { src: app.icon, alt: 'The app’s icon', className: 'app-icon' }), h('button', { className: 'btn', textContent: 'Remove icon', onclick: function () { redraw('icon')(''); } })] : [];
    file.setAttribute('aria-label', 'Choose a picture for the icon');
    file.onchange = function () {
      var f = file.files[0]; if (!f) return;
      var url = URL.createObjectURL(f), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); alert('That file is not a picture.'); };
      img.onload = function () { // phones want a square of this size
        var c = h('canvas', { width: 192, height: 192 }), k = 192 / Math.min(img.width, img.height), w = img.width * k, t = img.height * k;
        c.getContext('2d').drawImage(img, (192 - w) / 2, (192 - t) / 2, w, t); URL.revokeObjectURL(url);
        redraw('icon')(c.toDataURL('image/png'));
      };
      img.src = url;
    };
    return [field({ label: 'Version', kind: 'text' }, app.version, function (v) { set('version')(v.slice(0, 20)); }),
      field({ label: 'Way it turns', kind: 'choice', options: [['Any way', 'any'], ['Upright only', 'portrait'], ['Sideways only', 'landscape']] }, app.turn, set('turn')),
      field({ label: 'Show a title bar', kind: 'bool' }, app.bar, redraw('bar'))].concat(
      app.bar ? [field({ label: 'Title bar colour', kind: 'color' }, app.barColor, set('barColor'))] : [],
      [h('div', { className: 'field wide' }, [h('span', { textContent: 'Icon' })].concat(show, file)),
        h('p', { className: 'hint', textContent: 'The icon and “Way it turns” work in the exported app. To put it on a phone’s home screen, open it from an https address and choose “Add to Home screen” in the browser.' })]);
  }
  function drawInspector() {
    var box = $('inspector'), part = partById(selected);
    if (!part) {
      var screen = screenById(current);
      box.replaceChildren(h('h2', { textContent: 'Screen' }), h('div', { className: 'fields' }, [
        nameField(screen, project.screens, 30),
        field({ label: 'Background', kind: 'color' }, screen.fill, function (v) { screen.fill = v; drawPhone(); changed(); })].concat(
        project.app.bar ? [field({ label: 'Title (empty = its name)', kind: 'text' }, screen.title || '', function (v) { screen.title = v.slice(0, 60); drawPhone(); changed(); })] : [])),
        project.screens.length > 1 ? h('div', { className: 'acts' }, [h('button', { className: 'btn', textContent: 'Remove screen', onclick: removeScreen })]) : '',
        h('p', { className: 'hint', textContent: 'Click a part on the phone to change it.' }), h('h2', { className: 'second', textContent: 'Whole app' }), h('div', { className: 'fields' }, appFields()));
      return;
    }
    var name = nameField(part, project.parts, 40);
    var onMap = !!PARTS[part.type].within;
    var place = project.screens.length > 1 && !PARTS[part.type].invisible && !onMap ? [field({ label: 'On screen', kind: 'choice',
      options: project.screens.map(function (s) { return [s.name, s.id]; }) }, part.screen, function (v) {
      var ids = family(part.id); delete part.parent;
      project.parts.forEach(function (p) { if (ids[p.id]) p.screen = v; });
      current = v; select(part.id); changed();
    })] : [];
    var up = partById(part.parent), own = family(part.id);
    var boxes = project.parts.filter(function (p) { return canHold(p.type, part.type) && p.screen === part.screen && !own[p.id]; });
    if (boxes.length && !PARTS[part.type].invisible) place.push(field({ label: 'Inside', kind: 'choice',
      options: (onMap && up ? [] : [[onMap ? 'Nothing yet' : 'The screen', '']]).concat(boxes.map(function (p) { return [p.name, p.id]; })) }, part.parent || '', function (v) { settle(part, v); select(part.id); changed(); }));
    // Some settings only matter for an exact width or in one kind of box.
    var shown = function (d) { return d.kind !== 'hidden' && (!d.when || (d.when[1] === true ? !!part.props[d.when[0]] : part.props[d.when[0]] === d.when[1])) && (!d.only || d.only === part.props.width || (up && d.only === up.type)); };
    var sideways = up && /^Horizontal/.test(up.type);
    var btn = function (text, fn) { return h('button', { className: 'btn', textContent: text, onclick: fn }); };
    box.replaceChildren(h('h2', { textContent: part.type }), h('div', { className: 'fields' }, [name].concat(place,
      PARTS[part.type].props.filter(shown).map(function (d) {
        return field(d, part.props[d.key], function (v) {
          part.props[d.key] = v; drawPhone(); changed();
          if (d.key === 'width') { drawInspector(); $('inspector').querySelector('[data-key=width] select').focus(); }
          if (PARTS[part.type].props.some(function (o) { return o.when && o.when[0] === d.key; })) { drawInspector(); $('inspector').querySelector('[data-key=' + d.key + '] select').focus(); }
        });
      }))), PARTS[part.type].box ? h('p', { className: 'hint', textContent: part.type === 'Sketchpad' ? 'While this is selected, the balls and sprites you click go on it, and you can drag them.' : part.type === 'Chart' ? 'While this is selected, the ChartData2D and Trendline you click go on it.' : part.type === 'Map' || onMap ? 'While this is selected, the markers and shapes you click go on it.' : 'While this box is selected, the parts you click go inside it. Click the empty screen first to add outside it.' }) : '',
      PARTS[part.type].note ? h('p', { className: 'hint', textContent: PARTS[part.type].note }) : '', PARTS[part.type].steps ? steps(PARTS[part.type].steps) : '', h('div', { className: 'acts' }, [
        btn('Duplicate', function () { duplicate(part); })].concat(
        (up && fixed(up)) || onMap ? [] : [btn(sideways ? 'Move left' : 'Move up', function () { move(part.id, -1); }), btn(sideways ? 'Move right' : 'Move down', function () { move(part.id, 1); })],
        up ? [btn(up.type === 'Sketchpad' ? 'Select its Sketchpad' : up.type === 'Chart' ? 'Select its chart' : onMap ? 'Select its map' : 'Select its box', function () { select(up.id); })] : [],
        [btn('Remove', function () { remove(part.id); })])));
  }

  /* ---- play ---- */
  /* Sensors for the running app. It asks with a message, and sensors.js does the work. */
  var senses = {}, allowed = {}, sensors = SupertechSensors($('phone-screen').parentNode);
  var questions = { place: 'This app wants to know where you are. Allow it for this run?', scan: 'This app wants to use the camera to scan a code. Allow it for this run?',
    nfc: 'This app wants to read and write NFC tags. Allow it for this run?' };
  function sense(frame, ask) {
    var id = Number(ask.id), kind = ask.kind, o = ask.options || {}, me = { kind: kind, stop: function () {}, pretend: false };
    if (!running || !id || senses[id] || sensors.kinds.indexOf(kind) < 0 || Object.keys(senses).length >= 30) return;
    me.write = kind === 'nfc' && typeof o.write === 'string' ? o.write.slice(0, 5000) : null;
    me.tell = function (data) {
      if (senses[id] !== me) return;
      // With no real sensor here, offer controls that act like one.
      if (data.missing && pretend[kind]) { me.pretend = true; drawPretend(); return; }
      if (kind === 'scan' || (kind === 'place' && !o.follow) || data.written) { delete senses[id]; drawPretend(); }
      if (frame.isConnected) frame.contentWindow.postMessage({ SupertechSense: id, data: data }, '*');
    };
    senses[id] = me;
    if (questions[kind] && allowed[kind] === undefined) allowed[kind] = confirm(questions[kind]);
    if (questions[kind] && !allowed[kind]) { me.tell(kind === 'scan' ? { closed: true } : { problem: 'This was not allowed.', missing: false }); return; }
    me.stop = sensors.start(kind, { follow: !!o.follow, write: me.write === null ? undefined : me.write }, me.tell);
  }
  function stopSenses() {
    Object.keys(senses).forEach(function (id) { senses[id].stop(); });
    sensors.hush(); senses = {}; allowed = {}; fake = { pitch: 0, roll: 0, compass: 0, magnet: 45, light: 300, tag: 'Hello from a tag' }; drawPretend();
  }

  /* ---- Bluetooth, USB and other apps for the running app. links.js does the work. ---- */
  // Recording, speech, contacts and sharing use the same messages. media.js and social.js do that work.
  var links = {}, linker = SupertechLinks($('phone-screen').parentNode), recorder = SupertechMedia($('phone-screen').parentNode), social = SupertechSocial($('phone-screen').parentNode);
  Object.assign(questions, { video: 'This app wants to use the camera and microphone to record a video. Allow it for this run?', sound: 'This app wants to record sound with the microphone. Allow it for this run?',
    speech: 'This app wants to listen with the microphone. Allow it for this run?' });
  function link(frame, ask) {
    var id = Number(ask.id), kind = ask.kind, o = ask.options || {};
    var maker = [linker, recorder, social].find(function (m) { return m.kinds.indexOf(kind) >= 0; });
    if (!running || !id || links[id] || !maker || Object.keys(links).length >= 30) return;
    var me = links[id] = { kind: kind, options: o, real: null, pretend: false, on: false, why: '', log: [], heard: {}, typed: '' };
    me.pass = function (data) { if (links[id] === me && frame.isConnected) frame.contentWindow.postMessage({ SupertechSense: id, data: data }, '*'); };
    me.tell = function (data) {
      if (links[id] !== me || me.pretend) return;
      if ((maker === linker ? kind !== 'open' && !data.still : data.missing) && data.problem) { me.why = data.problem; drawLinks(); } // offer a pretend device
      if (data.open) { me.why = ''; drawLinks(); }
      if (!data.missing) me.pass(data);
    };
    if (questions[kind] && allowed[kind] === undefined) allowed[kind] = confirm(questions[kind]);
    if (questions[kind] && !allowed[kind]) { me.real = { send: function () {}, stop: function () {} }; me.pass({ problem: 'This was not allowed.' }); return; }
    me.real = maker.start(kind, o, me.tell);
  }
  function stopLinks() {
    Object.keys(links).forEach(function (id) { links[id].real.stop(); });
    links = {}; drawLinks();
  }
  /* What the app sends to a pretend device. */
  function pretendGot(me, m) {
    if (!m || !me.on || me.kind === 'speech') return;
    if (me.kind === 'wire') { if (Array.isArray(m.bytes)) note(me, new TextDecoder().decode(new Uint8Array(m.bytes))); return; }
    var at = { service: m.service, characteristic: m.characteristic }, key = m.service + '/' + m.characteristic;
    if (m.act === 'write') { note(me, m.characteristic + ': ' + m.value); me.pass(Object.assign({ written: true }, at)); }
    if (m.act === 'read') me.pass(Object.assign({ value: asValue(me.typed, m.format) }, at));
    if (m.act === 'listen') me.heard[key] = Object.assign({ format: m.format }, at);
    if (m.act === 'unlisten') delete me.heard[key];
  }
  function asValue(text, format) {
    if (format === 'text') return text;
    var list = text.split(/[\s,]+/).filter(Boolean).map(function (n) { return Number(n) || 0; });
    return list.length === 1 ? list[0] : list;
  }
  function note(me, text) {
    me.log = (me.log.join('') + text + (me.kind === 'ble' ? '\n' : '')).slice(-2000).split(/(?<=\n)/);
    if (me.out) { me.out.textContent = me.log.join(''); me.out.scrollTop = me.out.scrollHeight; }
  }
  function drawLinks() {
    var box = $('pretend-links'), btn = function (text, fn) { return h('button', { className: 'btn', textContent: text, onclick: fn }); };
    var kids = Object.keys(links).map(function (id) { return links[id]; }).filter(function (me) { return me.pretend || me.why; }).map(function (me) {
      var title = h('h3', { textContent: me.kind === 'ble' ? 'Pretend Bluetooth device' : me.options.bluetooth ? 'Pretend Bluetooth device' : 'Pretend board' });
      if (me.kind === 'speech') {
        var said = h('input', { type: 'text', className: 'find', placeholder: 'Hello' }), speak = function () { me.pass({ text: said.value.trim(), final: true }); };
        said.setAttribute('aria-label', 'What the person says'); said.onkeydown = function (e) { if (e.key === 'Enter') speak(); };
        return h('div', {}, [h('h3', { textContent: 'Pretend speech' }), h('p', { textContent: me.why + ' Type what the person says to try your app.' }), said, h('div', { className: 'acts' }, [btn('Say it', speak)])]);
      }
      if (!me.on) return h('div', {}, [title, h('p', { textContent: me.why + ' You can try your app with a pretend one.' }), h('div', { className: 'acts' }, [btn('Connect the pretend one', function () {
        me.pretend = me.on = true; me.why = ''; me.heard = {}; drawLinks();
        me.pass({ open: true, name: 'Pretend device', services: null });
      })])]);
      me.out = h('pre', { textContent: me.log.join('') || 'Nothing yet' }); me.out.setAttribute('role', 'log'); me.out.setAttribute('aria-label', 'What your app sent');
      var words = h('input', { type: 'text', className: 'find', value: me.typed, oninput: function () { me.typed = words.value; } });
      words.setAttribute('aria-label', 'What the pretend device says');
      var say = function () {
        if (me.kind === 'wire') me.pass({ bytes: Array.from(new TextEncoder().encode(me.typed)).concat(me.options.ends === 10 ? [13, 10] : me.options.ends >= 0 ? [me.options.ends] : []) });
        else Object.keys(me.heard).forEach(function (k) { var a = me.heard[k]; me.pass({ value: asValue(me.typed, a.format), service: a.service, characteristic: a.characteristic }); });
      };
      words.onkeydown = function (e) { if (e.key === 'Enter') say(); };
      return h('div', {}, [title, h('p', { textContent: 'Your app sent:' }), me.out, h('p', { textContent: 'Send this to your app:' }), words, h('div', { className: 'acts' }, [btn('Send', say), btn('Unplug', function () {
        me.on = false; me.why = 'Unplugged.'; drawLinks(); me.pass({ closed: true });
      })])]);
    });
    box.hidden = !kids.length; box.replaceChildren.apply(box, kids);
  }

  /* ---- pretend sensors, for trying an app on a computer ---- */
  var fake = {}, moves = [], calm, still;
  function send(kind, data) {
    Object.keys(senses).forEach(function (id) { var s = senses[id]; if (s && s.kind === kind && s.pretend) s.tell(data); });
  }
  function force(extra) { // gravity for the way the pretend phone is held
    var r = Math.PI / 180, p = fake.pitch * r, q = fake.roll * r;
    return { x: 9.8 * Math.sin(q) * Math.cos(p), y: -9.8 * Math.sin(p), z: 9.8 * Math.cos(p) * Math.cos(q) + (extra || 0) };
  }
  function hold() { // a phone never stops sending movement, even when it lies still
    send('motion', force(moves.shift()));
  }
  var pretend = { motion: true, turn: true, tilt: true, magnet: true, light: true, nfc: true };
  function drawPretend() {
    var on = {}, box = $('pretend'), kids = [];
    Object.keys(senses).forEach(function (id) { if (senses[id].pretend) on[senses[id].kind] = true; });
    var key = Object.keys(on).sort().join();
    if (!key) { box.hidden = true; box.dataset.key = ''; box.replaceChildren(); clearInterval(calm); clearTimeout(still); return; }
    if (box.dataset.key === key) return; // keep the slider that is being moved
    box.dataset.key = key; box.hidden = false;
    var slider = function (label, name, min, max, moved) {
      var s = h('input', { type: 'range', min: min, max: max, value: fake[name] }), n = h('output', { textContent: fake[name] });
      s.oninput = function () { var by = Number(s.value) - fake[name]; fake[name] = Number(s.value); n.textContent = s.value; moved(by); };
      return h('label', {}, [h('span', {}, [label + ' ', n]), s]);
    };
    var leaned = function (axis) { return function (by) {
      var t = { x: 0, y: 0, z: 0 }; t[axis] = by * 20;
      send('turn', t); clearTimeout(still); still = setTimeout(function () { send('turn', { x: 0, y: 0, z: 0 }); }, 150);
      send('tilt', { pitch: fake.pitch, roll: fake.roll, compass: fake.compass });
    }; };
    var btn = function (text, fn) { return h('button', { className: 'btn', textContent: text, onclick: fn }); };
    if (on.motion) kids.push(h('div', { className: 'acts' }, [
      btn('Shake', function () { moves = [25, -25, 25, -25, 25, -25]; }),
      btn('Take a step', function () { moves = [4, 6, 6, 4, 0, -3, -4, -4, -3]; })]));
    if (on.motion || on.tilt || on.turn) kids.push(slider('Tilt front to back', 'pitch', -90, 90, leaned('x')), slider('Tilt side to side', 'roll', -90, 90, leaned('y')));
    if (on.tilt || on.turn) kids.push(slider('Compass direction', 'compass', 0, 359, leaned('z')));
    if (on.magnet) kids.push(slider('Magnet strength', 'magnet', 0, 200, function () { send('magnet', { x: 0, y: fake.magnet, z: 0 }); }));
    if (on.light) kids.push(slider('Brightness', 'light', 0, 1000, function () { send('light', { lux: fake.light }); }));
    if (on.nfc) {
      var tag = h('input', { type: 'text', value: fake.tag, className: 'find', oninput: function () { fake.tag = tag.value; } });
      tag.setAttribute('aria-label', 'Text on the pretend tag');
      kids.push(h('div', { className: 'acts' }, [tag, btn('Touch the pretend tag', function () {
        var writer = Object.keys(senses).map(function (id) { return senses[id]; }).find(function (s) { return s.kind === 'nfc' && s.pretend && s.write !== null; });
        if (writer) { tag.value = fake.tag = writer.write; writer.tell({ written: true }); return; }
        send('nfc', { text: fake.tag });
      })]));
    }
    box.replaceChildren.apply(box, [h('h3', { textContent: 'Pretend sensors' }), h('p', { textContent: 'This device does not have these sensors, so use these controls to try your app.' })].concat(kids));
    // Give each sensor a first reading, like a phone lying on a table.
    clearInterval(calm); if (on.motion) calm = setInterval(hold, 20);
    send('turn', { x: 0, y: 0, z: 0 }); send('tilt', { pitch: fake.pitch, roll: fake.roll, compass: fake.compass });
    send('magnet', { x: 0, y: fake.magnet, z: 0 }); send('light', { lux: fake.light });
  }
  function showError(text) { $('run-error').textContent = text; }
  function stop() {
    if (!running) return;
    running = false; $('phone-back').hidden = true; stopSenses(); stopLinks(); $('play').textContent = 'Play'; drawPhone();
  }
  function play() {
    if (running) return stop();
    showError(''); stopSenses(); stopLinks(); running = true; drawScreens(); $('play').textContent = 'Stop';
    $('hidden-parts').replaceChildren();
    var frame = h('iframe', { title: project.name + ', running' });
    frame.setAttribute('sandbox', 'allow-scripts'); // the app cannot reach this page or its saved projects
    frame.srcdoc = SupertechPage(project, SupertechBlocks.code(ws), 'preview', project.memory);
    $('phone-screen').replaceChildren(frame);
    $('phone-back').hidden = project.screens.length < 2 && !ws.getBlocksByType('on_screen_back', false).length;
    $('phone-back').onclick = function () { frame.contentWindow.postMessage({ SupertechBack: true }, '*'); };
  }
  addEventListener('message', function (e) {
    var frame = $('phone-screen').querySelector('iframe');
    if (!frame || e.source !== frame.contentWindow || !e.data) return;
    if (e.data.Supertech === 'error') showError(String(e.data.message));
    if (e.data.Supertech === 'quit') { stop(); return; }
    if (e.data.Supertech === 'sense') sense(frame, e.data);
    if (e.data.Supertech === 'unsense' && senses[e.data.id]) { senses[e.data.id].stop(); delete senses[e.data.id]; drawPretend(); }
    if (e.data.Supertech === 'link') link(frame, e.data);
    var tie = /^(linksend|unlink)$/.test(e.data.Supertech) && links[e.data.id];
    if (tie && e.data.Supertech === 'linksend') { if (tie.pretend) pretendGot(tie, e.data.data); else tie.real.send(e.data.data); }
    if (tie && e.data.Supertech === 'unlink') { tie.real.stop(); delete links[e.data.id]; drawLinks(); }
    if (e.data.Supertech === 'file' && running) {
      if (allowed.file === undefined) allowed.file = confirm('This app wants to save files on this device. Allow it for this run?');
      var called = String(e.data.name).replace(/[^\p{L}\p{N}. _-]/gu, '').slice(-80) || 'file';
      if (allowed.file && e.data.type) download(called, e.data.text, String(e.data.type)); // an answer saved by a Web part
      else if (allowed.file) download(called.replace(/(\.geojson)?$/, '.geojson'), String(e.data.text), 'application/geo+json');
    }
    if (e.data.Supertech === 'sheet' && running) { // only shared Google Sheets, and never as the person who is signed in
      var tellSheet = function (data) { if (frame.isConnected) frame.contentWindow.postMessage({ SupertechSense: Number(e.data.id), data: data }, '*'); };
      if (!/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w/-]+\?/.test(String(e.data.url))) { tellSheet({}); return; }
      fetch(String(e.data.url), { credentials: 'omit' }).then(function (r) { return r.text().then(function (t) { tellSheet({ ok: r.ok, text: t }); }); }).catch(function () { tellSheet({}); });
    }
    if (e.data.Supertech === 'forget' && project.memory) { delete project.memory[String(e.data.key)]; changed(); }
    if (e.data.Supertech === 'save') { project.memory = project.memory || {}; project.memory[String(e.data.key)] = e.data.value; changed(); }
  });

  /* ---- files ---- */
  function download(name, text, type) {
    var a = h('a', { href: URL.createObjectURL(new Blob([text], { type: type })), download: name });
    a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  var fileName = function () { return project.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'app'; };
  $('save-file').onclick = function () { saveNow(); download(fileName() + '.json', JSON.stringify(project, null, 1), 'application/json'); };
  $('export-app').onclick = function () {
    var copy = Object.assign({}, project); delete copy.blocks; delete copy.memory;
    download(fileName() + '.html', SupertechPage(copy, SupertechBlocks.code(ws), 'export'), 'text/html');
  };

  /* ---- projects window ---- */
  function listProjects() {
    var map = all(), ids = Object.keys(map).sort(function (a, b) { return map[b].edited - map[a].edited; });
    $('project-list').replaceChildren.apply($('project-list'), ids.map(function (id) {
      var del = h('button', { className: 'btn', textContent: 'Delete', disabled: id === project.id, onclick: function () {
        if (!confirm('Delete ' + map[id].name + '? This cannot be undone.')) return;
        var m = all(); delete m[id]; store(m); listProjects();
      } });
      var join = h('button', { className: 'btn', textContent: 'Join', title: 'Copy its screens, parts and blocks into the open project', disabled: id === project.id, onclick: function () { SupertechJoin(all()[id]); $('projects').close(); } });
      join.setAttribute('aria-label', 'Join ' + map[id].name + ' to the open project');
      del.setAttribute('aria-label', 'Delete ' + map[id].name);
      return h('li', {}, [h('button', { className: 'link', textContent: map[id].name + (id === project.id ? ' (open now)' : ''), onclick: function () {
        saveNow(); open(all()[id]); $('projects').close();
      } }), h('div', {}, [join, del])]);
    }));
  }
  $('open-projects').onclick = function () { saveNow(); listProjects(); $('projects').showModal(); };
  $('close-projects').onclick = function () { $('projects').close(); };
  [['Blank app', blank]].concat(Object.keys(TEMPLATES).map(function (k) { return [TEMPLATES[k].name, function () { return TEMPLATES[k]; }]; }))
    .forEach(function (n) {
      $('new-list').append(h('button', { className: 'btn', textContent: n[0], onclick: function () { saveNow(); open(clean(n[1]())); $('projects').close(); } }));
    });
  $('open-file').onchange = function () {
    var f = this.files[0], self = this; if (!f) return;
    f.text().then(function (text) { var p = clean(JSON.parse(text)); saveNow(); open(p); $('projects').close(); })
      .catch(function () { alert('That file is not a Supertech project.'); }).finally(function () { self.value = ''; });
  };

  $('join-file').onchange = function () { // copy a saved project into this one
    var f = this.files[0], self = this; if (!f) return;
    f.text().then(function (text) { SupertechJoin(JSON.parse(text)); $('projects').close(); })
      .catch(function () { alert('That file is not a Supertech project.'); }).finally(function () { self.value = ''; });
  };

  /* ---- top bar and palette ---- */
  $('play').onclick = play;
  $('project-name').oninput = function () { project.name = this.value || 'My app'; drawPhone(); changed(); };
  function mode(blocks) {
    $('parts-view').hidden = blocks; $('blocks-view').hidden = !blocks;
    $('mode-parts').setAttribute('aria-pressed', !blocks); $('mode-blocks').setAttribute('aria-pressed', blocks);
    if (blocks) { Blockly.svgResize(ws); ws.scroll(20, 20); } else ws.hideChaff();
  }
  $('mode-parts').onclick = function () { mode(false); };
  $('mode-blocks').onclick = function () { mode(true); };
  PART_GROUPS.forEach(function (group) {
    $('palette').append(h('h3', { textContent: group }));
    Object.keys(PARTS).filter(function (t) { return PARTS[t].group === group; }).forEach(addToShelf);
  });
  function addToShelf(type) {
    var icon = h('span', { className: 'icon', textContent: PARTS[type].icon });
    icon.style.background = PARTS[type].color; icon.setAttribute('aria-hidden', 'true');
    var b = h('button', { className: 'part', draggable: true, onclick: function () { add(type); } },
      [icon, h('span', {}, [h('strong', { textContent: type }), h('small', { textContent: PARTS[type].about })])]);
    b.ondragstart = function (e) { e.dataTransfer.setData('text/plain', 'new:' + type); };
    $('palette').append(b);
  }
  /* ---- used by extras.js ---- */
  function duplicate(part) {
    var ids = family(part.id), made = {}, copies = [], names = {};
    project.parts.forEach(function (p) { names[p.name] = true; });
    project.parts.forEach(function (p) { // a box is copied with everything inside it
      if (!ids[p.id]) return;
      var base = p.name.replace(/\d+$/, '') || p.type, n = 1, copy = JSON.parse(JSON.stringify(p));
      while (names[base + n]) n++;
      names[copy.name = base + n] = true;
      made[p.id] = copy.id = uid(); copies.push(copy);
    });
    copies.forEach(function (c) {
      if (made[c.parent]) c.parent = made[c.parent];
      PARTS[c.type].props.forEach(function (d) { if (d.kind === 'part' && made[c.props[d.key]]) c.props[d.key] = made[c.props[d.key]]; });
    });
    var main = copies.find(function (c) { return c.id === made[part.id]; }), up = partById(part.parent);
    if (up && up.type === 'TableArrangement') { delete main.parent; settle(main, up.id); }
    if (up && up.type === 'Sketchpad') { main.props.x += 20; main.props.y += 20; }
    else if (PARTS[part.type].within && kept[part.id].view.feature.shift) { // put the copy beside the first one
      var map = up; while (map && map.type !== 'Map') map = partById(map.parent);
      var copy = rt.create(main, null, { design: designMap }).feature, by = 20 * 360 / 256 / Math.pow(2, map ? map.props.zoom : 13);
      copy.shift(-by, by); Object.assign(main.props, copy.where());
    }
    if (up && up.type === 'AbsoluteArrangement') { main.props.left += 20; main.props.top += 20; }
    project.parts.splice.apply(project.parts, [project.parts.indexOf(part) + 1, 0].concat(copies));
    selected = main.id; refresh(); changed();
  }
  window.Builder = {
    ws: function () { return ws; }, project: function () { return project; },
    // used by backpack.js
    clean: clean, uid: uid, download: download, selected: function () { return partById(selected); }, screen: function () { return current; }, refresh: function () { refresh(); changed(); },
    add: add, stop: stop, mode: mode, saveNow: saveNow,
    restore: function (old) { // go back to an earlier copy of the project
      stop();
      var x = ws.scrollX, y = ws.scrollY;
      Object.assign(project, old);
      if (!screenById(current)) current = project.screens[0].id;
      if (!partById(selected)) selected = 'screen';
      else current = partById(selected).screen;
      loadBlocks(project.blocks); ws.clearUndo(); ws.scroll(x, y);
      $('project-name').value = project.name;
      refresh(); saveNow();
    }
  };

  /* ---- start ---- */
  document.fonts.load('600 12pt Mukta').finally(function () {
    var ask = new URLSearchParams(location.search), first;
    if (Object.prototype.hasOwnProperty.call(TEMPLATES, ask.get('template'))) first = clean(TEMPLATES[ask.get('template')]);
    else {
      var map = all(), latest = Object.keys(map).sort(function (a, b) { return map[b].edited - map[a].edited; })[0];
      first = map[ask.get('project')] || map[latest] || clean(blank());
    }
    SupertechBlocks.use(first);
    ws = Blockly.inject('workspace', {
      toolbox: SupertechBlocks.toolbox(), theme: SupertechBlocks.theme, media: 'vendor/blockly/media/', renderer: 'thrasos', trashcan: true,
      sounds: location.protocol !== 'file:', // browsers block sound files when opened from a folder
      zoom: { controls: true, wheel: false, startScale: 0.9 }, move: { scrollbars: true, drag: true, wheel: true }
    });
    ws.addChangeListener(Blockly.Events.disableOrphans); // grey out blocks that are not inside a "when"
    ws.addChangeListener(function (e) { if (!e.isUiEvent) changed(); });
    open(first);
  });
})();
